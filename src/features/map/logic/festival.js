// Experiența de festival (spec. 2.0 §11–12).
//
// Harta furnizează TRASEE, COSTURI și TIMPI; recomandarea personalizată o decide
// modulul de planificare al echipei (aici: reguli simple, marcate DEMO).
// Nu se garantează un loc în fața scenei.
import { STAGE_ZONES, STAGE_ZONE_ZONEID } from '../data/stageZones';
import { poiById } from '../data/pois';
import { DANGER, findRoute, nodePosition } from './routing';
import { allOccupancies } from '../sim/crowd';
import { compatibility } from '../integration/mockProviders';
import { recommendFood, recommendFriendsSpot } from './recommendations';

// Cu cât vrei să fii mai în față, cu atât ajungi mai devreme (minute de rezervă).
export const ARRIVAL_BUFFER = { front: 20, center: 10, side: 8, back: 4, vip: 5 };

export function nextFavoriteSlot(t, schedule, profile) {
  const wanted = new Set([...profile.mustSee, ...profile.favoriteArtists]);
  // doar seturile care încă n-au început (unul în desfășurare nu mai are "oră de plecare")
  return schedule.filter((s) => wanted.has(s.artist) && s.start > t).sort((a, b) => a.start - b.start)[0] || null;
}

// Ruta către o zonă din fața scenei — DOAR dacă accesul e posibil.
export function stageZoneRoute(snapshot, zone, profile, mode = 'fast', occOverride, stateOverride) {
  const state = stateOverride || snapshot.stageZones[zone.id];
  if (zone.restricted && !profile.access.includes(zone.restricted)) {
    return { zone, state, route: null, reason: `Acces restricționat (${zone.restricted})` };
  }
  if (state?.closed) return { zone, state, route: null, reason: 'Acces închis temporar — densitate foarte ridicată' };
  const route = findRoute(snapshot.me, nodePosition(zone.node), mode, occOverride || snapshot.zones, {
    closures: snapshot.closures,
    access: new Set(profile.access),
  });
  return { zone, state, route, reason: route ? null : 'Nu există un traseu accesibil acum' };
}

export function zonesForStage(stageId) {
  return STAGE_ZONES.filter((z) => z.stageId === stageId);
}

// Ora recomandată de plecare către artist, cu aglomerația PROGNOZATĂ la sosire.
export function departurePlan(snapshot, slot, profile) {
  if (!slot) return null;
  const zones = zonesForStage(slot.stageId);
  // Prognoza pentru momentul sosirii (nu densitatea de acum — concertul curent se termină).
  const forecast = allOccupancies(Math.max(snapshot.t, slot.start - 10), snapshot.mode);
  const stageOcc = forecast[STAGE_ZONE_ZONEID[slot.stageId]]?.occ ?? 0.3;
  const options = zones.map((z) => {
    const occZ = Math.min(1, stageOcc * z.share);
    return stageZoneRoute(snapshot, z, profile, 'fast', forecast, { occ: occZ, closed: occZ >= DANGER, forecast: true });
  });
  // zona preferată, apoi alternativa accesibilă cea mai apropiată ca preferință
  const order = [profile.stagePreference, 'center', 'side', 'back'];
  const pick = order.map((pref) => options.find((o) => o.zone.pref === pref && o.route)).find(Boolean);
  const preferred = options.find((o) => o.zone.pref === profile.stagePreference);
  if (!pick) return { slot, options, preferred, pick: null };
  const buffer = ARRIVAL_BUFFER[pick.zone.pref] ?? 8;
  const walk = Math.ceil(pick.route.minutes);
  const leaveAt = slot.start - walk - buffer;
  return {
    slot,
    stage: poiById[slot.stageId],
    options,
    preferred,
    pick,
    walk,
    buffer,
    leaveAt,
    minutesUntilLeave: leaveAt - snapshot.t,
    fallbackReason: pick.zone.pref !== profile.stagePreference ? preferred?.reason : null,
  };
}

// Activități potrivite pentru pauza până la următorul concert favorit:
// Poziție curentă → Activitate → Scenă, cu timpul de distracție disponibil.
export function betweenConcerts(snapshot, plan, profile) {
  if (!plan?.pick || snapshot.t >= plan.slot.start) return [];
  const stageNode = nodePosition(plan.pick.zone.node);
  const candidates = [];

  snapshot.activities
    .filter((a) => a.status !== 'expired')
    .forEach((a) => {
      const poi = a.poiId ? poiById[a.poiId] : null;
      candidates.push({
        id: a.id,
        kind: 'activity',
        title: poi ? `${a.type} · ${poi.name}` : a.type,
        subtitle: `${a.genre} (probabil)`,
        point: { x: a.x, y: a.y },
        target: { type: 'activity', id: a.id },
        compat: compatibility(a, profile),
        stale: a.status === 'stale',
      });
    });

  ['piateta', 'the-bus', 'eclipse'].forEach((id) => {
    const s = snapshot.pois[id];
    if (!s?.now || candidates.some((c) => c.target.type === 'activity' && snapshot.activities.find((a) => a.id === c.id)?.poiId === id)) return;
    const p = poiById[id];
    candidates.push({
      id: `dj-${id}`,
      kind: 'dj',
      title: `DJ Corner · ${p.name}`,
      subtitle: s.now.genre,
      point: p,
      target: { type: 'poi', id },
      compat: profile.favoriteGenres.some((g) => s.now.genre.toLowerCase().includes(g.toLowerCase())) ? 0.85 : 0.5,
    });
  });

  const food = recommendFood(snapshot, snapshot.me);
  if (food) {
    const p = poiById[food.target.id];
    candidates.push({ id: food.id, kind: 'food', title: p.name, subtitle: food.reason, point: p, target: food.target, compat: 0.6 });
  }
  const friends = recommendFriendsSpot(snapshot);
  if (friends?.target) {
    const p = poiById[friends.target.id];
    candidates.push({ id: friends.id, kind: 'friends', title: friends.title, subtitle: friends.reason, point: p, target: friends.target, compat: 0.7 });
  }

  const opts = { closures: snapshot.closures };
  return candidates
    .map((c) => {
      const leg1 = findRoute(snapshot.me, c.point, 'fast', snapshot.zones, opts);
      const leg2 = findRoute(c.point, stageNode, 'fast', snapshot.zones, opts);
      if (!leg1 || !leg2) return null;
      const leaveBy = plan.slot.start - Math.ceil(leg2.minutes) - plan.buffer;
      const enjoy = Math.floor(leaveBy - (snapshot.t + leg1.minutes));
      return { ...c, leg1, leg2, walk1: Math.ceil(leg1.minutes), walk2: Math.ceil(leg2.minutes), leaveBy, enjoy };
    })
    .filter((c) => c && c.enjoy >= 8)
    .sort((a, b) => b.compat * 40 + Math.min(b.enjoy, 40) - b.walk1 * 2 - (a.compat * 40 + Math.min(a.enjoy, 40) - a.walk1 * 2))
    .slice(0, 4);
}
