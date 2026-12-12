// Gesturile hărții (react-native-gesture-handler v3, API cu hook-uri).
// Toate callback-urile sunt worklet-uri pe UI thread, deci mișcarea nu
// depinde de JS thread (60 FPS chiar dacă React randează altceva).
//
//  1 deget            → deplasare, cu inerție la eliberare
//  pinch              → zoom în jurul punctului dintre degete (+ deplasare)
//  rotire 2 degete    → rotație (după un prag de 7°, ca zoom-ul să nu rotească harta)
//  2 degete vertical  → înclinare (doar în 3D)
//  tap                → selecție (rulează pe JS: hit-test + bottom sheet)
import {
  usePanGesture,
  usePinchGesture,
  useRotationGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import { useSharedValue, withDecay } from 'react-native-reanimated';
import { CAMERA } from '../constants';
import { centerKeepingPoint, clamp, screenDeltaToWorld, unproject } from './camera';
import { CENTER_BOUNDS } from './useCamera';

const ROTATION_DEADZONE = 0.12; // rad ≈ 7°
const TILT_SPEED = 0.0055; // rad per px

export function useMapGestures(camera, { onTap }) {
  const { sv, stopAll, cam } = camera;
  const { cx, cy, zoom, rot, tilt, w, h, fit, goalRot, goalTilt } = sv;

  // Starea comună pinch + rotație (cele două gesturi lucrează împreună).
  const g = useSharedValue({
    active: 0,
    startZoom: 1,
    startRot: 0,
    wx: 0,
    wy: 0,
    fx: 0,
    fy: 0,
    sfx: 0,
    sfy: 0,
    scale: 1,
    rotation: 0,
    rotating: false,
  });
  const tilting = useSharedValue(false);

  const setCenter = (x, y) => {
    'worklet';
    cx.set(clamp(x, CENTER_BOUNDS.minX, CENTER_BOUNDS.maxX));
    cy.set(clamp(y, CENTER_BOUNDS.minY, CENTER_BOUNDS.maxY));
  };

  const beginTransform = (fx, fy) => {
    'worklet';
    const s = g.value;
    if (s.active === 0) {
      stopAll();
      const p = unproject(cam.value, fx, fy);
      g.set({
        ...s,
        startZoom: zoom.value,
        startRot: rot.value,
        wx: p.x,
        wy: p.y,
        fx,
        fy,
        sfx: fx,
        sfy: fy,
        scale: 1,
        rotation: 0,
        rotating: false,
      });
    }
    g.set({ ...g.value, active: g.value.active + 1 });
  };

  const applyTransform = () => {
    'worklet';
    const s = g.value;
    const z = clamp(s.startZoom * s.scale, fit.value * CAMERA.minZoomFactor, fit.value * CAMERA.maxZoomFactor);
    let r = s.startRot;
    if (s.rotating) r += s.rotation - Math.sign(s.rotation) * ROTATION_DEADZONE;
    zoom.set(z);
    rot.set(r);
    // În timpul înclinării nu deplasăm harta după punctul focal (ar "aluneca").
    const fx = tilting.value ? s.sfx : s.fx;
    const fy = tilting.value ? s.sfy : s.fy;
    const c = centerKeepingPoint(r, tilt.value, z, w.value, h.value, s.wx, s.wy, fx, fy);
    setCenter(c.x, c.y);
  };

  const endTransform = () => {
    'worklet';
    g.set({ ...g.value, active: Math.max(0, g.value.active - 1) });
    goalRot.set(rot.value);
  };

  const pan = usePanGesture({
    maxPointers: 1,
    minDistance: 4,
    onActivate: () => {
      'worklet';
      stopAll();
    },
    onUpdate: (e) => {
      'worklet';
      if (e.numberOfPointers > 1 || g.value.active > 0) return;
      const d = screenDeltaToWorld(rot.value, tilt.value, zoom.value, e.changeX, e.changeY);
      setCenter(cx.value - d.x, cy.value - d.y);
    },
    onDeactivate: (e) => {
      'worklet';
      if (g.value.active > 0) return;
      const v = screenDeltaToWorld(rot.value, tilt.value, zoom.value, e.velocityX, e.velocityY);
      cx.set(withDecay({ velocity: -v.x, deceleration: 0.994, clamp: [CENTER_BOUNDS.minX, CENTER_BOUNDS.maxX] }));
      cy.set(withDecay({ velocity: -v.y, deceleration: 0.994, clamp: [CENTER_BOUNDS.minY, CENTER_BOUNDS.maxY] }));
    },
  });

  const pinch = usePinchGesture({
    onActivate: (e) => {
      'worklet';
      beginTransform(e.focalX, e.focalY);
    },
    onUpdate: (e) => {
      'worklet';
      g.set({ ...g.value, scale: e.scale, fx: e.focalX, fy: e.focalY });
      applyTransform();
    },
    onFinalize: () => {
      'worklet';
      endTransform();
    },
  });

  const rotation = useRotationGesture({
    onActivate: (e) => {
      'worklet';
      beginTransform(e.anchorX, e.anchorY);
    },
    onUpdate: (e) => {
      'worklet';
      const rotating = g.value.rotating || Math.abs(e.rotation) > ROTATION_DEADZONE;
      g.set({ ...g.value, rotation: e.rotation, rotating });
      applyTransform();
    },
    onFinalize: () => {
      'worklet';
      endTransform();
    },
  });

  const tiltPan = usePanGesture({
    minPointers: 2,
    activeOffsetY: [-14, 14],
    failOffsetX: [-30, 30],
    onActivate: () => {
      'worklet';
      tilting.set(true);
    },
    onUpdate: (e) => {
      'worklet';
      if (tilt.value < 0.05) return; // 2D rămâne vertical
      tilt.set(clamp(tilt.value - e.changeY * TILT_SPEED, CAMERA.minTilt3D, CAMERA.maxTilt));
    },
    onFinalize: () => {
      'worklet';
      tilting.set(false);
      goalTilt.set(tilt.value);
    },
  });

  const tap = useTapGesture({
    maxDistance: 10,
    runOnJS: true,
    onActivate: (e) => {
      onTap?.(e.x, e.y);
    },
  });

  return useSimultaneousGestures(pan, pinch, rotation, tiltPan, tap);
}
