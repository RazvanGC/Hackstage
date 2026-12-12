// Matematica camerei. Funcții pure, marcate 'worklet', ca să ruleze atât pe UI
// thread (gesturi, randare Skia) cât și pe JS thread (hit-test, rutare).
//
// MODEL: cameră ortografică înclinată (axonometrică).
//   cam = { cx, cy, zoom, rot, tilt, w, h }
//   cx, cy  – punctul din lume aflat în centrul ecranului
//   zoom    – pixeli per unitate de lume
//   rot     – rotația hărții (radiani)
//   tilt    – înclinarea (0 = 2D vertical, ~52° = 3D)
//
// Proiecția unui punct (x, y, înălțime z):
//   u = cos(rot)·dx + sin(rot)·dy        (dx = x − cx, dy = y − cy)
//   v = −sin(rot)·dx + cos(rot)·dy
//   sx = w/2 + zoom·u
//   sy = h/2 + zoom·cos(tilt)·v − zoom·z·sin(tilt)
//
// Fiind afină, aceeași matrice 3×3 transformă toată geometria la sol pe GPU,
// iar o înălțime z devine o simplă translație în lume (vezi heightOffset).
// Fără perspectivă => fără artefacte când terenul trece "în spatele" camerei.

export function groundMatrix(cam) {
  'worklet';
  const cr = Math.cos(cam.rot);
  const sr = Math.sin(cam.rot);
  const ct = Math.cos(cam.tilt);
  const a = cam.zoom * cr;
  const b = cam.zoom * sr;
  const c = -cam.zoom * ct * sr;
  const d = cam.zoom * ct * cr;
  const tx = cam.w / 2 - (a * cam.cx + b * cam.cy);
  const ty = cam.h / 2 - (c * cam.cx + d * cam.cy);
  // Format Skia (row-major): [scaleX, skewX, transX, skewY, scaleY, transY, p0, p1, p2]
  return [a, b, tx, c, d, ty, 0, 0, 1];
}

// Inversa părții liniare a matricei de sol. Aplicată după o translație la un
// punct din lume, permite desenarea în PIXELI de ecran (markere "billboard"
// care stau drepte și au mărime fixă indiferent de zoom/rotație/înclinare).
export function billboardMatrix(cam, scale = 1) {
  'worklet';
  const cr = Math.cos(cam.rot);
  const sr = Math.sin(cam.rot);
  const ct = Math.max(Math.cos(cam.tilt), 0.05);
  const k = scale / cam.zoom;
  // L = zoom·[[cr, sr], [−ct·sr, ct·cr]]  =>  L⁻¹ = (1/zoom)·[[cr, −sr/ct], [sr, cr/ct]]
  return [k * cr, (-k * sr) / ct, 0, k * sr, (k * cr) / ct, 0, 0, 0, 1];
}

// Translația în lume echivalentă cu ridicarea unui obiect la înălțimea z.
// Nu depinde de zoom/pan, doar de rotație și înclinare.
export function heightOffset(rot, tilt, z) {
  'worklet';
  const k = z * Math.tan(tilt);
  return { x: k * Math.sin(rot), y: -k * Math.cos(rot) };
}

export function project(cam, x, y, z = 0) {
  'worklet';
  const cr = Math.cos(cam.rot);
  const sr = Math.sin(cam.rot);
  const dx = x - cam.cx;
  const dy = y - cam.cy;
  const u = cr * dx + sr * dy;
  const v = -sr * dx + cr * dy;
  return {
    x: cam.w / 2 + cam.zoom * u,
    y: cam.h / 2 + cam.zoom * Math.cos(cam.tilt) * v - cam.zoom * z * Math.sin(cam.tilt),
  };
}

// Ecran -> punct pe sol (z = 0).
export function unproject(cam, sx, sy) {
  'worklet';
  const cr = Math.cos(cam.rot);
  const sr = Math.sin(cam.rot);
  const ct = Math.max(Math.cos(cam.tilt), 0.05);
  const u = (sx - cam.w / 2) / cam.zoom;
  const v = (sy - cam.h / 2) / (cam.zoom * ct);
  return { x: cam.cx + cr * u - sr * v, y: cam.cy + sr * u + cr * v };
}

// Delta de ecran (px) -> delta în lume, pentru pan.
export function screenDeltaToWorld(rot, tilt, zoom, dx, dy) {
  'worklet';
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const ct = Math.max(Math.cos(tilt), 0.05);
  const u = dx / zoom;
  const v = dy / (zoom * ct);
  return { x: cr * u - sr * v, y: sr * u + cr * v };
}

// Centrul camerei astfel încât punctul de lume (wx, wy) să ajungă la (sx, sy) pe ecran.
// Folosit de pinch/rotate ca să păstreze punctul focal sub degete.
export function centerKeepingPoint(rot, tilt, zoom, w, h, wx, wy, sx, sy) {
  'worklet';
  const d = screenDeltaToWorld(rot, tilt, zoom, sx - w / 2, sy - h / 2);
  return { x: wx - d.x, y: wy - d.y };
}

// "Adâncimea" unui punct în vedere: mai mare = mai aproape de cameră (jos pe ecran).
// Folosit pentru sortarea clădirilor (painter's algorithm).
export function viewDepth(rot, x, y) {
  'worklet';
  return -Math.sin(rot) * x + Math.cos(rot) * y;
}

export function clamp(v, min, max) {
  'worklet';
  return v < min ? min : v > max ? max : v;
}

// Cel mai scurt unghi între două rotații (evită rotiri de 350° la animații).
export function shortestAngle(from, to) {
  'worklet';
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return from + d;
}

// Zoom-ul la care un dreptunghi din lume încape în ecran (cu margine),
// ținând cont de rotație (bounding box rotit) și de înclinare (scurtare cu cos).
export function fitZoom(rect, w, h, padding = 24, rot = 0, tilt = 0) {
  'worklet';
  const rw = rect.maxX - rect.minX;
  const rh = rect.maxY - rect.minY;
  const c = Math.abs(Math.cos(rot));
  const s = Math.abs(Math.sin(rot));
  const extentX = c * rw + s * rh;
  const extentY = (s * rw + c * rh) * Math.cos(tilt);
  return Math.min((w - padding * 2) / extentX, (h - padding * 2) / extentY);
}
