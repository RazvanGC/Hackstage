const API_URL = process.env.EXPO_PUBLIC_API_URL;
const TIMEOUT_MS = 10000;

async function request(path, options, signal) {
  if (!API_URL || !/^https?:\/\//i.test(API_URL.trim())) {
    throw new Error('Configurează EXPO_PUBLIC_API_URL pentru API-ul demo.');
  }

  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal) {
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort);
  }
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);

  try {
    let response;
    try {
      response = await fetch(`${API_URL.trim().replace(/\/+$/, '')}${path}`, {
        ...options,
        signal: controller.signal,
      });
    } catch (error) {
      if (signal && signal.aborted) throw error;
      if (timedOut) throw new Error('API-ul demo nu a răspuns la timp.');
      throw new Error('Nu se poate contacta API-ul demo. Verifică adresa și conexiunea.');
    }

    if (!response.ok) throw new Error(`API-ul demo a răspuns cu eroarea ${response.status}.`);
    try {
      return await response.json();
    } catch (error) {
      if (signal && signal.aborted) throw error;
      if (timedOut) throw new Error('API-ul demo nu a răspuns la timp.');
      throw new Error('API-ul demo a trimis un răspuns invalid.');
    }
  } finally {
    clearTimeout(timeout);
    if (signal) signal.removeEventListener('abort', abort);
  }
}

export async function getDemoCrowd(scenario, signal) {
  const data = await request(`/demo/crowd?scenario=${encodeURIComponent(scenario)}&horizon_minutes=15`, {}, signal);
  if (
    !data ||
    data.simulated !== true ||
    data.scenario !== scenario ||
    !Array.isArray(data.stages) ||
    !data.stages.every((stage) =>
      stage &&
      typeof stage.stage_id === 'string' &&
      Number.isInteger(stage.current_people) &&
      Number.isInteger(stage.predicted_people) &&
      Number.isInteger(stage.capacity) &&
      stage.capacity > 0 &&
      stage.current_people >= 0 &&
      stage.current_people <= stage.capacity &&
      stage.predicted_people >= 0 &&
      stage.predicted_people <= stage.capacity &&
      stage.horizon_minutes === 15 &&
      ['open', 'closed', 'unsafe'].includes(stage.status) &&
      ['low', 'medium', 'high'].includes(stage.current_level) &&
      ['low', 'medium', 'high'].includes(stage.predicted_level) &&
      Number.isFinite(stage.current_occupancy) &&
      Number.isFinite(stage.predicted_occupancy) &&
      Math.abs(stage.current_occupancy - stage.current_people / stage.capacity) < 0.000001 &&
      Math.abs(stage.predicted_occupancy - stage.predicted_people / stage.capacity) < 0.000001
    ) ||
    new Set(data.stages.map((stage) => stage.stage_id)).size !== data.stages.length
  ) {
    throw new Error('API-ul demo a trimis date de aglomerație invalide.');
  }
  return data.stages;
}

export async function getDemoRecommendations(profile, signal) {
  const data = await request(
    '/demo/recommendations',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...profile, horizon_minutes: 15, limit: 3 }),
    },
    signal
  );
  if (
    !data ||
    data.simulated !== true ||
    data.scenario !== profile.scenario ||
    data.avoid_crowded !== profile.avoid_crowded ||
    data.horizon_minutes !== 15 ||
    !Array.isArray(data.recommendations) ||
    !data.recommendations.every((item) =>
      item &&
      typeof item.stage_id === 'string' &&
      typeof item.name === 'string' &&
      Number.isFinite(item.score) &&
      ['similarity', 'popularity'].includes(item.score_basis) &&
      (item.preference_similarity === null || Number.isFinite(item.preference_similarity)) &&
      Number.isFinite(item.crowd_availability) &&
      item.crowd_availability >= 0 &&
      item.crowd_availability <= 1
    ) ||
    new Set(data.recommendations.map((item) => item.stage_id)).size !== data.recommendations.length ||
    data.recommendations.some((item, index, items) => index > 0 && item.score > items[index - 1].score)
  ) {
    throw new Error('API-ul demo a trimis recomandări invalide.');
  }
  return data.recommendations;
}
