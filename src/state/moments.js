// Pozele încărcate de tine la „Momente”: ținute în memorie (o seară, demo).
// [{ id, uri, areaId, at, user: 'me', handle, mine: true }]
import { useSyncExternalStore } from 'react';
import { MY_EVENING } from '../data/moments';

let uploads = [];
const listeners = new Set();
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => uploads;

// Adaugă poze alese din galerie. Locul și ora sunt simulate (vezi data/moments.js).
export function addUploads(uris) {
  const start = uploads.length;
  const added = uris.map((uri, i) => {
    const slot = MY_EVENING[(start + i) % MY_EVENING.length];
    return { id: `me-${Date.now()}-${i}`, uri, areaId: slot.areaId, at: slot.at, user: 'me', handle: 'tu', mine: true };
  });
  uploads = [...uploads, ...added];
  listeners.forEach((listener) => listener());
  return added.length;
}

export const useUploads = () => useSyncExternalStore(subscribe, snapshot, snapshot);
