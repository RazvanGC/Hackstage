import re
import unittest
from collections import defaultdict
from datetime import timedelta
from pathlib import Path
from statistics import mean

from backend.ml.locations import load_config, load_locations
from backend.ml.simulate_crowd import simulate


ROOT = Path(__file__).resolve().parents[2]


class SimulationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.locations = load_locations()
        cls.config = load_config(locations=cls.locations)
        cls.config["days"] = 2
        cls.observations = simulate(cls.locations, cls.config)

    def test_catalog_matches_the_application_locations(self):
        venues = (ROOT / "src" / "data" / "venues.js").read_text(encoding="utf-8")
        mock = (ROOT / "src" / "data" / "mock.js").read_text(encoding="utf-8")
        food = mock.split("export const FOOD = [", 1)[1].split("];", 1)[0]
        pattern = r"\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)'"
        expected = dict(re.findall(pattern, venues))
        expected.update(re.findall(pattern, food))
        self.assertEqual(len(expected), 14)
        self.assertEqual({item["id"]: item["name"] for item in self.locations}, expected)
        self.assertEqual(set(self.config["capacities_estimated"]), set(expected))
        area_section = mock.split("export const AREAS = [", 1)[1].split("// Food on the Promenada", 1)[0]
        area_blocks = dict(re.findall(r"\{\s*id:\s*'([^']+)',(.*?)forecast:", area_section, re.DOTALL))
        food_blocks = dict(re.findall(r"\{\s*id:\s*'([^']+)',([^\n]+)", food))
        for location in self.locations:
            block = area_blocks[location["id"]] if location["category"] == "venue" else food_blocks[location["id"]]
            fields = (
                {"genre": "genre", "vibe": "vibe", "nowPlaying": "now_playing"}
                if location["category"] == "venue" else {"kind": "kind"}
            )
            for source, target in fields.items():
                self.assertEqual(re.search(rf"{source}:\s*'([^']+)'", block).group(1), location[target])
            for source, target in (("walkMin", "walk_min"), ("x", "x"), ("y", "y")):
                self.assertEqual(int(re.search(rf"\b{source}:\s*(\d+)", block).group(1)), location[target])

    def test_reproducibility_bounds_and_intervals(self):
        self.assertEqual(self.observations, simulate(self.locations, self.config))
        self.assertEqual(len(self.observations), 14 * 2 * 24 * 12)
        by_location = defaultdict(list)
        for item in self.observations:
            by_location[item.location_id].append(item)
            self.assertTrue(item.simulated)
            self.assertLessEqual(item.people, item.capacity)
            self.assertGreaterEqual(item.people, 0)
            self.assertGreaterEqual(item.queue_people, 0)
            self.assertLessEqual(item.queue_people, item.people)
        self.assertEqual(len(by_location), 14)
        for items in by_location.values():
            for previous, current in zip(items, items[1:]):
                self.assertEqual(current.timestamp - previous.timestamp, timedelta(minutes=5))
                self.assertEqual(
                    current.people - previous.people,
                    current.moved_in + current.arrivals - current.moved_out - current.departures,
                )
        different_seed = {**self.config, "seed": self.config["seed"] + 1}
        self.assertNotEqual(self.observations, simulate(self.locations, different_seed))

    def test_movement_is_conserved_between_locations(self):
        by_time = defaultdict(list)
        for item in self.observations:
            by_time[item.timestamp].append(item)
        self.assertTrue(any(sum(item.moved_in for item in items) for items in by_time.values()))
        for items in by_time.values():
            self.assertEqual(sum(item.moved_in for item in items), sum(item.moved_out for item in items))

    def test_evening_patterns_include_restaurant_queues(self):
        def average(location_id, start, end, value):
            return mean(
                value(item) for item in self.observations
                if item.location_id == location_id and start <= item.timestamp.hour < end
            )

        self.assertGreater(
            average("promenada", 22, 23, lambda item: item.occupancy),
            average("promenada", 16, 18, lambda item: item.occupancy),
        )
        self.assertGreater(
            average("arena", 20, 22, lambda item: item.occupancy),
            average("arena", 17, 18, lambda item: item.occupancy),
        )
        self.assertGreater(
            average("arena", 19, 20, lambda item: item.occupancy),
            average("arena", 17, 18, lambda item: item.occupancy),
        )
        self.assertLess(
            average("arena", 23, 24, lambda item: item.occupancy),
            average("arena", 20, 22, lambda item: item.occupancy),
        )
        for location in self.locations:
            if location["category"] == "restaurant":
                location_id = location["id"]
                self.assertGreater(
                    average(location_id, 21, 22, lambda item: item.occupancy),
                    average(location_id, 16, 18, lambda item: item.occupancy),
                )
                self.assertGreater(
                    average(location_id, 21, 22, lambda item: item.queue_people),
                    average(location_id, 16, 18, lambda item: item.queue_people),
                )

    def test_popular_artist_draws_more_crowd(self):
        event = {
            "artist": "Tide Club", "location_id": "arena", "day_offsets": [0],
            "start_time": "20:00", "duration_minutes": 90, "popularity": 0.9,
        }
        config = {**self.config, "days": 1, "noise_fraction": 0, "events": [event]}
        popular = simulate(self.locations, config)
        config["events"] = [{**event, "popularity": 0.2}]
        less_popular = simulate(self.locations, config)
        def crowd_during(items):
            return mean(item.people for item in items if item.location_id == "arena" and item.timestamp.hour == 21)
        self.assertGreater(crowd_during(popular), crowd_during(less_popular))


if __name__ == "__main__":
    unittest.main()
