"""Train, evaluate and persist 30- and 60-minute occupancy models."""

import argparse
from pathlib import Path

from backend.ml.csv_io import read_observations
from backend.ml.forecast_models import HORIZONS, group_observations, train_and_save
from backend.ml.locations import DATA_DIR, load_config, load_locations

ARTIFACT_DIR = DATA_DIR.parent / "artifacts"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=DATA_DIR / "generated" / "observations.csv")
    parser.add_argument("--config", type=Path, default=DATA_DIR / "simulation_config.json")
    parser.add_argument("--artifacts", type=Path)
    parser.add_argument("--interval", type=int, choices=(5, 10), default=5)
    parser.add_argument("--downsample-five-minute", action="store_true", help="Explicitly downsample complete five-minute input to ten minutes")
    args = parser.parse_args()
    locations = load_locations()
    config = load_config(args.config, locations)
    observations = read_observations(args.input)
    if args.downsample_five_minute:
        if args.interval != 10:
            parser.error("--downsample-five-minute requires --interval 10")
        group_observations(observations, locations, 5)
        observations = [item for item in observations if int(item.timestamp.timestamp()) % 600 == 0]
    artifacts = args.artifacts or (ARTIFACT_DIR if args.interval == 5 else DATA_DIR.parent / "artifacts_10")
    report = train_and_save(observations, locations, config, artifacts, args.interval)
    print("Occupancy metrics: MAE/RMSE in percentage points; R² is dimensionless.")
    for horizon in HORIZONS:
        result = report["horizons"][str(horizon)]
        print(f"\n{horizon} minutes — selected by validation MAE: {result['selected']}")
        for model, sets in result["metrics"].items():
            for split, values in sets.items():
                r2 = "undefined" if values["r2"] is None else f"{values['r2']:.3f}"
                print(
                    f"  {model:13} {split:10} MAE={100 * values['mae']:.2f} pp "
                    f"RMSE={100 * values['rmse']:.2f} pp R²={r2} "
                    f"MAE_people={values['mae_people']:.1f}"
                )
    print(f"\nArtifacts: {artifacts}")


if __name__ == "__main__":
    main()
