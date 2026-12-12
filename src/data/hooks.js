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

// Stages shown as story bubbles on Home: every area with posts.
// Unseen first, like Instagram; `live` is set when someone is streaming there.
export function useStages() {
  const { posts, seen } = useAppState();
  return useMemo(() => {
    const stages = AREAS.map((area) => {
      const latest = posts.find((p) => p.areaId === area.id);
      const live = LIVES.find((l) => l.areaId === area.id);
      return {
        area,
        live: !!live,
        thumb: live?.thumb ?? latest?.media ?? area.cover,
        latestId: latest?.id,
        unseen: !!latest && seen[area.id] !== latest.id,
      };
    }).filter((s) => s.latestId);
    return [...stages.filter((s) => s.unseen), ...stages.filter((s) => !s.unseen)];
  }, [posts, seen]);
}

// Posts from one stage, newest first.
export function useStagePosts(areaId) {
  const { posts } = useAppState();
  return useMemo(() => posts.filter((p) => p.areaId === areaId), [posts, areaId]);
}
