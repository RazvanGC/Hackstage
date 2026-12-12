import { forecastLocation } from './forecast.js';

const TEN_MINUTES = 600000;

// Snapshots contain app-user counts, not total attendance; only the adjusted
// crowd fraction is a model input. A zero count cannot distinguish no signal.
export function forecastSnapshots(bundle, venues, snapshots, schedule, now = Date.now()) {
  if (bundle.interval_minutes !== 10 || !Number.isFinite(now)) throw new Error('Invalid forecasting configuration');
  const active = new Map(venues.filter((venue) => venue.active).map((venue) => [venue.id, venue]));
  const scheduleConfig = {
    ...bundle.config,
    absolute_events: schedule.map((event) => ({
      location_id: event.area_id, starts_at: event.starts_at, ends_at: event.ends_at,
      popularity: 0.5,
    })),
  };
  const runtime = { ...bundle, config: scheduleConfig };
  const rows = [];
  const unavailable = [];
  for (const { id } of bundle.locations) {
    const venue = active.get(id);
    if (!venue || !Number.isInteger(venue.capacity) || venue.capacity <= 0) {
      unavailable.push(id);
      continue;
    }
    const samples = snapshots.filter((item) => item.area_id === id)
      .sort((a, b) => Date.parse(b.taken_at) - Date.parse(a.taken_at));
    const latest = Date.parse(samples[0]?.taken_at);
    if (!Number.isFinite(latest) || latest > now || now - latest > 20 * 60000) {
      unavailable.push(id);
      continue;
    }
    const history = [];
    for (let index = 0; index < Math.min(7, samples.length); index += 1) {
      const sample = samples[index];
      if (Date.parse(sample.taken_at) !== latest - index * TEN_MINUTES
        || !Number.isInteger(sample.people) || sample.people <= 0
        || !Number.isFinite(sample.crowd) || sample.crowd < 0 || sample.crowd > 1) break;
      history.unshift({
        location_id: id, timestamp: new Date(sample.taken_at).toISOString(),
        people: Math.round(sample.crowd * venue.capacity), capacity: venue.capacity,
        occupancy: sample.crowd, simulated: false,
      });
    }
    if (history.length < 2) {
      unavailable.push(id);
      continue;
    }
    const result = forecastLocation(runtime, id, history);
    for (const horizon of [30, 60]) {
      rows.push({
        venue_id: id, horizon_min: horizon, crowd: result.forecast[horizon],
        people: null, model: result.fallback ? 'extrapolation-10m' : `synthetic-${result.models[horizon]}-10m`,
        computed_at: new Date(latest).toISOString(),
      });
    }
  }
  return { rows, unavailable };
}
