// Journey state („Seara ta”): check-in, the steps of the evening and what the
// person did with them. Pure transitions over a plain object, so Node tests
// can run them; the app keeps the object in AppState (src/state/AppState.js).
//
// Supabase later (Marius): the object maps to the tables
//   journeys         checkedInAt, birthYear, fixed, visited, exclude
//   journey_steps    steps[]
//   journey_signals  signals[]
//
// Every transition takes ctx = { now, at, input }:
//   now    minute of the evening (src/lib/clock.js)
//   at     ISO timestamp, for the signals
//   input  planner input without the journey's own parts (see planner.js):
//          { me, year, schedule, places, ageRules, walkMin, crowdAt, waitAt, from,
//            fixed (concerts saved in the profile) }
import { alternatives, planEvening, replan } from './planner.js';

export const initialJourney = ({ birthYear = null } = {}) => ({
  checkedInAt: null, // ISO, „Am ajuns” (later: automatic, from the geofence)
  birthYear, // asked once at check-in if missing
  fixed: [], // concerts saved from the journey itself (the profile's come in input.fixed)
  visited: [], // places visited this edition
  exclude: [], // activities swapped away from: not proposed again
  steps: [],
  signals: [], // { type, refId, at, context } for the ML model
  now: null, // minute of the last change
  replanned: null, // 'late' | 'full' | 'soldout' when the plan changed by itself, until the next action
});

const uniq = (list) => [...new Set(list)];
const signal = (type, refId, at, context) => ({ type, refId, at, context });

// The journey's own parts (fixed, visited, …) on top of the shared input.
// The birth year answered at check-in wins over anything else about the age.
// Fixed points: the concerts saved in the profile (input.fixed, the bookmark
// on Home) plus the journey's own. They count as saved for the score too
// („Salvat de tine”).
function plannerInput(j, input) {
  const me = { ...input.me };
  if (j.birthYear != null) {
    me.birthYear = j.birthYear;
    delete me.age;
  }
  const fixed = uniq([...(input.fixed ?? []), ...j.fixed]);
  return {
    ...input,
    me: { ...me, saved: uniq([...(me.saved ?? []), ...fixed]) },
    fixed,
    visited: j.visited,
    exclude: j.exclude,
    steps: j.steps,
    now: j.now,
  };
}

const findStep = (j, stepId) => j.steps.find((s) => s.id === stepId);
const setStep = (j, stepId, change) => j.steps.map((s) => (s.id === stepId ? { ...s, ...change } : s));

function withReplan(j, { now, input }, reason) {
  const next = { ...j, now };
  return { ...next, steps: replan(plannerInput(next, input), { now, reason }) };
}

// „Am ajuns”: plans the whole evening. birthYear: answer to the one question.
export function checkIn(j, { now, at, input }, { birthYear } = {}) {
  if (j.checkedInAt) return j;
  const next = { ...j, checkedInAt: at, birthYear: birthYear ?? j.birthYear, now, replanned: null };
  return {
    ...next,
    steps: planEvening(plannerInput(next, input)),
    signals: [...j.signals, signal('checkin', null, at, { now })],
  };
}

// Tapped the step (later: stayed a few minutes in its zone). Ending early
// frees the rest of the slot; the plan doesn't move.
export function markDone(j, stepId, { now, at }) {
  const step = findStep(j, stepId);
  if (!step || step.status !== 'planned') return j;
  const end = now > step.start && now < step.end ? now : step.end;
  return {
    ...j,
    now,
    replanned: null,
    steps: setStep(j, stepId, { status: 'done', end }),
    visited: uniq([...j.visited, step.venueId]),
    signals: [...j.signals, signal('done', step.refId, at, { now, stepId, venueId: step.venueId, planned: [step.start, step.end] })],
  };
}

// „Sari”: never proposed again, the rest is planned again.
export function skip(j, stepId, ctx) {
  const step = findStep(j, stepId);
  if (!step || step.status !== 'planned') return j;
  const next = {
    ...j,
    replanned: null,
    steps: setStep(j, stepId, { status: 'skipped' }),
    signals: [...j.signals, signal('skip', step.refId, ctx.at, { now: ctx.now, stepId, venueId: step.venueId, reason: step.reason })],
  };
  return withReplan(next, ctx, 'skip');
}

// Variants for „Schimbă”, best first.
export function options(j, stepId, input, n = 3) {
  return alternatives(plannerInput(j, input), stepId, n);
}

// „Schimbă”: an option from options() takes the step's place and is kept
// on later replans; the old activity isn't proposed again.
export function swap(j, stepId, option, { now, at }) {
  const step = findStep(j, stepId);
  if (!step || step.status !== 'planned' || !option) return j;
  const chosen = { ...option, status: 'planned', locked: true };
  delete chosen.score;
  return {
    ...j,
    now,
    replanned: null,
    exclude: uniq([...j.exclude, step.refId]),
    steps: j.steps.map((s) => (s.id === stepId ? chosen : s)),
    signals: [...j.signals, signal('swap', option.refId, at, { now, stepId, from: step.refId, score: option.score })],
  };
}

// „Du-mă acolo”: the person is going, so the step stays on later replans.
export function accept(j, stepId, { now, at }) {
  const step = findStep(j, stepId);
  if (!step || step.status !== 'planned') return j;
  return {
    ...j,
    now,
    replanned: null,
    steps: setStep(j, stepId, { locked: true }),
    signals: [...j.signals, signal('accept', step.refId, at, { now, stepId, venueId: step.venueId })],
  };
}

// Save / unsave a concert. After check-in the plan follows.
export function toggleFixed(j, refId, ctx) {
  const fixed = j.fixed.includes(refId) ? j.fixed.filter((id) => id !== refId) : [...j.fixed, refId];
  const next = { ...j, fixed, replanned: null };
  return j.checkedInAt ? withReplan(next, ctx, 'save') : next;
}

// Plans by itself (see replanReason). They show „Traseu refăcut” until the next action.
const AUTO = ['late', 'full', 'soldout'];

// Late, a zone filled up or a ticket sold out (see replanReason): plans the
// rest again from now. 'save' (the bookmark) doesn't show „Traseu refăcut”.
export function refresh(j, ctx, reason = 'late') {
  if (!j.checkedInAt) return j;
  const auto = AUTO.includes(reason);
  const next = withReplan({ ...j, replanned: auto ? reason : null }, ctx, reason);
  if (!auto) return next;
  return { ...next, signals: [...next.signals, signal('replan', null, ctx.at, { now: ctx.now, reason })] };
}

// ---- replanning by itself, reminders -------------------------------------------

export const LATE_MIN = 15; // behind the plan by this much: plan again
export const FILLS = { min: 0.5, rise: 0.2 }; // crowd at least `min`, and `rise` above the planned one
export const LEAVE_NOTICE = 5; // the reminder comes this many minutes before leaving

// Should the evening be planned again by itself? 'late' | 'full' | 'soldout' | null.
// Checked every minute and when the crowd data changes (JourneyWatcher).
//   late  the next step should have started LATE_MIN ago and nothing was done
//         since, or its time is over. A step the person chose („Du-mă acolo”,
//         „Schimbă”, a saved concert) only counts once its time is over.
//   full  a step ahead (not started, not chosen) has a place that, at its
//         time, is now at least FILLS.min full and FILLS.rise above the crowd
//         it was planned with (step.crowd). The planner reads the same
//         forecast for every step, so not only the next one counts.
//   soldout  a step ahead (not chosen) needs a ticket that the organizer has
//         since marked sold out (organizer panel). A chosen one stays: the
//         person may already have a ticket.
// fixed: the concerts saved in the profile (input.fixed).
// schedule: tonight's activities with the current ticket states (input.schedule).
export function replanReason(j, { now, crowdAt, fixed = [], schedule = [] }) {
  if (!j.checkedInAt) return null;
  const step = currentStep(j);
  if (!step) return null;
  const chosen = (s) => s.locked || fixed.includes(s.refId) || j.fixed.includes(s.refId);
  if (now >= step.end) return 'late';
  if (!chosen(step) && now >= Math.max(step.start, j.now ?? -Infinity) + LATE_MIN) return 'late';
  const fills = (s) => {
    const crowd = crowdAt(s.venueId, s.start);
    return crowd >= FILLS.min && crowd - s.crowd >= FILLS.rise;
  };
  const ahead = activeSteps(j).filter((s) => s.status === 'planned' && s.start > now && !chosen(s));
  const status = new Map(schedule.map((a) => [a.id, a.ticket?.status]));
  if (ahead.some((s) => s.ticket?.required && status.get(s.refId) === 'soldout')) return 'soldout';
  return ahead.some((s) => s.crowd != null && fills(s)) ? 'full' : null;
}

// Local notifications, one per planned step, LEAVE_NOTICE minutes before
// leaving for it: its start minus the walk from the step before (or from
// `from`). None for a step at the same place as the one before, or when
// that time is already past.
// → [{ id, stepId, at (minute), start, walk, venueId, refId }]
export function reminders(j, { now, walkMin, from = 'gate' }) {
  const steps = activeSteps(j);
  return steps.flatMap((s, i) => {
    const prev = steps[i - 1]?.venueId ?? from;
    if (s.status !== 'planned' || prev === s.venueId) return [];
    const walk = walkMin(prev, s.venueId);
    const at = s.start - walk - LEAVE_NOTICE;
    if (at <= now) return [];
    return [{ id: `journey-${s.id}`, stepId: s.id, at, start: s.start, walk, venueId: s.venueId, refId: s.refId }];
  });
}

// Any other signal for the ML model (e.g. dwell from the geofence: Razvan).
export function logSignal(j, type, refId, { at, now }, context = {}) {
  return { ...j, signals: [...j.signals, signal(type, refId, at, { now, ...context })] };
}

// ---- derived -----------------------------------------------------------------

export const activeSteps = (j) => j.steps.filter((s) => s.status !== 'skipped');

// The next thing to do.
export const currentStep = (j) => activeSteps(j).find((s) => s.status === 'planned') ?? null;

// venueIds: the places that count for „locuri descoperite X/7”.
export function progress(j, venueIds) {
  const steps = activeSteps(j);
  const been = new Set([...j.visited, ...steps.filter((s) => s.status === 'done').map((s) => s.venueId)]);
  return {
    done: steps.filter((s) => s.status === 'done').length,
    total: steps.length,
    discovered: venueIds.filter((id) => been.has(id)).length,
    places: venueIds.length,
  };
}

// End of the evening (and Nibiru Wrapped later).
export function summary(j, venueIds) {
  const done = j.steps.filter((s) => s.status === 'done');
  return {
    ...progress(j, venueIds),
    steps: done,
    music: done.filter((s) => s.kind === 'concert').map((s) => s.refId),
  };
}
