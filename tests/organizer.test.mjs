import test from 'node:test';
import assert from 'node:assert/strict';
import { AGE_RULES, DEMO, PLACE_INFO, SCHEDULE } from '../src/data/schedule.js';
import { INCIDENTS, INCIDENT_KINDS } from '../src/data/organizer.js';
import { toMin } from '../src/lib/clock.js';
import {
  BUSY,
  FULL,
  advanceIncident,
  fillAlerts,
  initialOrganizer,
  level,
  peopleIn,
  plannedLoad,
  random,
  sendMessage,
  setTicket,
  simulateVisitors,
  sortIncidents,
  withTickets,
} from '../src/organizer/panel.js';

const places = Object.entries(PLACE_INFO).map(([id, info]) => ({ id, ...info }));
const input = {
  schedule: SCHEDULE,
  places,
  ageRules: AGE_RULES,
  year: DEMO.year,
  walkMin: (a, b) => (a && b && a !== b ? 4 : 0),
  crowdAt: () => 0.5,
};
const step = (venueId, from, to, status = 'planned') => ({ venueId, start: toMin(from), end: toMin(to), status });

test('level: the occupancy bands of Zone', () => {
  assert.equal(level(0.2), 'low');
  assert.equal(level(0.5), 'medium');
  assert.equal(level(0.74), 'medium');
  assert.equal(level(0.75), 'high');
});

test('fillAlerts: full, then filling up (soonest first), then busy; calm places stay out', () => {
  const now = toMin('22:00');
  const curves = {
    full: () => 0.9,
    soon: (m) => (m >= now + 20 ? FULL : 0.6),
    later: (m) => (m >= now + 50 ? FULL : 0.3),
    busy: () => BUSY,
    calm: () => 0.4,
  };
  const crowdAt = (id, m) => curves[id](m);
  const alerts = fillAlerts(Object.keys(curves).map((id) => ({ id })), { now, crowdAt });
  assert.deepEqual(alerts.map((a) => [a.placeId, a.kind]), [
    ['full', 'full'],
    ['soon', 'fills'],
    ['later', 'fills'],
    ['busy', 'busy'],
  ]);
  assert.equal(alerts[1].at, now + 20);
  assert.equal(alerts[1].crowd, 0.6, 'crowd now, not when full');
});

test('peopleIn: crowd × capacity, 0 without a capacity', () => {
  assert.equal(peopleIn(0.7, 5000), 3500);
  assert.equal(peopleIn(0.7, null), 0);
});

test('plannedLoad: people per place and half hour, once each, skipped steps left out', () => {
  const journeys = [
    [step('promenada', '20:00', '21:00'), step('kfc', '21:00', '21:20')],
    [step('promenada', '20:15', '20:25'), step('promenada', '20:25', '20:40'), step('beraria', '20:40', '21:00', 'skipped')],
    [step('trevi', '21:10', '21:30', 'done')],
  ];
  const food = new Set(['kfc', 'trevi']);
  const load = plannedLoad(journeys, {
    from: toMin('20:00'),
    to: toMin('21:30'),
    slot: 30,
    group: (id) => (food.has(id) ? 'food' : id),
  });
  assert.deepEqual(load.slots, [toMin('20:00'), toMin('20:30'), toMin('21:00')]);
  assert.deepEqual(load.rows.promenada, [2, 2, 0], 'two steps at the same place in a slot: one person');
  assert.deepEqual(load.rows.food, [0, 0, 2], 'food spots in one row');
  assert.equal(load.rows.beraria, undefined, 'skipped');
  assert.equal(load.total, 3);
});

test('simulateVisitors: same seed, same crowd; real plans from the planner', () => {
  const arrive = [toMin('19:30'), DEMO.now];
  const a = simulateVisitors(40, input, { arrive });
  const b = simulateVisitors(40, input, { arrive });
  assert.deepEqual(a, b, 'deterministic');
  assert.notDeepEqual(a, simulateVisitors(40, input, { arrive, seed: 8 }), 'another seed, another crowd');
  assert.equal(a.length, 40);
  assert.ok(a.every((steps) => steps.length > 0), 'everyone gets a plan');
  const kinds = new Set(a.flat().map((s) => s.kind));
  assert.ok(kinds.has('concert') && kinds.has('food'), 'varied evenings');
  for (const steps of a)
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i].start >= steps[i - 1].end, 'no overlaps');
  const r = random(1);
  assert.ok(Array.from({ length: 100 }, r).every((x) => x >= 0 && x < 1));
});

test('sold out by the organizer: nobody gets it planned unless they saved it', () => {
  const id = 'arena-warmup';
  const arrive = [toMin('19:30'), toMin('20:30')];
  const with_ = (schedule) => simulateVisitors(80, { ...input, schedule }, { arrive }).flat().filter((s) => s.refId === id);
  const before = with_(SCHEDULE);
  const after = with_(withTickets(SCHEDULE, { [id]: 'soldout' }));
  assert.ok(before.some((s) => s.reason !== 'Ai bilet? Mergi acolo'), 'fixture: planned for people who did not save it');
  assert.ok(after.length < before.length);
  assert.ok(after.every((s) => s.reason === 'Ai bilet? Mergi acolo'), 'left only to those who saved it');
});

test('withTickets: only activities with their own ticket change; same list when nothing set', () => {
  assert.equal(withTickets(SCHEDULE, {}), SCHEDULE);
  const s = withTickets(SCHEDULE, { 'luis-gabriel': 'soldout', 'promenada-warmup': 'soldout' });
  assert.equal(s.find((a) => a.id === 'luis-gabriel').ticket.status, 'soldout');
  assert.equal(s.find((a) => a.id === 'promenada-warmup').ticket.status, null, 'included in the base ticket');
  assert.equal(SCHEDULE.find((a) => a.id === 'luis-gabriel').ticket.status, 'few', 'the original stays');
});

test('organizer state: tickets, messages, incidents', () => {
  let o = initialOrganizer({ incidents: INCIDENTS });
  o = setTicket(o, 'luis-gabriel', 'soldout');
  assert.equal(setTicket(o, 'luis-gabriel', 'maybe'), o, 'unknown state ignored');
  assert.deepEqual(o.tickets, { 'luis-gabriel': 'soldout' });

  assert.equal(sendMessage(o, { id: 'm0', zoneId: 'arena', text: '   ', at: 1 }), o, 'empty text');
  assert.equal(sendMessage(o, { id: 'm0', zoneId: null, text: 'Salut', at: 1 }), o, 'no zone');
  o = sendMessage(o, { id: 'm1', zoneId: 'arena', text: ' Intrarea B e liberă ', at: 1, reach: 300 });
  o = sendMessage(o, { id: 'm2', zoneId: 'promenada', text: 'Apă gratuită la Center Stage', at: 2 });
  assert.deepEqual(o.messages.map((m) => m.id), ['m2', 'm1'], 'newest first');
  assert.equal(o.messages[1].text, 'Intrarea B e liberă');

  const id = INCIDENTS.find((i) => i.status === 'new').id;
  o = advanceIncident(o, id);
  assert.equal(o.incidents.find((i) => i.id === id).status, 'seen');
  o = advanceIncident(advanceIncident(o, id), id);
  assert.equal(o.incidents.find((i) => i.id === id).status, 'resolved', 'stays resolved');

  const sorted = sortIncidents(INCIDENTS);
  assert.deepEqual(sorted.map((i) => i.status), ['new', 'new', 'seen', 'resolved']);
  assert.ok(sorted[0].at > sorted[1].at, 'newest first');
  assert.ok(INCIDENTS.every((i) => INCIDENT_KINDS[i.kind]), 'every kind has a label');
});
