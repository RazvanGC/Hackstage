import { readFileSync } from 'node:fs';
import { forecastLocation, makeFeatures, predictXGBoost } from '../src/ml/forecast.js';

const input = JSON.parse(readFileSync(0, 'utf8'));
const filename = input.interval === 10 ? 'crowd-models-10.json' : 'crowd-models.json';
const bundle = JSON.parse(readFileSync(new URL(`../src/ml/generated/${filename}`, import.meta.url), 'utf8'));
const cases = input.cases.map(({ locationId, history, horizon }) => ({
  features: makeFeatures(bundle, locationId, history, horizon),
  prediction: forecastLocation(bundle, locationId, history).forecast[horizon],
}));
const raw = input.raw.map(({ horizon, features }) => predictXGBoost(bundle.horizons[horizon].xgboost, features));
process.stdout.write(JSON.stringify({ cases, raw }));
