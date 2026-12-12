// Acțiunile hărții pentru asistentul AI al echipei (spec. 2.0 §13).
//
// Harta NU conține un AI. Expune acțiuni independente de furnizor, descrise cu
// JSON Schema, pe care le poate apela orice model (local, ex. Apple Intelligence /
// Foundation Models pe dispozitive compatibile, sau un model server) ca "tools".
// Acțiunile care schimbă ceva (navigare, invitații) au `requiresConfirmation`:
// asistentul trebuie să ceară confirmarea utilizatorului înainte de execuție.
//
// Folosire:
//   const actions = createMapActions(controller);   // controller vine din MapScreen
//   actions.definitions → lista de tools pentru model
//   await actions.invoke('find_toilets', { accessible: true })
import { POIS, poiById } from '../data/pois';
import { ZONES, zoneById } from '../data/zones';
import { search } from '../logic/search';
import { findRoute } from '../logic/routing';
import { dist, formatDistance, normalize, walkMinutes } from '../logic/geo';
import { crowdLevel } from '../logic/levels';
import { recommendRestroom } from '../logic/recommendations';
import { nextBuses, trainBoard } from '../sim/transport';

const s = (props, required = []) => ({ type: 'object', properties: props, required });

export const ACTION_DEFINITIONS = [
  { name: 'find_place', description: 'Caută o locație, un prieten sau o zonă după nume.', parameters: s({ query: { type: 'string' } }, ['query']) },
  { name: 'center_camera', description: 'Centrează harta pe o locație, zonă sau prieten.', parameters: s({ poiId: { type: 'string' }, zoneId: { type: 'string' }, friendId: { type: 'string' } }) },
  { name: 'highlight_zone', description: 'Evidențiază o zonă pe hartă.', parameters: s({ zoneId: { type: 'string' } }, ['zoneId']) },
  { name: 'crowd_and_music', description: 'Aglomerația și activitatea muzicală acum; opțional filtrată după gen.', parameters: s({ genre: { type: 'string' } }) },
  { name: 'find_toilets', description: 'Toaletele recomandate (mers + coadă + curățenie).', parameters: s({ accessible: { type: 'boolean' } }) },
  { name: 'compare_queues', description: 'Compară cozile pentru o categorie (food, bar, cafe, shop, attraction).', parameters: s({ category: { type: 'string' } }, ['category']) },
  { name: 'locate_friend', description: 'Poziția unui prieten care a autorizat partajarea.', parameters: s({ name: { type: 'string' } }, ['name']) },
  { name: 'route_to', description: 'Calculează ruta și timpul de mers (fără să pornească navigarea).', parameters: s({ poiId: { type: 'string' }, mode: { type: 'string', enum: ['fast', 'avoid', 'shortest', 'accessible'] } }, ['poiId']) },
  { name: 'start_navigation', description: 'Pornește navigarea către o locație.', parameters: s({ poiId: { type: 'string' }, mode: { type: 'string' } }, ['poiId']), requiresConfirmation: true },
  { name: 'invite_smart_meet', description: 'Trimite o invitație Smart Meet unui prieten.', parameters: s({ friendId: { type: 'string' }, mode: { type: 'string', enum: ['optimal', 'halfway', 'toFriend', 'toMe'] } }, ['friendId']), requiresConfirmation: true },
  { name: 'transport_info', description: 'Următoarele autobuze sau trenuri.', parameters: s({ type: { type: 'string', enum: ['bus', 'train'] } }, ['type']) },
  { name: 'nearby_activities', description: 'Activități live apropiate (Live Pulse), cu timp de mers.', parameters: s({ maxWalkMin: { type: 'number' } }) },
];

export function createMapActions(controller) {
  const snap = () => controller.getSnapshot();
  const me = () => snap().me;

  const handlers = {
    find_place: ({ query }) => search(query, snap()).slice(0, 5).map((r) => ({ type: r.type, id: r.id, name: r.poi?.name || r.friend?.name || r.zone?.name })),

    center_camera: ({ poiId, zoneId, friendId }) => {
      if (poiId && poiById[poiId]) controller.select({ type: 'poi', id: poiId });
      else if (friendId && snap().friends.some((f) => f.id === friendId && f.sharing)) controller.select({ type: 'friend', id: friendId });
      else if (zoneId && zoneById[zoneId]) controller.select({ type: 'zone', id: zoneId });
      else return { error: 'Locație, zonă sau prieten necunoscut' };
      return { ok: true };
    },

    highlight_zone: ({ zoneId }) => {
      controller.highlightZone(zoneId);
      return { ok: !!zoneById[zoneId], name: zoneById[zoneId]?.name };
    },

    crowd_and_music: ({ genre } = {}) => {
      const sn = snap();
      const g = genre ? normalize(genre) : null;
      const acts = sn.activities
        .filter((a) => a.status !== 'expired' && (!g || normalize(a.genre).includes(g)))
        .map((a) => ({ kind: 'activity', id: a.id, poiId: a.poiId, name: a.poiId ? poiById[a.poiId].name : a.type, genre: a.genre, confidence: a.genreConfidence, x: a.x, y: a.y, walkMin: Math.ceil(walkMinutes(dist(me(), a))) }));
      const stages = POIS.filter((p) => sn.pois[p.id]?.now && (!g || normalize(sn.pois[p.id].now.genre).includes(g)))
        .map((p) => ({ kind: 'stage', id: p.id, poiId: p.id, name: p.name, genre: sn.pois[p.id].now.genre, confidence: 1, x: p.x, y: p.y, walkMin: Math.ceil(walkMinutes(dist(me(), p))) }));
      const busiest = ZONES.filter((z) => sn.zones[z.id].occ != null)
        .sort((a, b) => sn.zones[b.id].occ - sn.zones[a.id].occ)
        .slice(0, 3)
        .map((z) => ({ zoneId: z.id, name: z.name, level: crowdLevel(sn.zones[z.id].occ).label }));
      return { music: [...stages, ...acts].sort((a, b) => a.walkMin - b.walkMin), busiest };
    },

    find_toilets: ({ accessible } = {}) => {
      const r = recommendRestroom(snap(), me(), { accessible });
      return r ? { best: r.target.id, name: r.title, reason: r.reason } : { best: null };
    },

    compare_queues: ({ category }) => {
      const sn = snap();
      return POIS.filter((p) => p.category === category && sn.pois[p.id]?.queue && sn.pois[p.id].visible)
        .map((p) => ({ poiId: p.id, name: p.name, waitMin: Math.round(sn.pois[p.id].queue.wait), distance: formatDistance(dist(me(), p)) }))
        .sort((a, b) => a.waitMin - b.waitMin)
        .slice(0, 5);
    },

    locate_friend: ({ name }) => {
      const n = normalize(name);
      const f = snap().friends.find((x) => normalize(x.name).includes(n));
      if (!f) return { found: false };
      if (!f.sharing) return { found: true, authorized: false, message: `${f.name} nu partajează locația.` };
      return { found: true, authorized: true, friendId: f.id, zone: zoneById[f.zoneId]?.name, distance: formatDistance(dist(me(), f)) };
    },

    route_to: ({ poiId, mode = 'fast' }) => {
      const p = poiById[poiId];
      const r = p && findRoute(me(), p, mode, snap().zones, { closures: snap().closures });
      return r ? { poiId, name: p.name, minutes: Math.ceil(r.minutes), distance: formatDistance(r.units), mode } : { error: 'Fără rută' };
    },

    start_navigation: ({ poiId, mode = 'fast' }) => {
      const p = poiById[poiId];
      if (!p) return { error: `Locație necunoscută: ${poiId}` };
      if (p.details?.restricted) return { error: `Acces restricționat (${p.details.restricted})` };
      controller.startNavigation(p, p.name, p.id, mode);
      return { ok: true };
    },

    invite_smart_meet: ({ friendId, mode = 'optimal' }) => {
      const f = snap().friends.find((x) => x.id === friendId);
      if (!f) return { error: 'Prieten necunoscut' };
      if (!f.sharing) return { error: `${f.name} nu partajează locația` };
      controller.startMeet([friendId], mode);
      return { ok: true };
    },

    transport_info: ({ type }) =>
      type === 'train'
        ? trainBoard(snap().t, 3).map((x) => ({ id: x.id, dir: x.dir, place: x.to || x.from, time: x.time, delay: x.delay }))
        : [...nextBuses('bus', snap().t, 2), ...nextBuses('bus-se', snap().t, 2)].map((b) => ({ line: b.line.name, eta: Math.round(b.eta), occupancy: b.occupancyLabel })),

    nearby_activities: ({ maxWalkMin = 10 } = {}) =>
      snap()
        .activities.filter((a) => a.status !== 'expired')
        .map((a) => ({ id: a.id, type: a.type, genre: a.genre, walkMin: Math.ceil(walkMinutes(dist(me(), a))) }))
        .filter((a) => a.walkMin <= maxWalkMin),
  };

  return {
    definitions: ACTION_DEFINITIONS,
    requiresConfirmation: (name) => !!ACTION_DEFINITIONS.find((d) => d.name === name)?.requiresConfirmation,
    invoke(name, args = {}) {
      const h = handlers[name];
      if (!h) throw new Error(`Acțiune necunoscută: ${name}`);
      return h(args);
    },
  };
}
