// Real-world geometry of the festival: turns GPS coordinates into areas.
//
// The venue map (map team) uses a 390 × 540 viewBox. We pin that viewBox to a
// GPS bounding box, so every area's x / y on the map also gives its lat / lng.
// With these bounds 1 map unit ≈ 1 metre.
//
// TODO(before the festival): replace FESTIVAL_GEO with the real venue corners
// and tune RADIUS_M / CAPACITY with the organizers.
import { AREAS, FOOD, ZONES } from './mock';

export const MAP_VIEWBOX = { width: 390, height: 540 };

export const FESTIVAL_GEO = {
  north: 44.2324,
  south: 44.22754,
  west: 28.62257,
  east: 28.62744,
};

// How far (metres) from an area's centre still counts as "in" that area.
// Food spots default to 15 m (a counter + its queue).
const RADIUS_M = { promenada: 70, beraria: 45, arena: 80, parc: 60, planete: 45, thefool: 30, hype: 40, gate: 30 };

// Roughly how many people fill an area. crowd = people / capacity (0–1).
// Mirrored in supabase/migrations (table public.areas).
// Placeholders except Berăria (1000 seats, nibiru.net).
export const CAPACITY = {
  promenada: 5000,
  beraria: 1000,
  arena: 10000,
  parc: 1500,
  planete: 600,
  thefool: 300,
  hype: 400,
  gate: 400,
  ...Object.fromEntries(FOOD.map((f) => [f.id, 60])),
};

export function toLatLng(x, y) {
  const { north, south, west, east } = FESTIVAL_GEO;
  return {
    latitude: north - (y / MAP_VIEWBOX.height) * (north - south),
    longitude: west + (x / MAP_VIEWBOX.width) * (east - west),
  };
}

// For the map team: put a GPS point (e.g. a heatmap cell) on the venue map.
export function toMapXY({ latitude, longitude }) {
  const { north, south, west, east } = FESTIVAL_GEO;
  return {
    x: ((longitude - west) / (east - west)) * MAP_VIEWBOX.width,
    y: ((north - latitude) / (north - south)) * MAP_VIEWBOX.height,
  };
}

// kind 'area' = has music, people can post previews from it.
// kind 'zone' = busy spot without its own posts (food, gate); counted for the heatmap only.
export const GEOFENCES = [
  ...AREAS.map((a) => ({ id: a.id, name: a.name, kind: 'area', radiusM: RADIUS_M[a.id] ?? 40, ...toLatLng(a.x, a.y) })),
  ...ZONES.map((z) => ({ id: z.id, name: z.name, kind: 'zone', radiusM: RADIUS_M[z.id] ?? 30, ...toLatLng(z.x, z.y) })),
  ...FOOD.map((f) => ({ id: f.id, name: f.name, kind: 'zone', radiusM: RADIUS_M[f.id] ?? 15, ...toLatLng(f.x, f.y) })),
];

export const geofenceById = (id) => GEOFENCES.find((g) => g.id === id);

// Replace the built-in geofences with the venues table from Supabase (real GPS
// coordinates / radii typed in by the organizers win over the map estimate).
export function setGeofencesFromVenues(rows) {
  const fences = rows
    .filter((v) => v.active !== false && ((v.lat != null && v.lng != null) || (v.map_x != null && v.map_y != null)))
    .map((v) => ({
      id: v.id,
      name: v.name,
      kind: v.kind === 'area' ? 'area' : 'zone',
      radiusM: v.radius_m ?? 40,
      ...(v.lat != null && v.lng != null ? { latitude: v.lat, longitude: v.lng } : toLatLng(v.map_x, v.map_y)),
    }));
  if (fences.length) GEOFENCES.splice(0, GEOFENCES.length, ...fences);
}

export function distanceM(a, b) {
  const R = 6371000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Nearest geofence that contains the point. A bit of GPS accuracy is allowed
// as slack, so someone standing at the edge of a stage isn't dropped.
// Returns { id, name, kind, distanceM } or null.
export function detectArea(coords, { kinds = ['area', 'zone'] } = {}) {
  if (!coords) return null;
  const slack = Math.min(coords.accuracy ?? 0, 25);
  let best = null;
  for (const g of GEOFENCES) {
    if (!kinds.includes(g.kind)) continue;
    const d = distanceM(coords, g);
    if (d <= g.radiusM + slack && (!best || d < best.distanceM)) {
      best = { id: g.id, name: g.name, kind: g.kind, distanceM: Math.round(d) };
    }
  }
  return best;
}

// True if the point is on the venue (with a margin for GPS drift).
export function isInsideFestival(coords, marginM = 100) {
  if (!coords) return false;
  const { north, south, west, east } = FESTIVAL_GEO;
  const dLat = marginM / 111320;
  const dLng = marginM / (111320 * Math.cos((coords.latitude * Math.PI) / 180));
  return (
    coords.latitude <= north + dLat &&
    coords.latitude >= south - dLat &&
    coords.longitude >= west - dLng &&
    coords.longitude <= east + dLng
  );
}
