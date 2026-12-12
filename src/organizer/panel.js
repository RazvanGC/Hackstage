// Organizer panel (web): crowd alerts, where the planned routes send people,
// tickets, messages to one zone and incidents. Pure functions over plain
// data, so Node tests can run them (tests/organizer.test.mjs). The screen is
// src/app/organizer.js; the data comes through src/data/hooks.js.
//
// Times are minutes from midnight of the evening's day (src/lib/clock.js).
import { planEvening } from '../journey/planner.js';
import { fillsAt } from '../journey/score.js';

export const FULL = 0.85; // same as „Se umple la …” in the planner (score.js)
export const BUSY = 0.65; // „Aglomerat”, as crowdLabel in mock.js

// Occupancy colour bands, as in Zone (DemoInsights): under 50%, under 75%, from 75%.
export const level = (crowd) => (crowd < 0.5 ? 'low' : crowd < 0.75 ? 'medium' : 'high');

// Places that need a look, most urgent first:
//   full   at least FULL now
//   fills  gets to FULL within the hour (at: the minute, rounded to 5)
//   busy   at least BUSY now
// places: [{ id }], crowdAt(placeId, minute) → 0–1.
// → [{ placeId, kind: 'full' | 'fills' | 'busy', crowd, at }]
const URGENCY = { full: 0, fills: 1, busy: 2 };

export function fillAlerts(places, { now, crowdAt }) {
  const out = [];
  for (const p of places) {
    const crowd = crowdAt(p.id, now);
    const at = crowd >= FULL ? null : fillsAt(crowdAt, p.id, now);
    if (crowd >= FULL) out.push({ placeId: p.id, kind: 'full', crowd, at: now });
    else if (at != null) out.push({ placeId: p.id, kind: 'fills', crowd, at });
    else if (crowd >= BUSY) out.push({ placeId: p.id, kind: 'busy', crowd, at: now });
  }
  return out.sort((a, b) => URGENCY[a.kind] - URGENCY[b.kind] || a.at - b.at || b.crowd - a.crowd);
}

// About how many people are in a place: crowd × capacity.
export const peopleIn = (crowd, capacity) => (capacity ? Math.round(crowd * capacity) : 0);

// ---- where the routes send people ---------------------------------------------

// How many people have each place in their plan, per time slot.
// journeys: [[step]] (one list of steps per person). Planned and done steps
// count, skipped ones don't. A person counts once per place and slot.
// group(placeId) → row id (e.g. every food spot → 'food'); default: the place.
// → { slots: [minute], rows: { [rowId]: [count per slot] }, total: people }
export function plannedLoad(journeys, { from, to, slot = 30, group = (id) => id }) {
  const slots = [];
  for (let t = from; t < to; t += slot) slots.push(t);
  const rows = {};
  for (const steps of journeys) {
    const seen = new Set();
    for (const s of steps) {
      if (s.status === 'skipped') continue;
      const row = group(s.venueId);
      if (!row) continue;
      rows[row] ??= slots.map(() => 0);
      slots.forEach((t, i) => {
        const key = `${row}:${i}`;
        if (s.start < t + slot && s.end > t && !seen.has(key)) {
          seen.add(key);
          rows[row][i] += 1;
        }
      });
    }
  }
  return { slots, rows, total: journeys.length };
}

// ---- simulated visitors ---------------------------------------------------------
// Until the journeys are in Supabase (Marius), the panel shows the routes the
// planner would make for a simulated crowd. MOCK: ages, tastes, saves and
// arrival times below are made up. The planner and the data are the real ones.

// Small seeded random generator (mulberry32), so the demo is the same every time.
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// [age range, share of visitors, tastes they lean to]
const AGE_MIX = [
  [[10, 15], 0.08, ['Distracții', 'Copii', 'Atracție', 'Pop']],
  [[16, 17], 0.1, ['Pop', 'Distracții', 'Petrecere', 'Electronic']],
  [[18, 24], 0.42, ['Petrecere', 'Electronic', 'Pop', 'Stand-up']],
  [[25, 34], 0.28, ['Petrecere', 'Stand-up', 'Pop', 'Electronic']],
  [[35, 60], 0.12, ['Pop', 'Stand-up', 'Atracție', 'Petrecere']],
];

const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];

function visitor(rnd, year, concerts) {
  let r = rnd();
  const [[lo, hi], , leans] = AGE_MIX.find(([, share]) => (r -= share) < 0) ?? AGE_MIX[2];
  const age = lo + Math.floor(rnd() * (hi - lo + 1));
  const tastes = [...new Set([pick(rnd, leans), pick(rnd, leans), ...(rnd() < 0.3 ? [pick(rnd, leans)] : [])])];
  const saved = concerts.filter(() => rnd() < 0.25);
  return { birthYear: year - age, tastes, likedPlaces: [], saved };
}

// n people who checked in between `arrive[0]` and `arrive[1]`, each with the
// route planEvening makes for them. input: the planner input without `me`,
// `now` and `fixed` (schedule, places, ageRules, year, walkMin, crowdAt, waitAt).
// → [[step]]
export function simulateVisitors(n, input, { seed = 7, arrive }) {
  const rnd = random(seed);
  const concerts = input.schedule.filter((a) => a.kind === 'concert' && a.start != null).map((a) => a.id);
  const out = [];
  for (let i = 0; i < n; i++) {
    const me = visitor(rnd, input.year, concerts);
    const now = Math.round(arrive[0] + rnd() * (arrive[1] - arrive[0]));
    out.push(planEvening({ ...input, me, now, fixed: me.saved, from: 'gate' }));
  }
  return out;
}

// ---- organizer state --------------------------------------------------------------
// Kept in AppState for now; Supabase later (see docs/HANDOFF.md, pasul 9):
//   tickets    { [activityId]: 'available' | 'few' | 'soldout' }  set by the organizer
//   messages   [{ id, zoneId, text, at, reach }]                   newest first
//   incidents  [{ id, zoneId, kind, text, at, status }]           status: 'new' | 'seen' | 'resolved'

export const TICKET_STATES = ['available', 'few', 'soldout'];
export const INCIDENT_FLOW = { new: 'seen', seen: 'resolved' };

export const initialOrganizer = ({ incidents = [] } = {}) => ({ tickets: {}, messages: [], incidents });

// The schedule with the organizer's ticket states on top (only activities
// that need their own ticket).
export function withTickets(schedule, tickets) {
  if (!tickets || !Object.keys(tickets).length) return schedule;
  return schedule.map((a) =>
    tickets[a.id] && a.ticket?.required && a.ticket.status !== tickets[a.id]
      ? { ...a, ticket: { ...a.ticket, status: tickets[a.id] } }
      : a
  );
}

export function setTicket(o, activityId, status) {
  if (!TICKET_STATES.includes(status)) return o;
  return { ...o, tickets: { ...o.tickets, [activityId]: status } };
}

// A message to everyone in one zone. Empty text or no zone: nothing.
export function sendMessage(o, { id, zoneId, text, at, reach = 0 }) {
  const clean = text?.trim();
  if (!zoneId || !clean) return o;
  return { ...o, messages: [{ id, zoneId, text: clean, at, reach }, ...o.messages] };
}

// new → seen („Preiau”) → resolved („Rezolvat”).
export function advanceIncident(o, id) {
  return {
    ...o,
    incidents: o.incidents.map((i) => (i.id === id && INCIDENT_FLOW[i.status] ? { ...i, status: INCIDENT_FLOW[i.status] } : i)),
  };
}

// Open ones first (new, then seen), newest first inside each.
const ORDER = { new: 0, seen: 1, resolved: 2 };
export const sortIncidents = (list) => [...list].sort((a, b) => ORDER[a.status] - ORDER[b.status] || b.at - a.at);
