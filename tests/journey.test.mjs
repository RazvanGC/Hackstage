import test from 'node:test';
import assert from 'node:assert/strict';
import { AGE_RULES, DEMO, PLACE_INFO, SCHEDULE } from '../src/data/schedule.js';
import { CONCERTS } from '../src/data/concerts.js';
import { makeTiming } from '../src/data/timing.js';
import { alternatives, planEvening, replan } from '../src/journey/planner.js';
import { ageGroup, score } from '../src/journey/score.js';
import {
  accept,
  activeSteps,
  checkIn,
  currentStep,
  initialJourney,
  logSignal,
  markDone,
  options,
  progress,
  refresh,
  reminders,
  replanReason,
  skip,
  summary,
  swap,
  toggleFixed,
  FILLS,
  LATE_MIN,
  LEAVE_NOTICE,
} from '../src/journey/journey.js';
import { toMin } from '../src/lib/clock.js';
import { askAge, birthYearChoices, readAge, writeAge } from '../src/journey/age.js';
import { withTickets } from '../src/organizer/panel.js';

// ---- fixtures ----------------------------------------------------------------

const WALK = 4;
const walkMin = (a, b) => (a && b && a !== b ? WALK : 0);
const flat = (level) => () => level;

// The real demo schedule with simple, predictable timing.
const places = Object.entries(PLACE_INFO).map(([id, info]) => ({ id, ...info }));
const adult = { age: 23, tastes: ['Pop', 'Petrecere'], likedPlaces: [], saved: [] };
const demo = (extra = {}) => ({
  now: DEMO.now,
  me: adult,
  schedule: SCHEDULE,
  places,
  ageRules: AGE_RULES,
  walkMin,
  crowdAt: flat(0.5),
  from: 'gate',
  ...extra,
});

const activity = (id) => SCHEDULE.find((a) => a.id === id);
const planned = (steps) => steps.filter((s) => s.status !== 'skipped');
const refIds = (steps) => steps.map((s) => s.refId);

// Small hand-made evening: two places that are the same in everything but name.
const twin = (id, venueId) => ({
  id,
  kind: 'ride',
  venueId,
  title: id,
  start: null,
  end: null,
  durationMin: 30,
  genres: [],
  minAge: null,
  ticket: null,
});
const twinsInput = (visited) => ({
  now: toMin('20:00'),
  until: toMin('20:40'),
  me: { age: 30 },
  schedule: [twin('x-ride', 'x'), twin('y-ride', 'y')],
  places: [{ id: 'x' }, { id: 'y' }],
  ageRules: AGE_RULES,
  walkMin,
  crowdAt: flat(0.3),
  visited,
});

function assertValid(steps, input) {
  const until = input.until ?? toMin('04:00');
  const list = planned(steps);
  for (const [i, s] of list.entries()) {
    const a = activity(s.refId) ?? input.schedule.find((x) => x.id === s.refId);
    const hours = input.places.find((p) => p.id === s.venueId)?.hours;
    assert.ok(s.end > s.start, `${s.id} has a length`);
    assert.ok(s.end <= until, `${s.id} ends before until`);
    if (s.status === 'planned') assert.ok(s.start >= input.now, `${s.id} starts after now`);
    if (hours) assert.ok(s.start >= hours.open && s.end <= hours.close, `${s.id} inside opening hours`);
    if (a.start != null) assert.ok(s.start >= a.start && s.end <= a.end, `${s.id} inside its set`);
    const prev = list[i - 1];
    if (prev) {
      const walk = input.walkMin(prev.venueId, s.venueId);
      assert.ok(s.start >= prev.end + walk, `${prev.id} → ${s.id} don't overlap, walk included`);
    }
  }
}

// ---- planEvening -------------------------------------------------------------

test('no overlaps, inside opening hours and until, at any time of the evening', () => {
  for (const now of ['18:00', '20:00', '22:15', '00:30'].map(toMin)) {
    for (const me of [adult, { age: 14 }, { age: 40, tastes: ['Stand-up'] }]) {
      for (const until of [undefined, toMin('23:30')]) {
        const input = demo({ now, me, until });
        const steps = planEvening(input);
        if (now < (until ?? Infinity)) assert.ok(steps.length > 0, 'something is planned');
        assertValid(steps, input);
      }
    }
  }
});

test('the age group can end the evening earlier (from ageRules.until)', () => {
  const ageRules = { ...AGE_RULES, until: { ...AGE_RULES.until, sub16: toMin('23:00') } };
  const kid = planEvening(demo({ me: { age: 13 }, ageRules }));
  assert.ok(kid.every((s) => s.end <= toMin('23:00')));
  const adultSteps = planEvening(demo({ ageRules }));
  assert.ok(adultSteps.some((s) => s.end > toMin('23:00')));
});

test('places that are closed are not proposed (Hype Play closes at 22:00)', () => {
  const steps = planEvening(demo({ me: { age: 10 } }));
  assert.ok(!steps.some((s) => s.venueId === 'hype'));
  const early = planEvening(demo({ now: toMin('19:00'), me: { age: 10 } }));
  assert.ok(early.some((s) => s.venueId === 'hype'), 'open earlier in the evening');
});

test('minAge filters activities; unknown age only gets activities without a limit', () => {
  const schedule = SCHEDULE.map((a) => (a.id === 'standup-late' ? { ...a, minAge: 18 } : a));
  const fan = { tastes: ['Stand-up'] };
  const has = (me) => refIds(planEvening(demo({ schedule, me }))).includes('standup-late');
  assert.equal(has({ ...fan, age: 16 }), false);
  assert.equal(has({ ...fan }), false);
  assert.equal(has({ ...fan, age: 20 }), true);

  const placesWithLimit = places.map((p) => (p.id === 'thefool' ? { ...p, minAge: 18 } : p));
  const steps = planEvening(demo({ places: placesWithLimit, me: { ...fan, age: 16 } }));
  assert.ok(!steps.some((s) => s.venueId === 'thefool'), 'minAge on the place counts too');
});

test('alcohol is never proposed under 18 or when the age is unknown', () => {
  const lover = { tastes: ['Petrecere'], likedPlaces: ['beraria'] };
  const has = (me) => refIds(planEvening(demo({ me }))).includes('ursus');
  assert.equal(has({ ...lover, age: 17 }), false);
  assert.equal(has({ ...lover }), false);
  assert.equal(has({ ...lover, age: 25 }), true);
  // birthYear works too
  assert.equal(refIds(planEvening(demo({ me: { ...lover, birthYear: 2012 }, year: 2027 }))).includes('ursus'), false);
});

test('sold out concerts are not proposed, even to the biggest fan', () => {
  assert.equal(activity('arena-headliner').ticket.status, 'soldout');
  const fan = { age: 25, tastes: ['Electronic'], likedPlaces: ['arena'] };
  for (const now of ['22:15', '23:20'].map(toMin)) {
    assert.ok(!refIds(planEvening(demo({ now, me: fan }))).includes('arena-headliner'));
  }
});

test('separate-ticket steps carry the ticket, included ones do not', () => {
  const steps = planEvening(demo({ fixed: ['luis-gabriel', 'irina-rimes'] }));
  const luis = steps.find((s) => s.refId === 'luis-gabriel');
  assert.equal(luis.ticket.price, 79);
  assert.match(luis.ticket.url, /^https:\/\/nibiru\.net/);
  assert.equal(steps.find((s) => s.refId === 'irina-rimes').ticket, undefined);
});

test('fixed points stay, whole set, even when the place is crowded', () => {
  const crowdAt = (id) => (id === 'beraria' ? 1 : 0.3);
  const input = demo({ crowdAt, fixed: ['luis-gabriel'], me: { ...adult, saved: ['luis-gabriel'] } });
  const steps = planEvening(input);
  const luis = steps.find((s) => s.refId === 'luis-gabriel');
  assert.ok(luis, 'saved concert is in the plan');
  assert.equal(luis.start, toMin('23:30'));
  assert.equal(luis.end, toMin('01:00'));
  assert.equal(luis.reason, 'Salvat de tine');
  assertValid(steps, input);
});

test('a saved concert that sold out stays (the person may have a ticket)', () => {
  const steps = planEvening(demo({ fixed: ['arena-headliner'], me: { ...adult, saved: ['arena-headliner'] } }));
  const step = steps.find((s) => s.refId === 'arena-headliner');
  assert.ok(step);
  assert.equal(step.reason, 'Ai bilet? Mergi acolo');
  assert.equal(step.ticket.status, 'soldout', 'the UI shows sold out instead of a buy button');
});

test('one food step, inside the meal window, and none after eating', () => {
  for (const now of ['18:00', '20:00', '22:15'].map(toMin)) {
    const food = planEvening(demo({ now })).filter((s) => s.kind === 'food');
    assert.equal(food.length, 1, `one food step from ${now}`);
    assert.ok(food[0].start >= toMin('18:00') && food[0].start <= toMin('00:00'));
  }
  assert.equal(planEvening(demo({ me: { ...adult, ate: true } })).filter((s) => s.kind === 'food').length, 0);
});

test('exploration bonus changes the order', () => {
  assert.equal(planEvening(twinsInput([]))[0].venueId, 'x', 'tie broken by id');
  assert.equal(planEvening(twinsInput(['x']))[0].venueId, 'y');
  assert.equal(planEvening(twinsInput(['y']))[0].venueId, 'x');
  assert.equal(planEvening(twinsInput(['y']))[0].reason, 'Nou pentru tine');
});

test('crowded places lose to quiet ones', () => {
  const input = { ...twinsInput([]), crowdAt: (id) => (id === 'x' ? 0.95 : 0.3) };
  assert.equal(planEvening(input)[0].venueId, 'y');
});

test('same input, same plan', () => {
  assert.deepEqual(planEvening(demo()), planEvening(demo()));
});

// ---- replan / alternatives ---------------------------------------------------

test('replan keeps done steps and fixed points, never brings back skipped ones', () => {
  const input = demo({ fixed: ['luis-gabriel'] });
  const first = planEvening(input);
  const [a, b] = first;
  assert.notEqual(a.refId, 'luis-gabriel');
  const steps = first.map((s) =>
    s.id === a.id ? { ...s, status: 'done' } : s.id === b.id ? { ...s, status: 'skipped' } : s
  );
  const now = a.end + 5;
  const next = replan({ ...input, steps }, { now, reason: 'skip' });

  assert.deepEqual(
    next.find((s) => s.id === a.id),
    { ...a, status: 'done' },
    'done step unchanged'
  );
  assert.equal(next.filter((s) => s.refId === a.refId).length, 1, 'done step not repeated');
  assert.equal(next.filter((s) => s.refId === b.refId).length, 1, 'skipped step only as history');
  assert.equal(next.find((s) => s.refId === b.refId).status, 'skipped');
  assert.ok(refIds(next).includes('luis-gabriel'), 'fixed point kept');
  assert.ok(planned(next).every((s) => s.status === 'done' || s.start >= now));
  assertValid(next, { ...input, now });
});

test('replan when late moves the rest of the evening', () => {
  const input = demo();
  const steps = planEvening(input);
  const late = steps[0].start + 20;
  const next = replan({ ...input, steps }, { now: late, reason: 'late' });
  assert.ok(next.every((s) => s.start >= late));
  assertValid(next, { ...input, now: late });
});

test('alternatives fit the same slot, skip what is planned, one per place', () => {
  const input = demo();
  const steps = planEvening(input);
  const i = 1;
  const options = alternatives({ ...input, steps }, steps[i].id, 3);
  assert.ok(options.length > 0 && options.length <= 3);
  const inPlan = new Set(refIds(steps));
  const prev = steps[i - 1];
  const next = steps[i + 1];
  for (const o of options) {
    assert.ok(!inPlan.has(o.refId));
    assert.ok(o.start >= prev.end + walkMin(prev.venueId, o.venueId));
    if (next) assert.ok(o.end + walkMin(o.venueId, next.venueId) <= next.start);
    assert.equal(typeof o.score, 'number');
  }
  assert.equal(new Set(options.map((o) => o.venueId)).size, options.length);
  for (let k = 1; k < options.length; k++) assert.ok(options[k - 1].score >= options[k].score);
  assert.deepEqual(alternatives({ ...input, steps }, 'nope'), []);
});

// ---- score / data ------------------------------------------------------------

test('age groups and their weights', () => {
  const groups = AGE_RULES.groups;
  assert.deepEqual([10, 16, 17, 18, 24, 25, 34, 35, 70].map((age) => ageGroup(age, groups)), [
    'sub16', '16-17', '16-17', '18-24', '18-24', '25-34', '25-34', '35+', '35+',
  ]);
  assert.equal(ageGroup(null, groups), null);
  const ride = activity('roata');
  const at = (age) => score(ride, { me: {}, group: ageGroup(age, groups), ageRules: AGE_RULES, visited: ['parc'] }).total;
  assert.ok(at(12) > at(40), 'the park weighs more for kids');
});

test('demo schedule: valid data, real artists kept, unknown limits left null', () => {
  const kinds = new Set(['concert', 'ride', 'show', 'museum', 'food', 'chill']);
  for (const a of SCHEDULE) {
    assert.ok(kinds.has(a.kind), a.id);
    assert.ok(PLACE_INFO[a.venueId], `${a.id} has a place`);
    assert.ok(a.start != null ? a.end > a.start : a.durationMin > 0, a.id);
    assert.equal(a.minAge, null);
    if (a.ticket) assert.ok(['available', 'few', 'soldout', null].includes(a.ticket.status), a.id);
  }
  assert.equal(new Set(SCHEDULE.map((a) => a.id)).size, SCHEDULE.length, 'unique ids');
  assert.equal(activity('irina-rimes').ticket.required, false, 'Promenada is in the base ticket');
  assert.equal(activity('luis-gabriel').ticket.required, true, 'Berăria has its own ticket');
  assert.equal(PLACE_INFO.promenada.hours.open, toMin('17:00'));
});

test('demo schedule: real concerts come from CONCERTS, one programme', () => {
  const tonight = SCHEDULE.filter((a) => CONCERTS.some((c) => c.id === a.id));
  assert.deepEqual(tonight.map((a) => a.id).sort(), ['irina-rimes', 'luis-gabriel']);
  for (const a of tonight) {
    const c = CONCERTS.find((x) => x.id === a.id);
    assert.equal(a.title, c.artist);
    assert.equal(a.venueId, c.areaId);
    assert.equal(a.start, toMin(c.start));
    assert.equal(a.end, toMin(c.end));
    assert.equal(a.ticket.status, c.tickets ?? null);
    assert.deepEqual(a.genres, [c.genre]);
    assert.equal(a.ticket.price, c.price ?? null);
    assert.equal(a.ticket.url, c.price ? c.url : null);
  }
});

test('concerts: `when` and `live` follow the set times and the demo clock (22:15)', () => {
  const byId = Object.fromEntries(CONCERTS.map((c) => [c.id, c]));
  assert.deepEqual([byId['irina-rimes'].when, byId['irina-rimes'].live], ['Acum', true]);
  assert.deepEqual([byId['luis-gabriel'].when, byId['luis-gabriel'].live], ['Azi · 23:30', false]);
  assert.equal(byId['iuly-neamtu'].when, '4 iulie');
  assert.equal(byId['leo-balkan-fire'].when, '19 august');
});

test('timing: walkMin from x/y, crowdAt from snapshots and forecast', () => {
  const now = toMin('22:00');
  const spots = [
    { id: 'a', x: 0, y: 0, crowd: [0.2, 0.4, 0.6], forecast: { 30: 0.9, 60: 0.3 } },
    { id: 'b', x: 300, y: 400, crowd: [0.5], wait: 10 },
  ];
  const t = makeTiming(spots, now);
  assert.equal(t.walkMin('a', 'a'), 0);
  assert.equal(t.walkMin('a', 'b'), t.walkMin('b', 'a'));
  assert.equal(t.walkMin('a', 'b'), Math.round((500 * 1.3) / 70));
  assert.equal(t.crowdAt('a', now), 0.6);
  assert.equal(t.crowdAt('a', now - 10), 0.4);
  assert.ok(Math.abs(t.crowdAt('a', now - 15) - 0.3) < 1e-9, 'between two snapshots');
  assert.equal(t.crowdAt('a', now - 120), 0.2);
  assert.equal(t.crowdAt('a', now + 30), 0.9);
  assert.equal(t.crowdAt('a', now + 60), 0.3);
  assert.equal(t.crowdAt('a', now + 200), 0.3);
  assert.equal(t.crowdAt('b', now + 30), 0.5, 'no forecast: stays as now');
  assert.equal(t.crowdAt('nope', now), 0);
  assert.equal(t.waitAt('b', now), 10);
  assert.equal(t.waitAt('a', now), 0);
});

// ---- locked steps / journey state --------------------------------------------

test('locked steps (swap, „Du-mă acolo”) survive a replan at their time', () => {
  const input = demo();
  const first = planEvening(input);
  const target = first[2];
  const options = alternatives({ ...input, steps: first }, target.id, 3);
  const chosen = { ...options[0], locked: true };
  delete chosen.score;
  const steps = first.map((s) => (s.id === target.id ? chosen : s));
  const skipped = steps.map((s, i) => (i === 0 ? { ...s, status: 'skipped' } : s));
  const next = replan({ ...input, steps: skipped }, { now: input.now });
  const kept = next.find((s) => s.refId === chosen.refId);
  assert.ok(kept?.locked, 'chosen step kept');
  assert.equal(kept.start, chosen.start);
  assertValid(next, input);
});

const ctxAt = (now, input = demo({ year: DEMO.year })) => ({ now, at: `t${now}`, input });

test('journey: check-in plans the evening once and logs a signal', () => {
  const j0 = initialJourney({ birthYear: null });
  const j1 = checkIn(j0, ctxAt(DEMO.now), { birthYear: 2004 });
  assert.equal(j1.checkedInAt, `t${DEMO.now}`);
  assert.equal(j1.birthYear, 2004);
  assert.ok(j1.steps.length > 0);
  assert.deepEqual(j1.signals.map((s) => s.type), ['checkin']);
  assert.equal(checkIn(j1, ctxAt(DEMO.now + 30)), j1, 'second check-in does nothing');
  assert.deepEqual(currentStep(j1), j1.steps[0]);
});

test('journey: the age answered at check-in filters the plan', () => {
  const kid = checkIn(initialJourney(), ctxAt(DEMO.now), { birthYear: 2013 });
  const lover = demo({ year: DEMO.year, me: { age: 30, tastes: ['Petrecere'], likedPlaces: ['beraria'] } });
  const grown = checkIn(initialJourney(), ctxAt(DEMO.now, lover), { birthYear: 1995 });
  const young = checkIn(initialJourney(), ctxAt(DEMO.now, lover), { birthYear: 2011 });
  assert.ok(!kid.steps.some((s) => s.refId === 'ursus'));
  assert.ok(grown.steps.some((s) => s.refId === 'ursus'));
  assert.ok(!young.steps.some((s) => s.refId === 'ursus'), 'the answer wins over an older age in the profile');
});

test('journey: „Sari” at the age question plans only activities without an age limit', () => {
  // The profile no longer brings a year (useMe: birthYear null), nothing answered.
  const lover = demo({ year: DEMO.year, me: { birthYear: null, tastes: ['Petrecere'], likedPlaces: ['beraria'] } });
  const skipped = checkIn(initialJourney(), ctxAt(DEMO.now, lover));
  assert.equal(skipped.birthYear, null);
  assert.ok(skipped.steps.length > 0, 'still gets an evening');
  assert.ok(!skipped.steps.some((s) => s.refId === 'ursus'), 'no alcohol for an unknown age');
  const answered = checkIn(initialJourney(), ctxAt(DEMO.now, lover), { birthYear: 1995 });
  assert.ok(answered.steps.some((s) => s.refId === 'ursus'));
});

test('age question: years offered, what is saved and when to ask', () => {
  const { years, initial } = birthYearChoices(DEMO.year);
  assert.equal(years[0], DEMO.year - 90);
  assert.equal(years.at(-1), DEMO.year - 6);
  assert.ok(years.includes(initial));
  assert.equal(initial, DEMO.year - 20);

  assert.deepEqual(readAge(writeAge(2004)), { birthYear: 2004, asked: true });
  assert.deepEqual(readAge(writeAge(null)), { birthYear: null, asked: true }, '„Sari” is remembered');
  for (const raw of [null, '', '{', '{"birthYear":2004}', '{"asked":true,"birthYear":"2004"}'])
    assert.equal(readAge(raw).birthYear, null, `broken value: ${raw}`);
  assert.equal(readAge('{"asked":true,"birthYear":"x"}').asked, true);

  assert.equal(askAge({ loaded: false, asked: true, birthYear: 2004 }), true, 'not read yet: ask');
  assert.equal(askAge({ loaded: true, asked: false, birthYear: null }), true);
  assert.equal(askAge({ loaded: true, asked: true, birthYear: null }), false, 'skipped: not again');
  assert.equal(askAge({ loaded: true, asked: false, birthYear: 2004 }), false, 'known from the profile');
});

test('journey: done marks the step, the place and frees the rest of the slot', () => {
  const j1 = checkIn(initialJourney({ birthYear: 2004 }), ctxAt(DEMO.now));
  const step = j1.steps[0];
  const mid = step.start + 10;
  const j2 = markDone(j1, step.id, ctxAt(mid));
  const done = j2.steps.find((s) => s.id === step.id);
  assert.equal(done.status, 'done');
  assert.equal(done.end, mid);
  assert.ok(j2.visited.includes(step.venueId));
  assert.equal(j2.signals.at(-1).type, 'done');
  assert.equal(markDone(j2, step.id, ctxAt(mid + 1)), j2, 'already done');
  assert.equal(progress(j2, ['promenada', 'beraria', 'arena']).done, 1);
});

test('journey: skip replans, keeps done steps and never proposes the skipped one again', () => {
  let j = checkIn(initialJourney({ birthYear: 2004 }), ctxAt(DEMO.now));
  const [a, b] = j.steps;
  j = markDone(j, a.id, ctxAt(a.end));
  j = skip(j, b.id, ctxAt(a.end + 2));
  assert.equal(j.steps.find((s) => s.id === a.id).status, 'done');
  assert.equal(j.steps.filter((s) => s.refId === b.refId).map((s) => s.status).join(), 'skipped');
  assert.ok(!activeSteps(j).some((s) => s.refId === b.refId));
  assert.deepEqual(j.signals.map((s) => s.type), ['checkin', 'done', 'skip']);
  assertValid(j.steps, { ...demo(), now: a.end + 2 });
});

test('journey: swap puts the option in place, keeps it on replan, excludes the old one', () => {
  let j = checkIn(initialJourney({ birthYear: 2004 }), ctxAt(DEMO.now));
  const target = j.steps[1];
  const [option] = options(j, target.id, demo());
  j = swap(j, target.id, option, ctxAt(DEMO.now + 1));
  assert.ok(j.steps.some((s) => s.refId === option.refId && s.locked && s.score === undefined));
  assert.ok(!j.steps.some((s) => s.refId === target.refId));
  assert.ok(j.exclude.includes(target.refId));
  assert.equal(j.signals.at(-1).type, 'swap');
  assert.equal(j.signals.at(-1).context.from, target.refId);

  j = skip(j, j.steps[0].id, ctxAt(DEMO.now + 2));
  assert.ok(j.steps.some((s) => s.refId === option.refId && s.status === 'planned'), 'swap kept');
  assert.ok(!j.steps.some((s) => s.refId === target.refId), 'old one not back');
});

test('journey: accept locks the step; saving a concert after check-in replans around it', () => {
  let j = checkIn(initialJourney({ birthYear: 2004 }), ctxAt(DEMO.now));
  j = accept(j, j.steps[0].id, ctxAt(DEMO.now));
  assert.equal(j.steps[0].locked, true);
  assert.equal(j.signals.at(-1).type, 'accept');

  j = toggleFixed(j, 'standup-late', ctxAt(DEMO.now + 1));
  const show = j.steps.find((s) => s.refId === 'standup-late');
  assert.ok(show, 'saved show planned');
  assert.equal(show.reason, 'Salvat de tine');
  j = toggleFixed(j, 'standup-late', ctxAt(DEMO.now + 2));
  assert.ok(!j.fixed.includes('standup-late'));

  const before = toggleFixed(initialJourney(), 'luis-gabriel', ctxAt(DEMO.now));
  assert.deepEqual(before.fixed, ['luis-gabriel']);
  assert.deepEqual(before.steps, [], 'no plan before check-in');
  assert.ok(checkIn(before, ctxAt(DEMO.now), { birthYear: 2004 }).steps.some((s) => s.refId === 'luis-gabriel'));
});

test('journey: concerts saved in the profile (input.fixed) are fixed points', () => {
  const withSaved = (fixed) => demo({ year: DEMO.year, fixed });
  const j = checkIn(initialJourney({ birthYear: 2004 }), ctxAt(DEMO.now));
  assert.ok(!j.steps.some((s) => s.refId === 'luis-gabriel'), 'not planned without the bookmark');

  const saved = refresh(j, ctxAt(DEMO.now + 1, withSaved(['luis-gabriel'])), 'save');
  const step = saved.steps.find((s) => s.refId === 'luis-gabriel');
  assert.ok(step, 'bookmark after check-in: planned');
  assert.equal(step.reason, 'Salvat de tine');
  assert.deepEqual(saved.fixed, [], "the journey's own list stays empty");

  const atCheckIn = checkIn(initialJourney({ birthYear: 2004 }), ctxAt(DEMO.now, withSaved(['luis-gabriel'])));
  assert.ok(atCheckIn.steps.some((s) => s.refId === 'luis-gabriel'), 'bookmark before check-in: planned');
});

test('journey: progress and summary count places discovered', () => {
  let j = checkIn(initialJourney({ birthYear: 2004 }), ctxAt(DEMO.now));
  j = { ...j, visited: ['arena'] };
  const first = j.steps[0];
  j = markDone(j, first.id, ctxAt(first.end));
  const venues = ['promenada', 'beraria', 'arena', 'parc', 'planete', 'thefool', 'hype'];
  const p = progress(j, venues);
  assert.equal(p.places, 7);
  assert.equal(p.discovered, new Set(['arena', first.venueId].filter((id) => venues.includes(id))).size);
  assert.equal(p.total, activeSteps(j).length);
  const s = summary(j, venues);
  assert.equal(s.steps.length, 1);
  assert.deepEqual(s.music, first.kind === 'concert' ? [first.refId] : []);
  assert.equal(logSignal(j, 'dwell', 'parc', { at: 'x', now: 1400 }, { minutes: 6 }).signals.at(-1).context.minutes, 6);
});

// ---- step 5: replanning by itself, reminders ------------------------------------

const checkedIn = (input = demo({ year: DEMO.year })) => checkIn(initialJourney({ birthYear: 2004 }), ctxAt(DEMO.now, input));

test('planner: each step keeps the crowd it was planned with', () => {
  const steps = planEvening(demo({ crowdAt: flat(0.37) }));
  assert.ok(steps.length > 0);
  for (const s of steps) assert.equal(s.crowd, 0.37);
});

test('replanReason: late after LATE_MIN with nothing done, not before', () => {
  const j = checkedIn();
  const step = currentStep(j);
  const at = (now) => replanReason(j, { now, crowdAt: flat(0.5) });
  assert.equal(at(Math.max(step.start, j.now) + LATE_MIN - 1), null);
  assert.equal(at(Math.max(step.start, j.now) + LATE_MIN), 'late');
  assert.equal(replanReason(initialJourney(), { now: 2000, crowdAt: flat(0.5) }), null, 'not before check-in');
});

test('replanReason: an action after the start puts lateness off; a chosen step only counts once over', () => {
  const j = checkedIn();
  const step = currentStep(j);
  assert.ok(step.end - step.start > LATE_MIN + 10, 'fixture: a long enough first step');
  const reason = (jj, now, fixed) => replanReason(jj, { now, crowdAt: flat(0.5), fixed });
  const later = j.steps.find((s) => s.status === 'planned' && s.id !== step.id);
  const touched = accept(j, later.id, ctxAt(step.start + 10));
  assert.equal(reason(touched, step.start + LATE_MIN), null, 'touched at +10');
  assert.equal(reason(touched, step.start + 10 + LATE_MIN), 'late');

  const chosen = accept(j, step.id, ctxAt(DEMO.now));
  assert.equal(reason(chosen, step.start + LATE_MIN), null, '„Du-mă acolo”');
  assert.equal(reason(chosen, step.end), 'late', 'its time is over');
  assert.equal(reason(j, step.start + LATE_MIN, [step.refId]), null, 'a concert saved in the profile counts as chosen');
});

test('refresh late: replans from now, shows „Traseu refăcut”, logs it, and doesn\'t loop', () => {
  const j = checkedIn();
  const step = currentStep(j);
  const now = Math.max(step.start, j.now) + LATE_MIN;
  const r = refresh(j, ctxAt(now), replanReason(j, { now, crowdAt: flat(0.5) }));
  assert.equal(r.replanned, 'late');
  assert.equal(r.signals.at(-1).type, 'replan');
  assert.equal(r.signals.at(-1).context.reason, 'late');
  assert.ok(planned(r.steps).every((s) => s.status === 'done' || s.start >= now), 'nothing planned in the past');
  assert.equal(replanReason(r, { now, crowdAt: flat(0.5) }), null, 'no second replan right away');
  assertValid(r.steps, { ...demo(), now });

  const next = currentStep(r);
  assert.equal(markDone(r, next.id, ctxAt(now + 1)).replanned, null, 'the next action clears the label');
  assert.equal(refresh(j, ctxAt(now), 'save').replanned, null, 'the bookmark is not „refăcut”');
});

test('replanReason: full when a step ahead fills up since it was planned', () => {
  const j = checkedIn(demo({ year: DEMO.year, crowdAt: flat(0.2) }));
  const step = currentStep(j);
  const now = DEMO.now;
  assert.ok(step.start > now, 'fixture: the first step is still ahead');
  const busy = (venueId, level) => (id) => (id === venueId ? level : 0.2);
  const reason = (jj, level, venueId = step.venueId) => replanReason(jj, { now, crowdAt: busy(venueId, level) });
  assert.equal(reason(j, 0.2 + FILLS.rise - 0.01), null, 'small rise');
  assert.equal(reason(j, 0.45), null, 'below FILLS.min');
  assert.equal(reason(j, 0.7), 'full');

  const later = activeSteps(j).find((s) => s.venueId !== step.venueId && s.start > step.end);
  assert.equal(reason(j, 0.7, later.venueId), 'full', 'a later step counts too');

  const atPlace = j.steps.filter((s) => s.venueId === step.venueId && s.status === 'planned');
  const chosen = atPlace.reduce((jj, s) => accept(jj, s.id, ctxAt(now)), j);
  assert.equal(reason(chosen, 0.7), null, 'chosen steps stay');

  const input = demo({ year: DEMO.year, crowdAt: busy(step.venueId, 0.7) });
  const r = refresh(j, ctxAt(now, input), 'full');
  assert.equal(r.replanned, 'full');
  assert.equal(reason(r, 0.7), null, 'planned again with the new crowd: no loop');
  assertValid(r.steps, { ...input, now });
});

test('replanReason: soldout when the organizer sells out a ticket of a step ahead', () => {
  const j = checkedIn();
  const now = DEMO.now;
  const step = activeSteps(j).find((s) => s.ticket?.required && s.status === 'planned' && s.start > now);
  assert.ok(step, 'fixture: a step ahead with its own ticket');
  const soldOut = withTickets(SCHEDULE, { [step.refId]: 'soldout' });
  const reason = (jj, schedule = soldOut, fixed = []) => replanReason(jj, { now, crowdAt: flat(0.5), fixed, schedule });

  assert.equal(reason(j, SCHEDULE), null, 'nothing changed');
  assert.equal(reason(j, withTickets(SCHEDULE, { [step.refId]: 'few' })), null, 'only sold out counts');
  assert.equal(reason(j), 'soldout');
  assert.equal(reason(accept(j, step.id, ctxAt(now))), null, 'a chosen step stays (may have a ticket)');
  assert.equal(reason(j, soldOut, [step.refId]), null, 'a saved concert stays');

  const input = demo({ year: DEMO.year, schedule: soldOut });
  const r = refresh(j, ctxAt(now, input), 'soldout');
  assert.equal(r.replanned, 'soldout', '„Traseu refăcut”');
  assert.equal(r.signals.at(-1).context.reason, 'soldout');
  assert.ok(!planned(r.steps).some((s) => s.refId === step.refId), 'not proposed any more');
  assert.equal(reason(r), null, 'no loop');
  assertValid(r.steps, { ...input, now });
});

test('reminders: LEAVE_NOTICE before leaving, none in the past or at the same place', () => {
  const j = checkedIn();
  const steps = activeSteps(j);
  const list = reminders(j, { now: DEMO.now - 60, walkMin, from: 'gate' });
  for (const r of list) {
    const i = steps.findIndex((s) => s.id === r.stepId);
    const prev = steps[i - 1]?.venueId ?? 'gate';
    assert.notEqual(prev, steps[i].venueId);
    assert.equal(r.at, steps[i].start - walkMin(prev, steps[i].venueId) - LEAVE_NOTICE);
    assert.equal(r.id, `journey-${r.stepId}`);
  }
  assert.ok(list.length > 0);
  const later = list[1]?.at ?? list[0].at;
  assert.ok(reminders(j, { now: later, walkMin }).every((r) => r.at > later), 'past ones dropped');
  const done = markDone(j, steps[0].id, ctxAt(steps[0].end));
  assert.ok(!reminders(done, { now: DEMO.now - 60, walkMin }).some((r) => r.stepId === steps[0].id), 'done: none');
});
