"""Temporary CSV adapters for crowd observations and forecasts."""

from __future__ import annotations

import csv
import json
import math
from datetime import datetime
from pathlib import Path

from backend.ml.observations import Observation


OBSERVATION_FIELDS = (
    "timestamp", "location_id", "people", "capacity", "simulated", "queue_people",
    "moved_in", "moved_out", "arrivals", "departures",
)


def write_observations(path: Path, observations: list[Observation]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=OBSERVATION_FIELDS)
        writer.writeheader()
        for item in observations:
            writer.writerow({
                **item.__dict__,
                "timestamp": item.timestamp.isoformat(),
                "simulated": str(item.simulated).lower(),
            })


def read_observations(path: Path) -> list[Observation]:
    observations = []
    seen = set()
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        required = {"timestamp", "location_id", "people", "capacity", "simulated"}
        if not reader.fieldnames or not required.issubset(reader.fieldnames):
            raise ValueError(f"Observation CSV requires columns: {', '.join(sorted(required))}")
        for line, row in enumerate(reader, start=2):
            try:
                simulated = row["simulated"].strip().lower()
                if simulated not in ("true", "false"):
                    raise ValueError("simulated must be true or false")
                timestamp = row["timestamp"].strip()
                if timestamp.endswith("Z"):
                    timestamp = timestamp[:-1] + "+00:00"
                item = Observation(
                    timestamp=datetime.fromisoformat(timestamp),
                    location_id=row["location_id"],
                    people=int(row["people"]),
                    capacity=int(row["capacity"]),
                    simulated=simulated == "true",
                    queue_people=int(row["queue_people"]) if row.get("queue_people") else None,
                    moved_in=int(row.get("moved_in") or 0),
                    moved_out=int(row.get("moved_out") or 0),
                    arrivals=int(row.get("arrivals") or 0),
                    departures=int(row.get("departures") or 0),
                )
            except (TypeError, ValueError, KeyError) as error:
                raise ValueError(f"Invalid observation at line {line}: {error}") from error
            key = (item.location_id, item.timestamp)
            if key in seen:
                raise ValueError(f"Duplicate observation at line {line}: {key}")
            seen.add(key)
            observations.append(item)
    if not observations:
        raise ValueError("Observation CSV is empty")
    return sorted(observations, key=lambda item: (item.timestamp, item.location_id))


def write_forecasts(path: Path, rows: list[dict]) -> None:
    if not rows:
        raise ValueError("No forecasts to write")
    fields = (
        "location_id", "name", "category", "observed_at", "capacity", "current_people",
        "crowd", "forecast_30", "forecast_60", "predicted_people_30",
        "predicted_people_60", "model_30", "model_60", "observation_source", "training_sources",
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=fields)
        writer.writeheader()
        for row in rows:
            writer.writerow({
                **{field: row[field] for field in fields if field not in ("crowd", "forecast_30", "forecast_60", "training_sources")},
                "crowd": json.dumps(row["crowd"], allow_nan=False),
                "forecast_30": row["forecast"][30],
                "forecast_60": row["forecast"][60],
                "training_sources": ",".join(row["training_sources"]),
            })


def read_forecast_contracts(path: Path) -> list[dict]:
    """Reconstruct the frontend's crowd/forecast fields from the CSV output."""
    contracts = []
    seen = set()
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        required = {"location_id", "crowd", "forecast_30", "forecast_60"}
        if not reader.fieldnames or not required.issubset(reader.fieldnames):
            raise ValueError(f"Forecast CSV requires columns: {', '.join(sorted(required))}")
        for line, row in enumerate(reader, start=2):
            try:
                location_id = row["location_id"].strip()
                crowd = json.loads(row["crowd"])
                forecast = {30: float(row["forecast_30"]), 60: float(row["forecast_60"])}
                if not location_id or location_id in seen:
                    raise ValueError("Location IDs must be non-empty and unique")
                if not isinstance(crowd, list) or not crowd:
                    raise ValueError("crowd must be a non-empty history array")
                if any(
                    isinstance(value, bool) or not isinstance(value, (int, float))
                    or not math.isfinite(value) or not 0 <= value <= 1
                    for value in [*crowd, *forecast.values()]
                ):
                    raise ValueError("Occupancy values must be finite fractions between zero and one")
            except (TypeError, ValueError, KeyError) as error:
                raise ValueError(f"Invalid forecast at line {line}: {error}") from error
            seen.add(location_id)
            contracts.append({"id": location_id, "crowd": crowd, "forecast": forecast})
    if not contracts:
        raise ValueError("Forecast CSV is empty")
    return contracts
