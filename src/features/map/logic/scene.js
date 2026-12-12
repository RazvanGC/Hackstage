// Transformă snapshot-ul simulării + starea UI (filtru, straturi, selecție, LOD)
// în lista exactă de lucruri de desenat. Funcție pură → ușor de testat și de
// înțeles; MapCanvas doar desenează ce primește de aici.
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

function poiPassesFilter(poi, filter, layers) {
  const cat = CATEGORIES[poi.category];
  if (poi.category === 'wc' && !layers.toilets) return false;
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

export function buildScene({ snapshot, filter, layers, selection, route, lodTier }) {
  const selectedPoiId = selection?.type === 'poi' ? selection.id : null;
  const selectedFriendId = selection?.type === 'friend' ? selection.id : null;
  const destinationId = route?.targetPoiId;

  const markers = POIS.filter((p) => {
    const s = snapshot.pois[p.id];
    if (!s.visible) return false;
    if (p.id === selectedPoiId || p.id === destinationId) return true;
    return poiPassesFilter(p, filter, layers);
  }).map((p) => {
    const s = snapshot.pois[p.id];
    const wait = layers.waits && s.queue && lodTier >= 1 ? s.queue.wait : null;
    const selected = p.id === selectedPoiId || p.id === destinationId;
    return {
      poi: p,
      category: CATEGORIES[p.category],
      status: s.status,
      wait,
      waitColor: wait != null ? waitLevel(wait).color : null,
      live: layers.live && !!s.now && p.category !== 'show' ? true : false,
      selected,
      // la zoom mediu POI-urile secundare sunt compacte (punct + coadă), ca harta să respire
      compact:
        !selected &&
        p.lod >= 1 &&
        (lodTier < 2 || (DENSE.has(p.category) && lodTier < 3 && filter !== CATEGORIES[p.category].filter)),
      dimmed: !!route && !selected,
      showLabel: selected || p.category === 'stage' || lodTier >= 3,
      // marker vizibil și "atingibil" la nivelul curent de zoom
      hittable: selected || p.lod <= lodTier,
    };
  });

  // POI-urile de detaliu nu se desenează deloc sub nivelul lor (performanță + claritate);
  // la trecerea pragului apar cu fade-in (vezi tierOpacity în MapCanvas).
  const drawn = markers.filter((m) => m.hittable);

  const sharing = snapshot.friends.filter((f) => f.sharing && f.x != null);
  const showFriends = layers.friends && (filter === 'all' || filter === 'friends');
  const friends = showFriends
    ? clusterFriends(sharing, lodTier === 0).map((f) => ({ ...f, selected: f.id === selectedFriendId }))
    : [];

  // Zonele în creștere primesc badge "▲" (spec. §05 Trending Zones). Dacă zona are deja
  // o etichetă de orientare, badge-ul se lipește de ea; altfel apare o etichetă proprie.
  const trending = layers.live ? snapshot.trending.slice(0, 3) : [];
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

  let selected = null;
  if (selectedPoiId) {
    const p = POIS.find((x) => x.id === selectedPoiId);
    selected = { x: p.x, y: p.y, color: CATEGORIES[p.category].color };
  } else if (selectedFriendId) {
    const f = sharing.find((x) => x.id === selectedFriendId);
    if (f) selected = { x: f.x, y: f.y, color: f.color };
  }

  return {
    markers: drawn,
    hittableMarkers: markers.filter((m) => m.hittable),
    friends,
    me: snapshot.me,
    zoneLabels,
    selected,
    route,
    layers,
  };
}
