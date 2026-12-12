"""Crowd prediction logic for Nibiru Heatmap."""

from dataclasses import dataclass


@dataclass
class CrowdInput:
    stage_id: str
    previous_people: int
    current_people: int
    capacity: int
    measurement_interval_minutes: int
    horizon_minutes: int


@dataclass
class CrowdPrediction:
    stage_id: str
    predicted_people: int
    horizon_minutes: int


def predict_crowd(data: CrowdInput) -> CrowdPrediction:
    """Extrapolate the recent change in crowd size at a constant rate."""
    if not data.stage_id.strip():
        raise ValueError("stage_id must not be empty")
    if data.capacity <= 0:
        raise ValueError("capacity must be positive")
    if not 0 <= data.previous_people <= data.capacity:
        raise ValueError("previous_people must be between zero and capacity")
    if not 0 <= data.current_people <= data.capacity:
        raise ValueError("current_people must be between zero and capacity")
    if data.measurement_interval_minutes <= 0 or data.horizon_minutes <= 0:
        raise ValueError("measurement interval and prediction horizon must be positive")

    change = data.current_people - data.previous_people
    predicted = round(
        data.current_people
        + change * data.horizon_minutes / data.measurement_interval_minutes
    )
    return CrowdPrediction(
        stage_id=data.stage_id,
        predicted_people=max(0, min(data.capacity, predicted)),
        horizon_minutes=data.horizon_minutes,
    )
