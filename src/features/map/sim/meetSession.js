// Meeting Session Manager — simulare LOCALĂ a unei sesiuni Smart Meet / navigare
// (spec. 2.0 §7–8). În versiunea reală pozițiile și destinația vin prin backend;
// aici imităm totul determinist, ca demo-ul să fie repetabil.
//
// Concepte:
//   true  – unde e participantul de fapt (simulat)
//   shown – ultima poziție RAPORTATĂ (ce "știe" serverul). La semnal pierdut rămâne
//           înghețată și e marcată "veche" — nu se prezintă drept live.
//   suggested – ruta propusă de hartă; walking – ce parcurge efectiv persoana.
//           De obicei coincid; la o abatere, persoana merge altundeva, iar harta
//           observă doar pozițiile și reevaluează ÎNTREAGA sesiune.
//   dest.version – aceeași versiune a punctului comun pentru toți participanții.
//
// Funcții pure: (session, …) → session nou. Hook-ul useMeetSession le apelează periodic.
import { evaluateCandidates, halfwayNode, shouldSwitch } from '../logic/meet';
import { DANGER, allNodeIds, crowdSlowdown, nearestNode, publicNearestNode, neighbors, nodeLabel, nodePosition, nodeZone, routeFromTimes, travelTimesFrom } from '../logic/routing';
import { WALK_SPEED_MPS, METERS_PER_UNIT } from '../constants';
import { zoneAt } from '../logic/geo';

export const TIME_SCALE = 6; // 1 s real = 6 s simulate (demo)
const EVAL_EVERY = 3; // s simulate între reevaluări
const STALE_AFTER = 20; // s fără poziție nouă → "veche"
const NEAR_UNITS = 36; // ≈ 18 m
const ACCEPT_AFTER = 9; // s simulate până prietenul acceptă invitația (demo)

const BASE_SPEED = WALK_SPEED_MPS / METERS_PER_UNIT; // unități / s

const ME_COLOR = '#2F8CFF';

function polyLength(pts) {
  let l = 0;
  for (let i = 0; i < pts.length - 1; i++) l += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  return l;
}

// Punctul și direcția la distanța `d` pe polilinie.
function pointAt(pts, d) {
  let rest = d;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const l = Math.hypot(x2 - x1, y2 - y1);
    if (rest <= l || i === pts.length - 2) {
      const k = l ? Math.min(1, rest / l) : 1;
      return { x: x1 + (x2 - x1) * k, y: y1 + (y2 - y1) * k, heading: Math.atan2(y2 - y1, x2 - x1) };
    }
    rest -= l;
  }
  const last = pts[pts.length - 1];
  return { x: last[0], y: last[1], heading: 0 };
}

// Restul polilinei de la distanța `d` (pentru desenarea traseului rămas).
export function remainingPath(pts, d) {
  if (!pts || pts.length < 2) return pts || [];
  const out = [];
  let rest = d;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    if (out.length === 0 && rest > l) {
      rest -= l;
      continue;
    }
    if (out.length === 0) {
      const p = pointAt([pts[i], pts[i + 1]], rest);
      out.push([p.x, p.y]);
    }
    out.push(pts[i + 1]);
  }
  return out.length >= 2 ? out : [pts[pts.length - 1], pts[pts.length - 1]];
}

function remainingSeconds(p) {
  const total = polyLength(p.walking.points);
  return total ? (p.walking.seconds * Math.max(0, total - p.along)) / total : 0;
}

function effectiveOcc(occ, boost) {
  if (!boost) return occ;
  return { ...occ, [boost.zoneId]: { ...(occ[boost.zoneId] || {}), occ: boost.occ } };
}

const log = (s, text) => ({ ...s, log: [{ sec: s.simSec, text }, ...s.log].slice(0, 14) });

// ---------- creare ----------
// kind: 'meet' | 'nav'. friends: [{ id, name, initials, color, x, y }].
// fixed: { x, y, label } pentru mod 'fixed' / navigare.
export function createSession({ kind = 'meet', mode = 'optimal', me, friends = [], fixed = null, scripted = true }) {
  const mk = (p, isMe, i) => ({
    id: isMe ? 'me' : p.id,
    isMe,
    name: isMe ? 'Tu' : p.name,
    initials: isMe ? 'TU' : p.initials,
    color: isMe ? ME_COLOR : p.color,
    true: { x: p.x, y: p.y },
    shown: { x: p.x, y: p.y },
    heading: 0,
    suggested: null,
    walking: null,
    along: 0,
    status: isMe || kind === 'nav' ? 'moving' : 'invited',
    lastFix: 0,
    accuracy: isMe ? 5 : 8,
    walked: 0,
    stopUntil: -1,
    deviating: false,
    pace: isMe ? 1 : 0.92 + 0.06 * i,
    // abateri scriptate pentru demo (doar primul prieten)
    script: !isMe && i === 0 && scripted ? { deviateAt: 40, stopAt: 95, stopFor: 18 } : {},
  });
  const participants = [mk(me, true, 0), ...friends.map((f, i) => mk(f, false, i))];
  const s = {
    id: `${kind}-${Date.now()}`,
    kind,
    mode,
    simSec: 0,
    state: kind === 'meet' ? 'inviting' : 'active',
    participants,
    dest: fixed ? { x: fixed.x, y: fixed.y, nodeId: publicNearestNode(fixed.x, fixed.y), label: fixed.label, fixed: true, version: 1 } : null,
    candidates: [],
    eta: null,
    warning: null,
    boost: null,
    signalLost: null,
    lastEval: -999,
    dirty: true,
    log: [],
  };
  const names = friends.map((f) => f.name.split(' ')[0]).join(', ');
  return log(s, kind === 'meet' ? `Invitație Smart Meet trimisă către ${names}` : `Navigare pornită spre ${fixed?.label}`);
}

// ---------- reevaluare ----------
function evaluate(s, occ, opts) {
  const ps = s.participants.filter((p) => p.status !== 'invited');
  const shown = ps.map((p) => p.shown);
  let dest = s.dest;
  let next = { ...s, lastEval: s.simSec, dirty: false, warning: null, needsAlternative: false };
  let tables;

  if (s.mode === 'optimal' || (s.mode === 'halfway' && !dest)) {
    const { candidates, tables: t } = evaluateCandidates(shown, occ, { ...opts, currentNode: dest?.nodeId });
    tables = t;
    const best = candidates[0];
    const current = dest && candidates.find((c) => c.nodeId === dest.nodeId);
    if (s.mode === 'halfway' && !dest) {
      const id = halfwayNode(shown[0], shown[1] || shown[0], occ, opts) || best?.nodeId;
      dest = { ...nodePosition(id), nodeId: id, label: nodeLabel(id), fixed: false, version: 1 };
      next = log(next, `Punct la jumătatea drumului: ${dest.label}`);
    } else if (best && (!dest || (best.nodeId !== dest.nodeId && shouldSwitch(current ? current.T : Infinity, best.T)))) {
      const gain = current ? Math.round(current.T - best.T) : null;
      dest = { ...nodePosition(best.nodeId), nodeId: best.nodeId, label: best.label, fixed: false, version: (dest?.version || 0) + 1 };
      next = log(
        next,
        gain == null ? `Punct comun: ${dest.label} (v${dest.version})` : `Punct actualizat: ${dest.label} — întâlnire cu ${gain} s mai devreme (v${dest.version})`
      );
    }
    next.candidates = candidates.slice(0, 4);
    if (current && !next.candidates.some((c) => c.nodeId === current.nodeId)) next.candidates.push(current);
  } else {
    tables = shown.map((p) => travelTimesFrom(p, occ, opts));
    if (s.mode === 'toFriend' || s.mode === 'toMe') {
      const target = s.mode === 'toFriend' ? ps.find((p) => !p.isMe) : ps.find((p) => p.isMe);
      if (target) {
        const moved = !dest || Math.hypot(dest.x - target.shown.x, dest.y - target.shown.y) > 50;
        const nodeId = publicNearestNode(target.shown.x, target.shown.y);
        dest = {
          x: target.shown.x,
          y: target.shown.y,
          nodeId,
          label: target.isMe ? 'Poziția ta' : `Poziția lui ${target.name.split(' ')[0]}`,
          fixed: false,
          version: (dest?.version || 0) + (moved ? 1 : 0),
          follows: target.id,
        };
      }
    }
  }

  // Niciun punct posibil (ex. niciun candidat accesibil): sesiunea continuă, cu avertisment.
  if (!dest) return { ...next, warning: 'Nu am găsit un punct de întâlnire accesibil acum. Încearcă un punct fix.' };

  // Punct devenit inaccesibil (aglomerație periculoasă / închidere)?
  const destOcc = occ[nodeZone(dest.nodeId)]?.occ ?? 0;
  if (destOcc >= DANGER) {
    next.needsAlternative = !!dest.fixed;
    next.warning = dest.fixed
      ? 'Punctul fix a devenit foarte aglomerat. Propune o alternativă — punctul nu se mută fără acord.'
      : 'Destinația a devenit foarte aglomerată — se caută o alternativă.';
  }

  // Rutele TUTUROR participanților spre aceeași destinație (aceeași versiune).
  let maxSec = 0;
  const moved = dest.version !== s.dest?.version;
  const participants = s.participants.map((p0) => {
    if (p0.status === 'invited') return p0;
    const idx = ps.indexOf(p0);
    // cine ajunsese la punctul vechi pornește din nou dacă punctul s-a mutat
    const p = p0.status === 'arrived' && moved && Math.hypot(p0.true.x - dest.x, p0.true.y - dest.y) > 14 ? { ...p0, status: 'moving' } : p0;
    const atDest = Math.hypot(p.true.x - dest.x, p.true.y - dest.y) < 10;
    const target = dest.follows === p.id ? null : dest;
    if (!target) return { ...p, suggested: null };
    const r = routeFromTimes(tables[idx], p.shown, dest.nodeId, occ, { x: target.x, y: target.y });
    if (!r) return p;
    maxSec = Math.max(maxSec, atDest ? 0 : r.seconds);
    const lost = !p.isMe && s.signalLost && s.signalLost.id === p.id && s.simSec < s.signalLost.until;
    // Stabilitate: păstrăm ruta în curs dacă destinația e aceeași și noua rută nu e
    // semnificativ mai bună (altfel persoana ar "pendula" la fiecare reevaluare).
    const sameDest = s.dest && dest.version === s.dest.version && p.walking;
    const remaining = p.walking ? remainingSeconds(p) : Infinity;
    const better = r.seconds < remaining * 0.85 - 8;
    const far = Math.hypot(p.true.x - dest.x, p.true.y - dest.y) > 14;
    const follow = !p.deviating && !lost && p.status !== 'arrived' && (!sameDest || better || (remaining < 1 && far));
    const shownRoute = follow ? r : p.walking ? { ...p.walking } : r;
    // toDest: drumul real rămas până la destinație (diferit de "walking" cât timp persoana se abate)
    const toDest = { units: atDest ? 0 : r.units, seconds: atDest ? 0 : r.seconds };
    return { ...p, suggested: shownRoute, toDest, ...(follow ? { walking: r, along: 0 } : null) };
  });

  const prevEta = s.eta;
  next = { ...next, dest, participants, eta: maxSec };
  if (prevEta != null && maxSec - prevEta > 40 && dest.version === s.dest?.version) {
    next = log(next, `Rute recalculate: condiții noi pe traseu (+${Math.round(maxSec - prevEta)} s)`);
  }
  return next;
}

// ---------- pas de simulare ----------
// ctx: { occ, closures, access }
export function stepSession(session, dt, ctx) {
  let s = { ...session, simSec: session.simSec + dt };
  if (s.state === 'cancelled' || s.state === 'met' || s.state === 'arrived') return s;
  const occ = effectiveOcc(ctx.occ, s.boost);
  const opts = { closures: ctx.closures, access: ctx.access };

  // Invitația: prietenii acceptă (simulat) după câteva secunde.
  if (s.state === 'inviting' && s.simSec >= ACCEPT_AFTER) {
    s = {
      ...s,
      state: 'active',
      dirty: true,
      participants: s.participants.map((p) => (p.status === 'invited' ? { ...p, status: 'moving', lastFix: s.simSec } : p)),
    };
    const names = s.participants.filter((p) => !p.isMe).map((p) => p.name.split(' ')[0]).join(', ');
    s = log(s, `${names} ${s.participants.length > 2 ? 'au' : 'a'} acceptat. Sesiune comună creată.`);
  }

  // Mișcare
  let events = [];
  const participants = s.participants.map((p) => {
    if (p.status === 'invited' || p.status === 'arrived' || !p.walking) return p;
    let q = { ...p };
    // scripturi demo: abatere de la rută, oprire
    if (q.script.deviateAt != null && s.simSec >= q.script.deviateAt && !q.script.deviated) {
      q = startDeviation(q, s.dest);
      q.script = { ...q.script, deviated: true };
      events.push(`${q.name.split(' ')[0]} a schimbat aleea`);
    }
    if (q.script.stopAt != null && s.simSec >= q.script.stopAt && !q.script.stopped) {
      q.stopUntil = s.simSec + q.script.stopFor;
      q.script = { ...q.script, stopped: true };
      events.push(`${q.name.split(' ')[0]} s-a oprit`);
    }
    if (s.simSec < q.stopUntil) {
      q.status = 'stopped';
    } else {
      q.status = 'moving';
      const o = occ[zoneAt(q.true.x, q.true.y)?.id]?.occ ?? 0.2;
      const step = (BASE_SPEED * q.pace * dt) / crowdSlowdown(o);
      const total = polyLength(q.walking.points);
      q.along = Math.min(total, q.along + step);
      q.walked += step;
      const pt = pointAt(q.walking.points, q.along);
      q.true = { x: pt.x, y: pt.y };
      q.heading = pt.heading;
      if (q.along >= total - 0.5 && q.deviating) {
        q.deviating = false; // abaterea s-a terminat — reintră în sesiune
        events.push(`${q.name.split(' ')[0]} a revenit pe o rută cunoscută`);
      } else if (!q.deviating && s.dest && s.dest.follows !== q.id && Math.hypot(q.true.x - s.dest.x, q.true.y - s.dest.y) < 14) {
        // sosire după distanță, nu după capătul polilinei (evită dus-întorsul la destinație)
        q.status = 'arrived';
        events.push(`${q.isMe ? 'Ai ajuns' : `${q.name.split(' ')[0]} a ajuns`} la punctul comun`);
      }
    }
    // poziția raportată: se actualizează doar dacă există semnal
    const lost = !q.isMe && s.signalLost && s.signalLost.id === q.id && s.simSec < s.signalLost.until;
    if (!lost) {
      q.shown = { ...q.true };
      q.lastFix = s.simSec;
      q.accuracy = q.isMe ? 5 : 8;
    } else {
      q.accuracy = 25;
    }
    q.stale = s.simSec - q.lastFix > STALE_AFTER;
    return q;
  });
  s = { ...s, participants };
  events.forEach((e) => {
    s = log(s, e);
  });
  if (events.length) s.dirty = true;

  // Semnal revenit
  if (s.signalLost && s.simSec >= s.signalLost.until) {
    s = log({ ...s, signalLost: null, dirty: true }, 'Semnal revenit — poziții actualizate');
  }

  // Reevaluare periodică sau la evenimente
  if (s.state !== 'inviting' && (s.dirty || s.simSec - s.lastEval >= EVAL_EVERY)) s = evaluate(s, occ, opts);

  // Sosire / proximitate
  const active = s.participants.filter((p) => p.status !== 'invited');
  if (s.kind === 'nav') {
    if (active[0]?.status === 'arrived') s = log({ ...s, state: 'arrived' }, 'Ai ajuns la destinație');
  } else if (s.state === 'active' && active.length > 1) {
    const near = active.every((a) => active.every((b) => Math.hypot(a.true.x - b.true.x, a.true.y - b.true.y) < NEAR_UNITS + (a.accuracy + b.accuracy) / 2));
    if (near) s = log({ ...s, state: 'near' }, 'Sunteți foarte aproape — confirmați întâlnirea');
  }
  return s;
}

function startDeviation(p, dest) {
  // alege un vecin al nodului curent care NU apropie persoana de destinație
  const here = nearestNode(p.true.x, p.true.y);
  const options = neighbors(here)
    .map((id) => ({ id, ...nodePosition(id) }))
    .sort((a, b) => (dest ? Math.hypot(b.x - dest.x, b.y - dest.y) - Math.hypot(a.x - dest.x, a.y - dest.y) : 0));
  const target = options[0];
  if (!target) return p;
  const tt = travelTimesFrom(p.true, {});
  const r = routeFromTimes(tt, p.true, target.id, {});
  return r ? { ...p, deviating: true, walking: r, along: 0 } : p;
}

// ---------- acțiuni (demo + UI) ----------
export function triggerDeviation(s, id) {
  const participants = s.participants.map((p) => (p.id === id ? startDeviation(p, s.dest) : p));
  const who = s.participants.find((p) => p.id === id);
  return log({ ...s, participants, dirty: true }, `${who?.isMe ? 'Te-ai abătut' : `${who?.name.split(' ')[0]} s-a abătut`} de la traseu`);
}

export function triggerCrowd(s, ctx) {
  // aglomerație bruscă în zona destinației curente → se caută o alternativă fezabilă
  const zoneId = s.dest && (nodeZone(s.dest.nodeId) || zoneAt(s.dest.x, s.dest.y)?.id);
  if (!zoneId) return s;
  return log({ ...s, boost: { zoneId, occ: 0.96 }, dirty: true }, 'Aglomerație nouă la destinație (simulat)');
}

export function triggerSignalLoss(s, id) {
  const who = s.participants.find((p) => p.id === id);
  return log({ ...s, signalLost: { id, until: s.simSec + 45 } }, `Semnal pierdut pentru ${who?.name.split(' ')[0]} — afișăm ultima poziție cunoscută`);
}

// Punct fix devenit periculos de aglomerat: cu acordul utilizatorului, mutăm punctul la cel mai
// apropiat nod public, accesibil și liniștit (rămâne "fix" — nu se mai mută singur).
export function acceptAlternative(s, ctx) {
  if (!s.dest?.fixed) return s;
  const occ = effectiveOcc(ctx.occ, s.boost);
  const me = s.participants.find((p) => p.isMe) ?? s.participants[0];
  const reach = travelTimesFrom(me.shown, occ, { closures: ctx.closures, access: ctx.access }).times;
  const destZone = nodeZone(s.dest.nodeId);
  let best = null;
  for (const id of allNodeIds()) {
    if (id === s.dest.nodeId || reach[id] === undefined) continue;
    const z = nodeZone(id);
    if (z === destZone || (occ[z]?.occ ?? 0) >= 0.75) continue;
    const pos = nodePosition(id);
    const d = Math.hypot(pos.x - s.dest.x, pos.y - s.dest.y);
    if (!best || d < best.d) best = { id, d, pos };
  }
  if (!best) return log({ ...s, warning: 'Nu există acum o alternativă liniștită în apropiere.' }, 'Nicio alternativă liniștită găsită');
  const dest = { x: best.pos.x, y: best.pos.y, nodeId: best.id, label: nodeLabel(best.id), fixed: true, version: s.dest.version + 1 };
  return log({ ...s, dest, warning: null, needsAlternative: false, dirty: true }, `Punct mutat cu acordul tău: ${dest.label} (v${dest.version})`);
}

export const confirmMeet = (s) => log({ ...s, state: 'met' }, 'Întâlnire confirmată. Sesiunea s-a închis; partajarea pentru întâlnire a încetat.');
export const cancelSession = (s) => log({ ...s, state: 'cancelled' }, 'Sesiune anulată');

// Rezumat pentru UI.
export function sessionSummary(s) {
  const active = s.participants.filter((p) => p.status !== 'invited');
  return s.participants.map((p) => {
    const route = p.walking;
    const total = route ? polyLength(route.points) : 0;
    // în timpul unei abateri "walking" e doar ocolul — afișăm drumul real până la destinație
    const detour = p.deviating && p.toDest;
    const left = detour ? p.toDest.units : Math.max(0, total - p.along);
    const sec = detour ? p.toDest.seconds : route && total ? (route.seconds * left) / total : 0;
    const start = p.walked + left;
    return {
      ...p,
      remainingUnits: p.status === 'arrived' ? 0 : left,
      remainingSec: p.status === 'arrived' ? 0 : sec,
      progress: start ? Math.min(1, p.walked / start) : p.status === 'arrived' ? 1 : 0,
      lastFixAgo: Math.round(s.simSec - p.lastFix),
      active: active.includes(p),
    };
  });
}
