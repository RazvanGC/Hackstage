import { useMemo } from 'react';
import { useEvents, usePlaces, useSchedule, useTiming } from '../../data/hooks';

// What a step looks like on screen: its place, title, picture and the walk
// from the step before it (or from the gate).
export function useStepInfo() {
  const places = usePlaces();
  const schedule = useSchedule();
  const events = useEvents();
  const { walkMin } = useTiming();

  return useMemo(() => {
    const placeById = new Map(places.map((p) => [p.id, p]));
    const activityById = new Map(schedule.map((a) => [a.id, a]));
    const posterById = new Map(events.map((e) => [e.id, e.poster]));

    return (step, prev = null) => {
      const place = placeById.get(step.venueId);
      const activity = activityById.get(step.refId);
      return {
        place,
        title: activity?.title ?? place?.name ?? '',
        // Food: the cuisine under the name. The rest: the place.
        subtitle: step.kind === 'food' ? place?.kind : place?.name,
        image: posterById.get(step.refId) ?? place?.cover,
        walk: walkMin(prev?.venueId ?? 'gate', step.venueId),
      };
    };
  }, [places, schedule, events, walkMin]);
}
