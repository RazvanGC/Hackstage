import { activities } from './activities.js';
import { venueById } from './venues.js';

const minute = 60000;
const horizons = [0, 15, 30, 45, 60];

export function localTime(at, date = false) {
  return new Intl.DateTimeFormat('ro-RO', {
    timeZone: 'Europe/Bucharest',
    hour: '2-digit',
    minute: '2-digit',
    ...(date ? { day: 'numeric', month: 'short' } : {}),
  }).format(at);
}

// Up to seven 10-minute observations. Linear trend anchored at the latest
// observation, progressively damped beyond 30 min to limit extrapolation.
export function forecast(rows, now) {
  const valid = rows
    .filter((r) => Number.isFinite(r.crowd) && r.crowd >= 0 && r.crowd <= 1)
    .map((r) => ({ x: (Date.parse(r.taken_at) - now) / minute, y: r.crowd }))
    .filter((r) => r.x <= 0 && r.x >= -70)
    .sort((a, b) => b.x - a.x)
    .slice(0, 7);
  const recent = [];
  for (const sample of valid) {
    if (recent.length && recent.at(-1).x - sample.x > 15) break;
    recent.push(sample);
  }
  if (
    recent.length < 3 ||
    recent[0].x < -15 ||
    recent[0].x - recent.at(-1).x < 18 ||
    !recent.some((r) => r.y > 0)
  )
    return null;
  const mean = recent.reduce((sum, r) => sum + r.x, 0) / recent.length;
  const slope =
    recent.reduce((sum, r) => sum + (r.x - mean) * r.y, 0) /
    recent.reduce((sum, r) => sum + (r.x - mean) ** 2, 0);
  return horizons.map((offset) => {
    const change = slope * (offset <= 30 ? offset : 30 + (offset - 30) / 2);
    return {
      offset,
      at: now + offset * minute,
      percent: Math.round(100 * Math.min(1, Math.max(0, recent[0].y + change))),
    };
  });
}

export function scheduleEvents(events, times, now) {
  return events.map((event) => {
    const slot = times.find((t) => t.set_id === event.id && t.area_id === event.areaId);
    const start = Date.parse(slot?.starts_at);
    const end = Date.parse(slot?.ends_at);
    const timed = Number.isFinite(start) && end > start;
    const live = timed && start <= now && now < end;
    return {
      ...event,
      start,
      end,
      timed,
      live,
      ended: timed && end <= now,
      when: !timed ? event.when || 'Ora neconfirmată' : live ? 'Acum' : localTime(start, true),
    };
  });
}

export function visitAdvice(profile, events, snapshots, now, sharedForecasts) {
  const planned = events.filter((e) => !e.ended && !profile.seen.includes(e.id));
  const targets = [
    ...planned.filter((e) => profile.saved.includes(e.id)).sort((a, b) => a.start - b.start),
    ...planned.filter((e) => profile.favorites.includes(e.id)),
    ...activities.filter((a) => profile.saved.includes(a.id)),
    ...planned.filter((e) => profile.genres.includes(e.genre)),
    ...activities.filter(
      (a) => profile.interests.includes(a.category) && !profile.visited.includes(a.id),
    ),
  ];
  if (!targets.length) return { status: 'empty' };
  let missing = 'schedule';
  const results = [];
  for (const item of new Set(targets)) {
    const concert = !!item.artist;
    // Never use an attraction's general forecast as its showtime.
    if (concert ? !item.timed || item.start > now + 60 * minute : item.scheduled) continue;
    const area = venueById(item.areaId);
    if (!area) continue;
    missing = 'forecast';
    const reading = sharedForecasts?.[area.id];
    const points = sharedForecasts
      ? [0, 30, 60].map((offset) => {
          const value = offset === 0 ? reading?.crowd?.at(-1) : reading?.forecast?.[offset];
          return Number.isFinite(value) ? { offset, at: now + offset * minute, percent: Math.round(value * 100) } : null;
        }).filter(Boolean)
      : forecast(snapshots.filter((r) => r.area_id === area.id), now);
    if (!points?.length || points[0].offset !== 0) continue;
    const options = concert
      ? points.filter((p) => p.offset === 0 || p.at <= item.start - 5 * minute)
      : points;
    const best = options.reduce((min, p) => (p.percent < min.percent ? p : min));
    const chosen = options[0].percent - best.percent >= 3 ? best : options[0];
    results.push({
      id: item.id,
      areaId: area.id,
      area: area.name,
      title: item.artist || item.name,
      reason: profile.saved.includes(item.id)
        ? 'În planul tău'
        : profile.favorites.includes(item.id)
          ? 'Artist favorit'
          : 'Din preferințele tale',
      when: concert ? item.when : null,
      chosen,
      current: points[0].percent,
    });
  }
  return { status: results.length ? 'ok' : missing, results };
}
