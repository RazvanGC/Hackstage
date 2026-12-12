"""Leakage-safe features, evaluation and persisted occupancy models."""

from __future__ import annotations

import json
import math
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np

from backend.ml.crowd_prediction import CrowdInput, predict_crowd
from backend.ml.observations import Observation
from backend.ml.schedule import event_signal, expand_schedule

HORIZONS = (30, 60)
INTERVAL_MINUTES = 5
HISTORY_STEPS = 12
FEATURES = (
    "current", "lag_5", "lag_15", "lag_30", "lag_60", "change_5",
    "change_15", "change_60", "mean_30", "hour_sin", "hour_cos",
    "weekday_sin", "weekday_cos", "log_capacity", "event_now",
    "event_at_horizon", "is_restaurant",
)


@dataclass(frozen=True)
class Example:
    timestamp: datetime
    target_timestamp: datetime
    location_id: str
    features: tuple[float, ...]
    target: float
    target_people: int
    previous_people: int
    current_people: int
    capacity: int


def group_observations(observations: list[Observation], locations: list[dict]) -> dict[str, list[Observation]]:
    grouped = {location["id"]: [] for location in locations}
    for observation in observations:
        if observation.location_id not in grouped:
            raise ValueError(f"Unknown location ID: {observation.location_id}")
        grouped[observation.location_id].append(observation)
    if any(not items for items in grouped.values()):
        raise ValueError("Observations are required for every configured location")
    reference = None
    for location_id, items in grouped.items():
        items.sort(key=lambda item: item.timestamp)
        times = [item.timestamp.astimezone(timezone.utc) for item in items]
        if any(b - a != timedelta(minutes=INTERVAL_MINUTES) for a, b in zip(times, times[1:])):
            raise ValueError(f"Observations for {location_id} must be unique and five minutes apart")
        if reference is None:
            reference = times
        elif times != reference:
            raise ValueError("All locations must have observations at the same timestamps")
    return grouped


def feature_names(locations: list[dict]) -> list[str]:
    return [*FEATURES, *(f"location:{item['id']}" for item in locations)]


def make_features(
    history: list[Observation],
    location: dict,
    locations: list[dict],
    config: dict,
    schedule: dict,
    horizon: int,
) -> tuple[float, ...]:
    if horizon not in HORIZONS:
        raise ValueError(f"Unsupported horizon: {horizon}")
    if len(history) < HISTORY_STEPS + 1:
        raise ValueError("At least 60 minutes of five-minute history are required")
    history = history[-(HISTORY_STEPS + 1):]
    now = history[-1]
    if any(item.location_id != location["id"] for item in history):
        raise ValueError("History contains another location")
    if any(
        b.timestamp.astimezone(timezone.utc) - a.timestamp.astimezone(timezone.utc)
        != timedelta(minutes=INTERVAL_MINUTES)
        for a, b in zip(history, history[1:])
    ):
        raise ValueError("History must contain consecutive five-minute observations")
    local_time = now.timestamp.astimezone(ZoneInfo(config["timezone"]))
    hour = local_time.hour + local_time.minute / 60
    weekday = local_time.weekday() + hour / 24
    values = [item.occupancy for item in history]
    events = schedule.get(location["id"], [])
    target_time = now.timestamp.astimezone(timezone.utc) + timedelta(minutes=horizon)
    return (
        values[-1], values[-2], values[-4], values[-7], values[-13],
        values[-1] - values[-2], values[-1] - values[-4], values[-1] - values[-13],
        sum(values[-7:]) / 7,
        math.sin(2 * math.pi * hour / 24), math.cos(2 * math.pi * hour / 24),
        math.sin(2 * math.pi * weekday / 7), math.cos(2 * math.pi * weekday / 7),
        math.log1p(now.capacity) / 10,
        event_signal(events, now.timestamp), event_signal(events, target_time),
        float(location["category"] == "restaurant"),
        *(float(location["id"] == candidate["id"]) for candidate in locations),
    )


def make_examples(observations: list[Observation], locations: list[dict], config: dict) -> tuple[dict[int, list[Example]], list[datetime]]:
    grouped = group_observations(observations, locations)
    locations_by_id = {location["id"]: location for location in locations}
    reference = next(iter(grouped.values()))
    timestamps = [item.timestamp.astimezone(timezone.utc) for item in reference]
    if len(timestamps) < 100:
        raise ValueError("At least 100 synchronized observations per location are required")
    local_zone = ZoneInfo(config["timezone"])
    schedule = expand_schedule(
        config, timestamps[0].astimezone(local_zone).date(),
        (timestamps[-1] + timedelta(minutes=max(HORIZONS))).astimezone(local_zone).date(),
    )
    examples = {horizon: [] for horizon in HORIZONS}
    for location_id, series in grouped.items():
        location = locations_by_id[location_id]
        for horizon in HORIZONS:
            future_steps = horizon // INTERVAL_MINUTES
            for index in range(HISTORY_STEPS, len(series) - future_steps):
                now = series[index]
                target = series[index + future_steps]
                examples[horizon].append(Example(
                    timestamp=now.timestamp.astimezone(timezone.utc),
                    target_timestamp=target.timestamp.astimezone(timezone.utc),
                    location_id=location_id,
                    features=make_features(
                        series[index - HISTORY_STEPS:index + 1], location, locations, config, schedule, horizon,
                    ),
                    target=target.occupancy,
                    target_people=target.people,
                    previous_people=series[index - 1].people,
                    current_people=now.people,
                    capacity=now.capacity,
                ))
    return examples, timestamps


def chronological_split(examples: list[Example], timestamps: list[datetime]) -> tuple[list[Example], list[Example], list[Example]]:
    validation_start = timestamps[int(len(timestamps) * 0.6)]
    test_start = timestamps[int(len(timestamps) * 0.8)]
    training = [item for item in examples if item.target_timestamp < validation_start]
    validation = [
        item for item in examples
        if item.timestamp >= validation_start and item.target_timestamp < test_start
    ]
    testing = [item for item in examples if item.timestamp >= test_start]
    if not training or not validation or not testing:
        raise ValueError("Not enough data for chronological train, validation and test splits")
    return training, validation, testing


def extrapolate(examples: list[Example], horizon: int) -> np.ndarray:
    return np.array([
        predict_crowd(CrowdInput(
            stage_id=item.location_id,
            previous_people=item.previous_people,
            current_people=item.current_people,
            capacity=item.capacity,
            measurement_interval_minutes=INTERVAL_MINUTES,
            horizon_minutes=horizon,
        )).predicted_people / item.capacity
        for item in examples
    ])


def metrics(examples: list[Example], predictions: np.ndarray) -> dict:
    actual = np.asarray([item.target for item in examples], dtype=np.float64)
    if len(predictions) != len(actual) or not np.isfinite(predictions).all():
        raise ValueError("Predictions must be finite and match the evaluation data")
    errors = predictions - actual
    squared_total = float(np.sum((actual - np.mean(actual)) ** 2))
    return {
        "mae": float(np.mean(np.abs(errors))),
        "rmse": float(np.sqrt(np.mean(errors ** 2))),
        "r2": float(1 - np.sum(errors ** 2) / squared_total) if squared_total else None,
        "mae_people": float(np.mean(np.abs(
            predictions * np.asarray([item.capacity for item in examples])
            - np.asarray([item.target_people for item in examples])
        ))),
        "samples": len(examples),
    }


def train_and_save(
    observations: list[Observation], locations: list[dict], config: dict, artifact_dir: Path,
) -> dict:
    import xgboost as xgb

    all_examples, timestamps = make_examples(observations, locations, config)
    artifact_dir.mkdir(parents=True, exist_ok=True)
    report = {
        "format_version": 1,
        "training_sources": sorted({"simulated" if item.simulated else "observed" for item in observations}),
        "feature_names": feature_names(locations),
        "locations": locations,
        "config": config,
        "splits": {
            "validation_start": timestamps[int(len(timestamps) * 0.6)].isoformat(),
            "test_start": timestamps[int(len(timestamps) * 0.8)].isoformat(),
        },
        "horizons": {},
    }
    for horizon in HORIZONS:
        training, validation, testing = chronological_split(all_examples[horizon], timestamps)
        x_train = np.asarray([item.features for item in training], dtype=np.float32)
        y_train = np.asarray([item.target for item in training], dtype=np.float32)
        x_validation = np.asarray([item.features for item in validation], dtype=np.float32)
        x_test = np.asarray([item.features for item in testing], dtype=np.float32)
        coefficients = np.linalg.lstsq(
            np.column_stack((np.ones(len(x_train)), x_train)), y_train, rcond=None,
        )[0]
        booster = xgb.train(
            {"objective": "reg:squarederror", "max_depth": 4, "eta": 0.07,
             "seed": config["seed"], "nthread": 2, "tree_method": "hist"},
            xgb.DMatrix(x_train, label=y_train),
            num_boost_round=160,
        )
        validation_predictions = {
            "extrapolation": extrapolate(validation, horizon),
            "linear": np.clip(np.column_stack((np.ones(len(x_validation)), x_validation)) @ coefficients, 0, 1),
            "xgboost": np.clip(booster.predict(xgb.DMatrix(x_validation)), 0, 1),
        }
        validation_scores = {
            name: metrics(validation, prediction) for name, prediction in validation_predictions.items()
        }
        selected = min(validation_scores, key=lambda name: validation_scores[name]["mae"])
        test_predictions = {
            "extrapolation": extrapolate(testing, horizon),
            "linear": np.clip(np.column_stack((np.ones(len(x_test)), x_test)) @ coefficients, 0, 1),
            "xgboost": np.clip(booster.predict(xgb.DMatrix(x_test)), 0, 1),
        }
        scores = {
            name: {"validation": validation_scores[name], "test": metrics(testing, prediction)}
            for name, prediction in test_predictions.items()
        }
        xgboost_file = f"model_{horizon}_xgboost.json"
        booster.save_model(artifact_dir / xgboost_file)
        model_file = None
        if selected == "linear":
            model_file = f"model_{horizon}_linear.json"
            (artifact_dir / model_file).write_text(
                json.dumps({"coefficients": coefficients.tolist()}, indent=2) + "\n", encoding="utf-8",
            )
        elif selected == "xgboost":
            model_file = xgboost_file
        report["horizons"][str(horizon)] = {
            "selected": selected, "model_file": model_file, "xgboost_file": xgboost_file, "metrics": scores,
            "training_samples": len(training),
        }
    (artifact_dir / "metadata.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + "\n", encoding="utf-8",
    )
    return report
