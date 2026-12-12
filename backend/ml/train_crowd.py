"""Select and evaluate crowd models on simulated 15-minute observations."""

from __future__ import annotations

import warnings
from dataclasses import dataclass
from math import sin
from random import Random
from typing import TYPE_CHECKING, Protocol

if TYPE_CHECKING:
    from xgboost import Booster


Window = tuple[float, float, float]


class CrowdModel(Protocol):
    def predict(self, previous: float, current: float, capacity: int) -> float: ...


@dataclass(frozen=True)
class LinearCrowdModel:
    slope: float
    intercept: float

    def predict(self, previous: float, current: float, capacity: int) -> float:
        recent_change = current - previous
        prediction = current + self.intercept + self.slope * recent_change
        return max(0.0, min(float(capacity), prediction))


@dataclass
class XGBoostCrowdModel:
    booster: Booster

    def predict(self, previous: float, current: float, capacity: int) -> float:
        import numpy as np
        import xgboost as xgb

        features = np.array([[current, current - previous]], dtype=np.float32)
        change = float(self.booster.predict(xgb.DMatrix(features))[0])
        return max(0.0, min(float(capacity), current + change))


@dataclass
class ModelSelection:
    model: CrowdModel
    name: str
    linear_validation_mae: float
    xgboost_validation_mae: float | None


def train_model(examples: list[tuple[float, float]]) -> LinearCrowdModel:
    """Learn the next change in crowd size from the previous change."""
    if len(examples) < 2:
        raise ValueError("At least two training examples are required.")

    mean_x = sum(x for x, _ in examples) / len(examples)
    mean_y = sum(y for _, y in examples) / len(examples)
    variance = sum((x - mean_x) ** 2 for x, _ in examples)
    if variance == 0:
        raise ValueError("Training examples must have varying recent changes.")

    covariance = sum((x - mean_x) * (y - mean_y) for x, y in examples)
    slope = covariance / variance
    return LinearCrowdModel(slope=slope, intercept=mean_y - slope * mean_x)


def train_linear(windows: list[Window]) -> LinearCrowdModel:
    return train_model(
        [(current - previous, actual - current) for previous, current, actual in windows]
    )


def train_xgboost(windows: list[Window]) -> XGBoostCrowdModel:
    import numpy as np
    import xgboost as xgb

    features = np.array(
        [[current, current - previous] for previous, current, _ in windows],
        dtype=np.float32,
    )
    targets = np.array([actual - current for _, current, actual in windows], dtype=np.float32)
    training = xgb.DMatrix(features, label=targets)
    booster = xgb.train(
        {
            "objective": "reg:squarederror",
            "max_depth": 3,
            "eta": 0.05,
            "seed": 42,
            "nthread": 1,
        },
        training,
        num_boost_round=100,
    )
    return XGBoostCrowdModel(booster)


def mean_absolute_error(model: CrowdModel, windows: list[Window], capacity: int) -> float:
    if not windows:
        raise ValueError("Evaluation data must not be empty.")
    return sum(
        abs(actual - model.predict(previous, current, capacity))
        for previous, current, actual in windows
    ) / len(windows)


def select_model(training: list[Window], validation: list[Window], capacity: int) -> ModelSelection:
    """Choose using validation only, then retrain on training and validation."""
    linear = train_linear(training)
    linear_mae = mean_absolute_error(linear, validation, capacity)
    try:
        import xgboost  # noqa: F401
    except ModuleNotFoundError as error:
        if error.name != "xgboost":
            raise
        warnings.warn(
            "XGBoost is not installed; using linear regression. "
            "Install the dependencies in backend/requirements.txt to compare both models.",
            RuntimeWarning,
            stacklevel=2,
        )
        return ModelSelection(train_linear(training + validation), "linear", linear_mae, None)

    xgboost_model = train_xgboost(training)
    xgboost_mae = mean_absolute_error(xgboost_model, validation, capacity)
    if xgboost_mae <= linear_mae:
        return ModelSelection(
            train_xgboost(training + validation), "xgboost", linear_mae, xgboost_mae
        )
    return ModelSelection(train_linear(training + validation), "linear", linear_mae, xgboost_mae)


def simulated_observations(capacity: int = 1000) -> list[float]:
    random = Random(42)
    observations = [300.0]
    for i in range(300):
        change = 15 * sin(i / 15) + random.randint(-10, 10)
        observations.append(max(0.0, min(float(capacity), observations[-1] + change)))
    return observations


def split_observations(
    observations: list[float],
) -> tuple[list[Window], list[Window], list[Window]]:
    windows = [
        (observations[i - 1], observations[i], observations[i + 1])
        for i in range(1, len(observations) - 1)
    ]
    if len(windows) < 10:
        raise ValueError("At least 12 observations are required for the train/validation/test split.")
    train_end = int(len(windows) * 0.6)
    validation_end = int(len(windows) * 0.8)
    return windows[:train_end], windows[train_end:validation_end], windows[validation_end:]


def main() -> None:
    capacity = 1000
    observations = simulated_observations(capacity)
    training, validation, testing = split_observations(observations)
    selection = select_model(training, validation, capacity)

    baseline_errors = []
    for previous, current, actual in testing:
        baseline = max(0.0, min(float(capacity), current + current - previous))
        baseline_errors.append(abs(actual - baseline))

    print("Date simulate, interval de 15 minute")
    print(f"Validare - regresie liniară: {selection.linear_validation_mae:.1f} persoane")
    if selection.xgboost_validation_mae is not None:
        print(f"Validare - XGBoost: {selection.xgboost_validation_mae:.1f} persoane")
    print(f"Model ales: {selection.name}")
    print(f"Test - model: {mean_absolute_error(selection.model, testing, capacity):.1f} persoane")
    print(f"Test - regulă: {sum(baseline_errors) / len(baseline_errors):.1f} persoane")
    prediction = selection.model.predict(observations[-2], observations[-1], capacity)
    print(f"Exemplu de predicție peste 15 minute: {prediction:.0f} persoane")


if __name__ == "__main__":
    main()
