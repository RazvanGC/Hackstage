# Hackstage

Aplicație Expo (SDK 58) pentru NIBIRU: feed-ul de acasă și **Live Map** (hartă 3D/2D cu heatmap,
cozi, toalete, prieteni, rutare și simulator temporal).

```bash
npm install
npx expo start      # i = iOS, a = Android, w = web
npm run check:map   # verifică datele hărții
```

Documentația hărții: [docs/MAP_ARCHITECTURE.md](docs/MAP_ARCHITECTURE.md).

## Crowd prediction experiment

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

## Mobile demo API

The home screen can display simulated crowd forecasts and personalized stage
recommendations from the Python API. This is a demo, not live festival data:
crowd snapshots, stage tags and popularity are fixtures, and the crowd model is
trained on simulated data when the API starts. Preference selections stay in
memory and are not saved. The demo API has no authentication or production data handling.

1. Activate the project's Python environment and install the API and test
   dependencies:

   ```sh
   cd backend
   python -m pip install -r requirements.txt -r requirements-dev.txt
   cd ..
   ```
2. From the repository root, start the demo API:

   ```sh
   python -m uvicorn backend.api:app --host 0.0.0.0 --port 8000
   ```

   Binding to `0.0.0.0` makes the unauthenticated demo available to any device
   that can reach the port. Use a trusted network and stop it when finished.
3. Configure `EXPO_PUBLIC_API_URL` in the Expo project's `.env.local` with the
   API's address, for example `http://192.168.1.10:8000` for a reachable LAN
   server. The URL is embedded in the app; do not put secrets in `EXPO_PUBLIC_`
   variables. In another terminal, install the JavaScript dependencies with
   `npm ci`, start Expo with `npx expo start`, and fully reload the app after
   changing the value. Expo SDK 58 requires a supported Node version (at least
   Node 22.13 in the Node 22 series).
4. On the phone, confirm the URL's `/docs` page opens before testing the app.
   `localhost` on a physical phone refers to the phone, not the computer. WSL 2
   normally requires additional LAN forwarding or mirrored networking; see
   [Microsoft's WSL networking guide](https://learn.microsoft.com/en-us/windows/wsl/networking).
   Some native configurations block plain HTTP; use HTTPS where required and
   for any real deployment.

The screen shows an explicit error and retry action if the URL is missing or the
API is unreachable. The existing local crowd fixture is shown as simulated, not
as an API forecast. Current crowd levels and 15-minute forecasts remain separate.

The home screen supports multiple music and activity preferences, two test
profiles, an avoidance toggle, and balanced/quiet/crowded demo scenarios. Stage
cards show simulated current and predicted counts, capacity, occupancy and
organizer status. Only a 15-minute prediction is supported; 30 minutes is
disabled rather than extrapolated. The separate recommendation cards and
30-minute forecast above the ML demo are static interface examples from the
main branch, not predictions from the demo API. The map is still a placeholder.

The demo API exposes `GET /demo/crowd` and `POST /demo/recommendations`. Both
responses include `simulated: true`; choose a scenario with `balanced`, `quiet`
or `crowded`. The crowd response exposes current and predicted occupancy as
fractions and levels (`low`, `medium`, `high`) for the future heatmap: green
below 50%, yellow from 50% to below 75%, and red from 75%. These are display
thresholds, not safety thresholds. The simulated `closed` and `unsafe` statuses
are excluded from recommendations; there is no real organizer status feed.

With crowd avoidance off, recommendations retain the existing similarity order
(or simulated popularity when there is no usable profile). With avoidance on,
the score is `0.65 * normalized_similarity + 0.35 * (1 - predicted_occupancy)`.
Cosine similarity is normalized from `[-1, 1]` to `[0, 1]`; if no preference
signal exists, its contribution is zero. Scores are not probabilities. Each
scenario supplies simulated observations; the model calculates the forecasts.
There are no saved model artifacts or a 30-minute model in this repository.

Interactive request schemas are available at `/docs`. Run the Python tests with:

```sh
python -m unittest backend.tests.test_api backend.tests.test_crowd_prediction backend.tests.test_train_crowd backend.tests.test_recommendations -v
```

Run the mobile API client tests from the project root using `node --test`.
