import csv
import unittest
from datetime import datetime
from pathlib import Path

from backend.ml.crowd_prediction import CrowdInput, predict_crowd


class CrowdPredictionTests(unittest.TestCase):
    def test_prediction_with_mock_observations(self):
        mock_file = Path(__file__).resolve().parents[1] / "data" / "crowd_mock.csv"
        with mock_file.open(encoding="utf-8", newline="") as file:
            observations = list(csv.DictReader(file))

        previous, current, actual = observations[:3]
        interval = datetime.fromisoformat(current["timestamp"]) - datetime.fromisoformat(
            previous["timestamp"]
        )
        horizon = datetime.fromisoformat(actual["timestamp"]) - datetime.fromisoformat(
            current["timestamp"]
        )
        result = predict_crowd(
            CrowdInput(
                stage_id=current["stage_id"],
                previous_people=int(previous["people"]),
                current_people=int(current["people"]),
                capacity=int(current["capacity"]),
                measurement_interval_minutes=int(interval.total_seconds() / 60),
                horizon_minutes=int(horizon.total_seconds() / 60),
            )
        )

        self.assertEqual(result.stage_id, "main")
        self.assertEqual(result.horizon_minutes, 15)
        self.assertEqual(result.predicted_people, 300)
        self.assertEqual(int(actual["people"]) - result.predicted_people, 20)

    def test_prediction_stays_within_capacity(self):
        crowded = CrowdInput("main", 800, 950, 1000, 15, 15)
        emptying = CrowdInput("main", 200, 50, 1000, 15, 15)
        self.assertEqual(predict_crowd(crowded).predicted_people, 1000)
        self.assertEqual(predict_crowd(emptying).predicted_people, 0)

    def test_rejects_invalid_interval(self):
        with self.assertRaises(ValueError):
            predict_crowd(CrowdInput("main", 200, 250, 1000, 0, 15))


if __name__ == "__main__":
    unittest.main()
