// Voturile tale pe itinerariile altora: păstrate pe telefon, aceleași pe toate ecranele
// (Acasă → Itinerarii, ratingul de pe cardurile de mâncare).
import { useMemo, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ITINERARIES, PLACE_RATINGS } from '../data/itineraries';
import { castVote, placeRatings, rankItineraries } from '../lib/itineraries';

const KEY = 'nibiru.itineraryVotes.v1';
let votes = {};
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    votes = { ...JSON.parse(raw), ...votes };
    emit();
  })
  .catch(() => {});

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => votes;

export function voteItinerary(id, value) {
  votes = castVote(votes, id, value);
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(votes)).catch(() => {});
}

// Itinerariile, cele mai apreciate întâi: [{ ...itinerar, vote, likes, dislikes, score }]
export function useItineraries() {
  const current = useSyncExternalStore(subscribe, snapshot, snapshot);
  return useMemo(() => rankItineraries(ITINERARIES, current), [current]);
}

// { [placeId]: { rating, votes, change } } — cu voturile tale incluse.
export function usePlaceRatings() {
  const current = useSyncExternalStore(subscribe, snapshot, snapshot);
  return useMemo(() => placeRatings(PLACE_RATINGS, ITINERARIES, current), [current]);
}
