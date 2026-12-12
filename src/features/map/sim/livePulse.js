// NIBIRU Live Pulse — SIMULAREA semnalelor primite de la AI-ul echipei (spec. 2.0 §4–6).
//
// Harta NU analizează postări/story-uri. Aici imităm ce ar trimite modulul AI
// (contractul e în integration/contracts.js → LiveActivity): o petrecere apare,
// crește, atinge un vârf și dispare. Genul și popularitatea sunt ESTIMĂRI, cu
// un nivel de încredere; semnalele vechi se marchează și apoi expiră.
//
// Timpul e în minute de la 18:00 (aceeași axă ca sim/scenario.js). Pozițiile x/y
// stau lângă standul real al POI-ului (coordonatele hărții oficiale).

export const ACTIVITY_SCRIPTS = [
  {
    id: 'act-berarie-band', poiId: 'berarie', x: 200, y: 226,
    type: 'Concert live spontan', genre: 'Rock', genreConfidence: 0.67,
    start: 110, peak: 165, end: 230, peakPeople: 180, atmosphere: 4.4, posts: 23,
  },
  {
    id: 'act-shop-dance', poiId: 'fs-party', x: 706, y: 342,
    type: 'Dans în fața magazinului', genre: 'Pop / dance', genreConfidence: 0.61,
    start: 95, peak: 128, end: 178, peakPeople: 70, atmosphere: 4.1, posts: 9,
  },
  {
    id: 'act-thebus-cypher', poiId: 'the-bus', x: 332, y: 376,
    type: 'Cypher hip-hop', genre: 'Hip-hop', genreConfidence: 0.72,
    start: 150, peak: 200, end: 255, peakPeople: 90, atmosphere: 4.5, posts: 14,
  },
  {
    // Scenariul din spec. §11–12: 21:35 AI-ul detectează o petrecere latino la un bar.
    id: 'act-latino-bar', poiId: 'bar-promenada', x: 846, y: 326,
    type: 'Petrecere spontană', genre: 'Latino / reggaeton', genreConfidence: 0.74,
    start: 203, peak: 250, end: 305, peakPeople: 140, atmosphere: 4.7, posts: 31,
  },
  {
    id: 'act-afro-coffee', poiId: 'pick-up', x: 850, y: 383,
    type: 'DJ set improvizat', genre: 'Afro house', genreConfidence: 0.58,
    start: 298, peak: 330, end: 372, peakPeople: 60, atmosphere: 4.2, posts: 7,
  },
  {
    id: 'act-piateta-house', poiId: 'piateta', x: 838, y: 480,
    type: 'Promenade Party', genre: 'House', genreConfidence: 0.88,
    start: 345, peak: 392, end: 472, peakPeople: 320, atmosphere: 4.8, posts: 58,
  },
  {
    id: 'act-beach-acoustic', poiId: null, x: 1490, y: 640,
    type: 'Sesiune acustică pe plajă', genre: 'Indie / acustic', genreConfidence: 0.55,
    start: 392, peak: 420, end: 466, peakPeople: 50, atmosphere: 4.3, posts: 6,
  },
];

const DETECT = 0.12; // sub acest nivel AI-ul încă nu "vede" activitatea
const STALE_AFTER = 8; // minute fără semnal nou → marcat "vechi"
const EXPIRE_AFTER = 12; // după final, semnalul mai e afișat (estompat) atâtea minute

// Intensitatea 0..1 la ora t: creștere lină, vârf, stingere. Worklet (folosită și de heatmap).
export function activityIntensity(a, t) {
  'worklet';
  if (t <= a.start || t >= a.end) return 0;
  if (t <= a.peak) return (1 - Math.cos(((t - a.start) / (a.peak - a.start)) * Math.PI)) / 2;
  return (1 + Math.cos(((t - a.peak) / (a.end - a.peak)) * Math.PI)) / 2;
}

// Starea activităților la ora t, așa cum le-ar livra AI-ul (fără câmpurile personale,
// care se calculează pe hartă: distanță, timp, compatibilitate).
export function liveActivitiesAt(t) {
  const out = [];
  ACTIVITY_SCRIPTS.forEach((a) => {
    const i = activityIntensity(a, t);
    const iPrev = activityIntensity(a, Math.max(0, t - 8));
    const detectedAt = detectionTime(a);
    if (detectedAt == null || t < detectedAt) return;
    const ended = t >= a.end;
    if (ended && t - a.end > EXPIRE_AFTER) return;
    // ultimul semnal: postările vin des la vârf, rar spre final
    const lastSignal = ended ? a.end : Math.max(detectedAt, t - Math.round((1 - i) * 10));
    const age = t - lastSignal;
    out.push({
      id: a.id,
      poiId: a.poiId,
      x: a.x,
      y: a.y,
      type: a.type,
      genre: a.genre,
      genreConfidence: a.genreConfidence,
      intensity: i,
      popularity: Math.round(i * 100) / 100,
      participants: Math.round(a.peakPeople * i),
      atmosphere: a.atmosphere,
      trend: ended ? 'down' : i - iPrev > 0.06 ? 'up' : iPrev - i > 0.06 ? 'down' : 'stable',
      confidence: Math.round(Math.min(0.95, a.genreConfidence * (0.6 + 0.4 * i)) * 100) / 100,
      posts: Math.round(a.posts * Math.max(0.2, i)),
      detectedAt,
      lastSignalMin: age,
      status: ended ? 'expired' : age > STALE_AFTER ? 'stale' : 'live',
    });
  });
  return out.sort((a, b) => b.intensity - a.intensity);
}

function detectionTime(a) {
  for (let t = a.start; t <= a.end; t++) if (activityIntensity(a, t) >= DETECT) return t;
  return null;
}
