import json
import os
import random
import shutil
import subprocess
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import xgboost as xgb

from backend.ml.forecast_job import load_saved_models, predict_location
from backend.ml.forecast_models import HORIZONS, make_features
from backend.ml.locations import load_locations
from backend.ml.observations import Observation
from backend.ml.recommendations import RecommendationModel, UserProfile, stages_from_demo_data
from backend.ml.schedule import expand_schedule

ROOT = Path(__file__).resolve().parents[2]
ARTIFACTS = ROOT / "backend" / "artifacts"
GENERATED = ROOT / "src" / "ml" / "generated"


@unittest.skipUnless(shutil.which("node"), "Node.js is required for JavaScript parity")
class MobileParityTests(unittest.TestCase):
    def test_recommendations_match_python_tfidf_and_feedback(self):
        data = json.loads((ROOT / "backend" / "data" / "recommendations_mock.json").read_text(encoding="utf-8"))
        profiles = data["users"] + [
            {"genres": [], "activities": [], "vibes": [], "liked_stage_ids": [], "disliked_stage_ids": []}
        ]
        script = """
import { readFileSync } from 'node:fs';
import { recommend } from './src/ml/recommendations.js';
const input = JSON.parse(readFileSync(0, 'utf8'));
console.log(JSON.stringify(input.profiles.map((profile) => recommend(input.stages, profile))));
"""
        result = subprocess.run(
            ["node", "--experimental-default-type=module", "--input-type=module", "-e", script],
            input=json.dumps({"stages": data["stages"], "profiles": profiles}),
            text=True, capture_output=True, cwd=ROOT, check=True,
        )
        model = RecommendationModel(stages_from_demo_data(data))
        for profile, actual in zip(profiles, json.loads(result.stdout), strict=True):
            expected = model.recommend(UserProfile(
                genres=tuple(profile["genres"]), activities=tuple(profile["activities"]),
                vibes=tuple(profile["vibes"]), liked_stage_ids=tuple(profile["liked_stage_ids"]),
                disliked_stage_ids=tuple(profile["disliked_stage_ids"]),
            ), limit=len(data["stages"]))
            self.assertEqual([item["id"] for item in actual], [item.stage_id for item in expected])
            for js, python in zip(actual, expected, strict=True):
                self.assertAlmostEqual(js["score"], python.score, places=12)
                self.assertEqual(js["score_basis"], python.score_basis)

    def test_features_models_and_missing_values_match_python(self):
        self.check_features_models_and_missing_values(5)

    def test_ten_minute_features_models_and_missing_values_match_python(self):
        self.check_features_models_and_missing_values(10)

    def check_features_models_and_missing_values(self, interval):
        locations = load_locations()
        artifacts = ARTIFACTS if interval == 5 else ROOT / "backend" / "artifacts_10"
        bundle_name = "crowd-models.json" if interval == 5 else "crowd-models-10.json"
        metadata, models = load_saved_models(artifacts, locations)
        with (GENERATED / "demo-observations.json").open(encoding="utf-8") as file:
            snapshots = json.load(file)
        cases = []
        expected = []

        def append_cases(location, people, capacity, observed_at):
            now = datetime.fromisoformat(observed_at)
            history = [
                Observation(now - timedelta(minutes=interval * (len(people) - 1 - index)), location["id"], count, capacity, True)
                for index, count in enumerate(people)
            ]
            schedule = expand_schedule(metadata["config"], now.date(), (now + timedelta(hours=1)).date())
            for horizon in HORIZONS:
                features = make_features(history, location, locations, metadata["config"], schedule, horizon, interval)
                prediction = predict_location(history, location, locations, metadata["config"], schedule, models, interval)[horizon]
                cases.append({
                    "locationId": location["id"],
                    "history": [
                        {"location_id": item.location_id, "timestamp": item.timestamp.isoformat(),
                         "people": item.people, "capacity": item.capacity, "simulated": True}
                        for item in history
                    ],
                    "horizon": horizon,
                })
                expected.append((np.asarray(features, dtype=np.float32), prediction))

        for snapshot in snapshots.values():
            for location in locations:
                item = snapshot["locations"][location["id"]]
                append_cases(location, item["people"][::interval // 5], item["capacity"], snapshot["observed_at"])
        for timestamp in ("2027-03-28T00:55:00+00:00", "2027-10-31T00:55:00+00:00", "2027-07-14T21:55:00+00:00"):
            location = locations[0]
            append_cases(location, [1000 + 5 * index for index in range(60 // interval + 1)], 4000, timestamp)

        rng = random.Random(42)
        raw = []
        expected_raw = []
        for horizon in HORIZONS:
            model = xgb.Booster()
            model.load_model(artifacts / metadata["horizons"][str(horizon)]["xgboost_file"])
            for index in range(50):
                vector = [rng.uniform(-1, 1) for _ in metadata["feature_names"]]
                if index % 4 == 0:
                    vector[index % len(vector)] = None
                if index < 10:
                    tree = json.loads((GENERATED / bundle_name).read_text(encoding="utf-8"))["horizons"][str(horizon)]["xgboost"]["trees"][index]
                    vector[tree["feature"][0]] = tree["value"][0]
                data = np.asarray([[np.nan if value is None else value for value in vector]], dtype=np.float32)
                expected_raw.append(float(model.predict(xgb.DMatrix(data))[0]))
                raw.append({"horizon": str(horizon), "features": vector})

        result = subprocess.run(
            ["node", "--experimental-default-type=module", str(ROOT / "tests" / "mobile-parity.mjs")],
            input=json.dumps({"interval": interval, "cases": cases, "raw": raw}), text=True, capture_output=True,
            cwd=ROOT, check=True, env={**os.environ, "TZ": "UTC"},
        )
        output = json.loads(result.stdout)
        max_feature_error = 0.0
        max_prediction_error = 0.0
        for actual, (features, prediction) in zip(output["cases"], expected, strict=True):
            max_feature_error = max(max_feature_error, float(np.max(np.abs(np.asarray(actual["features"]) - features))))
            max_prediction_error = max(max_prediction_error, abs(actual["prediction"] - prediction))
        max_raw_error = max(abs(a - b) for a, b in zip(output["raw"], expected_raw, strict=True))
        print(
            f"\nMobile {interval}-minute parity: {len(cases)} forecast cases, {len(raw)} raw cases; "
            f"max feature error={max_feature_error:.9g}, forecast error={max_prediction_error:.9g}, "
            f"raw XGBoost error={max_raw_error:.9g}"
        )
        self.assertLessEqual(max_feature_error, 1e-6)
        self.assertLessEqual(max_prediction_error, 1e-6)
        self.assertLessEqual(max_raw_error, 1e-6)


if __name__ == "__main__":
    unittest.main()
