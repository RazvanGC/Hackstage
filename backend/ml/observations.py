"""Source-independent crowd observation used by simulation and forecasting."""

from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class Observation:
    timestamp: datetime
    location_id: str
    people: int
    capacity: int
    simulated: bool
    queue_people: int | None = None
    moved_in: int = 0
    moved_out: int = 0
    arrivals: int = 0
    departures: int = 0

    def __post_init__(self) -> None:
        if self.timestamp.tzinfo is None or self.timestamp.utcoffset() is None:
            raise ValueError("Observation timestamps must include a timezone")
        if not isinstance(self.location_id, str) or not self.location_id.strip():
            raise ValueError("A location ID is required")
        counts = (self.people, self.capacity, self.moved_in, self.moved_out, self.arrivals, self.departures)
        if any(isinstance(value, bool) or not isinstance(value, int) for value in counts):
            raise ValueError("People, capacity and movement counts must be integers")
        if self.queue_people is not None and (
            isinstance(self.queue_people, bool) or not isinstance(self.queue_people, int)
        ):
            raise ValueError("Queue count must be an integer")
        if not isinstance(self.simulated, bool):
            raise ValueError("The observation source must be marked simulated or observed")
        if self.capacity <= 0:
            raise ValueError("A positive capacity is required")
        if not 0 <= self.people <= self.capacity or (
            self.queue_people is not None and not 0 <= self.queue_people <= self.people
        ):
            raise ValueError("Crowd and queue counts must be within capacity")
        if any(value < 0 for value in (self.moved_in, self.moved_out, self.arrivals, self.departures)):
            raise ValueError("Movement counts must not be negative")

    @property
    def occupancy(self) -> float:
        return self.people / self.capacity
