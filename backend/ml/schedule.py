"""Known scheduled events and their illustrative demand profile."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from math import pi, sin
from zoneinfo import ZoneInfo


@dataclass(frozen=True)
class Event:
    location_id: str
    artist: str
    start: datetime
    duration_minutes: int
    popularity: float


def expand_schedule(config: dict, first_day: date, last_day: date) -> dict[str, list[Event]]:
    timezone = ZoneInfo(config["timezone"])
    origin = date.fromisoformat(config["start_date"])
    result: dict[str, list[Event]] = {}
    day = first_day - timedelta(days=1)
    while day <= last_day + timedelta(days=1):
        offset = (day - origin).days
        for entry in config["events"]:
            if offset < 0 or ("day_offsets" in entry and offset not in entry["day_offsets"]):
                continue
            event = Event(
                location_id=entry["location_id"],
                artist=entry["artist"],
                start=datetime.combine(day, time.fromisoformat(entry["start_time"]), tzinfo=timezone),
                duration_minutes=entry["duration_minutes"],
                popularity=entry["popularity"],
            )
            result.setdefault(event.location_id, []).append(event)
        day += timedelta(days=1)
    return result


def event_signal(events: list[Event], timestamp: datetime) -> float:
    values = []
    for event in events:
        minutes = (timestamp - event.start).total_seconds() / 60
        if -75 <= minutes < 0:
            intensity = 0.6 * (minutes + 75) / 75
        elif 0 <= minutes <= event.duration_minutes:
            intensity = 0.6 + 0.4 * sin(pi * minutes / event.duration_minutes)
        elif event.duration_minutes < minutes <= event.duration_minutes + 60:
            intensity = 0.6 * (1 - (minutes - event.duration_minutes) / 60)
        else:
            continue
        values.append(event.popularity * intensity)
    return min(1.0, sum(values))
