// Starea camerei (shared values pe UI thread) + acțiunile animate pe care le
// apelează interfața: 2D/3D, flyTo, zoom +/−, nord, încadrare.
import { useCallback, useMemo } from 'react';
import {
  Easing,
  cancelAnimation,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { CAMERA, SITE } from '../constants';
import { centerKeepingPoint, clamp, fitZoom, groundMatrix, shortestAngle, unproject } from './camera';

const EASE = Easing.bezier(0.22, 1, 0.36, 1);

// Limitele centrului camerei: complexul + o margine, ca harta să nu "fugă" de pe ecran.
// (spre est mai larg: plaja e la ~200 m de complex; spre nord: stația de autobuz și camping-ul)
export const CENTER_BOUNDS = {
  minX: SITE.minX - 300,
  maxX: SITE.maxX + 420,
  minY: SITE.minY - 420,
  maxY: SITE.maxY + 260,
};

export function useCamera() {
  const w = useSharedValue(0);
  const h = useSharedValue(0);
  const cx = useSharedValue((SITE.minX + SITE.maxX) / 2);
  const cy = useSharedValue((SITE.minY + SITE.maxY) / 2);
  const zoom = useSharedValue(0.25);
  const rot = useSharedValue(0);
  const tilt = useSharedValue(0);
  const fit = useSharedValue(0.25); // zoom-ul la care complexul încape în ecran
  // Zona liberă de UI (bara de sus / panoul de jos), în px. Centrarea ține cont de ea.
  const insetTop = useSharedValue(0);
  const insetBottom = useSharedValue(0);
  // Ținta animațiilor de rotație/înclinare. O animație nouă (ex. flyTo) pornită în
  // timpul tranziției 2D↔3D continuă spre țintă, nu îngheață înclinarea la jumătate.
  // Gesturile o actualizează când se termină (useMapGestures).
  const goalRot = useSharedValue(0);
  const goalTilt = useSharedValue(0);

  const cam = useDerivedValue(() => ({
    cx: cx.value,
    cy: cy.value,
    zoom: zoom.value,
    rot: rot.value,
    tilt: tilt.value,
    w: w.value,
    h: h.value,
  }));

  const matrix = useDerivedValue(() => groundMatrix(cam.value));

  const stopAll = useCallback(() => {
    'worklet';
    cancelAnimation(cx);
    cancelAnimation(cy);
    cancelAnimation(zoom);
    cancelAnimation(rot);
    cancelAnimation(tilt);
  }, [cx, cy, zoom, rot, tilt]);

  // Animează camera astfel încât (x, y) să ajungă în centrul zonei libere de UI.
  const animateTo = useCallback(
    ({ x = cx.value, y = cy.value, z = zoom.value, r = goalRot.value, t = goalTilt.value, duration = CAMERA.flyDuration }) => {
      stopAll();
      goalRot.set(r);
      goalTilt.set(t);
      const zClamped = clamp(z, fit.value * CAMERA.minZoomFactor, fit.value * CAMERA.maxZoomFactor);
      const rTarget = shortestAngle(rot.value, r);
      const targetSy = (insetTop.value + (h.value - insetBottom.value)) / 2;
      const c = centerKeepingPoint(rTarget, t, zClamped, w.value, h.value, x, y, w.value / 2, targetSy);
      const cfg = { duration, easing: EASE };
      cx.set(withTiming(clamp(c.x, CENTER_BOUNDS.minX, CENTER_BOUNDS.maxX), cfg));
      cy.set(withTiming(clamp(c.y, CENTER_BOUNDS.minY, CENTER_BOUNDS.maxY), cfg));
      zoom.set(withTiming(zClamped, cfg));
      rot.set(withTiming(rTarget, cfg));
      tilt.set(withTiming(t, cfg));
    },
    [cx, cy, zoom, rot, tilt, w, h, fit, insetTop, insetBottom, goalRot, goalTilt, stopAll]
  );

  // Punctul din lume aflat acum în centrul zonei libere.
  const visibleCenter = useCallback(() => {
    const sy = (insetTop.value + (h.value - insetBottom.value)) / 2;
    return unproject(cam.value, w.value / 2, sy);
  }, [cam, w, h, insetTop, insetBottom]);

  const actions = useMemo(
    () => ({
      setMode(mode) {
        const c = visibleCenter();
        animateTo({
          x: c.x,
          y: c.y,
          r: mode === '3d' ? (Math.abs(goalRot.value) > 0.01 ? goalRot.value : CAMERA.rotation3D) : goalRot.value,
          t: mode === '3d' ? CAMERA.tilt3D : 0,
          duration: CAMERA.modeDuration,
        });
      },
      flyTo(x, y, zoomFactor) {
        const z = zoomFactor ? Math.max(zoom.value, fit.value * zoomFactor) : zoom.value;
        animateTo({ x, y, z });
      },
      zoomBy(factor) {
        const c = visibleCenter();
        animateTo({ x: c.x, y: c.y, z: zoom.value * factor, duration: 320 });
      },
      resetNorth() {
        // Centrul vizibil poate fi în afara complexului (rotit + înclinat, privind spre orizont):
        // îl aducem în interior, ca după rotire să nu rămână "cer" gol sub hartă.
        const c = visibleCenter();
        animateTo({ x: clamp(c.x, SITE.minX, SITE.maxX), y: clamp(c.y, SITE.minY, SITE.maxY), r: 0, duration: 500 });
      },
      // Încadrează un dreptunghi din lume (ex. un traseu) păstrând rotația/înclinarea.
      // minFactor: nu se depărtează sub fit × minFactor (ex. filtrele nu micșorează harta la o miniatură).
      fitBounds(rect, padding = 40, minFactor = 0) {
        const usableH = h.value - insetTop.value - insetBottom.value;
        const z = fitZoom(rect, w.value, usableH, padding, rot.value, tilt.value);
        animateTo({ x: (rect.minX + rect.maxX) / 2, y: (rect.minY + rect.maxY) / 2, z: Math.max(fit.value * minFactor, Math.min(z, fit.value * 4)) });
      },
      // Zoom cu punct fix pe ecran (rotița mouse-ului pe web).
      zoomAt(factor, sx, sy) {
        stopAll();
        const z = clamp(zoom.value * factor, fit.value * CAMERA.minZoomFactor, fit.value * CAMERA.maxZoomFactor);
        const p = unproject(cam.value, sx, sy);
        const c = centerKeepingPoint(rot.value, tilt.value, z, w.value, h.value, p.x, p.y, sx, sy);
        zoom.set(z);
        cx.set(clamp(c.x, CENTER_BOUNDS.minX, CENTER_BOUNDS.maxX));
        cy.set(clamp(c.y, CENTER_BOUNDS.minY, CENTER_BOUNDS.maxY));
      },
      fitSite(mode = '3d', duration = CAMERA.modeDuration) {
        const usableH = h.value - insetTop.value - insetBottom.value;
        const t = mode === '3d' ? CAMERA.tilt3D : 0;
        const r = mode === '3d' ? CAMERA.rotation3D : 0;
        // În 3D ne permitem să tăiem puțin marginile: miniatura arată mai bine "aproape".
        const z = fitZoom(SITE, w.value, usableH, 8, r, t) * (mode === '3d' ? 1.2 : 1.05);
        animateTo({ x: (SITE.minX + SITE.maxX) / 2, y: (SITE.minY + SITE.maxY) / 2, z, r, t, duration });
      },
    }),
    [animateTo, visibleCenter, stopAll, cam, cx, cy, rot, tilt, zoom, fit, h, w, insetTop, insetBottom, goalRot]
  );

  // Apelat din onLayout. Prima dată poziționează camera direct (fără animație).
  const setViewport = useCallback(
    (width, height, top, bottom) => {
      const first = w.value === 0;
      w.set(width);
      h.set(height);
      insetTop.set(top);
      insetBottom.set(bottom);
      // Referința pentru limitele de zoom și LOD: complexul încadrat în 2D, rotit ca în 3D.
      // Valori locale: pe nativ, `.value` citit imediat după `.set()` din JS e încă cel vechi.
      const fitZ = fitZoom(SITE, width, Math.max(200, height - top - bottom), 12, CAMERA.rotation3D, 0);
      fit.set(fitZ);
      if (first) {
        // Pornim de sus (2D), ușor depărtat — intro-ul "zboară" apoi în 3D.
        const z0 = fitZ * 0.8;
        rot.set(CAMERA.rotation3D);
        goalRot.set(CAMERA.rotation3D);
        // Ținta e 3D de la început: dacă intro-ul e sărit (ai venit din Home direct pe un traseu),
        // prima mișcare a camerei tot înclină harta, iar butonul 2D/3D rămâne corect.
        goalTilt.set(CAMERA.tilt3D);
        zoom.set(z0);
        const c = centerKeepingPoint(CAMERA.rotation3D, 0, z0, width, height,
          (SITE.minX + SITE.maxX) / 2, (SITE.minY + SITE.maxY) / 2, width / 2, (top + height - bottom) / 2);
        cx.set(c.x);
        cy.set(c.y);
      }
      return first;
    },
    [w, h, insetTop, insetBottom, fit, zoom, rot, goalRot, goalTilt, cx, cy]
  );

  return {
    sv: { cx, cy, zoom, rot, tilt, w, h, fit, insetTop, insetBottom, goalRot, goalTilt },
    cam,
    matrix,
    actions,
    stopAll,
    setViewport,
  };
}
