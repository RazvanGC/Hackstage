"""Canonical application location metadata and simulation configuration."""

from __future__ import annotations

import json
from datetime import date, time
from pathlib import Path
from zoneinfo import ZoneInfo

DATA_DIR = Path(__file__).resolve().parents[1] / "data"


def load_locations(path: Path = DATA_DIR / "locations.json") -> list[dict]:
    with path.open(encoding="utf-8") as file:
        locations = json.load(file)
    if not isinstance(locations, list) or not locations:
        raise ValueError("Location catalog must be a non-empty list")
    ids = set()
    for location in locations:
        location_id = location["id"]
        if not isinstance(location_id, str) or not location_id.strip() or location_id in ids:
            raise ValueError(f"Invalid or duplicate location ID: {location_id!r}")
        if not location["name"] or location["category"] not in ("venue", "restaurant"):
            raise ValueError(f"Invalid location metadata: {location_id}")
        ids.add(location_id)
    return locations


def load_config(path: Path = DATA_DIR / "simulation_config.json", locations: list[dict] | None = None) -> dict:
    with path.open(encoding="utf-8") as file:
        config = json.load(file)
    validate_config(config, locations if locations is not None else load_locations())
    return config


def validate_config(config: dict, locations: list[dict]) -> None:
    ids = {location["id"] for location in locations}
    capacities = config["capacities_estimated"]
    if set(capacities) != ids or any(
        isinstance(value, bool) or not isinstance(value, int) or value <= 0
        for value in capacities.values()
    ):
        raise ValueError("Provide one positive estimated capacity for every location")
    date.fromisoformat(config["start_date"])
    ZoneInfo(config["timezone"])
    if not isinstance(config["days"], int) or isinstance(config["days"], bool) or config["days"] < 1:
        raise ValueError("days must be a positive integer")
    if not isinstance(config["seed"], int) or isinstance(config["seed"], bool):
        raise ValueError("seed must be an integer")
    for key in ("response_rate", "noise_fraction", "movement_fraction"):
        if not 0 <= config[key] <= 1:
            raise ValueError(f"{key} must be between zero and one")
    for event in config["events"]:
        if event["location_id"] not in ids or not event["artist"]:
            raise ValueError("Scheduled events must have a known location and artist")
        time.fromisoformat(event["start_time"])
        if event["duration_minutes"] <= 0 or not 0 <= event["popularity"] <= 1:
            raise ValueError("Invalid event duration or estimated popularity")
        if "day_offsets" in event and any(
            not isinstance(day, int) or isinstance(day, bool) or day < 0
            for day in event["day_offsets"]
        ):
            raise ValueError("Event day offsets must be non-negative integers")
