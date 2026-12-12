export function crowdFromSupabase(snapshots, forecasts, now = Date.now()) {
  const result = {};
  const ids = new Set(snapshots.map((row) => row.area_id));
  for (const id of ids) {
    const history = snapshots.filter((row) => row.area_id === id)
      .sort((a, b) => Date.parse(a.taken_at) - Date.parse(b.taken_at));
    const latest = history.at(-1);
    const timestamp = Date.parse(latest?.taken_at);
    if (!Number.isFinite(timestamp) || timestamp > now || now - timestamp > 20 * 60000
      || !Number.isInteger(latest.people) || latest.people <= 0
      || !Number.isFinite(latest.crowd) || latest.crowd < 0 || latest.crowd > 1) continue;
    const recent = [];
    for (let index = history.length - 1; index >= 0 && recent.length < 7; index -= 1) {
      const sample = history[index];
      if (Date.parse(sample.taken_at) !== timestamp - recent.length * 600000
        || !Number.isInteger(sample.people) || sample.people <= 0
        || !Number.isFinite(sample.crowd) || sample.crowd < 0 || sample.crowd > 1) break;
      recent.unshift(sample);
    }
    const values = {};
    for (const horizon of [30, 60]) {
      const candidates = forecasts.filter((row) => row.venue_id === id && row.horizon_min === horizon)
        .sort((a, b) => Date.parse(b.computed_at) - Date.parse(a.computed_at));
      const row = candidates[0];
      const at = Date.parse(row?.computed_at);
      if (Number.isFinite(at) && at <= now && now - at <= 30 * 60000 && at >= timestamp - 20 * 60000
        && Number.isFinite(row.crowd) && row.crowd >= 0 && row.crowd <= 1) values[horizon] = row.crowd;
    }
    result[id] = {
      crowd: recent.map((row) => row.crowd),
      forecast: values,
      observedAt: latest.taken_at,
      source: 'observed',
    };
  }
  return result;
}
