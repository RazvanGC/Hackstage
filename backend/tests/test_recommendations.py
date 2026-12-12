import unittest

from backend.ml.recommendations import RecommendationModel, Stage, UserProfile


class RecommendationTests(unittest.TestCase):
    def setUp(self):
        self.model = RecommendationModel(
            (
                Stage("rock", "Rock", ("rock",), ("concert",), ("energetic",), 0.9),
                Stage("house", "House", ("house", "electronic"), ("dj",), ("relaxed",), 0.7),
                Stage("techno", "Techno", ("techno", "electronic"), ("dj",), ("energetic",), 0.6),
                Stage("folk", "Folk", ("folk",), ("dance",), ("relaxed",), 0.4),
            )
        )

    def test_different_preferences_produce_different_rankings(self):
        rock = self.model.recommend(UserProfile(genres=(" ROCK ",), activities=("concert",)))
        electronic = self.model.recommend(UserProfile(genres=("electronic",), activities=("dj",)))
        self.assertEqual(rock[0].stage_id, "rock")
        self.assertIn(electronic[0].stage_id, ("house", "techno"))
        self.assertNotEqual(rock[0].stage_id, electronic[0].stage_id)

    def test_positive_feedback_influences_ranking(self):
        results = self.model.recommend(UserProfile(liked_stage_ids=("house",)))
        ids = [result.stage_id for result in results]
        self.assertEqual(ids[0], "house")
        self.assertLess(ids.index("techno"), ids.index("rock"))

    def test_negative_feedback_excludes_stage_and_reduces_related_scores(self):
        original = self.model.recommend(UserProfile(genres=("electronic",)))
        updated = self.model.recommend(
            UserProfile(genres=("electronic",), disliked_stage_ids=("house",))
        )
        original_techno = next(item for item in original if item.stage_id == "techno")
        updated_techno = next(item for item in updated if item.stage_id == "techno")
        self.assertNotIn("house", [item.stage_id for item in updated])
        self.assertLess(updated_techno.score, original_techno.score)

    def test_cold_start_uses_popularity_with_deterministic_ties(self):
        model = RecommendationModel(
            (Stage("b", "B", popularity=0.8), Stage("a", "A", popularity=0.8))
        )
        for profile in (UserProfile(), UserProfile(genres=("unknown",))):
            results = model.recommend(profile)
            self.assertEqual([result.stage_id for result in results], ["a", "b"])
            self.assertTrue(all(result.reason.startswith("Popularity") for result in results))

    def test_limit_and_empty_catalog(self):
        self.assertEqual(self.model.recommend(UserProfile(), limit=0), [])
        self.assertEqual(len(self.model.recommend(UserProfile(), limit=2)), 2)
        self.assertEqual(RecommendationModel(()).recommend(UserProfile()), [])
        for invalid in (-1, 1.5, True):
            with self.subTest(limit=invalid), self.assertRaises(ValueError):
                self.model.recommend(UserProfile(), limit=invalid)

    def test_invalid_feedback_is_not_silently_ignored(self):
        with self.assertRaisesRegex(ValueError, "Unknown feedback"):
            self.model.recommend(UserProfile(liked_stage_ids=("missing",)))
        with self.assertRaisesRegex(ValueError, "both positive and negative"):
            self.model.recommend(
                UserProfile(liked_stage_ids=("rock",), disliked_stage_ids=("rock",))
            )

    def test_invalid_catalog_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            RecommendationModel((Stage("a", "A"), Stage("a", "Other")))
        with self.assertRaisesRegex(ValueError, "popularity"):
            RecommendationModel((Stage("a", "A", popularity=float("nan")),))
        with self.assertRaisesRegex(ValueError, "must not be empty"):
            RecommendationModel((Stage("a", "A", genres=(" ",)),))


if __name__ == "__main__":
    unittest.main()
