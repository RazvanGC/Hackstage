"""Generate reproducible, explicitly simulated five-minute crowd observations."""

from __future__ import annotations

import argparse
from datetime import date, datetime, time, timedelta, timezone
from math import exp
from pathlib import Path
from random import Random
from zoneinfo import ZoneInfo

from backend.ml.csv_io import write_observations
from backend.ml.locations import DATA_DIR, load_config, load_locations, validate_config
from backend.ml.observations import Observation
from backend.ml.schedule import event_signal, expand_schedule


def _peak(hour: float, center: float, width: float) -> float:
    distance = min(abs(hour - center), 24 - abs(hour - center))
    return exp(-0.5 * (distance / width) ** 2)


def _demand(location: dict, hour: float, event: float) -> float:
    afternoon = _peak(hour, 19, 3.8)
    late = _peak(hour, 23.2, 2.4)
    if location["category"] == "restaurant":
        return 0.03 + 0.10 * afternoon + 0.56 * _peak(hour, 21, 1.15)
    location_id = location["id"]
    if location_id == "promenada":
        return 0.04 + 0.13 * afternoon + 0.33 * late + 0.38 * event
    if location_id in ("beraria", "arena", "thefool"):
        return 0.03 + 0.12 * afternoon + 0.08 * late + 0.58 * event
    if location_id == "hype":
        return 0.02 + 0.47 * _peak(hour, 16, 3)
    return 0.04 + 0.38 * afternoon + 0.06 * late


def _allocate(amounts: dict[str, int], total: int) -> dict[str, int]:
    available = sum(amounts.values())
    if not available or not total:
        return {key: 0 for key in amounts}
    shares = {key: total * value / available for key, value in amounts.items()}
    result = {key: int(value) for key, value in shares.items()}
    for key in sorted(shares, key=lambda item: (-(shares[item] - result[item]), item))[:total - sum(result.values())]:
        result[key] += 1
    return result


def simulate(locations: list[dict], config: dict) -> list[Observation]:
    validate_config(config, locations)
    random = Random(config["seed"])
    local_zone = ZoneInfo(config["timezone"])
    start = datetime.combine(date.fromisoformat(config["start_date"]), time(), tzinfo=local_zone)
    end = start + timedelta(days=config["days"])
    schedule = expand_schedule(config, start.date(), end.date())
    current = {location["id"]: 0 for location in locations}
    observations = []
    daily_factor = {}
    current_time = start.astimezone(timezone.utc)
    end_time = end.astimezone(timezone.utc)
    while current_time < end_time:
        local_time = current_time.astimezone(local_zone)
        if local_time.date() not in daily_factor:
            daily_factor[local_time.date()] = random.uniform(0.85, 1.15)
        hour = local_time.hour + local_time.minute / 60
        changes = {}
        for location in locations:
            location_id = location["id"]
            capacity = config["capacities_estimated"][location_id]
            event = event_signal(schedule.get(location_id, []), current_time)
            target = capacity * min(0.97, _demand(location, hour, event) * daily_factor[local_time.date()])
            noise = random.gauss(0, config["noise_fraction"] * capacity)
            next_people = round(current[location_id] + config["response_rate"] * (target - current[location_id]) + noise)
            changes[location_id] = max(0, min(capacity, next_people)) - current[location_id]
        increases = {key: max(value, 0) for key, value in changes.items()}
        decreases = {key: max(-value, 0) for key, value in changes.items()}
        transfers = round(min(sum(increases.values()), sum(decreases.values())) * config["movement_fraction"])
        moved_in = _allocate(increases, transfers)
        moved_out = _allocate(decreases, transfers)
        for location in locations:
            location_id = location["id"]
            current[location_id] += changes[location_id]
            queue = 0
            if location["category"] == "restaurant":
                queue_fraction = min(0.8, max(0, 0.05 + 0.35 * _peak(hour, 21, 1.1) + random.gauss(0, 0.02)))
                queue = round(current[location_id] * queue_fraction)
            observations.append(Observation(
                timestamp=local_time,
                location_id=location_id,
                people=current[location_id],
                capacity=config["capacities_estimated"][location_id],
                simulated=True,
                queue_people=queue,
                moved_in=moved_in[location_id],
                moved_out=moved_out[location_id],
                arrivals=increases[location_id] - moved_in[location_id],
                departures=decreases[location_id] - moved_out[location_id],
            ))
        current_time += timedelta(minutes=5)
    return observations


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=DATA_DIR / "simulation_config.json")
    parser.add_argument("--output", type=Path, default=DATA_DIR / "generated" / "observations.csv")
    args = parser.parse_args()
    locations = load_locations()
    config = load_config(args.config, locations)
    observations = simulate(locations, config)
    write_observations(args.output, observations)
    print(f"Generated {len(observations)} simulated observations for {len(locations)} locations: {args.output}")


if __name__ == "__main__":
    main()
