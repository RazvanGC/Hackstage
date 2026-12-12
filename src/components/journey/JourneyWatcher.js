import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { router } from 'expo-router';
import { useDemoShift, useTiming } from '../../data/hooks';
import { LEAVE_NOTICE, reminders } from '../../journey/journey';
import { useJourney } from '../../journey/useJourney';
import { hhmm } from '../../lib/clock';
import { listenForJourneyTaps, scheduleJourneyReminders } from '../../services/notifications';
import { allowNotifications } from '../../services/push';
import { useStepInfo } from './useStepInfo';

const CHECK_MS = 60 * 1000;

// No UI: keeps „Seara ta” going while the app is open (src/app/_layout.js).
// - Plans again by itself when the person is late or the next step's zone
//   fills up: every minute, when the crowd data changes, when the app comes
//   back to the front and when the demo clock moves.
// - Asks for notifications at „Am ajuns” and keeps one reminder before each
//   step („Pleacă spre Berăria în 5 min”), in sync with the plan.
// - A tap on a reminder opens the route.
export default function JourneyWatcher() {
  const { journey, checkedIn, check } = useJourney();
  const timing = useTiming();
  const shift = useDemoShift();
  const info = useStepInfo();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!checkedIn) return undefined;
    Promise.resolve().then(check);
    const timer = setInterval(check, CHECK_MS);
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [checkedIn, check, shift]);

  // The permission prompt comes right after „Am ajuns”.
  useEffect(() => {
    if (!checkedIn) return undefined;
    let active = true;
    allowNotifications().then((ok) => active && setAllowed(ok));
    return () => {
      active = false;
    };
  }, [checkedIn]);

  // Before check-in (or after logout) this cancels what was left scheduled.
  useEffect(() => {
    if (checkedIn && !allowed) return;
    const now = timing.minuteNow();
    const at = Date.now();
    const list = checkedIn ? reminders(journey, { now, walkMin: timing.walkMin }) : [];
    scheduleJourneyReminders(
      list.map((r) => {
        const { place, title } = info(journey.steps.find((s) => s.id === r.stepId));
        const name = place?.name ?? title;
        return {
          id: r.id,
          stepId: r.stepId,
          date: new Date(at + (r.at - now) * 60 * 1000),
          title: `Pleacă spre ${name} în ${LEAVE_NOTICE} min`,
          body: title && title !== name ? `${title} · ${hhmm(r.start)}` : hhmm(r.start),
        };
      })
    );
  }, [checkedIn, allowed, journey, timing, info, shift]);

  useEffect(() => listenForJourneyTaps(() => router.push('/journey')), []);

  return null;
}
