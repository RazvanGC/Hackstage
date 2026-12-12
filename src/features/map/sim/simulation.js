// Snapshot-ul simulării la ora t: O SINGURĂ stare din care se alimentează
// toate straturile UI (cozi, toalete, prieteni, activități, recomandări).
// Determinist: aceeași oră → aceleași valori (bun pentru demo-uri repetabile).
//
// Când va exista backend, doar acest fișier se înlocuiește cu date reale
// care respectă aceeași formă (vezi docs/MAP_ARCHITECTURE.md → "Contracte de date").
import { POIS } from '../data/pois';
import { ZONES, zoneById } from '../data/zones';
import { FRIENDS, ME } from '../data/friends';
import { MODES } from '../data/modes';
import { allOccupancies } from './crowd';
import { EVENTS, storyAt, formatClock } from './scenario';
import { friendIsMoving, friendPosition } from './friends';
import { liveActivitiesAt } from './livePulse';
import { busPositions } from './transport';
import { DANGER } from '../logic/routing';
import { zoneAt } from '../logic/geo';
import { STAGE_ZONES, STAGE_ZONE_ZONEID } from '../data/stageZones';

const FEEDBACK_TTL = 30; // minute simulate după care un raport temporar expiră

// hash determinist pentru variații stabile per obiect
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

function activeEvents(t) {
  return EVENTS.filter((e) => (e.from == null || t >= e.from) && (e.to == null || t <= e.to));
}

function lineupState(lineup = [], t) {
  const now = lineup.find((s) => t >= s.start && t < s.end) || null;
  const next = lineup.find((s) => s.start > t) || null;
  return { now, next };
}

function queueFor(poi, occ, prevOcc, events, feedback) {
  if (!poi.queue) return null;
  const o = occ ?? 0.3;
  const boost = events.find((e) => e.queueBoost && e.zoneId === poi.zoneId)?.queueBoost ?? 1;
  const popularity = 0.75 + hash(poi.id) * 0.5;
  let people = Math.round(poi.queue.max * o ** 1.5 * popularity * boost);
  const reports = feedback.filter((f) => f.poiId === poi.id && (f.kind === 'queueLonger' || f.kind === 'queueShorter'));
  if (reports.length) {
    const bias = reports.reduce((s, f) => s + (f.kind === 'queueLonger' ? 0.25 : -0.25), 0);
    people = Math.max(0, Math.round(people * (1 + bias)));
  }
  const wait = people / poi.queue.rate;
  const prevWait = (poi.queue.max * (prevOcc ?? o) ** 1.5 * popularity) / poi.queue.rate;
  return {
    people,
    wait,
    trend: wait - prevWait > 1 ? 'up' : prevWait - wait > 1 ? 'down' : 'stable',
    adjustedByReports: reports.length > 0,
  };
}

function restroomFor(poi, occ, t) {
  const d = poi.details;
  const since = (((t - d.cleanOffset) % d.cleanEvery) + d.cleanEvery) % d.cleanEvery;
  const cleanliness = Math.max(2.4, Math.min(5, 5 - (since / d.cleanEvery) * 1.1 - (occ ?? 0.3) * 0.9));
  return {
    lastCleanedMin: Math.round(since),
    cleanliness: Math.round(cleanliness * 10) / 10,
    reports: 4 + Math.round(hash(poi.id + Math.floor(t / 30)) * 18),
  };
}

export function buildSnapshot(t, modeId = 'festival', feedback = []) {
  const mode = MODES[modeId];
  const events = activeEvents(t);
  const liveFeedback = feedback.filter((f) => t - f.t >= 0 && t - f.t <= FEEDBACK_TTL);

  const occ = allOccupancies(t, modeId);
  const prev = allOccupancies(Math.max(0, t - 12), modeId);

  const zones = {};
  ZONES.forEach((z) => {
    const o = occ[z.id].occ;
    zones[z.id] = { ...occ[z.id], people: o == null ? null : Math.round(o * z.capacity) };
  });

  const pois = {};
  POIS.forEach((p) => {
    const zOcc = zones[p.zoneId]?.occ;
    const visibleInMode = !p.modes || p.modes.includes(modeId);
    const statusEvent = events.find((e) => e.poiId === p.id && e.status);
    const closedByMode = mode.closedPois.includes(p.id);
    const reportedClosed = liveFeedback.some((f) => f.poiId === p.id && f.kind === 'closed');
    const status = closedByMode ? 'closed' : statusEvent?.status ?? 'open';
    const state = {
      visible: visibleInMode,
      status, // open | closed | cleaning
      statusNote: closedByMode ? 'Fără program în modul Resort' : statusEvent?.note ?? null,
      reportedClosed,
      queue: status === 'open' ? queueFor(p, zOcc, prev[p.zoneId]?.occ, events, liveFeedback) : null,
      feedback: liveFeedback.filter((f) => f.poiId === p.id),
      updatedAgo: 1 + Math.round(hash(p.id + Math.floor(t / 5)) * 3), // "actualizat acum N min"
    };
    if (p.details?.lineup) Object.assign(state, lineupState(p.details.lineup, t));
    if (p.category === 'wc') Object.assign(state, restroomFor(p, zOcc, t));
    if (p.details?.seats) state.seatsFree = Math.max(0, Math.round(p.details.seats * (1 - (zOcc ?? 0.3) ** 0.8)));
    pois[p.id] = state;
  });

  const friends = FRIENDS.map((f) => {
    if (!f.sharing) return { ...f, x: null, y: null };
    const pos = friendPosition(f, t);
    return {
      ...f,
      x: pos.x,
      y: pos.y,
      zoneId: zoneAt(pos.x, pos.y)?.id ?? null,
      moving: friendIsMoving(f, t),
      updatedAgo: Math.round(hash(f.id + Math.floor(t / 3)) * 2),
    };
  });

  const trending = ZONES.filter((z) => zones[z.id].trend === 'up' && (zones[z.id].occ ?? 0) >= 0.4)
    .sort((a, b) => zones[b.id].occ - zones[a.id].occ)
    .map((z) => z.id);

  const meeting = events.find((e) => e.friends);

  // Zonele din fața scenelor: densitate proprie (fața e mai densă decât spatele).
  const stageZones = {};
  STAGE_ZONES.forEach((sz) => {
    const base = zones[STAGE_ZONE_ZONEID[sz.stageId]]?.occ ?? 0.3;
    const occZ = Math.min(1, base * sz.share);
    stageZones[sz.id] = { occ: occZ, closed: occZ >= DANGER, people: Math.round(occZ * 1500) };
  });

  return {
    t,
    clock: formatClock(t),
    story: storyAt(t),
    mode: modeId,
    zones,
    pois,
    friends,
    trending,
    notices: [
      ...(meeting && Math.abs(t - meeting.at) < 20 ? [meeting.note] : []),
      ...events.filter((e) => e.edgeId).map((e) => e.note),
    ],
    me: friendPosition(ME, t),
    activities: liveActivitiesAt(t),
    buses: busPositions(t),
    closures: new Set(events.filter((e) => e.edgeId).map((e) => e.edgeId)),
    stageZones,
  };
}

export { zoneById };
