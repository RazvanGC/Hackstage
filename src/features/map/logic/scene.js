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
  { zoneId: 'z-hype', text: 'HYPE PLAY' },
  { zoneId: 'z-fun', text: 'PARC DE DISTRACȚII' },
  { zoneId: 'z-beach', text: 'PLAJA' },
];

const FRIEND_CLUSTER_RADIUS = 80; // unități de lume, doar la zoom mic
const LABEL_MERGE_RADIUS = 150; // o zonă în creștere aproape de o etichetă de zonă se lipește de ea


export const SESSION_COLORS = { me: '#2F8CFF', friend: '#FF5FB4' };

function poiPassesFilter(poi, filter, layers) {
  const cat = CATEGORIES[poi.category];
  // filtrul „Transport” arată gara și stațiile indiferent de strat; altfel le decide stratul
  if (filter === 'transport') return poi.category === 'transport';
  if (poi.category === 'wc' && !layers.toilets) return false;
  if (poi.category === 'transport') return layers.transport && (filter === 'all' || filter === 'services');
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

  const servicesFocus = filter === 'services';
  // un filtru de categorie ("Toalete", "Mâncare"…) arată toate potrivirile, indiferent de zoom
  const categoryFocus = filter !== 'all' && filter !== 'friends';
  const candidates = POIS.filter((p) => {
    const s = snapshot.pois[p.id];
    if (!s.visible) return false;
    if (p.id === selectedPoiId || p.id === destinationId) return true;
    // punctele de întâlnire sugerate apar doar în Smart Meet sau la filtrul Servicii
    if (p.virtual && !servicesFocus) return false;
    return poiPassesFilter(p, filter, layers);
  });

  // La zoom mediu arătăm minutele doar pentru cele mai lungi 3 cozi (≥ 10 min) — restul e zgomot.
  const longQueues = new Set(
    lodTier === 1 && layers.queue
      ? candidates
          .filter((p) => p.lod <= 1 && (snapshot.pois[p.id].queue?.wait ?? 0) >= 10)
          .sort((a, b) => snapshot.pois[b.id].queue.wait - snapshot.pois[a.id].queue.wait)
          .slice(0, 3)
          .map((p) => p.id)
      : []
  );

  const markers = candidates.map((p) => {
    const s = snapshot.pois[p.id];
    const selected = p.id === selectedPoiId || p.id === destinationId;
    // alternative evidențiate: celelalte toalete când una e selectată
    const alternative = selectedPoi?.category === 'wc' && p.category === 'wc' && !selected;
    // gara și stațiile sunt puține și în afara complexului: se văd (cu nume) la orice zoom
    const transit = p.category === 'transport';
    const prioritized = selected || alternative || categoryFocus || transit;
    const hasQueue = layers.queue && s.queue && s.status === 'open';
    const wait =
      hasQueue && (alternative || selected || lodTier >= 2 || longQueues.has(p.id)) ? s.queue.wait : null;
    // Limbajul vizual pe niveluri: scenele sunt "hero"; restul punct (zoom mediu) sau insignă (aproape).
    const kind =
      p.category === 'stage'
        ? 'hero'
        : selected || prioritized || lodTier >= 2 || (lodTier === 0 && p.lod === 0)
          ? 'badge'
          : 'dot';
    return {
      poi: p,
      category: CATEGORIES[p.category],
      status: s.status,
      wait,
      waitColor: wait != null ? waitLevel(s.queue.wait).color : null,
      // "în desfășurare": inel care pulsează în jurul scenei (în loc de pastila LIVE)
      live: layers.live && !!s.now && p.category === 'stage' && lodTier >= 0,
      selected,
      kind,
      dimmed: (!!route || focusMeet) && !selected,
      showLabel:
        selected || transit || (p.category === 'stage' && lodTier <= 1) || (prioritized && lodTier >= 1) || lodTier >= 3,
      // potrivirile filtrului activ câștigă în fața etichetelor de zonă și a prietenilor la declutter
      priority: selected ? 1000 : p.category === 'stage' ? 800 : prioritized ? 700 + (wait || 0) : 300 + (wait || 0),
      // marker vizibil și "atingibil" la nivelul curent de zoom
      hittable: prioritized || p.lod <= lodTier,
      prioritized,
    };
  });

  // POI-urile de detaliu nu se desenează deloc sub nivelul lor (performanță + claritate);
  // la trecerea pragului apar cu fade-in (vezi tierOpacity în MapCanvas).
  const drawn = markers.filter((m) => m.hittable);

  // ---- prieteni (în sesiune: doar participanții, cu pozițiile din sesiune) ----
  const sharing = snapshot.friends.filter((f) => f.sharing && f.x != null);
  const showFriends = layers.friends && (filter === 'all' || filter === 'friends') && !focusMeet;
  // Prietenii sunt pini-avatar la orice zoom (grupați doar în vederea de ansamblu);
  // prenumele apare de la zoom mediu, la selecție sau când filtrul "Prieteni" e activ.
  const friendsFocus = filter === 'friends';
  const friends = showFriends
    ? clusterFriends(sharing, lodTier === 0 && !friendsFocus).map((f) => {
        const selected = f.id === selectedFriendId;
        return { ...f, selected, showName: selected || friendsFocus || lodTier >= 1 };
      })
    : [];

  // ---- Live Pulse ----
  // La zoom mic doar cea mai puternică activitate (fără eticheta de gen); restul de la zoom mediu.
  const pulses =
    layers.party && !focusMeet && (filter === 'all' || musicFocus)
      ? snapshot.activities
          .filter((a, i) => lodTier >= 1 || musicFocus || a.id === selectedActivityId || (i === 0 && a.status === 'live'))
          .map((a) => ({ activity: a, selected: a.id === selectedActivityId, dimmed: !!route, showGenre: lodTier >= 1 || musicFocus }))
      : [];

  // ---- Queue Heatmap ----
  const queueHalos =
    layers.queue && !focusMeet && lodTier >= 2
      ? POIS.filter((p) => snapshot.pois[p.id].visible && snapshot.pois[p.id].queue)
          .map((p) => queueHalo(p, snapshot.pois[p.id]))
          .filter(Boolean)
      : [];

  // ---- etichete de zonă + tendințe ----
  const trending = layers.live && !focusMeet ? snapshot.trending.slice(0, lodTier === 0 ? 2 : 3) : [];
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
      compactTrend: lodTier === 0,
      farOnly: true,
    })),
    // o singură etichetă independentă (cea mai fierbinte), ca să nu se suprapună
    ...trending
      .filter((id) => !nearestArea(id) && lodTier >= 1)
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
    buses: layers.transport || filter === 'transport' ? snapshot.buses || [] : [],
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
