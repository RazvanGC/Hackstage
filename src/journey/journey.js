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
  const next = { ...j, checkedInAt: at, birthYear: birthYear ?? j.birthYear, now };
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
    steps: setStep(j, stepId, { locked: true }),
    signals: [...j.signals, signal('accept', step.refId, at, { now, stepId, venueId: step.venueId })],
  };
}

// Save / unsave a concert. After check-in the plan follows.
export function toggleFixed(j, refId, ctx) {
  const fixed = j.fixed.includes(refId) ? j.fixed.filter((id) => id !== refId) : [...j.fixed, refId];
  const next = { ...j, fixed };
  return j.checkedInAt ? withReplan(next, ctx, 'save') : next;
}

// Late, or a zone filled up: plan the rest again from now.
export function refresh(j, ctx, reason = 'late') {
  return j.checkedInAt ? withReplan(j, ctx, reason) : j;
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
