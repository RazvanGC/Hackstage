// Intenții „go there” → anticiparea aglomerației.
//
// Fiecare apăsare pe „Traseu”, „Pornește navigarea” sau pe butonul de mers din story-uri
// (Home → /map?area=…&go=1) înregistrează o intenție: „merg spre locul X”. Cu cât mai
// mulți oameni se îndreaptă spre același loc, cu atât harta anticipează că acolo se va
// aglomera — ÎNAINTE să ajungă lumea (spre deosebire de heatmap, care arată prezentul).
//
// Surse, combinate:
//   1. Supabase (dacă e configurat și utilizatorul e logat): tabela go_intents + view-ul
//      poi_going_now (supabase/migrations/20261214000000_go_intents.sql) — câte persoane
//      DISTINCTE au ca ultimă destinație locul respectiv, în ultimele 25 de minute.
//   2. Intențiile tale locale (merg și fără cont / în modul demo).
//   3. În demo, fără backend: ceilalți vizitatori sunt SIMULAȚI din scenariu (zonele în
//      creștere atrag mai mulți), marcați ca estimare.
import { useEffect, useMemo, useSyncExternalStore, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { POIS } from '../data/pois';
import { zoneById } from '../data/zones';
import { crowdLevel } from '../logic/levels';

export const INTENT_WINDOW_MIN = 25; // o intenție contează atât (cât durează un drum prin festival)
// Câți participanți reprezintă un utilizator al aplicației care apasă „Mergi”: nu toată lumea
// folosește aplicația și oamenii vin în grupuri. Calibrat pentru demo; în producție se
// ajustează din raportul utilizatori activi / persoane numărate de location_pings.
export const PEOPLE_PER_INTENT = 6;
const ARRIVAL_MIN = 8; // în cât timp ajunge, în medie, cine a apăsat „Mergi”

// ---------- intențiile locale (store mic, fără dependențe) ----------
let local = []; // { poiId, areaId, at } — cel mult una: destinația ta curentă
let expiry = null; // intenția expiră singură după INTENT_WINDOW_MIN
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getLocal = () => local;

export async function recordGoThere({ poiId, areaId = null, etaMin = null }) {
  if (!poiId) return;
  const now = Date.now();
  // o singură destinație curentă per utilizator (ca în view-ul din backend)
  local = [{ poiId, areaId, at: now }];
  clearTimeout(expiry);
  expiry = setTimeout(() => {
    local = [];
    emit();
  }, INTENT_WINDOW_MIN * 60000);
  emit();
  if (!supabase || backendMissing) return;
  try {
    const { data } = await supabase.auth.getSession();
    if (!data?.session) return; // modul demo / neautentificat: rămâne local
    const { error } = await supabase
      .from('go_intents')
      .insert({ poi_id: poiId, area_id: areaId, eta_min: etaMin != null ? Math.round(etaMin) : null });
    if (isMissingTable(error)) backendMissing = true;
  } catch {
    // fără rețea: intenția rămâne locală; nu blocăm navigarea
  }
}

// ---------- numărul celor care se îndreaptă spre fiecare loc ----------
// Proiectul Supabase poate să nu aibă (încă) migrarea go_intents aplicată: PostgREST răspunde
// PGRST205 („tabela nu există”). Atunci nu mai întrebăm la fiecare 30 s și rămânem pe
// intențiile locale + estimarea simulată, ca în modul fără backend.
let backendMissing = false;
const isMissingTable = (error) => error?.code === 'PGRST205' || error?.code === '42P01';

// { counts: { poiId: persoane }, available: backend-ul răspunde }
function useRemoteCounts() {
  const [state, setState] = useState({ counts: {}, available: !!supabase && !backendMissing });
  useEffect(() => {
    if (!supabase || backendMissing) return undefined;
    let live = true;
    let id = null;
    const load = async () => {
      const { data, error } = await supabase.from('poi_going_now').select('poi_id, people');
      if (isMissingTable(error)) {
        backendMissing = true;
        if (id) clearInterval(id);
        if (live) setState({ counts: {}, available: false });
        return;
      }
      if (!live || error || !data) return;
      setState({ counts: Object.fromEntries(data.map((r) => [r.poi_id, r.people])), available: true });
    };
    load();
    id = setInterval(load, 30000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, []);
  return state;
}

const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};

// Ceilalți vizitatori, simulați (doar fără backend): proporțional cu cât de căutat e locul
// și cu tendința zonei; variază lin în timp (minutul simulării).
function simulatedGoing(poi, snapshot) {
  const s = snapshot.pois[poi.id];
  if (!s?.visible || s.status !== 'open' || poi.virtual) return 0;
  const z = snapshot.zones[poi.zoneId];
  const popularity = poi.category === 'stage' ? 3 : poi.queue ? Math.min(2.2, poi.queue.max / 12) : 0.5;
  const trend = z?.trend === 'up' ? 1.8 : z?.trend === 'down' ? 0.5 : 1;
  const wave = 0.55 + 0.45 * Math.sin(snapshot.t / 23 + hash(poi.id) * 6.28);
  return Math.max(0, Math.round(popularity * trend * wave * 4 - 1));
}

// { [poiId]: { people, mine, simulated } } — persoane (utilizatori) care merg spre loc acum.
export function useGoingCounts(snapshot) {
  const { counts: remote, available } = useRemoteCounts();
  const mine = useSyncExternalStore(subscribe, getLocal, getLocal);
  const minute = snapshot.t;
  return useMemo(() => {
    const out = {};
    const hasRemote = available && Object.keys(remote).length > 0;
    POIS.forEach((p) => {
      const sim = available ? 0 : simulatedGoing(p, snapshot);
      const own = mine.some((m) => m.poiId === p.id) ? 1 : 0;
      const real = remote[p.id] ?? 0;
      // intenția mea e deja inclusă în remote dacă am trimis-o în backend
      const people = (hasRemote ? real : own) + sim;
      if (people > 0) out[p.id] = { people, mine: own === 1, simulated: sim > 0 && !hasRemote };
    });
    return out;
    // snapshot.t schimbă valorile simulate; restul snapshot-ului nu contează aici
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remote, available, mine, minute]);
}

// Anticiparea pentru un loc: cum va arăta peste ~ARRIVAL_MIN minute, dacă vin cei care
// au apăsat „Mergi”. Întoarce null când n-are rost de afișat.
export function forecastArrivals(poi, snapshot, going) {
  if (!going?.people) return null;
  const z = snapshot.zones[poi.zoneId];
  const zone = zoneById[poi.zoneId];
  const arriving = going.people * PEOPLE_PER_INTENT;
  const occNow = z?.occ ?? 0;
  const occSoon = zone?.capacity ? Math.min(1, occNow + arriving / zone.capacity) : occNow;
  const s = snapshot.pois[poi.id];
  const rate = poi.queue?.rate;
  const waitNow = s?.queue?.wait ?? null;
  // la coadă ajunge cam jumătate din cei care vin (restul doar trec / stau în zonă)
  const waitSoon = waitNow != null && rate ? Math.round(((s.queue.people ?? 0) + arriving * 0.5) / rate) : null;
  const now = crowdLevel(occNow);
  const soon = crowdLevel(occSoon);
  return {
    people: going.people,
    arriving,
    inMin: ARRIVAL_MIN,
    occNow,
    occSoon,
    levelNow: now,
    levelSoon: soon,
    waitNow,
    waitSoon,
    rising: occSoon - occNow >= 0.04 || (waitSoon != null && waitNow != null && waitSoon - waitNow >= 3),
    simulated: going.simulated,
    mine: going.mine,
  };
}
