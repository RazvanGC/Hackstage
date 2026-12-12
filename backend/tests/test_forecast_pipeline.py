import csv
import json
import subprocess
import sys
import tempfile
import unittest
from dataclasses import replace
from datetime import timedelta, timezone
from pathlib import Path
from unittest.mock import patch

from backend.ml.csv_io import read_forecast_contracts, read_observations, write_observations
from backend.ml.forecast_job import frontend_contract, load_saved_models, make_forecasts
from backend.ml.forecast_models import (
    HORIZONS, chronological_split, make_examples, make_features, train_and_save,
)
from backend.ml.locations import load_config, load_locations
from backend.ml.schedule import expand_schedule
from backend.ml.simulate_crowd import simulate


class ForecastPipelineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.locations = load_locations()
        cls.config = load_config(locations=cls.locations)
        cls.config["days"] = 3
        cls.observations = simulate(cls.locations, cls.config)
        cls.examples, cls.timestamps = make_examples(cls.observations, cls.locations, cls.config)
        cls.temp = tempfile.TemporaryDirectory()
        cls.folder = Path(cls.temp.name)
        cls.input_path = cls.folder / "observations.csv"
        cls.artifact_dir = cls.folder / "artifacts"
        write_observations(cls.input_path, cls.observations)
        cls.report = train_and_save(cls.observations, cls.locations, cls.config, cls.artifact_dir)

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def test_targets_and_chronological_boundaries(self):
        lookup = {
            (item.location_id, item.timestamp.astimezone(timezone.utc)): item
            for item in self.observations
        }
        for horizon in HORIZONS:
            training, validation, testing = chronological_split(self.examples[horizon], self.timestamps)
            self.assertLess(max(item.target_timestamp for item in training), min(item.timestamp for item in validation))
            self.assertLess(max(item.target_timestamp for item in validation), min(item.timestamp for item in testing))
            for item in (training[0], validation[0], testing[0]):
                self.assertEqual(item.target_timestamp, item.timestamp + timedelta(minutes=horizon))
                self.assertEqual(item.target, lookup[(item.location_id, item.target_timestamp)].occupancy)

    def test_features_use_history_and_known_schedule_not_future_crowd(self):
        history = [item for item in self.observations if item.location_id == "arena"][:13]
        location = next(item for item in self.locations if item["id"] == "arena")
        schedule = expand_schedule(self.config, history[0].timestamp.date(), history[-1].timestamp.date())
        before = make_features(history, location, self.locations, self.config, schedule, 30)
        future = next(
            item for item in self.observations
            if item.location_id == "arena" and item.timestamp == history[-1].timestamp + timedelta(minutes=30)
        )
        changed_future = replace(future, people=(future.people + 50) % (future.capacity + 1), queue_people=0)
        self.assertNotEqual(future.people, changed_future.people)
        changed_observations = [
            changed_future if item == future else item for item in self.observations
        ]
        examples, _ = make_examples(changed_observations, self.locations, self.config)
        changed_example = next(
            item for item in examples[30]
            if item.location_id == "arena" and item.timestamp == history[-1].timestamp
        )
        self.assertEqual(before, changed_example.features)
        self.assertEqual(changed_example.target, changed_future.occupancy)

    def test_scheduled_event_is_available_as_a_future_feature(self):
        arena = [item for item in self.observations if item.location_id == "arena"]
        end = next(
            index for index, item in enumerate(arena)
            if item.timestamp.date().isoformat() == self.config["start_date"]
            and item.timestamp.hour == 19 and item.timestamp.minute == 30
        )
        history = arena[end - 12:end + 1]
        location = next(item for item in self.locations if item["id"] == "arena")
        schedule = expand_schedule(self.config, history[0].timestamp.date(), history[-1].timestamp.date())
        with_event = make_features(history, location, self.locations, self.config, schedule, 30)
        without_event = make_features(history, location, self.locations, self.config, {}, 30)
        self.assertGreater(with_event[15], without_event[15])

    def test_selection_metrics_and_saved_inference_for_both_horizons(self):
        for horizon in HORIZONS:
            details = self.report["horizons"][str(horizon)]
            self.assertEqual(set(details["metrics"]), {"extrapolation", "linear", "xgboost"})
            self.assertEqual(
                details["selected"],
                min(details["metrics"], key=lambda name: details["metrics"][name]["validation"]["mae"]),
            )
            for result in details["metrics"].values():
                for split in ("validation", "test"):
                    self.assertGreaterEqual(result[split]["mae"], 0)
                    self.assertGreaterEqual(result[split]["rmse"], result[split]["mae"])
                    self.assertIsNotNone(result[split]["r2"])
        with patch("xgboost.train", side_effect=AssertionError("Inference must not train")):
            metadata, models = load_saved_models(self.artifact_dir, self.locations)
            rows = make_forecasts(self.observations, self.locations, metadata["config"], models, metadata["training_sources"])
        self.assertEqual({row["location_id"] for row in rows}, {item["id"] for item in self.locations})
        for row in rows:
            contract = frontend_contract(row)
            self.assertEqual(len(contract["crowd"]), 7)
            self.assertEqual(set(contract["forecast"]), {30, 60})
            self.assertAlmostEqual(contract["crowd"][-1], row["current_people"] / row["capacity"])
            self.assertTrue(all(0 <= value <= 1 for value in contract["crowd"]))
            self.assertTrue(all(0 <= value <= 1 for value in contract["forecast"].values()))
            self.assertEqual(row["observation_source"], "simulated")
            self.assertEqual(row["training_sources"], ["simulated"])
        observed_history = [replace(item, simulated=False) for item in self.observations[-14 * 13:]]
        observed_rows = make_forecasts(observed_history, self.locations, metadata["config"], models, metadata["training_sources"])
        self.assertTrue(all(row["observation_source"] == "observed" for row in observed_rows))
        self.assertTrue(all(row["training_sources"] == ["simulated"] for row in observed_rows))

    def test_csv_job_and_explicit_extrapolation_fallback(self):
        output = self.folder / "forecasts.csv"
        command = [
            sys.executable, "-m", "backend.ml.forecast_job", "--input", str(self.input_path),
            "--artifacts", str(self.artifact_dir), "--output", str(output),
        ]
        completed = subprocess.run(command, capture_output=True, text=True, check=True)
        self.assertIn("14 locations", completed.stdout)
        with output.open(encoding="utf-8", newline="") as file:
            rows = list(csv.DictReader(file))
        self.assertEqual(len(rows), 14)
        contracts = read_forecast_contracts(output)
        self.assertEqual({item["id"] for item in contracts}, {item["id"] for item in self.locations})
        self.assertTrue(all(set(item["forecast"]) == {30, 60} for item in contracts))
        for row in rows:
            self.assertEqual(len(json.loads(row["crowd"])), 7)
            for field in ("forecast_30", "forecast_60"):
                self.assertGreaterEqual(float(row[field]), 0)
                self.assertLessEqual(float(row[field]), 1)
            self.assertEqual(row["observation_source"], "simulated")
            self.assertEqual(row["training_sources"], "simulated")
        fallback_output = self.folder / "fallback.csv"
        fallback = subprocess.run(
            [sys.executable, "-m", "backend.ml.forecast_job", "--input", str(self.input_path),
             "--artifacts", str(self.folder / "missing"), "--output", str(fallback_output),
             "--fallback-extrapolation"],
            capture_output=True, text=True, check=True,
        )
        self.assertIn("explicit linear extrapolation", fallback.stderr)
        with fallback_output.open(encoding="utf-8", newline="") as file:
            fallback_rows = list(csv.DictReader(file))
        self.assertTrue(all(row["model_30"] == row["model_60"] == "extrapolation" for row in fallback_rows))
        self.assertTrue(all(not row["training_sources"] for row in fallback_rows))
        output.write_text(
            'location_id,crowd,forecast_30,forecast_60\narena,"[0.4]",NaN,0.5\n',
            encoding="utf-8",
        )
        with self.assertRaisesRegex(ValueError, "finite fractions"):
            read_forecast_contracts(output)

    def test_linear_artifact_can_be_loaded_without_training(self):
        linear_dir = self.folder / "linear-artifacts"
        linear_dir.mkdir()
        metadata = json.loads((self.artifact_dir / "metadata.json").read_text(encoding="utf-8"))
        coefficients = [0.42] + [0.0] * len(metadata["feature_names"])
        (linear_dir / "linear.json").write_text(json.dumps({"coefficients": coefficients}), encoding="utf-8")
        metadata["horizons"]["30"].update(selected="linear", model_file="linear.json")
        metadata["horizons"]["60"].update(selected="extrapolation", model_file=None)
        (linear_dir / "metadata.json").write_text(json.dumps(metadata), encoding="utf-8")
        loaded, models = load_saved_models(linear_dir, self.locations)
        rows = make_forecasts(self.observations, self.locations, loaded["config"], models, loaded["training_sources"])
        self.assertTrue(all(abs(row["forecast"][30] - 0.42) < 1e-8 for row in rows))

    def test_ten_minute_saved_models_and_csv_forecasting(self):
        artifacts = Path(__file__).resolve().parents[1] / "artifacts_10"
        metadata, models = load_saved_models(artifacts, self.locations)
        history = [
            item for item in self.observations[-14 * 15:]
            if int(item.timestamp.timestamp()) % 600 == 0
        ]
        rows = make_forecasts(history, self.locations, metadata["config"], models, metadata["training_sources"], 10)
        self.assertEqual(len(rows), 14)
        for row in rows:
            self.assertEqual(len(row["crowd"]), 7)
            self.assertEqual(set(row["forecast"]), {30, 60})
            self.assertTrue(all(0 <= value <= 1 for value in row["forecast"].values()))
        path = self.folder / "ten-minute-observations.csv"
        output = self.folder / "ten-minute-forecasts.csv"
        write_observations(path, history)
        subprocess.run(
            [sys.executable, "-m", "backend.ml.forecast_job", "--input", str(path),
             "--artifacts", str(artifacts), "--output", str(output)],
            capture_output=True, text=True, check=True,
        )
        self.assertEqual(len(read_forecast_contracts(output)), 14)

    def test_rejects_missing_models_and_invalid_histories(self):
        with self.assertRaises(FileNotFoundError):
            load_saved_models(self.folder / "missing", self.locations)
        models = {horizon: ("extrapolation", None) for horizon in HORIZONS}
        with self.assertRaisesRegex(ValueError, "at least 60 minutes|At least 60 minutes"):
            make_forecasts(self.observations[:14 * 12], self.locations, self.config, models, [])
        with self.assertRaisesRegex(ValueError, "Unknown location"):
            make_forecasts([replace(self.observations[0], location_id="missing")], self.locations, self.config, models, [])
        with self.assertRaisesRegex(ValueError, "five minutes|same timestamps"):
            make_forecasts(self.observations[1:], self.locations, self.config, models, [])
        mixed = list(self.observations)
        mixed[0] = replace(mixed[0], simulated=False)
        with self.assertRaisesRegex(ValueError, "must not be mixed"):
            make_forecasts(mixed, self.locations, self.config, models, [])
        self.assertEqual(read_observations(self.input_path), sorted(
            self.observations, key=lambda item: (item.timestamp, item.location_id)
        ))


if __name__ == "__main__":
    unittest.main()
