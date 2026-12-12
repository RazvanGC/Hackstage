const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, 'demoApi.js'), 'utf8');
const originalFetch = global.fetch;
const originalUrl = process.env.EXPO_PUBLIC_API_URL;
let sequence = 0;

async function loadApi(url) {
  if (url === undefined) delete process.env.EXPO_PUBLIC_API_URL;
  else process.env.EXPO_PUBLIC_API_URL = url;
  const encoded = Buffer.from(source).toString('base64');
  return import(`data:text/javascript;base64,${encoded}#${sequence++}`);
}

test.afterEach(() => {
  global.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_API_URL;
  else process.env.EXPO_PUBLIC_API_URL = originalUrl;
});

test('loads and validates the simulated crowd response', async () => {
  const api = await loadApi('https://demo.example/');
  global.fetch = async (url, options) => {
    assert.equal(url, 'https://demo.example/demo/crowd?scenario=balanced&horizon_minutes=15');
    assert.ok(options.signal);
    return {
      ok: true,
      json: async () => ({
        simulated: true,
        scenario: 'balanced',
        stages: [{
          stage_id: 'main', current_people: 100, predicted_people: 120,
          capacity: 1000, horizon_minutes: 15, status: 'open',
          current_occupancy: 0.1, predicted_occupancy: 0.12,
          current_level: 'low', predicted_level: 'low',
        }],
      }),
    };
  };
  assert.equal((await api.getDemoCrowd('balanced'))[0].predicted_people, 120);
});

test('sends preferences to the recommendation endpoint', async () => {
  const api = await loadApi('https://demo.example');
  global.fetch = async (url, options) => {
    assert.equal(url, 'https://demo.example/demo/recommendations');
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), {
      genres: ['rock'], activities: ['concert'], scenario: 'quiet',
      avoid_crowded: true, horizon_minutes: 15, limit: 3,
    });
    return {
      ok: true,
      json: async () => ({
        simulated: true,
        scenario: 'quiet',
        avoid_crowded: true,
        horizon_minutes: 15,
        recommendations: [{
          stage_id: 'main', name: 'Main Stage', score: 0.8, score_basis: 'similarity',
          preference_similarity: 0.8, crowd_availability: 0.5,
        }],
      }),
    };
  };
  const profile = {
    genres: ['rock'], activities: ['concert'], scenario: 'quiet', avoid_crowded: true,
  };
  assert.equal((await api.getDemoRecommendations(profile))[0].stage_id, 'main');
});

test('reports missing configuration, HTTP errors and invalid data', async () => {
  const unconfigured = await loadApi(undefined);
  await assert.rejects(unconfigured.getDemoCrowd('balanced'), /EXPO_PUBLIC_API_URL/);

  const api = await loadApi('https://demo.example');
  global.fetch = async () => ({ ok: false, status: 503 });
  await assert.rejects(api.getDemoCrowd('balanced'), /503/);
  global.fetch = async () => ({ ok: true, json: async () => ({ simulated: false, stages: [] }) });
  await assert.rejects(api.getDemoCrowd('balanced'), /invalide/);
  global.fetch = async () => { throw new Error('offline'); };
  await assert.rejects(api.getDemoRecommendations({ scenario: 'balanced' }), /conexiunea/);
});

test('rejects unsorted recommendations and responses for another scenario', async () => {
  const api = await loadApi('https://demo.example');
  const profile = { genres: ['rock'], activities: [], scenario: 'quiet', avoid_crowded: true };
  const recommendation = (stage_id, score) => ({
    stage_id, name: stage_id, score, score_basis: 'similarity',
    preference_similarity: 0.5, crowd_availability: 0.5,
  });
  global.fetch = async () => ({
    ok: true,
    json: async () => ({
      simulated: true, scenario: 'quiet', avoid_crowded: true, horizon_minutes: 15,
      recommendations: [recommendation('a', 0.3), recommendation('b', 0.8)],
    }),
  });
  await assert.rejects(api.getDemoRecommendations(profile), /invalide/);
  global.fetch = async () => ({
    ok: true,
    json: async () => ({ simulated: true, scenario: 'balanced', stages: [] }),
  });
  await assert.rejects(api.getDemoCrowd('quiet'), /invalide/);
});

test('cancels a request while its response body is being read', async () => {
  const api = await loadApi('https://demo.example');
  const controller = new AbortController();
  let markStarted;
  const started = new Promise((resolve) => { markStarted = resolve; });
  global.fetch = async (url, options) => ({
    ok: true,
    json: () => new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('aborted')));
      markStarted();
    }),
  });
  const pending = api.getDemoCrowd('balanced', controller.signal);
  await started;
  controller.abort();
  await assert.rejects(pending, /aborted/);
});
