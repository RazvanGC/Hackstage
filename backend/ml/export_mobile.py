"""Export trained XGBoost trees and simulated observations for Expo."""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
from zoneinfo import ZoneInfo

from backend.ml.csv_io import read_observations
from backend.ml.forecast_job import load_saved_models
from backend.ml.forecast_models import HISTORY_STEPS, HORIZONS, group_observations
from backend.ml.locations import DATA_DIR, load_locations
from backend.ml.train_forecasting import ARTIFACT_DIR

MOBILE_DIR = DATA_DIR.parent.parent / "src" / "ml" / "generated"


def export_xgboost(path: Path, expected_features: int) -> dict:
    with path.open(encoding="utf-8") as file:
        source = json.load(file)
    learner = source["learner"]
    params = learner["learner_model_param"]
    booster = learner["gradient_booster"]
    if (
        learner["objective"]["name"] != "reg:squarederror"
        or booster["name"] != "gbtree"
        or int(params["num_feature"]) != expected_features
        or int(params["num_target"]) != 1
        or int(params["num_class"]) != 0
    ):
        raise ValueError(f"Unsupported XGBoost objective or model structure: {path}")
    model = booster["model"]
    if int(model["gbtree_model_param"]["num_parallel_tree"]) != 1 or any(model["tree_info"]):
        raise ValueError(f"Unsupported XGBoost tree groups: {path}")
    base_score = json.loads(params["base_score"])
    if isinstance(base_score, list):
        if len(base_score) != 1:
            raise ValueError(f"Unsupported XGBoost base score: {path}")
        base_score = base_score[0]
    if not isinstance(base_score, (int, float)) or not math.isfinite(base_score):
        raise ValueError(f"Invalid XGBoost base score: {path}")
    trees = []
    for tree in model["trees"]:
        if any(tree["split_type"]) or tree["categories"] or int(tree["tree_param"]["size_leaf_vector"]) != 1:
            raise ValueError(f"Categorical or vector-valued trees are not supported: {path}")
        trees.append({
            "left": tree["left_children"],
            "right": tree["right_children"],
            "feature": tree["split_indices"],
            "value": tree["split_conditions"],
            "default_left": tree["default_left"],
        })
    if len(trees) != int(model["gbtree_model_param"]["num_trees"]):
        raise ValueError(f"Invalid XGBoost tree count: {path}")
    return {"base_score": base_score, "trees": trees}


def export_snapshots(observations: list, locations: list[dict], config: dict) -> dict:
    grouped = group_observations(observations, locations)
    reference = next(iter(grouped.values()))
    zone = ZoneInfo(config["timezone"])
    last_day = reference[-1].timestamp.astimezone(zone).date()
    snapshots = {}
    for name, hour in (("quiet", 12), ("balanced", 19), ("crowded", 22)):
        candidates = [
            index for index, item in enumerate(reference)
            if item.timestamp.astimezone(zone).date() == last_day
            and item.timestamp.astimezone(zone).hour == hour
            and item.timestamp.astimezone(zone).minute == 0
            and index >= HISTORY_STEPS
        ]
        if not candidates:
            raise ValueError(f"Missing simulated snapshot for {name} at {hour:02}:00")
        index = candidates[-1]
        data = {}
        for location in locations:
            history = grouped[location["id"]][index - HISTORY_STEPS:index + 1]
            if any(not item.simulated for item in history):
                raise ValueError("Bundled demo snapshots must contain only simulated observations")
            if any(item.capacity != history[-1].capacity for item in history):
                raise ValueError("Bundled demo snapshots require constant capacity during each window")
            data[location["id"]] = {
                "capacity": history[-1].capacity,
                "people": [item.people for item in history],
            }
        snapshots[name] = {
            "observed_at": reference[index].timestamp.isoformat(),
            "simulated": True,
            "locations": data,
        }
    return snapshots


def export_mobile(artifact_dir: Path, input_path: Path, output_dir: Path, models_only: bool = False) -> None:
    locations = load_locations()
    metadata, _ = load_saved_models(artifact_dir, locations)
    bundle = {
        "format_version": 1,
        "feature_names": metadata["feature_names"],
        "locations": locations,
        "config": metadata["config"],
        "training_sources": metadata["training_sources"],
        "interval_minutes": metadata.get("interval_minutes", 5),
        "horizons": {},
    }
    for horizon in HORIZONS:
        details = metadata["horizons"][str(horizon)]
        xgboost_file = details.get("xgboost_file")
        if not isinstance(xgboost_file, str) or Path(xgboost_file).name != xgboost_file:
            raise ValueError("XGBoost candidate artifact missing; retrain the forecasting models")
        result = {
            "selected": details["selected"],
            "xgboost": export_xgboost(artifact_dir / xgboost_file, len(metadata["feature_names"])),
        }
        if details["selected"] == "linear":
            with (artifact_dir / details["model_file"]).open(encoding="utf-8") as file:
                result["coefficients"] = json.load(file)["coefficients"]
        bundle["horizons"][str(horizon)] = result
    output_dir.mkdir(parents=True, exist_ok=True)
    if models_only:
        if bundle["interval_minutes"] != 10:
            raise ValueError("--models-only requires a ten-minute model")
        outputs = (("crowd-models-10.json", bundle),)
    else:
        if bundle["interval_minutes"] != 5:
            raise ValueError("Demo snapshots require the original five-minute model")
        snapshots = export_snapshots(read_observations(input_path), locations, metadata["config"])
        outputs = (("crowd-models.json", bundle), ("demo-observations.json", snapshots))
    for filename, value in outputs:
        (output_dir / filename).write_text(
            json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n",
            encoding="utf-8",
        )
    print(f"Exported models{' and simulated observations' if not models_only else ''} for {len(locations)} locations to {output_dir}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--artifacts", type=Path, default=ARTIFACT_DIR)
    parser.add_argument("--input", type=Path, default=DATA_DIR / "generated" / "observations.csv")
    parser.add_argument("--output", type=Path, default=MOBILE_DIR)
    parser.add_argument("--models-only", action="store_true", help="Export the ten-minute model without replacing demo data")
    args = parser.parse_args()
    export_mobile(args.artifacts, args.input, args.output, args.models_only)


if __name__ == "__main__":
    main()
