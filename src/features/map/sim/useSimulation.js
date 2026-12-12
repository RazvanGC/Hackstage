// Ceasul simulării + snapshot-ul curent.
//   t       – minute de la 18:00 (stare React → carduri, cozi, prieteni)
//   simT    – shared value animată spre t (heatmap-ul se încălzește/răcește lin)
//   playing – avans automat (pentru demo)
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { SIM } from '../constants';
import { buildSnapshot } from './simulation';

export function useSimulation({ initial = 90, mode = 'festival' } = {}) {
  const [t, setT] = useState(initial);
  const [playing, setPlaying] = useState(false);
  const [feedback, setFeedback] = useState([]);
  const simT = useSharedValue(initial);
  const modeSV = useSharedValue(mode);
  const timer = useRef(null);

  // Saltul (slider / buton scenariu) se animă; avansul din play e deja mic și lin.
  const jumpTo = useCallback(
    (next, animate = true) => {
      const v = Math.max(SIM.startMinute, Math.min(SIM.endMinute, next));
      setT(v);
      simT.set(animate ? withTiming(v, { duration: 900, easing: Easing.inOut(Easing.cubic) }) : v);
    },
    [simT]
  );

  useEffect(() => {
    modeSV.set(mode);
  }, [mode, modeSV]);

  // Ora curentă ținută și într-un ref, ca tick-ul de play să nu scrie în shared
  // value dintr-un updater setState (acela rulează în faza de render).
  const tRef = useRef(initial);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    if (!playing) return undefined;
    timer.current = setInterval(() => {
      const next = tRef.current + SIM.playStepMinutes;
      if (next > SIM.endMinute) {
        setPlaying(false);
        return;
      }
      tRef.current = next;
      simT.set(withTiming(next, { duration: SIM.playTickMs, easing: Easing.linear }));
      setT(next);
    }, SIM.playTickMs);
    return () => clearInterval(timer.current);
  }, [playing, simT]);

  // Snapshot-ul se recalculează doar la minut întreg (nu la fiecare cadru).
  const minute = Math.round(t);
  const snapshot = useMemo(() => buildSnapshot(minute, mode, feedback), [minute, mode, feedback]);

  const addFeedback = useCallback(
    (poiId, kind) => setFeedback((list) => [...list, { poiId, kind, t: minute, id: `${poiId}-${kind}-${Date.now()}` }]),
    [minute]
  );

  return {
    t,
    simT,
    modeSV,
    playing,
    snapshot,
    jumpTo,
    togglePlay: () => setPlaying((p) => !p),
    setPlaying,
    addFeedback,
  };
}
