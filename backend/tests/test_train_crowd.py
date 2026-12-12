import unittest
from importlib.util import find_spec
from unittest.mock import patch

from backend.ml.train_crowd import (
    LinearCrowdModel,
    select_model,
    simulated_observations,
    split_observations,
    train_model,
    train_xgboost,
)


class LinearCrowdModelTests(unittest.TestCase):
    def test_learns_linear_relationship(self):
        model = train_model([(1, 5), (2, 8), (3, 11)])
        self.assertAlmostEqual(model.slope, 3)
        self.assertAlmostEqual(model.intercept, 2)
        self.assertAlmostEqual(model.predict(98, 100, 1000), 108)

    def test_prediction_respects_capacity(self):
        model = LinearCrowdModel(slope=1, intercept=0)
        self.assertEqual(model.predict(800, 950, 1000), 1000)
        self.assertEqual(model.predict(200, 50, 1000), 0)

    def test_rejects_insufficient_or_constant_training_data(self):
        for examples in ([], [(1, 2)], [(1, 2), (1, 3)]):
            with self.subTest(examples=examples), self.assertRaises(ValueError):
                train_model(examples)

    def test_simulation_is_reproducible(self):
        self.assertEqual(simulated_observations(), simulated_observations())

    def test_chronological_split_rejects_too_little_data(self):
        with self.assertRaises(ValueError):
            split_observations([1.0] * 11)
        training, validation, testing = split_observations(list(range(12)))
        self.assertEqual((len(training), len(validation), len(testing)), (6, 2, 2))
        self.assertLess(training[-1][-1], validation[-1][-1])
        self.assertLess(validation[-1][-1], testing[-1][-1])


class ModelSelectionTests(unittest.TestCase):
    def setUp(self):
        self.training = [(100, 110, 125), (110, 125, 145)]
        self.validation = [(125, 145, 170)]

    def test_selects_xgboost_when_validation_error_is_lower(self):
        linear = LinearCrowdModel(slope=0, intercept=0)
        boosted = LinearCrowdModel(slope=1, intercept=5)
        with (
            patch.dict("sys.modules", {"xgboost": object()}),
            patch("backend.ml.train_crowd.train_linear", return_value=linear),
            patch("backend.ml.train_crowd.train_xgboost", return_value=boosted) as train,
        ):
            selection = select_model(self.training, self.validation, 1000)

        self.assertEqual(selection.name, "xgboost")
        self.assertEqual(selection.xgboost_validation_mae, 0)
        train.assert_called_with(self.training + self.validation)

    def test_selects_linear_when_xgboost_validation_error_is_higher(self):
        linear = LinearCrowdModel(slope=1, intercept=5)
        boosted = LinearCrowdModel(slope=0, intercept=0)
        with (
            patch.dict("sys.modules", {"xgboost": object()}),
            patch("backend.ml.train_crowd.train_linear", return_value=linear) as train,
            patch("backend.ml.train_crowd.train_xgboost", return_value=boosted),
        ):
            selection = select_model(self.training, self.validation, 1000)

        self.assertEqual(selection.name, "linear")
        self.assertEqual(selection.linear_validation_mae, 0)
        train.assert_called_with(self.training + self.validation)

    def test_selects_xgboost_on_equal_validation_error(self):
        model = LinearCrowdModel(slope=1, intercept=5)
        with (
            patch.dict("sys.modules", {"xgboost": object()}),
            patch("backend.ml.train_crowd.train_linear", return_value=model),
            patch("backend.ml.train_crowd.train_xgboost", return_value=model),
        ):
            selection = select_model(self.training, self.validation, 1000)
        self.assertEqual(selection.name, "xgboost")

    def test_missing_xgboost_warns_and_uses_linear_model(self):
        with (
            patch.dict("sys.modules", {"xgboost": None}),
            self.assertWarnsRegex(RuntimeWarning, "XGBoost is not installed"),
        ):
            selection = select_model(self.training, self.validation, 1000)
        self.assertEqual(selection.name, "linear")
        self.assertIsNone(selection.xgboost_validation_mae)

    def test_xgboost_training_errors_are_not_hidden(self):
        with (
            patch.dict("sys.modules", {"xgboost": object()}),
            patch("backend.ml.train_crowd.train_xgboost", side_effect=ValueError("broken")),
            self.assertRaisesRegex(ValueError, "broken"),
        ):
            select_model(self.training, self.validation, 1000)

    @unittest.skipUnless(find_spec("xgboost"), "XGBoost is not installed")
    def test_real_xgboost_can_train_and_predict(self):
        observations = simulated_observations()
        windows = [
            (observations[i - 1], observations[i], observations[i + 1])
            for i in range(1, 100)
        ]
        model = train_xgboost(windows)
        prediction = model.predict(observations[100], observations[101], 1000)
        self.assertGreaterEqual(prediction, 0)
        self.assertLessEqual(prediction, 1000)


if __name__ == "__main__":
    unittest.main()
