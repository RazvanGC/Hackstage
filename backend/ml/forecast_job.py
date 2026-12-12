"""Generate CSV forecasts from observed history and saved model artifacts."""

from __future__ import annotations

import argparse
import json
import sys
from datetime import timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np

from backend.ml.crowd_prediction import CrowdInput, predict_crowd
from backend.ml.csv_io import read_observations, write_forecasts
from backend.ml.forecast_models import (
    HORIZONS, INTERVAL_MINUTES, feature_names, group_observations, make_features,
)
from backend.ml.locations import DATA_DIR, load_config, load_locations, validate_config
from backend.ml.observations import Observation
from backend.ml.schedule import expand_schedule
from backend.ml.train_forecasting import ARTIFACT_DIR


def load_saved_models(artifact_dir: Path, locations: list[dict]) -> tuple[dict, dict]:
    with (artifact_dir / "metadata.json").open(encoding="utf-8") as file:
        metadata = json.load(file)
    interval = metadata.get("interval_minutes", INTERVAL_MINUTES)
    if metadata["format_version"] != 1 or metadata["feature_names"] != feature_names(locations, interval):
        raise ValueError("Model artifacts do not match the current location catalog or feature schema")
    if metadata["locations"] != locations:
        raise ValueError("Model artifacts do not match the current location metadata")
    validate_config(metadata["config"], locations)
    sources = metadata["training_sources"]
    if not sources or not set(sources).issubset({"simulated", "observed"}):
        raise ValueError("Model artifacts have invalid training data sources")
    models = {}
    for horizon in HORIZONS:
        details = metadata["horizons"][str(horizon)]
        model_type = details["selected"]
        model_file = details["model_file"]
        if model_file is not None and (
            not isinstance(model_file, str) or Path(model_file).name != model_file
        ):
            raise ValueError(f"Invalid model filename for {horizon} minutes")
        if model_type == "extrapolation":
            model = None
        elif model_type == "linear":
            if not model_file:
                raise ValueError(f"Missing linear model filename for {horizon} minutes")
            with (artifact_dir / model_file).open(encoding="utf-8") as file:
                model = np.asarray(json.load(file)["coefficients"], dtype=np.float64)
            if model.shape != (len(metadata["feature_names"]) + 1,) or not np.isfinite(model).all():
                raise ValueError(f"Invalid linear model for {horizon} minutes")
        elif model_type == "xgboost":
            import xgboost as xgb
            if not model_file:
                raise ValueError(f"Missing XGBoost model filename for {horizon} minutes")
            model = xgb.Booster()
            model.load_model(artifact_dir / model_file)
            if model.num_features() != len(metadata["feature_names"]):
                raise ValueError(f"Invalid XGBoost feature count for {horizon} minutes")
        else:
            raise ValueError(f"Unknown saved model type: {model_type}")
        models[horizon] = (model_type, model)
    return metadata, models


def predict_location(
    history: list[Observation], location: dict, locations: list[dict],
    config: dict, schedule: dict, models: dict, interval: int = INTERVAL_MINUTES,
) -> dict[int, float]:
    current = history[-1]
    forecasts = {}
    for horizon, (model_type, model) in models.items():
        if model_type == "extrapolation":
            predicted_people = predict_crowd(CrowdInput(
                stage_id=location["id"], previous_people=history[-2].people,
                current_people=current.people, capacity=current.capacity,
                measurement_interval_minutes=interval, horizon_minutes=horizon,
            )).predicted_people
            forecasts[horizon] = predicted_people / current.capacity
            continue
        features = np.asarray(
            make_features(history, location, locations, config, schedule, horizon, interval), dtype=np.float32,
        )
        if model_type == "linear":
            prediction = float(np.r_[1.0, features] @ model)
        elif model_type == "xgboost":
            import xgboost as xgb
            prediction = float(model.predict(xgb.DMatrix(features.reshape(1, -1)))[0])
        else:
            raise ValueError(f"Unknown model type: {model_type}")
        if not np.isfinite(prediction):
            raise ValueError(f"Non-finite {horizon}-minute forecast for {location['id']}")
        forecasts[horizon] = max(0.0, min(1.0, prediction))
    return forecasts


def make_forecasts(
    observations: list[Observation], locations: list[dict], config: dict,
    models: dict, training_sources: list[str], interval: int = INTERVAL_MINUTES,
) -> list[dict]:
    if set(models) != set(HORIZONS):
        raise ValueError("Models for both 30 and 60 minutes are required")
    grouped = group_observations(observations, locations, interval)
    history_steps = 60 // interval
    if any(len(history) < history_steps + 1 for history in grouped.values()):
        raise ValueError("At least 60 minutes of observations are required for each location")
    latest = next(iter(grouped.values()))[-1].timestamp
    local_zone = ZoneInfo(config["timezone"])
    first_day = latest.astimezone(local_zone).date()
    last_day = (latest + timedelta(minutes=max(HORIZONS))).astimezone(local_zone).date()
    schedule = expand_schedule(config, first_day, last_day)
    rows = []
    for location in locations:
        history = grouped[location["id"]][-(history_steps + 1):]
        current = history[-1]
        forecasts = predict_location(history, location, locations, config, schedule, models, interval)
        sources = {"simulated" if item.simulated else "observed" for item in history}
        rows.append({
            "location_id": location["id"],
            "name": location["name"],
            "category": location["category"],
            "observed_at": current.timestamp.isoformat(),
            "capacity": current.capacity,
            "current_people": current.people,
            "crowd": [item.occupancy for item in history[::10 // interval]],
            "forecast": forecasts,
            "predicted_people_30": round(forecasts[30] * current.capacity),
            "predicted_people_60": round(forecasts[60] * current.capacity),
            "model_30": models[30][0],
            "model_60": models[60][0],
            "observation_source": next(iter(sources)) if len(sources) == 1 else "mixed",
            "training_sources": training_sources,
        })
    return rows


def frontend_contract(row: dict) -> dict:
    """Return fields consumable by the application's existing area data shape."""
    return {"id": row["location_id"], "crowd": row["crowd"], "forecast": row["forecast"]}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=DATA_DIR / "generated" / "observations.csv")
    parser.add_argument("--output", type=Path, default=DATA_DIR / "generated" / "forecasts.csv")
    parser.add_argument("--artifacts", type=Path, default=ARTIFACT_DIR)
    parser.add_argument(
        "--fallback-extrapolation", action="store_true",
        help="Explicitly use linear extrapolation instead of saved models",
    )
    parser.add_argument(
        "--config", type=Path,
        help="Optional current schedule config; defaults to the schedule saved with the models",
    )
    args = parser.parse_args()
    locations = load_locations()
    if args.fallback_extrapolation:
        print("Using explicit linear extrapolation fallback, not trained models.", file=sys.stderr)
        config = load_config(args.config, locations) if args.config else load_config(locations=locations)
        models = {horizon: ("extrapolation", None) for horizon in HORIZONS}
        training_sources = []
        interval = INTERVAL_MINUTES
    else:
        metadata, models = load_saved_models(args.artifacts, locations)
        config = load_config(args.config, locations) if args.config else metadata["config"]
        training_sources = metadata["training_sources"]
        interval = metadata.get("interval_minutes", INTERVAL_MINUTES)
    rows = make_forecasts(read_observations(args.input), locations, config, models, training_sources, interval)
    write_forecasts(args.output, rows)
    print(f"Saved forecasts for {len(rows)} locations: {args.output}")


if __name__ == "__main__":
    main()
