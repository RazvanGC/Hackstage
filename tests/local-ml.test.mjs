import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { forecastLocation, snapshotHistories } from '../src/ml/forecast.js';
import { recommend } from '../src/ml/recommendations.js';

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const bundle = read('../src/ml/generated/crowd-models.json');
const tenMinuteBundle = read('../src/ml/generated/crowd-models-10.json');
const scenarios = read('../src/ml/generated/demo-observations.json');

function forecastScenario(name) {
  const histories = snapshotHistories(scenarios[name]);
  return Object.fromEntries(bundle.locations.map(({ id }) => [id, forecastLocation(bundle, id, histories[id])]));
}

test('bundled models forecast every location at both horizons without a server', () => {
  const predictions = forecastScenario('balanced');
  assert.equal(Object.keys(predictions).length, 14);
  for (const result of Object.values(predictions)) {
    assert.equal(result.crowd.length, 7);
    for (const value of [...result.crowd, result.forecast[30], result.forecast[60]]) {
      assert.ok(Number.isFinite(value) && value >= 0 && value <= 1);
    }
    assert.equal(result.models[30], 'xgboost');
    assert.equal(result.models[60], 'xgboost');
  }
});

test('short history uses extrapolation; invalid or missing history is rejected', () => {
  const histories = snapshotHistories(scenarios.balanced);
  const history = histories.arena;
  assert.equal(forecastLocation(bundle, 'arena', history.slice(-2)).fallback, true);
  assert.throws(() => forecastLocation(bundle, 'arena', history.slice(-1)), /observații/);
  assert.throws(() => forecastLocation(bundle, 'arena', undefined), /observații/);
  assert.throws(() => forecastLocation(bundle, 'arena', [...history.slice(0, -1), { ...history.at(-1), people: -1 }]), /invalidă/);
});

test('ten-minute models handle all locations, short history and invalid cadence', () => {
  const histories = snapshotHistories(scenarios.balanced);
  for (const { id } of tenMinuteBundle.locations) {
    const history = histories[id].filter((_, index) => index % 2 === 0);
    const result = forecastLocation(tenMinuteBundle, id, history);
    assert.equal(result.fallback, false);
    assert.equal(result.crowd.length, 7);
    assert.ok([result.forecast[30], result.forecast[60]].every((value) => Number.isFinite(value) && value >= 0 && value <= 1));
    assert.equal(forecastLocation(tenMinuteBundle, id, history.slice(-2)).fallback, true);
    assert.throws(() => forecastLocation(tenMinuteBundle, id, history.slice(1).filter((_, index) => index !== 2)), /10 minute/);
    assert.throws(() => forecastLocation(tenMinuteBundle, id, [...history.slice(0, -1), { ...history.at(-1), simulated: false }]), /amestecate/);
  }
});

test('preferences, crowd conditions and horizons influence rankings', () => {
  const quiet = forecastScenario('quiet');
  const crowded = forecastScenario('crowded');
  const ids = (result) => result.map((item) => item.id);
  const electronic = { genres: ['electronic'], activities: ['dj set'] };
  const concert = { genres: ['pop'], activities: ['concert'] };
  assert.notDeepEqual(ids(recommend(bundle.locations, electronic, quiet)), ids(recommend(bundle.locations, concert, quiet)));
  assert.notDeepEqual(ids(recommend(bundle.locations, electronic, quiet, { avoidCrowded: true })),
    ids(recommend(bundle.locations, electronic, crowded, { avoidCrowded: true })));
  assert.notDeepEqual(ids(recommend(bundle.locations, electronic, crowded, { avoidCrowded: true, horizon: 30 })),
    ids(recommend(bundle.locations, electronic, crowded, { avoidCrowded: true, horizon: 60 })));
  const ranked = recommend(bundle.locations, electronic, quiet, { avoidCrowded: true });
  for (const item of ranked) {
    const expected = 0.65 * (item.similarity + 1) / 2 + 0.35 * (1 - quiet[item.id].forecast[30]);
    assert.ok(Math.abs(item.score - expected) < 1e-12);
  }
});

test('known closed and unsafe locations and dislikes are excluded', () => {
  const locations = bundle.locations.map((item, index) => ({ ...item, status: index === 0 ? 'closed' : index === 1 ? 'unsafe' : undefined }));
  const results = recommend(locations, { disliked_stage_ids: [locations[2].id] });
  assert.equal(results.length, 11);
  assert.ok(!results.some((result) => locations.slice(0, 3).some((item) => item.id === result.id)));
  assert.throws(() => recommend(locations, { liked_stage_ids: ['unknown'] }), /invalid/);
});
