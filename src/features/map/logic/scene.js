// Transformă snapshot-ul simulării + starea UI (filtru, straturi, selecție, LOD,
// sesiune Smart Meet, previzualizări) în lista exactă de lucruri de desenat.
// Funcție pură → ușor de testat; MapCanvas doar desenează ce primește de aici.
//
// Prioritizare contextuală (spec. 2.0 §16):
//   - sesiune Smart Meet / navigare activă → participanții, rutele și punctul comun
//     au prioritate; restul se estompează (fără să dispară informația necesară)
//   - toaletă selectată → celelalte toalete rămân vizibile ca alternative
//   - filtrul Muzică → activitățile Live Pulse și scenele au prioritate
import { POIS } from '../data/pois';
import { CATEGORIES } from '../data/categories';
import { zoneById } from '../data/zones';
import { waitLevel } from './levels';

// Etichetele de zonă vizibile la zoom mic (orientare), ascunse la apropiere.
const AREA_LABELS = [
  { zoneId: 'z-prom-n', text: 'PROMENADA' },
  { zoneId: 'z-food', text: 'FOOD CORNER' },
  { zoneId: 'z-park', text: 'PARCUL PLANETELOR' },
  { zoneId: 'z-fashion', text: 'FASHION STREET' },
  { zoneId: 'z-beach', text: 'PLAJA' },
];

const FRIEND_CLUSTER_RADIUS = 80; // unități de lume, doar la zoom mic
const LABEL_MERGE_RADIUS = 150; // o zonă în creștere aproape de o etichetă de zonă se lipește de ea

// Categorii foarte dense (food court, Fashion Street): rămân compacte mai mult timp.
const DENSE = new Set(['food', 'bar', 'cafe', 'shop']);

export const SESSION_COLORS = { me: '#2F8CFF', friend: '#FF5FB4' };

function poiPassesFilter(poi, filter, layers) {
  const cat = CATEGORIES[poi.category];
  if (poi.category === 'wc' && !layers.toilets) return false;
  if (poi.category === 'transport' && layers.transport) return filter === 'all' || filter === 'services';
  if (poi.category !== 'wc' && !layers.pois) return false;
  if (filter === 'all') return true;
  if (filter === 'friends') return false;
  return cat.filter === filter;
}

function clusterFriends(friends, enabled) {
  if (!enabled) return friends.map((f) => ({ ...f, count: 1 }));
  const out = [];
  friends.forEach((f) => {
    const c = out.find((o) => Math.hypot(o.x - f.x, o.y - f.y) < FRIEND_CLUSTER_RADIUS);
    if (c) {
      c.members.push(f.id);
      c.count += 1;
      c.x = (c.x * (c.count - 1) + f.x) / c.count;
      c.y = (c.y * (c.count - 1) + f.y) / c.count;
      c.id = `cluster-${c.members.join('-')}`;
    } else {
      out.push({ ...f, count: 1, members: [f.id] });
    }
  });
  return out;
}

// Disc de coadă (Queue Heatmap): mărimea după persoane, culoarea după minute.
function queueHalo(p, s) {
  const wait = s.queue.wait;
  if (wait < 3) return null;
  return { x: p.x, y: p.y, r: 14 + Math.min(42, s.queue.people * 0.9), color: waitLevel(wait).color, wait };
}

export function buildScene({ snapshot, filter, layers, selection, route, lodTier, session, preview, history }) {
  const selectedPoiId = selection?.type === 'poi' ? selection.id : null;
  const selectedFriendId = selection?.type === 'friend' ? selection.id : null;
  const selectedActivityId = selection?.type === 'activity' ? selection.id : null;
  const destinationId = route?.targetPoiId;
  const selectedPoi = selectedPoiId ? POIS.find((p) => p.id === selectedPoiId) : null;
  const focusMeet = !!session;
  const musicFocus = filter === 'music';

  const markers = POIS.filter((p) => {
    const s = snapshot.pois[p.id];
    if (!s.visible) return false;
    if (p.id === selectedPoiId || p.id === destinationId) return true;
    return poiPassesFilter(p, filter, layers);
  }).map((p) => {
    const s = snapshot.pois[p.id];
    const wait = layers.queue && s.queue && lodTier >= 1 ? s.queue.wait : null;
    const selected = p.id === selectedPoiId || p.id === destinationId;
    // alternative evidențiate: celelalte toalete când una e selectată
    const alternative = selectedPoi?.category === 'wc' && p.category === 'wc' && !selected;
    const prioritized = selected || alternative || (musicFocus && CATEGORIES[p.category].filter === 'music');
    return {
      poi: p,
      category: CATEGORIES[p.category],
      status: s.status,
      wait: alternative && s.queue ? s.queue.wait : wait,
      waitColor: (alternative || wait != null) && s.queue ? waitLevel(s.queue.wait).color : null,
      live: layers.live && !!s.now && p.category !== 'show' ? true : false,
      selected,
      // la zoom mediu POI-urile secundare sunt compacte (punct + coadă), ca harta să respire
      compact:
        !prioritized &&
        p.lod >= 1 &&
        (lodTier < 2 || (DENSE.has(p.category) && lodTier < 3 && filter !== CATEGORIES[p.category].filter)),
      dimmed: (!!route || focusMeet) && !selected,
      showLabel: prioritized || p.category === 'stage' || lodTier >= 3,
      // marker vizibil și "atingibil" la nivelul curent de zoom
      hittable: prioritized || p.lod <= lodTier,
    };
  });

  // POI-urile de detaliu nu se desenează deloc sub nivelul lor (performanță + claritate);
  // la trecerea pragului apar cu fade-in (vezi tierOpacity în MapCanvas).
  const drawn = markers.filter((m) => m.hittable);

  // ---- prieteni (în sesiune: doar participanții, cu pozițiile din sesiune) ----
  const sharing = snapshot.friends.filter((f) => f.sharing && f.x != null);
  const showFriends = layers.friends && (filter === 'all' || filter === 'friends') && !focusMeet;
  const friends = showFriends
    ? clusterFriends(sharing, lodTier === 0).map((f) => ({ ...f, selected: f.id === selectedFriendId }))
    : [];

  // ---- Live Pulse ----
  const pulses =
    layers.party && !focusMeet
      ? snapshot.activities.map((a) => ({ activity: a, selected: a.id === selectedActivityId, dimmed: !!route }))
      : [];

  // ---- Queue Heatmap ----
  const queueHalos =
    layers.queue && !focusMeet
      ? POIS.filter((p) => snapshot.pois[p.id].visible && snapshot.pois[p.id].queue)
          .map((p) => queueHalo(p, snapshot.pois[p.id]))
          .filter(Boolean)
      : [];

  // ---- etichete de zonă + tendințe ----
  const trending = layers.live && !focusMeet ? snapshot.trending.slice(0, 3) : [];
  const nearestArea = (id) =>
    AREA_LABELS.find((a) => {
      const z = zoneById[a.zoneId];
      return Math.hypot(z.x - zoneById[id].x, z.y - zoneById[id].y) < LABEL_MERGE_RADIUS;
    });
  const hotAreas = new Set(trending.map((id) => nearestArea(id)?.zoneId).filter(Boolean));
  const zoneLabels = [
    ...AREA_LABELS.map((a) => ({
      zone: zoneById[a.zoneId],
      text: a.text,
      trend: hotAreas.has(a.zoneId) ? 'up' : null,
      farOnly: !hotAreas.has(a.zoneId),
    })),
    // o singură etichetă independentă (cea mai fierbinte), ca să nu se suprapună
    ...trending
      .filter((id) => !nearestArea(id))
      .slice(0, 1)
      .map((id) => ({
        zone: { ...zoneById[id], id: `trend-${id}`, y: zoneById[id].y - 34 },
        text: zoneById[id].name.replace(/ \(DJ Corner\)$/, ''),
        trend: 'up',
        farOnly: false,
      })),
  ];

  // ---- selecție ----
  let selected = null;
  if (selectedPoi) {
    selected = { x: selectedPoi.x, y: selectedPoi.y, color: CATEGORIES[selectedPoi.category].color };
  } else if (selectedFriendId) {
    const f = sharing.find((x) => x.id === selectedFriendId);
    if (f) selected = { x: f.x, y: f.y, color: f.color };
  } else if (selectedActivityId) {
    const a = snapshot.activities.find((x) => x.id === selectedActivityId);
    if (a) selected = { x: a.x, y: a.y, color: '#FF5FB4' };
  }

  // ---- rute: una simplă, sesiune (câte una per participant) sau previzualizare multi-etapă ----
  const routes = [];
  if (route) routes.push({ id: 'route', points: route.points, color: '#FF5FB4' });
  if (session) {
    session.participants
      .filter((p) => p.active && p.path && p.path.length >= 2 && p.status !== 'arrived')
      .forEach((p) => routes.push({ id: `s-${p.id}`, points: p.path, color: p.isMe ? SESSION_COLORS.me : p.color }));
  }
  if (preview?.legs) preview.legs.forEach((l, i) => routes.push({ id: `leg-${i}`, points: l.points, color: l.color }));

  return {
    markers: drawn,
    hittableMarkers: markers.filter((m) => m.hittable),
    friends,
    pulses,
    queueHalos,
    buses: layers.transport ? snapshot.buses || [] : [],
    me: session ? null : snapshot.me,
    participants: session ? session.participants.filter((p) => p.active) : [],
    meetPoint: session?.dest ? { ...session.dest, kind: session.kind } : null,
    stageZones: preview?.stageZones || [],
    highlight: preview?.highlight || null,
    historyPath: layers.history && history ? history.path : null,
    zoneLabels,
    selected,
    routes,
    layers,
  };
}
