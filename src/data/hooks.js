// Data access for screens. Today these read mock data; the Supabase and ML
// owners replace the bodies (same return shapes) and the screens keep working.
import { useMemo } from 'react';
import { useAppState } from '../state/AppState';
import { AREAS, LIVES, ME, RECOMMENDATIONS, areaById } from './mock';

export const useMe = () => ME;

// All areas with live crowd + ML forecast.
export const useAreas = () => AREAS;

// Personal recommendations, joined with their area.
export function useRecommendations() {
  return useMemo(
    () => RECOMMENDATIONS.map((r) => ({ ...r, area: areaById(r.areaId) })).filter((r) => r.area),
    []
  );
}

// Lives / previews running right now.
export function useLives() {
  return useMemo(() => LIVES.map((l) => ({ ...l, area: areaById(l.areaId) })), []);
}

// Feed posts, newest first.
export function useFeed() {
  return useAppState().posts;
}
