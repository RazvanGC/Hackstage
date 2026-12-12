// Data access for screens. Today these read mock data; the Supabase and ML
// owners replace the bodies (same return shapes) and the screens keep working.
import { useMemo } from 'react';
import { useAppState } from '../state/AppState';
import { AREAS, ME, RECOMMENDATIONS, areaById } from './mock';
import { usePreviews } from '../services/previews';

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

// Lives / previews from the last 30 min (Supabase + realtime; mock lives when
// Supabase isn't configured). One bubble per area: its newest preview.
export function useLives() {
  const { items } = usePreviews();
  return useMemo(() => {
    const seen = new Set();
    return items
      .filter((p) => !seen.has(p.areaId) && seen.add(p.areaId))
      .map((p) => ({ ...p, area: areaById(p.areaId) }))
      .filter((p) => p.area)
      .map((p) => ({ ...p, thumb: p.thumb ?? p.area.cover }));
  }, [items]);
}

// Feed posts, newest first.
export function useFeed() {
  return useAppState().posts;
}
