// Smart Meet — calculul punctului de întâlnire (spec. 2.0 §7–8).
//
// Pentru fiecare punct candidat P (nodurile accesibile ale grafului pietonal)
// estimăm timpul de mers al fiecărui participant pe trasee ponderate de
// aglomerație și restricții, apoi minimizăm
//
//     T(P) = max( T_A(P), T_B(P), … )         (timpul până se întâlnesc TOȚI)
//
// La timpi apropiați preferăm punctele recognoscibile (LANDMARKS), mai puțin
// aglomerate și stabile. NU folosim media coordonatelor: unul poate merge 150 m,
// altul 250 m, dacă așa se întâlnesc mai repede. Merge pentru 2 sau N persoane.
import { DANGER, allNodeIds, nodeLabel, nodePosition, nodeZone, routeFromTimes, travelTimesFrom } from './routing';
import { LANDMARKS } from '../data/walkGraph';

export const MEET_MODES = [
  { id: 'optimal', label: 'Cel mai rapid punct', hint: 'Minimizează timpul până vă întâlniți' },
  { id: 'halfway', label: 'La jumătatea drumului', hint: 'Fiecare face cam jumătate din drum' },
  { id: 'toFriend', label: 'Merg eu către prieten', hint: 'Destinația urmărește poziția prietenului' },
  { id: 'toMe', label: 'Invită-l să vină la mine', hint: 'Tu rămâi pe loc' },
  { id: 'fixed', label: 'Aleg un punct fix', hint: 'Nu se mută fără acordul vostru' },
];

const LANDMARK_BONUS = 25; // secunde "câștigate" dacă punctul e un reper clar
const STABILITY_BONUS = 20; // destinația curentă e preferată (anti-oscilație)

// Noduri care nu pot fi puncte de întâlnire (exterior, zone strict de trecere).
const EXCLUDED = new Set(['exitW', 'railW', 'arenaVip', 'arenaFront']);

function crowdPenalty(o) {
  if (o >= DANGER) return Infinity; // nu trimitem oamenii într-o zonă periculoasă
  return o > 0.75 ? 40 + (o - 0.75) * 300 : o * 20;
}

// Evaluează toți candidații. participants: [{ x, y }]. Returnează lista sortată.
export function evaluateCandidates(participants, occ, opts = {}) {
  const tables = participants.map((p) => travelTimesFrom(p, occ, opts));
  const out = [];
  allNodeIds().forEach((id) => {
    if (EXCLUDED.has(id) || opts.closedNodes?.has(id)) return;
    const times = tables.map((t) => t.times[id]);
    if (times.some((x) => x === undefined)) return; // inaccesibil pentru cineva
    const T = Math.max(...times);
    const o = occ[nodeZone(id)]?.occ ?? 0.2;
    const penalty = crowdPenalty(o);
    if (!Number.isFinite(penalty)) return;
    const score =
      T + penalty - (LANDMARKS[id] ? LANDMARK_BONUS : 0) - (id === opts.currentNode ? STABILITY_BONUS : 0);
    out.push({ nodeId: id, ...nodePosition(id), label: nodeLabel(id), times, T, occ: o, score, landmark: !!LANDMARKS[id] });
  });
  out.sort((a, b) => a.score - b.score);
  return { candidates: out, tables };
}

// "La jumătatea drumului": nodul de pe drumul cel mai rapid A→B unde timpii sunt cei mai apropiați.
export function halfwayNode(a, b, occ, opts = {}) {
  const ta = travelTimesFrom(a, occ, opts);
  const tb = travelTimesFrom(b, occ, opts);
  let best = null;
  let bestDiff = Infinity;
  allNodeIds().forEach((id) => {
    if (EXCLUDED.has(id) || ta.times[id] === undefined || tb.times[id] === undefined) return;
    // pe (sau aproape de) drumul A→B: suma timpilor ≈ timpul direct
    const direct = Math.min(...Object.keys(tb.times).map((n) => ta.times[n] + tb.times[n]).filter(Number.isFinite));
    const detour = ta.times[id] + tb.times[id] - direct;
    if (detour > 90) return;
    const diff = Math.abs(ta.times[id] - tb.times[id]) + detour * 0.5;
    if (diff < bestDiff) {
      bestDiff = diff;
      best = id;
    }
  });
  return best;
}

// Rutele tuturor participanților spre un nod-destinație (reutilizează tabelele).
export function routesTo(participants, tables, node, occ, destPoint = null) {
  return participants.map((p, i) => routeFromTimes(tables[i], p, node, occ, destPoint));
}

// Merită schimbat punctul? Doar dacă întâlnirea devine SEMNIFICATIV mai rapidă
// (cel puțin 30 s și 15%), sau dacă punctul curent a devenit inaccesibil.
export function shouldSwitch(currentT, bestT) {
  if (!Number.isFinite(currentT)) return true;
  const gain = currentT - bestT;
  return gain >= 30 && gain >= currentT * 0.15;
}
