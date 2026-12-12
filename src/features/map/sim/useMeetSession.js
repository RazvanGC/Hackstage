// Rulează o sesiune Smart Meet / navigare (sim/meetSession.js) în timp "real"
// accelerat (TIME_SCALE). În producție, aceeași stare ar veni sincronizată prin
// backend; UI-ul nu trebuie să se schimbe.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  TIME_SCALE, acceptAlternative, cancelSession, confirmMeet, createSession, stepSession, triggerCrowd, triggerDeviation, triggerSignalLoss,
} from './meetSession';

const TICK_MS = 100;
const FINISHED = new Set(['met', 'cancelled', 'arrived']);

export function useMeetSession(ctx) {
  const [session, setSession] = useState(null);
  const ctxRef = useRef(ctx);
  useEffect(() => {
    ctxRef.current = ctx;
  }, [ctx]);

  const running = !!session && !FINISHED.has(session.state);
  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      setSession((s) => (s ? stepSession(s, (TICK_MS / 1000) * TIME_SCALE, ctxRef.current) : s));
    }, TICK_MS);
    return () => clearInterval(id);
  }, [running]);

  // După final, sesiunea mai rămâne vizibilă puțin (mesajul de încheiere), apoi dispare.
  useEffect(() => {
    if (!session || !FINISHED.has(session.state)) return undefined;
    const id = setTimeout(() => setSession(null), 2600);
    return () => clearTimeout(id);
  }, [session]);

  const start = useCallback((opts) => setSession(createSession(opts)), []);
  const act = useCallback((fn) => setSession((s) => (s ? fn(s) : s)), []);

  return {
    session,
    start,
    cancel: () => act(cancelSession),
    confirm: () => act(confirmMeet),
    deviate: (id) => act((s) => triggerDeviation(s, id)),
    crowd: () => act((s) => triggerCrowd(s, ctxRef.current)),
    alternative: () => act((s) => acceptAlternative(s, ctxRef.current)),
    signalLoss: (id) => act((s) => triggerSignalLoss(s, id)),
  };
}
