// Pure JavaScript inference; no Expo or native dependency.
const STEP_MS = 5 * 60 * 1000;
const HISTORY = 13;
const HORIZONS = [30, 60];
const formatters = new Map();

function localParts(timestamp, timeZone) {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    formatters.set(timeZone, formatter);
  }
  const parts = {};
  for (const part of formatter.formatToParts(new Date(timestamp))) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  if (![parts.year, parts.month, parts.day, parts.hour, parts.minute].every(Number.isFinite)) {
    throw new Error('Nu se poate determina ora locală a festivalului.');
  }
  return parts;
}

function localToUtc(day, hour, minute, timeZone) {
  const desired = Date.UTC(day.year, day.month - 1, day.day, hour, minute);
  const first = localParts(desired, timeZone);
  const localGuess = Date.UTC(first.year, first.month - 1, first.day, first.hour, first.minute);
  const result = desired - (localGuess - desired);
  const actual = localParts(result, timeZone);
  if (
    actual.year !== day.year || actual.month !== day.month || actual.day !== day.day
    || actual.hour !== hour || actual.minute !== minute
  ) {
    throw new Error('Ora evenimentului este ambiguă sau invalidă în fusul orar configurat.');
  }
  return result;
}

function eventSignal(config, locationId, timestamp) {
  if (config.absolute_events) {
    let total = 0;
    for (const event of config.absolute_events) {
      if (event.location_id !== locationId) continue;
      const start = Date.parse(event.starts_at);
      const end = Date.parse(event.ends_at);
      if (!Number.isFinite(start) || !(end > start) || !Number.isFinite(event.popularity)) {
        throw new Error('Programul evenimentelor este invalid.');
      }
      const elapsed = (timestamp - start) / 60000;
      const duration = (end - start) / 60000;
      if (elapsed >= -75 && elapsed < 0) total += event.popularity * 0.6 * (elapsed + 75) / 75;
      else if (elapsed >= 0 && elapsed <= duration) total += event.popularity * (0.6 + 0.4 * Math.sin(Math.PI * elapsed / duration));
      else if (elapsed > duration && elapsed <= duration + 60) total += event.popularity * 0.6 * (1 - (elapsed - duration) / 60);
    }
    return Math.min(1, total);
  }
  const current = localParts(timestamp, config.timezone);
  const currentDay = Date.UTC(current.year, current.month - 1, current.day);
  const origin = Date.parse(`${config.start_date}T00:00:00Z`);
  let result = 0;
  for (let dayOffset = -1; dayOffset <= 1; dayOffset += 1) {
    const date = new Date(currentDay + dayOffset * 86400000);
    const day = { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
    const offset = (Date.UTC(day.year, day.month - 1, day.day) - origin) / 86400000;
    for (const event of config.events) {
      if (event.location_id !== locationId || offset < 0 || (event.day_offsets && !event.day_offsets.includes(offset))) continue;
      const [hour, minute] = event.start_time.split(':').map(Number);
      const start = localToUtc(day, hour, minute, config.timezone);
      const elapsed = (timestamp - start) / 60000;
      let intensity;
      if (elapsed >= -75 && elapsed < 0) intensity = 0.6 * (elapsed + 75) / 75;
      else if (elapsed >= 0 && elapsed <= event.duration_minutes) {
        intensity = 0.6 + 0.4 * Math.sin(Math.PI * elapsed / event.duration_minutes);
      } else if (elapsed > event.duration_minutes && elapsed <= event.duration_minutes + 60) {
        intensity = 0.6 * (1 - (elapsed - event.duration_minutes) / 60);
      } else continue;
      result += event.popularity * intensity;
    }
  }
  return Math.min(1, result);
}

function validateHistory(history, locationId, minimum, interval = 5) {
  if (!Array.isArray(history) || history.length < minimum) {
    throw new Error(`Sunt necesare cel puțin ${minimum} observații consecutive pentru ${locationId}.`);
  }
  const checked = history.slice(-Math.min(60 / interval + 1, history.length));
  for (let index = 0; index < checked.length; index += 1) {
    const item = checked[index];
    const timestamp = typeof item?.timestamp === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/i.test(item.timestamp)
      ? Date.parse(item.timestamp) : NaN;
    if (
      item?.location_id !== locationId || !Number.isFinite(timestamp)
      || !Number.isInteger(item.people) || !Number.isInteger(item.capacity) || item.capacity <= 0
      || item.people < 0 || item.people > item.capacity
      || typeof item.simulated !== 'boolean'
    ) throw new Error(`Observație invalidă pentru ${locationId}.`);
    if (item.occupancy !== undefined && (!Number.isFinite(item.occupancy) || item.occupancy < 0 || item.occupancy > 1)) {
      throw new Error(`Ocupare invalidă pentru ${locationId}.`);
    }
    if (index && item.simulated !== checked[0].simulated) throw new Error(`Surse de observații amestecate pentru ${locationId}.`);
    if (index && timestamp - Date.parse(checked[index - 1].timestamp) !== interval * 60000) {
      throw new Error(`Observațiile pentru ${locationId} trebuie să fie la ${interval} minute.`);
    }
  }
  return checked;
}

export function makeFeatures(bundle, locationId, history, horizon) {
  if (!HORIZONS.includes(horizon)) throw new Error(`Orizont necunoscut: ${horizon}.`);
  const location = bundle.locations.find((item) => item.id === locationId);
  if (!location) throw new Error(`Locație necunoscută: ${locationId}.`);
  const interval = bundle.interval_minutes ?? 5;
  if (![5, 10].includes(interval)) throw new Error('Intervalul modelului local este invalid.');
  const steps = 60 / interval;
  const checked = validateHistory(history, locationId, steps + 1, interval);
  const now = checked[checked.length - 1];
  const time = Date.parse(now.timestamp);
  const local = localParts(time, bundle.config.timezone);
  const hour = local.hour + local.minute / 60;
  const weekday = (new Date(Date.UTC(local.year, local.month - 1, local.day)).getUTCDay() + 6) % 7 + hour / 24;
  const values = checked.map((item) => item.occupancy ?? item.people / item.capacity);
  const shortLag = interval === 5 ? 3 : 2;
  const lag30 = 30 / interval;
  const current = values[steps];
  const features = [
    current, values[steps - 1], values[steps - shortLag], values[steps - lag30], values[0],
    current - values[steps - 1], current - values[steps - shortLag], current - values[0],
    values.slice(-(lag30 + 1)).reduce((sum, value) => sum + value, 0) / (lag30 + 1),
    Math.sin(2 * Math.PI * hour / 24), Math.cos(2 * Math.PI * hour / 24),
    Math.sin(2 * Math.PI * weekday / 7), Math.cos(2 * Math.PI * weekday / 7),
    Math.log1p(now.capacity) / 10,
    eventSignal(bundle.config, locationId, time), eventSignal(bundle.config, locationId, time + horizon * 60000),
    Number(location.category === 'restaurant'),
    ...bundle.locations.map((item) => Number(item.id === locationId)),
  ];
  if (features.length !== bundle.feature_names.length || !features.every(Number.isFinite)) {
    throw new Error('Datele modelului sau caracteristicile sunt invalide.');
  }
  return features.map(Math.fround);
}

export function predictXGBoost(model, features) {
  if (!model || !Number.isFinite(model.base_score) || !Array.isArray(model.trees)) {
    throw new Error('Modelul XGBoost local este invalid.');
  }
  let score = Math.fround(model.base_score);
  for (const tree of model.trees) {
    let node = 0;
    let traversed = 0;
    while (tree.left[node] !== -1) {
      if (node < 0 || node >= tree.left.length || traversed++ >= tree.left.length) {
        throw new Error('Arbore XGBoost invalid.');
      }
      const value = features[tree.feature[node]];
      if (value == null || Number.isNaN(value)) node = tree.default_left[node] ? tree.left[node] : tree.right[node];
      else if (!Number.isFinite(value)) throw new Error('Caracteristică XGBoost invalidă.');
      else node = Math.fround(value) < Math.fround(tree.value[node]) ? tree.left[node] : tree.right[node];
    }
    if (!Number.isFinite(tree.value[node])) throw new Error('Frunză XGBoost invalidă.');
    score = Math.fround(score + Math.fround(tree.value[node]));
  }
  return score;
}

function roundEven(value) {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction === 0.5) return floor % 2 === 0 ? floor : floor + 1;
  return Math.round(value);
}

function extrapolate(history, horizon, interval) {
  const current = history[history.length - 1];
  const previous = history[history.length - 2];
  const currentPeople = (current.occupancy ?? current.people / current.capacity) * current.capacity;
  const previousPeople = (previous.occupancy ?? previous.people / previous.capacity) * current.capacity;
  const value = roundEven(currentPeople + (currentPeople - previousPeople) * horizon / interval);
  return Math.max(0, Math.min(current.capacity, value)) / current.capacity;
}

export function forecastLocation(bundle, locationId, history) {
  if (bundle?.format_version !== 1) throw new Error('Formatul modelului local nu este compatibil.');
  if (!bundle.locations.some((item) => item.id === locationId)) throw new Error(`Locație necunoscută: ${locationId}.`);
  const interval = bundle.interval_minutes ?? 5;
  if (![5, 10].includes(interval)) throw new Error('Intervalul modelului local este invalid.');
  const required = 60 / interval + 1;
  const checked = validateHistory(history, locationId, 2, interval);
  const forecasts = {};
  const models = {};
  for (const horizon of HORIZONS) {
    const model = bundle.horizons[String(horizon)];
    if (!model || !['xgboost', 'linear', 'extrapolation'].includes(model.selected)) {
      throw new Error(`Modelul pentru ${horizon} minute lipsește sau este invalid.`);
    }
    if (checked.length < required || model.selected === 'extrapolation') {
      forecasts[horizon] = extrapolate(checked, horizon, interval);
      models[horizon] = 'extrapolation';
      continue;
    }
    const features = makeFeatures(bundle, locationId, checked, horizon);
    let prediction;
    if (model.selected === 'xgboost') prediction = predictXGBoost(model.xgboost, features);
    else {
      if (!Array.isArray(model.coefficients) || model.coefficients.length !== features.length + 1) {
        throw new Error('Modelul liniar local este invalid.');
      }
      prediction = model.coefficients[0] + features.reduce((sum, value, index) => sum + value * model.coefficients[index + 1], 0);
    }
    if (!Number.isFinite(prediction)) throw new Error(`Predicție invalidă pentru ${locationId}.`);
    forecasts[horizon] = Math.max(0, Math.min(1, prediction));
    models[horizon] = model.selected;
  }
  return {
    crowd: checked.filter((_, index) => (checked.length - 1 - index) % (10 / interval) === 0).map((item) => item.occupancy ?? item.people / item.capacity),
    forecast: forecasts,
    models,
    fallback: checked.length < required,
  };
}

export function snapshotHistories(snapshot) {
  const observedAt = Date.parse(snapshot?.observed_at);
  if (!Number.isFinite(observedAt) || snapshot.simulated !== true || !snapshot.locations) {
    throw new Error('Scenariul local simulat este invalid.');
  }
  return Object.fromEntries(Object.entries(snapshot.locations).map(([id, entry]) => {
    if (!Array.isArray(entry.people) || entry.people.length !== HISTORY) {
      throw new Error(`Istoricul simulat lipsește pentru ${id}.`);
    }
    return [id, entry.people.map((people, index) => ({
      location_id: id,
      timestamp: new Date(observedAt - (HISTORY - 1 - index) * STEP_MS).toISOString(),
      people,
      capacity: entry.capacity,
      simulated: true,
    }))];
  }));
}
