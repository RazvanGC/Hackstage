# Hackstage — NIBIRU Heatmap

<p align="center">
  <a href="promo-video/out/nibiru-promo.mp4">
    <img src="promo-video/preview.gif" alt="NIBIRU Heatmap — video de prezentare (apasă pentru varianta completă)" width="100%">
  </a>
</p>

<h3 align="center">▶ <a href="promo-video/out/nibiru-promo.mp4">Vezi videoul de prezentare complet — 64 de secunde, cu sunet</a></h3>

<p align="center"><sub>Ecranele din video sunt capturi din aplicația reală, în modul demo.</sub></p>

Aplicația de buzunar pentru o seară la **NIBIRU** (Costinești): vezi **live** cum e atmosfera la
fiecare scenă, bar și restaurant, afli **cât de aglomerat** e acum și cum va fi peste 30–60 de
minute, îți faci **planul serii** și ajungi acolo pe **harta 3D** a locului, cu traseu pe alei.

Făcută cu Expo (SDK 58) pentru iOS, Android și web. Tot ce vezi merge și **fără internet sau
cont**: modul demo rulează pe o seară hardcodată — joi, 1 iulie 2027, ora 22:15, cu Irina Rimes
pe Center Stage.

## Ce poate să facă

### Acasă — ce se întâmplă acum

- **Story-uri pe locuri, nu pe oameni.** Scenele și atracțiile mari au fiecare propriul story,
  în care postează cei care sunt acolo. Deschizi „Berăria” și vezi cum e atmosfera chiar acum,
  apoi hotărăști dacă mergi. Camerele oficiale NIBIRU apar cu eticheta **LIVE**, iar între două
  locuri ecranul se întoarce ca un cub.
- **Seara ta.** Apeși „Am ajuns” și primești un plan pas cu pas, făcut pe gusturile tale, vârsta
  ta (fără alcool sub 18 ani), biletele pe care le ai și aglomerația prognozată. Fiecare pas are
  „Du-mă acolo” (traseu pe hartă) și „Schimbă”. Dacă întârzii, planul se reface singur.
- **Ce se întâmplă acum.** Feedul barurilor mici, al cafenelelor, magazinelor și locurilor de
  mâncare în care s-a strâns lumea: un card pe loc, cu pozele comunității prin care dai swipe.
  Locurile sunt ordonate după cât de apreciate sunt și câtă lume e acolo; pozele, după cât de
  proaspete sunt, câte like-uri au și câți au spus „Vreau să merg”.
- **Pentru tine.** Locuri recomandate, cu procent de potrivire, ocuparea de acum și cea de peste
  30 de minute.
- **Itinerarii de la alți vizitatori.** Te uiți peste serile făcute de alții, le dai like sau
  dislike, iar cele mai apreciate urcă primele. Votul tău schimbă și **ratingul locurilor** din
  itinerar (restaurant, scenă, atracție). Apeși pe o oprire și primești traseul până la ea.
- **Idei între concerte.** Activități din parc și de pe Promenadă, amestecate cu idei „de
  moment”: scena unde **urmează** un concert, locul în care **se strânge lumea** și un restaurant
  cu **coadă scurtă**. „Vreau să merg” pune ideea în plan și pornește traseul.
- **Concerte și festivaluri.** Programul sezonului 2027: Center Stage, Berăria, Arena (GALAXIA,
  NEBULA X, K-POP DAYS, STARDUST, ROCKDAYS, RETROGRADE). Biletele se cumpără pe nibiru.net.
- **Mâncare și băuturi.** Fiecare loc cu minutele de stat la coadă, minutele de mers și rating.
- **Postezi și tu.** Butonul **+** publică o poză sau un clip și îl leagă de locul în care ești;
  pe fiecare postare poți da like, comenta și distribui.
- **Căutare și notificări.** Cauți artiști, locuri, mâncare și evenimente; primești anunțuri când
  începe un concert salvat sau când o zonă se aglomerează.

### Hartă — Live Map

- **Harta oficială NIBIRU**, în 3D sau 2D: 207 locuri, 29 de zone, toate clădirile și aleile.
- **Heatmap de aglomerație**, cozi la mâncare și la toalete, filtre (mâncare, toalete, muzică,
  prieteni) și căutare.
- **Traseu pe alei** până la orice loc, cu distanța, minutele de mers și avertizare când treci
  printr-o zonă foarte aglomerată.
- **Prieteni pe hartă** (doar cei care își partajează locația) și **Smart Meet**: aplicația
  alege punctul de întâlnire cel mai bun pentru doi sau mai mulți prieteni și îl mută dacă se
  aglomerează.
- **Întreabă harta:** „Unde mănânc repede?”, „Care e cea mai liberă toaletă?”, „Unde e Andrei?”.
- **Story-urile cele mai apreciate** ale fiecărui loc și câți oameni au spus „Merg acolo”.
- **Transport:** trenuri și autobuze, cu amintire când trebuie să pleci spre gară.
- **Simulator de timp:** derulezi seara de la 18:00 la 02:00 și vezi cum se mută lumea.

### Zone — cât de plin e

Ocuparea fiecărei zone **acum, peste 30 și peste 60 de minute**, cu sortare și filtre, plus cardul
**„Când să mergi”**: ora cu cea mai puțină lume pentru concertele și activitățile tale.

### Cont — profilul tău

Genuri muzicale (Pop, Petrecere, Dance, Electronic, Hip-hop, R&B, Rock, Alternativ, Latino,
K-pop, Retro '90, Stand-up), interese în afara muzicii (adrenalină, sport, gaming, artă, comedie,
filme, gustări, familie, petreceri, relaxare), artiști favoriți, concerte salvate, activități în
plan și istoricul festivalurilor la care ai fost. De aici pornesc recomandările din toată
aplicația.

### Panoul organizatorului (web)

Harta de aglomerație a întregului loc, alerte când o zonă se umple, starea biletelor (un concert
marcat „sold out” dispare din planurile vizitatorilor), mesaje către o zonă și lista de incidente.

### Prognoza de aglomerație

Modele antrenate (XGBoost și regresie liniară) estimează ocuparea fiecărui loc la 30 și la 60 de
minute. Modelele sunt antrenate pe date simulate; detaliile sunt mai jos, în secțiunile tehnice.

## Cum o încerci

```bash
npm install
npx expo start      # i = iOS, a = Android, w = web
```

- **Mod demo:** pe ecranul de intrare apeși „Continuă în modul demo local”. Primești un profil
  completat și toată seara de 1 iulie 2027.
- **Fără Supabase** (fără `.env.local`): ecranul de intrare arată și patru conturi de test, cu o
  apăsare — vizitator nou, vizitator cu profil, minor și organizator.
- **Cu Supabase:** pui `EXPO_PUBLIC_SUPABASE_URL` și `EXPO_PUBLIC_SUPABASE_KEY` în `.env.local`
  și îți faci cont. Unde baza de date nu are încă date (postări, măsurători), aplicația arată
  conținutul demo, ca să nu rămână niciun ecran gol.

## Ce e real și ce e demo

| Real | Demo (hardcodat) |
| --- | --- |
| Harta oficială NIBIRU: locuri, zone, clădiri, alei | Aglomerația, cozile și pozițiile prietenilor (simulate) |
| Traseele și timpii de mers | Postările, story-urile, itinerariile și voturile lor |
| Conturile și profilul (Supabase sau pe telefon) | Orele concertelor din seara demo |
| Artiștii anunțați pentru 2027 și cei din sezonul 2026 | Datele concertelor neanunțate încă, prețurile |

## Pentru dezvoltatori

```bash
npm run check:map             # verifică datele hărții
npx expo lint                 # lint
node --test tests/*.test.mjs  # teste
```

- Harta: [docs/MAP_ARCHITECTURE.md](docs/MAP_ARCHITECTURE.md) (ce face fiecare fișier) și
  [docs/ai/MAP_NOTES_FOR_AI.md](docs/ai/MAP_NOTES_FOR_AI.md).
- Starea proiectului pe scurt: [rezumat.md](rezumat.md); predarea între colegi:
  [docs/HANDOFF.md](docs/HANDOFF.md).
- Secțiunile de mai jos (în engleză) descriu prognoza de aglomerație și configurarea Supabase.

## Expo and crowd forecasting

The mobile app bundles the trained models and simulated observations. With Node
22.13+ and Expo Go, run:

```sh
npm install
npx expo start
```

Without Supabase configuration, the app uses clearly labelled simulated
observations. With the existing Supabase configuration, it reads snapshots and
the shared 30/60-minute forecasts; it never sends model writes from the phone.
Home and Zones use the authenticated festival profile for recommendations.
In Zones open **Pentru tine** to edit interests, open **Filtre** to choose a
sort order, and tap a location for details. Preference changes use the existing
profile store. The quieter-spots preference is stored in its interests array.

Missing crowd data is not zero crowd (the demo fills the gaps with the simulated evening).
Forecasts are estimates, not safety assessments, and the models were trained
on simulated data. Expo's development server is needed to load or reload the
bundle in Expo Go. Physical-device operation has not been verified.

### Supabase setup (requires project-owner access)

The repository includes an Edge Function, a service-only atomic write function,
and an optional scheduler SQL script, but they have **not** been deployed or
tested against the team's project. Confirm that existing migrations and the
snapshot job are deployed first; inspect pending migrations before applying
anything to a shared project. With a Supabase CLI session authorized for the
correct project, from the repository root:

```sh
supabase link --project-ref <project-ref>
supabase migration list
supabase db push
supabase functions deploy crowd-forecast --use-api
```

`supabase db push` applies **all** pending migrations, not just this change.
Review its output with the database owner before proceeding. Alternatively,
an administrator can execute only `supabase/migrations/20261213000200_forecast_write.sql`
in the SQL editor after confirming the existing schema. API deployment is
required to bundle the shared inference code outside the Supabase directory.

In Supabase Vault create `nibiru_forecast_project_url` containing the project
URL and `nibiru_forecast_secret_key` containing the project's **default secret
API key**. Do not put that key in the app, source control, or chat. Enable
`pg_cron`, `pg_net`, and Vault if needed, then run
`supabase/schedule-crowd-forecast.sql` as an administrator. The job runs at
minute 2, 12, 22, 32, 42 and 52, after the ten-minute snapshot job. This is
approximately 4,464 invocations in a 31-day month; verify the project's
current quotas and all other usage before enabling it. Check Edge Function
logs, `cron.job_run_details`, and `net._http_response` for failures.
Supabase documents that `pg_net` temporarily stores decrypted request headers
in its queue; restrict database-role access accordingly.

The job reads seven consecutive ten-minute snapshots when available and uses
linear extrapolation with at least two. Stale, invalid, missing, or zero-signal
histories are unavailable rather than converted to zero. The snapshot `people`
field counts app users, not total attendance; only its `crowd` fraction enters
the model. Scheduled events come from `festival_set_times` with a neutral 0.5
popularity assumption because actual popularity is unavailable. Model capacity,
app-share, event-popularity assumptions and accuracy require validation against
real festival data before production use.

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

For the separate ten-minute models (without replacing the five-minute demo):

```sh
python -m backend.ml.train_forecasting --interval 10 --downsample-five-minute
python -m backend.ml.export_mobile --artifacts backend/artifacts_10 --models-only
```

The explicit downsampling option validates a complete five-minute series first.
For already ten-minute CSV input, use `--interval 10 --input <path>` without
`--downsample-five-minute`. Ten-minute inference is available with
`python -m backend.ml.forecast_job --artifacts backend/artifacts_10 --input <path>`.
Its input must contain consecutive ten-minute samples for all locations.
The ten-minute models are trained on the same simulated data, not Supabase
observations; the Supabase job has not been deployed or live-tested.
The Supabase snapshot `people` field counts app users and is not total
attendance: do not use it as the model's total crowd count without a verified
conversion. The available `crowd` fraction uses the database's app-share
estimate, while the model's capacity and schedule features are based on
illustrative assumptions. These differences require validation before
production integration.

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
members are included in `people`. input must contain all 14 known locations at
the same consecutive timestamps matching the model interval, with at least 60 minutes of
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
The separately trained ten-minute models selected XGBoost on validation too.
Their held-out synthetic test results are 1.86 pp MAE / 2.37 pp RMSE /
0.981 R² at 30 minutes and 2.18 pp / 2.85 pp / 0.973 at 60 minutes.
Their full report is in `backend/artifacts_10/metadata.json`. These numbers
do not establish real-world forecasting accuracy.

`backend/ml/observations.py` holds the source-independent observation type;
`backend/ml/csv_io.py` contains the CSV adapters. The separate Edge job reads
`crowd_snapshots` and writes `crowd_forecasts`, without a Python runtime.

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
