// Location pings: the raw input of the heatmap and of the crowd-forecast model.
//
// - Foreground: watches GPS and sends a ping at most every PING_EVERY_MS, or
//   right away when the user walks into another area. A heartbeat re-sends
//   while standing still, because a person who stays at a stage still counts.
// - Background: a TaskManager task keeps pinging (every ~2 min) after the app
//   is closed. Needs a development build: Expo Go can't run it.
// - Offline: pings wait in an AsyncStorage queue and go out in batches.
//
// Screens read the current position / detected area with useLocationStatus().
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { supabase, ensureSession } from '../lib/supabase';
import { detectArea, geofenceById } from '../data/geo';

export const BACKGROUND_TASK = 'nibiru-location-pings';
const PING_EVERY_MS = 60_000;
const BG_INTERVAL_MS = 120_000;
const MAX_ACCURACY_M = 100; // worse fixes update the UI but aren't sent
const STALE_FIX_MS = 3 * 60_000;
const QUEUE_KEY = 'nibiru.pingQueue.v1';
const BG_ASKED_KEY = 'nibiru.bgLocationAsked.v1';
const MAX_QUEUE = 300;
const BATCH = 100;

// ---- store -------------------------------------------------------------------
// status: 'idle' | 'denied' | 'off' (GPS disabled) | 'tracking'
let current = { status: 'idle', coords: null, area: null, updatedAt: null, background: false };
const listeners = new Set();
const setCurrent = (patch) => {
  current = { ...current, ...patch };
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const getLocationStatus = () => current;
export const useLocationStatus = () => useSyncExternalStore(subscribe, getLocationStatus, getLocationStatus);

// ---- dev: fake position --------------------------------------------------------
// EXPO_PUBLIC_FAKE_LOCATION="area:beraria" or "44.2301,28.6249" to test away from the venue.
function fakeCoords() {
  const raw = process.env.EXPO_PUBLIC_FAKE_LOCATION;
  if (!raw) return null;
  if (raw.startsWith('area:')) {
    const g = geofenceById(raw.slice(5));
    if (!g) return null;
    const jitter = () => (Math.random() - 0.5) * 0.0002; // ±10 m
    return { latitude: g.latitude + jitter(), longitude: g.longitude + jitter(), accuracy: 8 };
  }
  const [lat, lng] = raw.split(',').map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { latitude: lat, longitude: lng, accuracy: 8 } : null;
}

// ---- queue -------------------------------------------------------------------
let queueLock = Promise.resolve();
const withQueue = (userId, fn) => {
  const key = QUEUE_KEY + ':' + userId;
  const run = queueLock.then(async () => {
    const raw = await AsyncStorage.getItem(key);
    const q = raw ? JSON.parse(raw) : [];
    const next = await fn(q);
    if (next) await AsyncStorage.setItem(key, JSON.stringify(next.slice(-MAX_QUEUE)));
  });
  queueLock = run.catch(() => {});
  return run;
};

let flushing = false;
let trackingAllowed = true;
export function setLocationTrackingAllowed(allowed) {
  trackingAllowed = allowed;
}
export async function flushPings() {
  if (!trackingAllowed || !supabase || flushing) return;
  flushing = true;
  try {
    for (;;) {
      if (!trackingAllowed) return;
      const session = await ensureSession();
      if (!session) return;
      let batch = [];
      await withQueue(session.user.id, (q) => {
        batch = q.slice(0, BATCH);
      });
      if (!batch.length) return;
      const { error } = await supabase.from('location_pings').insert(batch);
      if (error) {
        console.warn('[location] ping upload failed, will retry:', error.message);
        return;
      }
      // Drop what was sent; pings queued meanwhile were appended after it.
      await withQueue(session.user.id, (q) => q.slice(batch.length));
    }
  } catch (e) {
    console.warn('[location] flush error:', e?.message ?? e);
  } finally {
    flushing = false;
  }
}

// ---- pings -------------------------------------------------------------------
let lastSentAt = 0;
let lastSentArea;
let lastFix = null;

async function handleFix(loc, source) {
  if (!trackingAllowed || !loc?.coords) return;
  const coords = fakeCoords() ?? {
    latitude: loc.coords.latitude,
    longitude: loc.coords.longitude,
    accuracy: loc.coords.accuracy,
  };
  const at = loc.timestamp ?? Date.now();
  const area = detectArea(coords);
  lastFix = { coords, at };
  setCurrent({ coords, area, updatedAt: at });

  const areaId = area?.id ?? null;
  const now = Date.now();
  const due = now - lastSentAt >= PING_EVERY_MS - 5_000;
  const moved = areaId !== lastSentArea;
  if (!due && !moved) return;
  if ((coords.accuracy ?? 0) > MAX_ACCURACY_M) return;

  lastSentAt = now;
  lastSentArea = areaId;
  const session = await ensureSession();
  if (!session) return;
  const ping = {
    user_id: session.user.id,
    lat: coords.latitude,
    lng: coords.longitude,
    accuracy_m: coords.accuracy != null ? Math.round(coords.accuracy) : null,
    area_id: areaId,
    source,
    recorded_at: new Date(at).toISOString(),
  };
  await withQueue(session.user.id, (q) => [...q, ping]);
  await flushPings();
}

// Background task: must be defined at module top level, so this file is
// imported from the root layout.
try {
  TaskManager.defineTask(BACKGROUND_TASK, async ({ data, error }) => {
    if (error) return;
    const locs = data && typeof data === 'object' && 'locations' in data && Array.isArray(data.locations) ? data.locations : [];
    if (locs?.length) await handleFix(locs[locs.length - 1], 'background');
  });
} catch (e) {
  console.warn('[location] background task unavailable:', e?.message ?? e);
}

// ---- start / stop ------------------------------------------------------------
let watchSub = null;
let heartbeat = null;
let appStateSub = null;
let starting = null;

export function startLocationTracking() {
  if (!trackingAllowed) return Promise.resolve(false);
  if (!starting) starting = start().finally(() => (starting = null));
  return starting;
}

async function start() {
  if (watchSub) return true;
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!trackingAllowed) return false;
  if (perm.status !== 'granted') {
    setCurrent({ status: 'denied' });
    return false;
  }
  const servicesOn = await Location.hasServicesEnabledAsync().catch(() => true);
  setCurrent({ status: servicesOn ? 'tracking' : 'off' });

  // Fast first fix for the UI, then a precise one.
  Location.getLastKnownPositionAsync()
    .then((l) => l && handleFix(l, 'foreground'))
    .catch(() => {});
  Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
    .then((l) => handleFix(l, 'foreground'))
    .catch(() => {});

  watchSub = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.High, timeInterval: 15_000, distanceInterval: 10 },
    (l) => {
      if (current.status !== 'tracking') setCurrent({ status: 'tracking' });
      handleFix(l, 'foreground');
    },
    (err) => console.warn('[location] watch error:', err)
  );
  if (!trackingAllowed) {
    watchSub.remove();
    watchSub = null;
    return false;
  }

  heartbeat = setInterval(async () => {
    if (AppState.currentState !== 'active') return;
    if (lastFix && Date.now() - lastFix.at < STALE_FIX_MS) {
      handleFix({ coords: lastFix.coords, timestamp: Date.now() }, 'heartbeat');
    } else {
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
        .then((l) => handleFix(l, 'heartbeat'))
        .catch(() => {});
    }
  }, PING_EVERY_MS);

  appStateSub = AppState.addEventListener('change', (s) => {
    if (s === 'active') flushPings();
  });
  flushPings();

  // Keep background pings going if the user already allowed them; asking is
  // left to enableBackgroundTracking() so we don't stack prompts on launch.
  const bg = await Location.getBackgroundPermissionsAsync().catch(() => null);
  if (bg?.status === 'granted') startBackground();
  return true;
}

export function stopLocationTracking() {
  watchSub?.remove();
  watchSub = null;
  clearInterval(heartbeat);
  heartbeat = null;
  appStateSub?.remove();
  appStateSub = null;
  lastFix = null;
  lastSentAt = 0;
  lastSentArea = undefined;
  setCurrent({ status: 'idle', coords: null, area: null, updatedAt: null });
  Location.hasStartedLocationUpdatesAsync(BACKGROUND_TASK)
    .then((on) => on && Location.stopLocationUpdatesAsync(BACKGROUND_TASK))
    .catch(() => {});
  setCurrent({ background: false });
}

const backgroundSupported = () =>
  Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient; // not Expo Go

// Ask for "Always" location (once) and start background pings.
// Called after the user's first preview; the Account screen can call it from a toggle (force: true).
export async function enableBackgroundTracking({ force = false } = {}) {
  if (!trackingAllowed || !backgroundSupported()) return false;
  try {
    let bg = await Location.getBackgroundPermissionsAsync();
    if (bg.status !== 'granted') {
      if (!force && (await AsyncStorage.getItem(BG_ASKED_KEY))) return false;
      await AsyncStorage.setItem(BG_ASKED_KEY, '1');
      bg = await Location.requestBackgroundPermissionsAsync();
      if (bg.status !== 'granted') return false;
    }
    return startBackground();
  } catch (e) {
    console.warn('[location] background enable failed:', e?.message ?? e);
    return false;
  }
}

async function startBackground() {
  if (!trackingAllowed || !backgroundSupported()) return false;
  try {
    if (!(await TaskManager.isAvailableAsync())) return false;
    if (!trackingAllowed) return false;
    if (!(await Location.hasStartedLocationUpdatesAsync(BACKGROUND_TASK))) {
      if (!trackingAllowed) return false;
      await Location.startLocationUpdatesAsync(BACKGROUND_TASK, {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: BG_INTERVAL_MS,
        distanceInterval: 20,
        deferredUpdatesInterval: BG_INTERVAL_MS,
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: false,
        activityType: Location.ActivityType.Fitness,
        foregroundService: {
          notificationTitle: 'Nibiru Heatmap',
          notificationBody: 'Locația contului tău contribuie la harta aglomerației',
          notificationColor: '#FFA0D1',
        },
      });
      if (!trackingAllowed) {
        await Location.stopLocationUpdatesAsync(BACKGROUND_TASK);
        return false;
      }
    }
    setCurrent({ background: true });
    return true;
  } catch (e) {
    console.warn('[location] background start failed:', e?.message ?? e);
    return false;
  }
}
