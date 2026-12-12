// „Seara ta” for screens: the journey, what's next, progress and the actions.
// Data comes from src/data/hooks.js; the state lives in AppState; the logic
// is in journey.js / planner.js (pure, tested in tests/journey.test.mjs).
import { useCallback, useMemo } from 'react';
import { useAgeRules, useMe, usePlaces, useSchedule, useTiming } from '../data/hooks';
import { useAppState } from '../state/AppState';
import * as J from './journey';

export function useJourney() {
  const { journey, setJourney, posts, liked } = useAppState();
  const me = useMe();
  const schedule = useSchedule();
  const places = usePlaces();
  const ageRules = useAgeRules();
  const timing = useTiming();

  // Places of the posts the person liked: a hint for the score.
  const likedPlaces = useMemo(
    () => [...new Set(posts.filter((p) => liked[p.id]).map((p) => p.areaId))],
    [posts, liked]
  );

  const input = useMemo(
    () => ({
      me: { ...me, likedPlaces },
      year: timing.year,
      schedule,
      places,
      ageRules,
      walkMin: timing.walkMin,
      crowdAt: timing.crowdAt,
      waitAt: timing.waitAt,
      from: 'gate',
    }),
    [me, likedPlaces, timing, schedule, places, ageRules]
  );

  const venueIds = useMemo(() => places.filter((p) => p.type === 'venue').map((p) => p.id), [places]);

  // Runs a transition with the current minute; only from event handlers.
  const run = useCallback(
    (transition, ...args) =>
      setJourney((j) => transition(j, ...args, { now: timing.minuteNow(), at: new Date().toISOString(), input })),
    [setJourney, timing, input]
  );

  const actions = useMemo(
    () => ({
      // birthYear: answer to the one question, when needsAge. Safe as onPress
      // (the press event is ignored).
      checkIn: (birthYear) =>
        setJourney((j) =>
          J.checkIn(
            j,
            { now: timing.minuteNow(), at: new Date().toISOString(), input },
            { birthYear: typeof birthYear === 'number' ? birthYear : undefined }
          )
        ),
      done: (stepId) => run(J.markDone, stepId),
      skip: (stepId) => run(J.skip, stepId),
      accept: (stepId) => run(J.accept, stepId),
      swap: (stepId, option) => run(J.swap, stepId, option),
      toggleFixed: (refId) => run(J.toggleFixed, refId),
      refresh: (reason) =>
        setJourney((j) =>
          J.refresh(
            j,
            { now: timing.minuteNow(), at: new Date().toISOString(), input },
            typeof reason === 'string' ? reason : undefined
          )
        ),
    }),
    [run, setJourney, timing, input]
  );

  // Variants for „Schimbă”; call when the sheet opens.
  const options = useCallback((stepId, n = 3) => J.options(journey, stepId, input, n), [journey, input]);

  return useMemo(
    () => ({
      journey,
      checkedIn: !!journey.checkedInAt,
      needsAge: journey.birthYear == null,
      steps: J.activeSteps(journey),
      current: J.currentStep(journey),
      progress: J.progress(journey, venueIds),
      summary: () => J.summary(journey, venueIds),
      isFixed: (refId) => journey.fixed.includes(refId),
      options,
      ...actions,
    }),
    [journey, venueIds, options, actions]
  );
}
