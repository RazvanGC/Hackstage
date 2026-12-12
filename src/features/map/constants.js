// Constante globale ale hărții. Tot ce e "număr magic" partajat între module stă aici.
//
// SISTEMUL DE COORDONATE (unități "u"):
//  - x crește spre est (spre mare), y crește spre sud (spre Costinești).
//  - Originea și scara sunt luate din harta oficială 2026 (crop-ul complexului
//    redimensionat la 1600×1344 px): 1 u ≈ 0,5 m. Calea ferată e la x ≈ -8,
//    marea începe la x ≈ 1460.
//  - Toate datele (geometrie, POI-uri, zone, graf) folosesc ACELEAȘI coordonate,
//    deci 2D și 3D afișează exact aceleași obiecte.

export const WORLD = { minX: -380, minY: -80, maxX: 1700, maxY: 1440 };

// Dreptunghiul complexului NIBIRU — folosit pentru "fit to screen".
export const SITE = { minX: 20, minY: 230, maxX: 1440, maxY: 1300 };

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
