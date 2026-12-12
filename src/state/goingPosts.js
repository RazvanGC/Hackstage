// „Vreau să merg” apăsat de tine pe o poză din feed: ținut în memorie (o seară), ca să urce
// numărul de pe poză și locul în feed. { [postId]: true }
import { useSyncExternalStore } from 'react';

let going = {};
const listeners = new Set();
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => going;

export function markGoing(postId) {
  if (going[postId]) return;
  going = { ...going, [postId]: true };
  listeners.forEach((listener) => listener());
}

export const useGoingPosts = () => useSyncExternalStore(subscribe, snapshot, snapshot);
