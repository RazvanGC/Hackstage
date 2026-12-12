// „Seara ta” for screens: the journey, what's next, progress and the actions.
// Data comes from src/data/hooks.js; the state lives in AppState; the logic
// is in journey.js / planner.js (pure, tested in tests/journey.test.mjs).
import { useCallback, useMemo } from 'react';
import { useAgeRules, useMe, usePlaces, useSchedule, useTiming } from '../data/hooks';
import { useAppState } from '../state/AppState';
import { useProfile } from '../state/ProfileState';
import { birthYearChoices } from './age';
import { useBirthYear } from './useBirthYear';
import * as J from './journey';

// Concerts tonight among the saved ids (the bookmark also saves festivals, activities).
const concertsIn = (schedule, saved) => schedule.filter((a) => a.kind === 'concert' && saved.includes(a.id)).map((a) => a.id);

export function useJourney() {
  const { journey, setJourney, posts, liked } = useAppState();
  const { profile, bookmark: saveInProfile } = useProfile();
  const me = useMe();
  const schedule = useSchedule();
  const places = usePlaces();
  const ageRules = useAgeRules();
  const timing = useTiming();
  // The age comes only from the check-in answer (or, later, the profile).
  const age = useBirthYear(me.birthYear);

  // Places of the posts the person liked: a hint for the score.
  const likedPlaces = useMemo(
    () => [...new Set(posts.filter((p) => liked[p.id]).map((p) => p.areaId))],
    [posts, liked]
  );

  // Saved concerts are the fixed points of the evening („Programul meu”).
  const fixed = useMemo(() => concertsIn(schedule, profile.saved), [schedule, profile.saved]);

  const input = useMemo(
    () => ({
      me: { ...me, birthYear: age.birthYear, likedPlaces },
      year: timing.year,
      schedule,
      places,
      ageRules,
      walkMin: timing.walkMin,
      crowdAt: timing.crowdAt,
      waitAt: timing.waitAt,
      from: 'gate',
      fixed,
    }),
    [me, age.birthYear, likedPlaces, timing, schedule, places, ageRules, fixed]
  );

  const venueIds = useMemo(() => places.filter((p) => p.type === 'venue').map((p) => p.id), [places]);

  // Runs a transition with the current minute; only from event handlers.
  const run = useCallback(
    (transition, ...args) =>
      setJourney((j) => transition(j, ...args, { now: timing.minuteNow(), at: new Date().toISOString(), input })),
    [setJourney, timing, input]
  );

  const saveAge = age.save;
  const actions = useMemo(
    () => ({
      // „Am ajuns” when the age is known (or was skipped). Safe as onPress.
      checkIn: () => setJourney((j) => J.checkIn(j, { now: timing.minuteNow(), at: new Date().toISOString(), input })),
      // „Am ajuns” after the one question (needsAge): the birth year, or null
      // for „Sari”. Saved on the phone, so it isn't asked again.
      answerAge: (birthYear) => {
        saveAge(birthYear);
        setJourney((j) =>
          J.checkIn(j, { now: timing.minuteNow(), at: new Date().toISOString(), input }, { birthYear: birthYear ?? undefined })
        );
      },
      done: (stepId) => run(J.markDone, stepId),
      skip: (stepId) => run(J.skip, stepId),
      accept: (stepId) => run(J.accept, stepId),
      swap: (stepId, option) => run(J.swap, stepId, option),
      toggleFixed: (refId) => run(J.toggleFixed, refId),
      // The bookmark (Home, Account): saves in the profile, then, for a concert
      // tonight, plans the rest of the evening again around it.
      bookmark: async (id) => {
        const saved = profile.saved.includes(id) ? profile.saved.filter((x) => x !== id) : [...profile.saved, id];
        if (!(await saveInProfile(id))) return;
        if (!schedule.some((a) => a.kind === 'concert' && a.id === id)) return;
        const ctx = { now: timing.minuteNow(), at: new Date().toISOString(), input: { ...input, fixed: concertsIn(schedule, saved) } };
        setJourney((j) => J.refresh(j, ctx, 'save'));
      },
      refresh: (reason) =>
        setJourney((j) =>
          J.refresh(
            j,
            { now: timing.minuteNow(), at: new Date().toISOString(), input },
            typeof reason === 'string' ? reason : undefined
          )
        ),
      // Late, a zone ahead filled up or a ticket sold out (organizer panel):
      // plans again by itself (J.replanReason). Nothing changes otherwise.
      // From JourneyWatcher.
      check: () =>
        setJourney((j) => {
          const now = timing.minuteNow();
          const reason = J.replanReason(j, { now, crowdAt: timing.crowdAt, fixed: input.fixed, schedule });
          return reason ? J.refresh(j, { now, at: new Date().toISOString(), input }, reason) : j;
        }),
    }),
    [run, setJourney, timing, input, profile.saved, saveInProfile, schedule, saveAge]
  );

  // Variants for „Schimbă”; call when the sheet opens.
  const options = useCallback((stepId, n = 3) => J.options(journey, stepId, input, n), [journey, input]);

  // A step keeps the ticket it was planned with; show the current state
  // (the organizer can mark it sold out later).
  const steps = useMemo(() => {
    const tickets = new Map(schedule.map((a) => [a.id, a.ticket]));
    return J.activeSteps(journey).map((s) => (s.ticket && tickets.get(s.refId) ? { ...s, ticket: tickets.get(s.refId) } : s));
  }, [journey, schedule]);

  return useMemo(
    () => ({
      journey,
      checkedIn: !!journey.checkedInAt,
      needsAge: age.needsAge,
      // Years for the question and the one the picker starts on.
      ageChoices: birthYearChoices(timing.year),
      // 'late' | 'full' | 'soldout' when the plan changed by itself („Traseu refăcut”).
      replanned: journey.replanned,
      steps,
      current: steps.find((s) => s.status === 'planned') ?? null,
      progress: J.progress(journey, venueIds),
      summary: () => J.summary(journey, venueIds),
      isFixed: (refId) => fixed.includes(refId) || journey.fixed.includes(refId),
      options,
      ...actions,
    }),
    [journey, steps, venueIds, options, actions, fixed, age.needsAge, timing.year]
  );
}
