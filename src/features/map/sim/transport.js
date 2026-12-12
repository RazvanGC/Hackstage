// Simularea transportului (DEMO): curse, ETA, întârzieri, ocupare, autobuze în mișcare.
// Determinist în funcție de ora t (minute de la 18:00). În producție se înlocuiește
// cu datele operatorilor — vezi integration/contracts.js → TransportFeed.
import { BUS_LINES, BUS_STOPS, TRAINS } from '../data/transport';
import { formatClock } from './scenario';

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

// Cererea de transport: mare la sosire (19:00–20:00) și la plecare (după 01:00).
function demand(t) {
  const arrive = Math.exp(-(((t - 75) / 45) ** 2));
  const leave = Math.exp(-(((t - 460) / 40) ** 2));
  const afterConcert = Math.exp(-(((t - 285) / 25) ** 2));
  return Math.min(1, 0.2 + 0.7 * Math.max(arrive, leave) + 0.35 * afterConcert);
}

const OCC_LABEL = (o) => (o == null ? 'Necunoscută' : o > 0.8 ? 'Ridicată' : o > 0.5 ? 'Medie' : 'Redusă');

// Următoarele curse la o stație.
export function nextBuses(stopId, t, count = 4) {
  const out = [];
  BUS_LINES.filter((l) => l.stopId === stopId).forEach((line) => {
    const first = Math.ceil((t - line.offset - 6) / line.headway);
    for (let k = first; k < first + 5; k++) {
      const scheduled = line.offset + k * line.headway;
      const key = `${line.id}-${k}`;
      const delay = hash(key) > 0.7 ? Math.round(hash(`${key}d`) * 6) : 0;
      const eta = scheduled + delay - t;
      if (eta < -0.5) continue;
      const occ = Math.min(1, demand(scheduled) * (0.55 + hash(`${key}o`) * 0.7));
      out.push({
        id: key,
        line,
        scheduled: formatClock(scheduled),
        eta: Math.max(0, eta),
        delay,
        occupancy: occ,
        occupancyLabel: OCC_LABEL(occ),
        seatsFree: Math.max(0, Math.round(line.capacity * (1 - occ))),
      });
    }
  });
  return out.sort((a, b) => a.eta - b.eta).slice(0, count);
}

// Autobuzele vizibile pe hartă (se apropie pe ultimii metri ai traseului).
export function busPositions(t) {
  const out = [];
  BUS_STOPS.forEach((stop) => {
    nextBuses(stop.id, t, 6).forEach((b) => {
      if (b.eta > 4) return;
      const path = b.line.approach;
      const k = Math.max(0, Math.min(1, 1 - b.eta / 4)); // 0 = intră pe hartă, 1 = în stație
      const seg = k * (path.length - 1);
      const i = Math.min(path.length - 2, Math.floor(seg));
      const f = seg - i;
      out.push({
        id: b.id,
        lineId: b.line.id,
        color: b.line.color,
        x: path[i][0] + (path[i + 1][0] - path[i][0]) * f,
        y: path[i][1] + (path[i + 1][1] - path[i][1]) * f,
        eta: b.eta,
        stopId: stop.id,
      });
    });
  });
  return out;
}

// Aglomerația din stație (persoane care așteaptă), din cererea curentă.
export function stopCrowd(stopId, t) {
  const o = Math.min(1, demand(t) * (0.6 + hash(`${stopId}${Math.floor(t / 10)}`) * 0.5));
  return { occ: o, people: Math.round(o * 70), label: OCC_LABEL(o) };
}

// Tabela gării: următoarele sosiri și plecări.
export function trainBoard(t, count = 5) {
  return TRAINS.filter((tr) => tr.at + delayOf(tr) >= t - 1)
    .slice(0, count)
    .map((tr) => {
      const delay = delayOf(tr);
      const occ = hash(`${tr.id}u`) > 0.35 ? Math.min(1, demand(tr.at) * 0.9 + 0.1) : null; // uneori necunoscută
      return {
        ...tr,
        time: formatClock(tr.at),
        delay,
        minutesLeft: tr.at + delay - t,
        occupancy: occ,
        occupancyLabel: OCC_LABEL(occ),
        operator: 'Operator feroviar (de confirmat)',
      };
    });
}

function delayOf(tr) {
  return hash(tr.id) > 0.6 ? Math.round(hash(`${tr.id}x`) * 12) : 0;
}

// Ora recomandată de plecare către o cursă: ora cursei − mers − rezervă.
export function recommendedLeave(departMinute, walkMinutes, buffer = 5) {
  return departMinute - walkMinutes - buffer;
}
