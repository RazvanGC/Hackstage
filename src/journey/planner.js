// Journey planner („Seara ta”): turns tonight's schedule into a route for one
// person. Pure and deterministic; knows nothing about React or where the data
// comes from (everything is passed in), so Node tests can run it.
//
// Times are minutes from midnight of the evening's day (src/lib/clock.js).
//
// Input (planEvening / journey):
//   now        current minute
//   until      latest end of the evening (default: last place to close),
//              lowered by ageRules.until for the person's age group
//   me         { age | birthYear, tastes[], likedPlaces[], saved[], ate }
//   year       festival year, to get the age from birthYear
//   schedule   activities (src/data/schedule.js)
//   places     [{ id, hours: { open, close }, minAge }]
//   crowdAt    (placeId, minute) → 0–1
//   walkMin    (fromId, toId) → minutes
//   waitAt     (placeId, minute) → minutes in line (optional)
//   ageRules   AGE_RULES (groups, alcoholMinAge, until, weights)
//   fixed      activity ids that must stay (saved concerts)
//   visited    place ids already visited this edition
//   done       steps already done (kept as they are)
//   exclude    activity ids not to propose (skipped, swapped away)
//   locked     planned steps the person chose (swap, „Du-mă acolo”): kept like
//              fixed points, at their time when still reachable
//   from       place id where the person is now (e.g. 'gate')
//
// Step: { id, kind, refId, venueId, start, end, status, reason, crowd, ticket?, locked? }
//   crowd: the place's crowd at the step's start when it was planned, so a zone
//   filling up later can be noticed (journey.js, replanReason).
import { ageGroup, ageOf, fillsAt, reasonFor, score } from './score.js';

const MIN_STAY = 30; // shortest useful time at a concert you join late or leave early
const MAX_STAY = 90; // long sets you didn't save: leave after this, the evening goes on
const BREAK_MIN = 10; // short pause when nothing is worth it right now
const MIN_SCORE = 0.05; // below this, a pause beats the activity
const ANCHOR_SCORE = 0.9; // concerts this good are planned around, like saved ones
const MEAL = { from: 18 * 60, to: 24 * 60 };

const byStart = (a, b) => a.start - b.start || a.end - b.end || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

function setup(input) {
  const { me = {}, places = [], ageRules = {} } = input;
  const age = ageOf(me, input.year);
  const group = ageGroup(age, ageRules.groups);
  const closes = places.map((p) => p.hours?.close).filter((c) => c != null);
  const until = Math.min(
    input.until ?? (closes.length ? Math.max(...closes) : Infinity),
    ageRules.until?.[group] ?? Infinity
  );
  return {
    me,
    age,
    group,
    until,
    ageRules,
    schedule: input.schedule ?? [],
    places: new Map(places.map((p) => [p.id, p])),
    crowdAt: input.crowdAt ?? (() => 0),
    walkMin: input.walkMin ?? (() => 0),
    waitAt: input.waitAt ?? (() => 0),
    fixed: new Set(input.fixed ?? []),
    visited: input.visited ?? [],
    meal: input.meal ?? MEAL,
  };
}

// Age limits from the data: the activity's, its place's, and the alcohol age.
// Unknown age only passes activities without any limit.
function oldEnough(a, ctx) {
  const need = Math.max(
    a.minAge ?? 0,
    ctx.places.get(a.venueId)?.minAge ?? 0,
    a.alcohol ? ctx.ageRules.alcoholMinAge ?? Infinity : 0
  );
  return need === 0 || (ctx.age != null && ctx.age >= need);
}

// Sold out is never proposed; a saved (fixed) one stays, the person may have a ticket.
const allowed = (a, ctx) =>
  oldEnough(a, ctx) && (a.ticket?.status !== 'soldout' || ctx.fixed.has(a.id));

// When the activity could happen, leaving `from` at t0 and having to reach
// `next` by `limit`. Fixed-time activities can be joined late or left early
// if at least MIN_STAY remains; unsaved ones last at most MAX_STAY.
// Returns { start, end, walk, idle } or null.
function fit(a, ctx, { t0, from, limit, next }) {
  const hours = ctx.places.get(a.venueId)?.hours;
  const walk = from ? ctx.walkMin(from, a.venueId) : 0;
  const arrive = t0 + walk;
  const open = hours?.open ?? -Infinity;
  const latestEnd = Math.min(
    limit - (next ? ctx.walkMin(a.venueId, next) : 0),
    hours?.close ?? Infinity,
    ctx.until
  );
  let start;
  let end;
  if (a.start != null) {
    start = Math.max(a.start, arrive, open);
    end = Math.min(a.end, latestEnd, ctx.fixed.has(a.id) ? Infinity : start + MAX_STAY);
    if (end - start < Math.min(MIN_STAY, a.end - a.start)) return null;
  } else {
    start = Math.max(arrive, open);
    end = start + a.durationMin;
    if (end > latestEnd) return null;
  }
  return { start, end, walk, idle: start - arrive };
}

function evaluate(a, f, ctx, state) {
  const crowd = ctx.crowdAt(a.venueId, f.start);
  const wait = ctx.waitAt(a.venueId, f.start);
  const s = score(a, {
    me: ctx.me,
    crowd,
    wait,
    walk: f.walk,
    idle: f.idle,
    visited: state.visited,
    hungry: state.hungry,
    hungryMin: f.start - state.since,
    group: ctx.group,
    ageRules: ctx.ageRules,
  });
  return { ...s, crowd, wait };
}

function makeStep(a, f, ev, ctx) {
  const step = {
    id: `step-${a.id}`,
    kind: a.kind,
    refId: a.id,
    venueId: a.venueId,
    start: f.start,
    end: f.end,
    status: 'planned',
    reason: reasonFor(a, ev.parts, { crowd: ev.crowd, wait: ev.wait, fills: fillsAt(ctx.crowdAt, a.venueId, f.start) }),
    crowd: Math.round(ev.crowd * 100) / 100,
  };
  if (a.ticket?.required) step.ticket = a.ticket;
  return step;
}

// Every activity that could go into a window, with its fit and score.
function candidates(ctx, state, window) {
  const out = [];
  for (const a of ctx.schedule) {
    if (state.used.has(a.id) || !allowed(a, ctx)) continue;
    if (a.kind === 'food' && !state.hungry) continue;
    const f = fit(a, ctx, window);
    if (!f) continue;
    if (a.kind === 'food' && (f.start < ctx.meal.from || f.start > ctx.meal.to)) continue;
    out.push({ a, f, ev: evaluate(a, f, ctx, state) });
  }
  return out.sort((x, y) => y.ev.total - x.ev.total || (x.a.id < y.a.id ? -1 : 1));
}

function take(steps, state, ctx, { a, f, ev, locked }) {
  const step = makeStep(a, f, ev, ctx);
  if (locked) step.locked = true;
  steps.push(step);
  state.used.add(a.id);
  state.visited.add(a.venueId);
  if (a.kind === 'food') state.hungry = false;
}

// Greedy: the best thing that fits next, until the window is full.
function fillGap(ctx, state, steps, { t, at, limit, next }) {
  while (t < limit) {
    const [best] = candidates(ctx, state, { t0: t, from: at, limit, next });
    if (!best) break;
    if (best.ev.total < MIN_SCORE) {
      t += BREAK_MIN;
      continue;
    }
    take(steps, state, ctx, best);
    t = best.f.end;
    at = best.a.venueId;
  }
  return { t, at };
}

// Fixed points: saved concerts first, then steps the person chose, then
// concerts good enough to plan around (ticket still available).
// None of them overlap, walking included.
function anchors(ctx, state, t0, from, locked) {
  const chosen = [];
  const clash = (x) =>
    chosen.some(
      (c) =>
        x.f.start < c.f.end + ctx.walkMin(c.a.venueId, x.a.venueId) &&
        c.f.start < x.f.end + ctx.walkMin(x.a.venueId, c.a.venueId)
    );
  const window = { t0, from, limit: Infinity, next: null };
  const timed = ctx.schedule.filter((a) => a.start != null && !state.used.has(a.id) && allowed(a, ctx));

  const saved = timed
    .filter((a) => ctx.fixed.has(a.id))
    .map((a) => ({ a, f: fit(a, ctx, window) }))
    .filter((x) => x.f)
    .sort((x, y) => byStart(x.f, y.f));
  for (const x of saved) if (!clash(x)) chosen.push(x);

  for (const s of locked) {
    const a = ctx.schedule.find((x) => x.id === s.refId);
    if (!a || s.start < t0 || state.used.has(a.id) || chosen.some((c) => c.a.id === a.id)) continue;
    const x = { a, f: { start: s.start, end: s.end }, locked: true };
    if (!clash(x)) chosen.push(x);
  }

  const great = timed
    .filter((a) => !ctx.fixed.has(a.id) && a.kind === 'concert')
    .map((a) => ({ a, f: fit(a, ctx, window) }))
    .filter((x) => x.f)
    .map((x) => ({ ...x, total: evaluate(x.a, x.f, ctx, state).total }))
    .filter((x) => x.total >= ANCHOR_SCORE)
    .sort((x, y) => y.total - x.total || (x.a.id < y.a.id ? -1 : 1));
  for (const x of great) if (!clash(x)) chosen.push(x);

  for (const x of chosen) state.used.add(x.a.id);
  return chosen.sort((x, y) => byStart(x.f, y.f));
}

// The whole evening from `now`: done steps first (unchanged), then the plan.
export function planEvening(input) {
  const ctx = setup(input);
  const done = [...(input.done ?? [])].sort(byStart);
  const state = {
    used: new Set([...done.map((s) => s.refId), ...(input.exclude ?? [])]),
    visited: new Set([...ctx.visited, ...done.map((s) => s.venueId)]),
    hungry: !ctx.me.ate && !done.some((s) => s.kind === 'food'),
  };
  let t = Math.max(input.now, ...done.map((s) => s.end));
  state.since = Math.max(t, ctx.meal.from);
  let at = done.at(-1)?.venueId ?? input.from ?? null;

  const fixedPoints = anchors(ctx, state, t, at, input.locked ?? []);
  const steps = [];
  for (let i = 0; i <= fixedPoints.length; i++) {
    const anchor = fixedPoints[i];
    ({ t, at } = fillGap(ctx, state, steps, {
      t,
      at,
      limit: anchor ? anchor.f.start : ctx.until,
      next: anchor?.a.venueId ?? null,
    }));
    if (!anchor) break;
    const after = fixedPoints[i + 1];
    const walk = at ? ctx.walkMin(at, anchor.a.venueId) : 0;
    // A chosen step keeps its time if it can still be reached; otherwise it moves.
    const f =
      anchor.locked && t + walk <= anchor.f.start
        ? { ...anchor.f, walk, idle: anchor.f.start - t - walk }
        : fit(anchor.a, ctx, {
            t0: t,
            from: at,
            limit: after ? after.f.start : Infinity,
            next: after?.a.venueId ?? null,
          });
    if (!f) continue;
    take(steps, state, ctx, { a: anchor.a, f, ev: evaluate(anchor.a, f, ctx, state), locked: anchor.locked });
    t = f.end;
    at = anchor.a.venueId;
  }
  return [...done, ...steps];
}

// Plans again from `now`, keeping done steps, fixed points and locked steps.
// Skipped steps stay in the list (status 'skipped') and are never proposed again.
// opts: { now, from, reason } — reason ('skip' | 'swap' | 'late' | 'full') is
// for the signals log; the plan only depends on the state of the steps.
export function replan(journey, opts = {}) {
  const steps = journey.steps ?? [];
  const skipped = steps.filter((s) => s.status === 'skipped');
  const fresh = planEvening({
    ...journey,
    now: opts.now ?? journey.now,
    from: opts.from ?? journey.from,
    done: steps.filter((s) => s.status === 'done'),
    locked: steps.filter((s) => s.status === 'planned' && s.locked),
    exclude: [...(journey.exclude ?? []), ...skipped.map((s) => s.refId)],
  });
  return [...fresh, ...skipped].sort(byStart);
}

// Up to n other things that fit in the same slot as step `stepId`
// (between the previous step and the next), best first, one per place.
// Each option is a planned step plus its `score`.
export function alternatives(journey, stepId, n = 3) {
  const ctx = setup(journey);
  const steps = (journey.steps ?? []).filter((s) => s.status !== 'skipped').sort(byStart);
  const i = steps.findIndex((s) => s.id === stepId);
  if (i < 0) return [];
  const step = steps[i];
  const prev = steps[i - 1];
  const next = steps[i + 1];
  const state = {
    used: new Set([...steps.map((s) => s.refId), ...(journey.exclude ?? [])]),
    visited: new Set([...ctx.visited, ...steps.slice(0, i).map((s) => s.venueId)]),
    hungry: step.kind === 'food' || (!ctx.me.ate && !steps.some((s) => s.kind === 'food')),
  };
  const t0 = Math.max(prev?.end ?? -Infinity, journey.now ?? -Infinity);
  state.since = Number.isFinite(t0) ? t0 : step.start;
  const options = [];
  const places = new Set();
  for (const c of candidates(ctx, state, {
    t0: Number.isFinite(t0) ? t0 : step.start,
    from: prev?.venueId ?? journey.from ?? null,
    limit: next ? next.start : ctx.until,
    next: next?.venueId ?? null,
  })) {
    if (options.length >= n) break;
    if (places.has(c.a.venueId)) continue;
    places.add(c.a.venueId);
    options.push({ ...makeStep(c.a, c.f, c.ev, ctx), score: c.ev.total });
  }
  return options;
}
