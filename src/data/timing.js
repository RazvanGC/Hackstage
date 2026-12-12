// Walking time, crowd and queue at a given minute, for the Journey planner.
// Pure functions over a list of places ({ id, x, y, crowd[], forecast, wait }),
// so Node tests can pass their own places.
//
// In the app, walkMin comes from the map's real path network (hooks.js →
// features/map/integration/journeyBridge.js); makeWalkMin below is the fallback and
// what the Node tests use.
// TODO: crowdAt from the `forecasts` table (Adriana). Keep the signatures.

const SPEED_M_PER_MIN = 70; // walking through a crowd
const DETOUR = 1.3; // paths aren't straight lines
const SNAPSHOT_MIN = 10; // crowd[] has one value every 10 min, last = now
const UNKNOWN_WALK = 5;

const lerp = (a, b, k) => a * (1 - k) + b * k;

// walkMin(a, b): minutes on foot between two place ids. Map x / y are ~metres
// (see geo.js).
export function makeWalkMin(places) {
  const pos = new Map(places.map((p) => [p.id, p]));
  return (a, b) => {
    if (!a || !b || a === b) return 0;
    const p = pos.get(a);
    const q = pos.get(b);
    if (p?.x == null || q?.x == null) return UNKNOWN_WALK;
    return Math.max(1, Math.round((Math.hypot(p.x - q.x, p.y - q.y) * DETOUR) / SPEED_M_PER_MIN));
  };
}

// crowdAt(placeId, minute): 0–1. The past comes from crowd[] snapshots, the
// next hour from forecast {30, 60}; later than that holds the 60 min value.
export function makeCrowdAt(places, now) {
  const byId = new Map(places.map((p) => [p.id, p]));
  return (id, minute) => {
    const p = byId.get(id);
    const c = p?.crowd;
    if (!c?.length) return 0;
    const last = c.length - 1;
    if (minute <= now) {
      const i = last - (now - minute) / SNAPSHOT_MIN;
      if (i <= 0) return c[0];
      const lo = Math.floor(i);
      return lerp(c[lo], c[Math.min(lo + 1, last)], i - lo);
    }
    const f = p.forecast;
    if (!f) return c[last];
    const d = minute - now;
    if (d <= 30) return lerp(c[last], f[30], d / 30);
    if (d <= 60) return lerp(f[30], f[60], (d - 30) / 30);
    return f[60];
  };
}

// waitAt(placeId, minute): minutes in line. Today's `wait` scaled by how the
// crowd changes; places without a queue return 0.
export function makeWaitAt(places, crowdAt, now) {
  const byId = new Map(places.map((p) => [p.id, p]));
  return (id, minute) => {
    const wait = byId.get(id)?.wait;
    if (!wait) return 0;
    const base = crowdAt(id, now);
    return base ? Math.round((wait * crowdAt(id, minute)) / base) : wait;
  };
}

export function makeTiming(places, now) {
  const crowdAt = makeCrowdAt(places, now);
  return { now, walkMin: makeWalkMin(places), crowdAt, waitAt: makeWaitAt(places, crowdAt, now) };
}
