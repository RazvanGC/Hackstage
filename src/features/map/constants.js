// Constante globale ale hărții. Tot ce e "număr magic" partajat între module stă aici.
//
// SISTEMUL DE COORDONATE (unități "u"):
//  - Coordonatele vin din harta oficială NIBIRU (GPS), proiectate local cu
//    data/official/projection.js: 1 u = 0,5 m EXACT, axele rotite cu 20° ca să fie
//    paralele cu clădirile complexului. x crește spre est-nord-est (spre mare),
//    y spre sud-sud-est (spre Costinești).
//  - Complexul ocupă x ≈ 47–1128, y ≈ 49–818; calea ferată e la x ≈ 0 (vest),
//    plaja și marea încep la x ≈ 1330–1480 (est), camping-ul e la nord (y < -280).
//  - Toate datele (geometrie, POI-uri, zone, graf) folosesc ACELEAȘI coordonate,
//    deci 2D și 3D afișează exact aceleași obiecte.

// Lumea desenată (bază, diorama 3D, heatmap): complex + stația de autobuz + camping + plajă.
export const WORLD = { minX: -420, minY: -480, maxX: 1720, maxY: 1100 };

// Dreptunghiul complexului NIBIRU (conturul oficial) — folosit pentru "fit to screen".
export const SITE = { minX: 40, minY: 40, maxX: 1135, maxY: 825 };

export const METERS_PER_UNIT = 0.5;

// Viteza de mers (m/s) într-o zonă liberă. Aglomerația o reduce (vezi logic/routing.js).
export const WALK_SPEED_MPS = 1.25;

const DEG = Math.PI / 180;

export const CAMERA = {
  // zoom = pixeli de ecran per unitate de lume; limitele sunt relative la zoom-ul "fit".
  minZoomFactor: 0.7,
  maxZoomFactor: 7,
  tilt3D: 52 * DEG, // înclinarea implicită în modul 3D
  maxTilt: 62 * DEG, // tan(62°) ≈ 1,9 — peste asta extrudarea devine exagerată
  minTilt3D: 25 * DEG,
  // Rotația implicită în 3D: marea sus (ca un orizont), arena în dreapta.
  // Complexul e mai lat decât înalt, iar ecranul e portret — așa încape mai bine.
  rotation3D: 78 * DEG,
  modeDuration: 900, // ms, tranziția 2D ↔ 3D
  flyDuration: 750, // ms, centrarea pe un obiect
};

// Niveluri de detaliu (LOD), relative la zoom-ul "fit":
//  sub FAR  -> zone principale + densitate
//  FAR..MID -> locații, cozi, prieteni
//  MID..LABELS -> toate facilitățile (pini compleți)
//  peste LABELS -> și numele tuturor locațiilor (destul spațiu ca să nu se suprapună)
export const LOD = { far: 1.35, mid: 2.4, labels: 4.2 };

// Interval demo: 18:00 → 02:00, exprimat în minute de la 18:00.
export const SIM = {
  startMinute: 0,
  endMinute: 8 * 60,
  startHour: 18,
  playStepMinutes: 1, // cât avansează simularea la fiecare tick în modul play
  playTickMs: 120,
};
