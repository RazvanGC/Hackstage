import unittest

from fastapi.testclient import TestClient

from backend.api import app, occupancy_level


class DemoApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client_context = TestClient(app)
        cls.client = cls.client_context.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client_context.__exit__(None, None, None)

    def test_crowd_response_contains_simulated_bounded_forecasts(self):
        response = self.client.get("/demo/crowd", params={"scenario": "balanced", "horizon_minutes": 15})
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        self.assertIs(payload["simulated"], True)
        self.assertEqual(payload["scenario"], "balanced")
        self.assertIn(payload["model"], ("linear", "xgboost"))
        self.assertEqual(
            {stage["stage_id"] for stage in payload["stages"]},
            {"main", "beach", "promenada", "planet"},
        )
        for stage in payload["stages"]:
            self.assertEqual(stage["horizon_minutes"], 15)
            self.assertEqual(stage["observed_at"], "2027-07-01T18:15:00Z")
            self.assertLessEqual(stage["current_people"], stage["capacity"])
            self.assertGreaterEqual(stage["predicted_people"], 0)
            self.assertLessEqual(stage["predicted_people"], stage["capacity"])
            self.assertAlmostEqual(stage["current_occupancy"], stage["current_people"] / stage["capacity"])
            self.assertAlmostEqual(stage["predicted_occupancy"], stage["predicted_people"] / stage["capacity"])
            self.assertEqual(stage["current_level"], occupancy_level(stage["current_occupancy"]))
            self.assertEqual(stage["predicted_level"], occupancy_level(stage["predicted_occupancy"]))

    def test_occupancy_color_thresholds(self):
        self.assertEqual(occupancy_level(0.499), "low")
        self.assertEqual(occupancy_level(0.5), "medium")
        self.assertEqual(occupancy_level(0.749), "medium")
        self.assertEqual(occupancy_level(0.75), "high")

    def test_recommendations_are_personalized_and_report_simulation(self):
        rock = self.client.post("/demo/recommendations", json={"genres": ["rock"]})
        electronic = self.client.post("/demo/recommendations", json={"genres": ["electronic"]})
        self.assertEqual(rock.status_code, 200)
        self.assertEqual(electronic.status_code, 200)
        self.assertIs(rock.json()["simulated"], True)
        self.assertEqual(rock.json()["recommendations"][0]["stage_id"], "main")
        self.assertNotEqual(
            rock.json()["recommendations"][0]["stage_id"],
            electronic.json()["recommendations"][0]["stage_id"],
        )
        concert = self.client.post("/demo/recommendations", json={"activities": ["concert"]})
        dj = self.client.post("/demo/recommendations", json={"activities": ["dj set"]})
        self.assertEqual(concert.json()["recommendations"][0]["stage_id"], "main")
        self.assertIn(dj.json()["recommendations"][0]["stage_id"], ("beach", "planet"))

    def test_crowd_weighting_changes_ranking_and_uses_exact_formula(self):
        profile = {"genres": ["electronic"], "avoid_crowded": True, "limit": 4}
        balanced = self.client.post(
            "/demo/recommendations", json={**profile, "scenario": "balanced"}
        ).json()
        quiet = self.client.post(
            "/demo/recommendations", json={**profile, "scenario": "quiet"}
        ).json()
        self.assertNotEqual(
            balanced["recommendations"][0]["stage_id"],
            quiet["recommendations"][0]["stage_id"],
        )
        forecasts = {
            stage["stage_id"]: stage
            for stage in self.client.get("/demo/crowd", params={"scenario": "balanced"}).json()["stages"]
        }
        for item in balanced["recommendations"]:
            normalized = (item["preference_similarity"] + 1) / 2
            expected = 0.65 * normalized + 0.35 * item["crowd_availability"]
            self.assertAlmostEqual(item["score"], expected)
            self.assertAlmostEqual(
                item["crowd_availability"], 1 - forecasts[item["stage_id"]]["predicted_occupancy"]
            )
        scores = [item["score"] for item in balanced["recommendations"]]
        self.assertEqual(scores, sorted(scores, reverse=True))

    def test_disabled_crowd_weight_preserves_preference_ranking(self):
        profile = {"genres": ["electronic"], "limit": 4}
        balanced = self.client.post(
            "/demo/recommendations", json={**profile, "scenario": "balanced"}
        ).json()["recommendations"]
        quiet = self.client.post(
            "/demo/recommendations", json={**profile, "scenario": "quiet"}
        ).json()["recommendations"]
        self.assertEqual([item["stage_id"] for item in balanced], [item["stage_id"] for item in quiet])
        for item in balanced:
            self.assertAlmostEqual(item["score"], item["preference_similarity"])

    def test_unsafe_and_closed_stages_are_never_recommended(self):
        for avoid in (False, True):
            response = self.client.post(
                "/demo/recommendations",
                json={"genres": ["rock"], "scenario": "crowded", "avoid_crowded": avoid},
            )
            ids = {item["stage_id"] for item in response.json()["recommendations"]}
            self.assertEqual(ids, {"beach", "planet"})

    def test_cold_start_uses_zero_similarity_for_crowd_weighting(self):
        response = self.client.post(
            "/demo/recommendations", json={"avoid_crowded": True, "limit": 4}
        )
        for item in response.json()["recommendations"]:
            self.assertEqual(item["score_basis"], "popularity")
            self.assertIsNone(item["preference_similarity"])
            self.assertAlmostEqual(item["score"], 0.35 * item["crowd_availability"])

    def test_dislikes_are_excluded_and_bad_input_is_rejected(self):
        response = self.client.post(
            "/demo/recommendations",
            json={"genres": ["electronic"], "disliked_stage_ids": ["beach"]},
        )
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("beach", [item["stage_id"] for item in response.json()["recommendations"]])
        for payload in (
            {"liked_stage_ids": ["missing"]},
            {"genres": [" "]},
            {"limit": 0},
            {"unexpected": True},
            {"scenario": "missing"},
            {"horizon_minutes": 30},
        ):
            with self.subTest(payload=payload):
                self.assertEqual(self.client.post("/demo/recommendations", json=payload).status_code, 422)
        self.assertEqual(self.client.get("/demo/crowd", params={"scenario": "missing"}).status_code, 422)
        self.assertEqual(self.client.get("/demo/crowd", params={"horizon_minutes": 30}).status_code, 422)


if __name__ == "__main__":
    unittest.main()
