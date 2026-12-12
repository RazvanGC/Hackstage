# Hackstage

Aplicație Expo (SDK 58) pentru NIBIRU: feed-ul de acasă și **Live Map** (hartă 3D/2D cu heatmap,
cozi, toalete, prieteni, rutare și simulator temporal).

```bash
npm install
npx expo start      # i = iOS, a = Android, w = web
npm run check:map   # verifică datele hărții
```

Documentația hărții: [docs/MAP_ARCHITECTURE.md](docs/MAP_ARCHITECTURE.md).

## Expo local ML demo

The mobile app bundles the trained models and simulated observations. With Node
22.13+ and Expo Go, run:

```sh
npm install
npx expo start
```

Choose **Continuă în modul demo local** on the login screen, or sign in with
Firebase. The demo guest is not a Firebase user: previews stay on the device
and location tracking is not started. Zone offers simulated scenarios, 30/60
minute forecasts, preference profiles and crowd avoidance. Home uses the same
recommendations and links to the Zone preferences. No Python API, API URL,
Supabase configuration or server is needed for ML inference. Expo's development
server is still needed to load the app in Expo Go; remote images and other
online features may require internet. Physical-device Expo Go operation has not
been verified. Expo Go does not provide an independently installed app: the
development server must be reachable to load or reload its JavaScript bundle.
Working indefinitely after that server is stopped cannot be guaranteed.

The observations, capacities, schedule assumptions and inferred tags are
illustrative, not live data or verified safety information. Popularity defaults
to the same neutral demo value for all locations when no preferences match.
Scores are not probabilities. Organizer statuses are currently unavailable;
if supplied to the recommendation module, `closed` and `unsafe` are excluded.
The map screen is a separate placeholder and does not yet show a heatmap.

The bundled observations are three fixed snapshots, not a live feed. Changing
the scenario or supplying a new observation history recomputes predictions.
The `forecastHistories` adapter accepts histories independently of their source;
a future Supabase integration can replace the simulated adapter once the data
contract and access rules are agreed. Preferences reset when the app reloads.

## Standalone crowd forecasting (30 and 60 minutes)

This separate ML pipeline covers the seven venue IDs in `src/data/venues.js`
and the seven restaurant IDs in `src/data/mock.js`. `backend/data/locations.json`
is a metadata snapshot of those existing definitions; tests check it against the
frontend. The values in `capacities_estimated` in
`backend/data/simulation_config.json` are configurable **estimates**, not real
capacities or safety limits. Restaurant crowds are modeled as separate
locations; do not sum them with Promenada as a real visitor count.

The generator produces simulated observations every five minutes for 14 days
by default. It models movement between locations, concert buildup and
departures, late Promenada crowds and restaurant queues. The seed, number of
days, capacities and event parameters are configurable in the JSON file.
Some artist names and available event details are reused from the app. Event
durations, popularity, recurrence, and any missing times are **illustrative
assumptions**, not an official timetable. Daily recurring profile events are
fictional examples. The configured time zone is Europe/Bucharest.

From the repository root, using Python 3.10+ and a supported XGBoost platform:

```sh
python -m pip install -r backend/requirements.txt -r backend/requirements-dev.txt
python -m backend.ml.simulate_crowd
python -m backend.ml.train_forecasting
python -m backend.ml.export_mobile
python -m backend.ml.forecast_job
python -m unittest discover -s backend/tests -v
node --experimental-default-type=module --test
```

For different simulation settings, copy `backend/data/simulation_config.json`,
edit the copy, and pass the same `--config <path>` to the generator and trainer.
The forecasting job uses the schedule saved with the model by default; pass
`--config <path>` to supply a current schedule. Default input/output paths are:

| Purpose | Path |
| --- | --- |
| Simulated history | `backend/data/generated/observations.csv` |
| Saved models and evaluation | `backend/artifacts/` |
| Forecast output | `backend/data/generated/forecasts.csv` |

Use `--input`, `--output`, and `--artifacts` to choose other paths. Generated
CSVs are ignored by Git; the model artifacts are not. Forecasting loads the
saved models and never retrains them. To explicitly use the linear extrapolation
fallback, run `python -m backend.ml.forecast_job --fallback-extrapolation`.
Missing or incompatible model artifacts otherwise produce an error.

The observation CSV requires `timestamp` (ISO 8601 with timezone),
`location_id`, `people`, `capacity`, and `simulated` (`true` or `false`).
`queue_people` and movement columns are optional; in the simulation, queue
members are included in `people`. Input must contain all 14 known locations at
the same consecutive five-minute timestamps, with at least 60 minutes of
history. Counts must not exceed the supplied capacity. The job reports the
latest input timestamp and observation/training sources; it does not verify
whether input observations are actually live or recent.

Forecast CSV rows contain the location ID and metadata, current people and
capacity, `crowd` (a JSON array of seven occupancy fractions at ten-minute
intervals), `forecast_30`, `forecast_60`, predicted people, model names and
data provenance. Fractions are in `[0, 1]`, not percentages. The
`frontend_contract` helper in `backend/ml/forecast_job.py` returns the existing
`{id, crowd, forecast: {30, 60}}` shape in memory, and `read_forecast_contracts`
in `backend/ml/csv_io.py` reconstructs it from the saved CSV. The current
frontend does not read this CSV directly; the export command bundles model
parameters and example histories for local JavaScript inference.

Training predicts the actual future simulated observations. It uses past
occupancy and changes, time, capacity, location and known scheduled-event
features. The 60%/20%/20% chronological train/validation/test splits omit
targets that cross a split boundary. Linear extrapolation, linear regression
and XGBoost are compared separately per horizon with MAE, RMSE and R².
Selection uses validation MAE only; the held-out test is then evaluated. MAE
and RMSE are occupancy fractions (CLI displays percentage points), with
`mae_people` also reported. Results measure fit to the **synthetic** generator,
not accuracy against festival observations.

For the default 14-day simulation, the held-out test results are:

| Horizon | Model | MAE (pp) | RMSE (pp) | R² |
| --- | --- | ---: | ---: | ---: |
| 30 min | Linear extrapolation | 5.99 | 7.67 | 0.803 |
| 30 min | Linear regression | 2.68 | 3.46 | 0.960 |
| 30 min | XGBoost | 1.85 | 2.36 | 0.981 |
| 60 min | Linear extrapolation | 10.58 | 14.00 | 0.347 |
| 60 min | Linear regression | 3.98 | 5.46 | 0.901 |
| 60 min | XGBoost | 2.15 | 2.81 | 0.974 |

Validation selected XGBoost for both horizons. Full validation and test
metrics, sample counts, configuration and selected models are recorded in
`backend/artifacts/metadata.json`; results may change with data or versions.

`backend/ml/observations.py` holds the source-independent observation type;
`backend/ml/csv_io.py` contains the temporary file adapters. Once Supabase is
ready, replace the adapters with reads from `crowd_snapshots` and writes to
`forecasts`, agreeing on schema, timestamps, location IDs, capacities, access
control, scheduling and missing/stale-data handling with its owner. No database
schema or credentials are assumed here.

After retraining, rerun `python -m backend.ml.export_mobile` and include both
JSON files in `src/ml/generated/` in version control. The parity test compares
the JavaScript implementation against Python on both horizons, all locations,
missing features and tree split boundaries. Insufficient history (2–12
consecutive five-minute observations) uses linear extrapolation; fewer than two
observations and invalid histories produce an error.

## Legacy crowd prediction experiment

The Python experiment uses simulated observations every 15 minutes. Install the
packages in `backend/requirements.txt` in a Python environment, then run
`python -m backend.ml.train_crowd` from the repository root.

The experiment trains linear regression and XGBoost on earlier observations,
selects the lower validation MAE (XGBoost on ties), retrains the selected model
on the training and validation periods, and reports MAE on the later test period.
If XGBoost is not installed, it warns and uses linear regression. Other errors
are reported rather than silently switching models.

The simulation is not the CSV fixture or real festival data. The standalone
experiment does not save its trained model; the demo API trains its own model
at startup.

## Recommendation experiment

Run `python -m backend.ml.recommendations` from the repository root to see
recommendations for two simulated profiles in `backend/data/recommendations_mock.json`.
No extra packages are required for this experiment.

`RecommendationModel` fits TF-IDF weights to stage tags and ranks stages by cosine
similarity to a profile built from music, activity and vibe preferences plus
positive and negative stage feedback. Disliked stages are excluded; liked stages
may still be recommended. An empty or unrecognized profile is ranked by the
catalog's popularity values instead. Scores are similarities, not probabilities.

The fixture's tags, popularity, and feedback are illustrative, not real festival
data. User profiles and the model are not persisted. The demo API uses the same
recommendation logic and stage fixture.

## Legacy demo API

The old Python API remains available for development using
`python -m uvicorn backend.api:app --host 127.0.0.1 --port 8000`. It is
unauthenticated and uses a separate four-location, 15-minute simulated demo;
the mobile ML implementation does not call it.

The mobile crowd-aware score follows the existing rule:
`0.65 * normalized_similarity + 0.35 * (1 - predicted_occupancy)`. Cosine
similarity is normalized from `[-1, 1]` to `[0, 1]`; when no applicable
preferences or feedback exist, its contribution is zero.
