// Ecranul Live Map: leagă camera, simularea, sesiunile, scena și panourile UI.
//
// Flux de date (unidirecțional):
//   useSimulation → snapshot ─┐
//   useMeetSession → sesiune ─┤
//   stare UI (filtru, straturi, selecție, traseu, LOD, previzualizări) ─┴→ buildScene → MapCanvas
//   tap pe hartă → hitTest → selecție → bottom sheet
//   snapshot / sesiune / plan → useMapEventFeed → evenimente pentru notificări
//
// Nimic din acest fișier nu importă Skia direct (pe web Skia se încarcă asincron
// prin MapCanvasLoader).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useAnimatedReaction } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useIsFocused, useLocalSearchParams, useNavigation } from 'expo-router';
import MapCanvasLoader from '../engine/MapCanvasLoader';
import { useCamera } from '../engine/useCamera';
import { useMapGestures } from '../engine/useMapGestures';
import { PALETTES } from '../engine/palette';
import { LOD } from '../constants';
import { useSimulation } from '../sim/useSimulation';
import { useMeetSession } from '../sim/useMeetSession';
import { remainingPath, sessionSummary } from '../sim/meetSession';
import { POIS, poiById } from '../data/pois';
import { CATEGORIES } from '../data/categories';
import { zoneById } from '../data/zones';
import { EVENTS } from '../data/modes';
import { buildScene } from '../logic/scene';
import { declutter } from '../logic/declutter';
import { hitTest } from '../logic/hitTest';
import { findRoute } from '../logic/routing';
import { crowdLevel } from '../logic/levels';
import { betweenConcerts, departurePlan, nextFavoriteSlot } from '../logic/festival';
import { compatibility, getFestivalSchedule, getUserProfile } from '../integration/mockProviders';
import { createMapActions } from '../integration/assistantActions';
import { MAP_EVENT_TYPES, mapEvents } from '../integration/mapEvents';
import { buildDayHistory } from '../integration/locationHistory';
import { selectionForArea } from '../integration/appAreas';
import { appMinuteToMapT } from '../integration/journeyBridge';
import { DEMO } from '../../../data/demo';
import { recordGoThere, useGoingCounts } from '../integration/goingIntents';
import { formatClock } from '../sim/scenario';
import TopBar, { TOP_BAR_HEIGHT } from './TopBar';
import MapControls from './MapControls';
import TimeControl, { Legend } from './TimeControl';
import BottomSheet from './BottomSheet';
import RouteCard from './RouteCard';
import SearchPanel from './SearchPanel';
import LayersSheet from './LayersSheet';
import MeetPanel from './MeetPanel';
import { FestivalSheet } from './FestivalPanel';
import { useMapEventFeed } from './useMapEventFeed';
import NotificationToast from './NotificationToast';
import { DEFAULT_NOTIFICATION_PREFS } from '../integration/notificationPrefs';
import { PoiDetails, PoiHeader } from './details/PoiDetails';
import { FriendDetails, FriendHeader } from './details/FriendDetails';
import { ActivityDetails, ActivityHeader } from './details/ActivityDetails';

const TOP_UI = TOP_BAR_HEIGHT; // bara de sus (căutare + filtre), fără safe area
const NAV_H = 68; // bara de tab-uri a aplicației (components/TabBar)
const BOTTOM_CARD = 64; // bara compactă "Acum" (cronologia completă se deschide la tap)
const SESSION_CARD = 330;
const SHEET_PEEK = 0.48;

const DEFAULT_LAYERS = {
  crowd: true,
  party: true,
  queue: true,
  friends: true,
  toilets: true,
  live: true,
  pois: true,
  transport: true, // gara, stațiile și autobuzele (cu orele de plecare în fișa fiecăreia)
  history: false,
};

// Gara și stațiile de autobuz (în afara complexului): le încadrăm la filtrul sau la stratul „Transport”.
const TRANSIT = POIS.filter((p) => p.category === 'transport');

// Din deep link-ul unei notificări → selecția de pe hartă (activitate, POI, prieten, zonă).
function linkTarget(payload = {}, deepLink = '') {
  if (payload.activityId) return { type: 'activity', id: payload.activityId };
  const q = Object.fromEntries((deepLink.split('?')[1] || '').split('&').filter(Boolean).map((kv) => kv.split('=').map(decodeURIComponent)));
  if (q.activity) return { type: 'activity', id: q.activity };
  if (q.poi) return { type: 'poi', id: q.poi };
  if (q.friend) return { type: 'friend', id: q.friend };
  if (q.zone) return { type: 'zone', id: q.zone };
  return null;
}

const sheetOpenEarly = (selection, routeReq, session) => !!selection && !routeReq && !session;

const boundsOf = (pts) => ({
  minX: Math.min(...pts.map((p) => p.x)),
  maxX: Math.max(...pts.map((p) => p.x)),
  minY: Math.min(...pts.map((p) => p.y)),
  maxY: Math.max(...pts.map((p) => p.y)),
});

// Ora de pornire a hărții, în minutele ei (0 = 18:00 … 480 = 02:00).
const MAP_START_T = Math.max(0, Math.min(480, appMinuteToMapT(DEMO.now)));

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const params = useLocalSearchParams();
  const camera = useCamera();

  // ---------- stare UI ----------
  const [appMode, setAppMode] = useState('festival');
  const [eventId, setEventId] = useState('beach-please');
  const [theme, setTheme] = useState('night');
  const [viewMode, setViewMode] = useState('3d');
  const [filter, setFilter] = useState('all');
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [selection, setSelection] = useState(null); // { type: 'poi' | 'friend' | 'activity', id }
  const [routeReq, setRouteReq] = useState(null); // { target: {x,y}, title, targetPoiId?, mode }
  const [panel, setPanel] = useState(null); // 'search' | 'layers' | 'legend' | 'festival'
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [lodTier, setLodTier] = useState(0);
  const [toast, setToast] = useState(null);
  const [pickedZoneId, setPickedZoneId] = useState(null);
  const [preview, setPreview] = useState(null); // { id, legs } — activitate între concerte
  const [highlight, setHighlight] = useState(null); // zonă evidențiată de asistent
  const [consent, setConsent] = useState(true);
  const [historyFrom, setHistoryFrom] = useState(0);
  const [meetings, setMeetings] = useState([]);
  const [notifPrefs, setNotifPrefs] = useState(DEFAULT_NOTIFICATION_PREFS);

  const profile = useMemo(() => getUserProfile(), []);
  const schedule = useMemo(() => getFestivalSchedule(), []);
  const access = useMemo(() => new Set(profile.access), [profile]);

  // Harta pornește la ora aplicației (ceasul demo din src/data/demo.js: aceeași oră ca Home și „Seara ta”).
  const sim = useSimulation({ initial: MAP_START_T, mode: appMode });
  const { snapshot } = sim;
  const palette = PALETTES[theme];

  const meetCtx = useMemo(() => ({ occ: snapshot.zones, closures: snapshot.closures, access }), [snapshot.zones, snapshot.closures, access]);
  const meet = useMeetSession(meetCtx);
  const session = meet.session;

  const navBottom = Math.max(insets.bottom, 12);
  const stackBottom = navBottom + NAV_H + 10;
  const topInset = insets.top + TOP_UI;
  const bottomInset = stackBottom + BOTTOM_CARD;

  // ---------- LOD: nivelul de zoom ajunge în React doar când se schimbă treapta ----------
  useAnimatedReaction(
    () => {
      const rel = camera.sv.zoom.value / camera.sv.fit.value;
      return rel < LOD.far ? 0 : rel < LOD.mid ? 1 : rel < LOD.labels ? 2 : 3;
    },
    (tier, prev) => {
      if (tier !== prev) scheduleOnRN(setLodTier, tier);
    }
  );

  // ---------- planul de festival (artist favorit, zonă, ora de plecare) ----------
  const plan = useMemo(
    () => (appMode === 'festival' ? departurePlan(snapshot, nextFavoriteSlot(snapshot.t, schedule, profile), profile) : null),
    [appMode, snapshot, schedule, profile]
  );
  const between = useMemo(() => (panel === 'festival' ? betweenConcerts(snapshot, plan, profile) : []), [panel, snapshot, plan, profile]);

  // ---------- traseul se recalculează când se schimbă aglomerația ----------
  const route = useMemo(() => {
    if (!routeReq || session) return null;
    const r = findRoute(snapshot.me, routeReq.target, routeReq.mode, snapshot.zones, { closures: snapshot.closures, access });
    return r ? { ...r, ...routeReq } : null;
  }, [routeReq, session, snapshot.me, snapshot.zones, snapshot.closures, access]);

  // ---------- sesiunea, în forma de desenat ----------
  const sessionView = useMemo(() => {
    if (!session) return null;
    const participants = sessionSummary(session).map((p) => ({
      ...p,
      x: p.shown.x,
      y: p.shown.y,
      path: p.walking ? remainingPath(p.walking.points, p.along) : null,
    }));
    return { ...session, participants };
  }, [session]);

  // ---------- previzualizări: zonele scenei, activitate între concerte, zona asistentului ----------
  const previewScene = useMemo(() => {
    const out = { legs: preview?.legs, highlight };
    if (panel === 'festival' && plan) {
      out.stageZones = plan.options.map((o) => ({
        id: o.zone.id,
        poly: o.zone.poly,
        color: crowdLevel(o.state?.occ).color,
        picked: (pickedZoneId || plan.pick?.zone.id) === o.zone.id,
        blocked: !o.route,
      }));
    }
    return out;
  }, [preview, highlight, panel, plan, pickedZoneId]);

  // Istoricul se calculează doar când e afișat (panoul de straturi sau stratul "Traseul meu").
  const historyVisible = consent && (panel === 'layers' || layers.history);
  const history = useMemo(
    () => (historyVisible ? buildDayHistory(snapshot.t, { from: historyFrom, meetings }) : null),
    [historyVisible, snapshot.t, historyFrom, meetings]
  );

  const scene = useMemo(
    () =>
      buildScene({
        snapshot,
        filter,
        layers: { ...layers, history: layers.history && consent },
        selection,
        route,
        lodTier,
        session: sessionView,
        preview: previewScene,
        history,
      }),
    [snapshot, filter, layers, consent, selection, route, lodTier, sessionView, previewScene, history]
  );
  // ---------- declutter: așezarea markerelor fără suprapuneri, când camera se oprește ----------
  const [camSnap, setCamSnap] = useState(null);
  const camTimer = useRef(null);
  const onCamMoved = useCallback(() => {
    clearTimeout(camTimer.current);
    camTimer.current = setTimeout(() => {
      const sv = camera.sv;
      setCamSnap({ cx: sv.cx.value, cy: sv.cy.value, zoom: sv.zoom.value, rot: sv.rot.value, tilt: sv.tilt.value, w: sv.w.value, h: sv.h.value, fit: sv.fit.value });
    }, 140);
  }, [camera.sv]);
  useEffect(() => () => clearTimeout(camTimer.current), []);
  useAnimatedReaction(
    () => {
      const sv = camera.sv;
      return `${Math.round(sv.cx.value / 6)}|${Math.round(sv.cy.value / 6)}|${Math.round(sv.zoom.value * 400)}|${Math.round(sv.rot.value * 40)}|${Math.round(sv.tilt.value * 40)}|${sv.w.value}`;
    },
    (key, prev) => {
      if (key !== prev) scheduleOnRN(onCamMoved);
    }
  );
  const bottomUi = panel === 'festival' ? height * 0.62 : sheetOpenEarly(selection, routeReq, session) ? height * SHEET_PEEK : session ? stackBottom + SESSION_CARD : routeReq ? stackBottom + 230 : bottomInset + (timelineOpen ? 110 : 0);
  const visibleScene = useMemo(() => {
    if (!camSnap) return scene;
    const rel = camSnap.zoom / camSnap.fit;
    const k = Math.min(1, Math.max(0, (rel - 0.8) / 0.8));
    const safe = { x0: 6, x1: camSnap.w - 66, y0: topInset + 2, y1: camSnap.h - bottomUi - 4 };
    return declutter(scene, camSnap, safe, 0.82 + 0.18 * k * k * (3 - 2 * k));
  }, [scene, camSnap, topInset, bottomUi]);

  // hit-test-ul (callback de gest) și asistentul citesc mereu starea curentă
  const sceneRef = useRef(scene);
  const going = useGoingCounts(snapshot);
  const snapRef = useRef(snapshot);
  useEffect(() => {
    sceneRef.current = visibleScene;
    snapRef.current = snapshot;
  }, [visibleScene, snapshot]);

  const showToast = useCallback((text) => {
    setToast(text);
    setTimeout(() => setToast((t) => (t === text ? null : t)), 3200);
  }, []);

  const feed = useMapEventFeed({ snapshot, plan, session, prefs: notifPrefs });

  // ---------- cameră: zona liberă de UI ----------
  const sheetOpen = !!selection && !routeReq && !session;
  useEffect(() => {
    camera.sv.insetBottom.set(
      panel === 'festival'
        ? height * 0.62
        : sheetOpen
          ? height * SHEET_PEEK
          : session
            ? stackBottom + SESSION_CARD
            : routeReq
              ? stackBottom + 230
              : bottomInset
    );
  }, [panel, sheetOpen, session, routeReq, height, bottomInset, stackBottom, camera.sv.insetBottom]);

  const focus = useCallback(
    (x, y, zoomFactor = 2.1) => {
      // așteptăm un cadru ca insetBottom (sheet-ul) să fie aplicat
      requestAnimationFrame(() => camera.actions.flyTo(x, y, zoomFactor));
    },
    [camera.actions]
  );

  const select = useCallback(
    (sel) => {
      setPanel(null);
      setRouteReq(null);
      setPreview(null);
      setHighlight(null);
      setSelection(sel);
      if (!sel) return;
      if (sel.type === 'poi') {
        const p = poiById[sel.id];
        if (p) focus(p.x, p.y);
      } else if (sel.type === 'friend') {
        const f = snapRef.current.friends.find((x) => x.id === sel.id);
        if (f?.x != null) focus(f.x, f.y);
      } else if (sel.type === 'activity') {
        const a = snapRef.current.activities.find((x) => x.id === sel.id);
        if (a) focus(a.x, a.y);
        else setSelection(null);
      } else if (sel.type === 'zone') {
        const z = zoneById[sel.id];
        setSelection(null);
        if (z) {
          setHighlight({ x: z.x, y: z.y, r: z.r }); // zona aleasă rămâne evidențiată
          focus(z.x, z.y, 1.8);
        }
      }
    },
    [focus]
  );

  const onTap = useCallback(
    (x, y) => {
      const sv = camera.sv;
      const cam = { cx: sv.cx.value, cy: sv.cy.value, zoom: sv.zoom.value, rot: sv.rot.value, tilt: sv.tilt.value, w: sv.w.value, h: sv.h.value };
      // aceeași scară ca markerele desenate (MapCanvas: 0.82 → 1 după zoom)
      const rel = sv.zoom.value / sv.fit.value;
      const k = Math.min(1, Math.max(0, (rel - 0.8) / 0.8));
      const hit = hitTest(cam, sceneRef.current, x, y, 0.82 + 0.18 * k * k * (3 - 2 * k));
      if (!hit) {
        setSelection(null);
        setPanel((p) => (p === 'legend' ? null : p));
        return;
      }
      if (hit.type === 'cluster') {
        const f = sceneRef.current.friends.find((c) => c.members?.includes(hit.id));
        camera.actions.flyTo(f.x, f.y, LOD.far * 1.15);
        return;
      }
      select(hit);
    },
    [camera, select]
  );

  const gesture = useMapGestures(camera, { onTap });

  const frame = useCallback(
    (points, pad = 60) => requestAnimationFrame(() => camera.actions.fitBounds(boundsOf(points), pad)),
    [camera.actions]
  );

  // Filtru de categorie: încadrăm toate potrivirile (unele pot fi sub butoane sau în afara ecranului).
  const changeFilter = useCallback(
    (f) => {
      setFilter(f);
      if (f === 'all') return;
      const s = snapRef.current;
      const hits =
        f === 'friends'
          ? [s.me, ...s.friends.filter((fr) => fr.sharing && fr.x != null)]
          : f === 'transport'
            ? TRANSIT
            : POIS.filter((p) => !p.virtual && CATEGORIES[p.category].filter === f && s.pois[p.id]?.visible);
      // gara și stațiile sunt în afara complexului: pentru ele camera are voie să se îndepărteze de tot
      if (hits.length > 1) requestAnimationFrame(() => camera.actions.fitBounds(boundsOf(hits), 90, f === 'transport' ? 0 : 1.15));
      else if (hits.length === 1) camera.actions.flyTo(hits[0].x, hits[0].y, 2.4);
    },
    [camera.actions]
  );

  const startRoute = useCallback(
    (target, title, targetPoiId) => {
      const s = snapRef.current;
      const req = { target: { x: target.x, y: target.y }, title, targetPoiId, mode: routeReq?.mode || 'fast' };
      setRouteReq(req);
      setPanel(null);
      setPreview(null);
      const r = findRoute(s.me, req.target, req.mode, s.zones, { closures: s.closures, access });
      if (r) frame(r.points.map(([x, y]) => ({ x, y })), 50);
      // „go there”: intenția contează la anticiparea aglomerației pentru ceilalți
      if (targetPoiId) recordGoThere({ poiId: targetPoiId, etaMin: r?.minutes });
    },
    [frame, routeReq?.mode, access]
  );

  // ---------- sesiuni: Smart Meet, Group Meet, navigare ----------
  const beginSession = useCallback(
    (opts) => {
      sim.setPlaying(false); // ceasul scenariului se oprește cât rulează sesiunea (demo)
      setSelection(null);
      setRouteReq(null);
      setPreview(null);
      setPanel(null);
      meet.start(opts);
      const pts = [opts.me, ...(opts.friends || []), ...(opts.fixed ? [opts.fixed] : [])];
      frame(pts, 70);
    },
    [sim, meet, frame]
  );

  const startMeet = useCallback(
    (friendIds, mode = 'optimal', fixed = null) => {
      const s = snapRef.current;
      const friends = s.friends.filter((f) => friendIds.includes(f.id) && f.sharing && f.x != null);
      if (!friends.length) return;
      beginSession({ kind: 'meet', mode, me: s.me, friends, fixed: fixed ? { x: fixed.x, y: fixed.y, label: fixed.label } : null });
    },
    [beginSession]
  );

  const startNavigation = useCallback(
    (target, title) => {
      const s = snapRef.current;
      beginSession({ kind: 'nav', mode: 'fixed', me: s.me, fixed: { x: target.x, y: target.y, label: title } });
      if (target.id && poiById[target.id]) recordGoThere({ poiId: target.id });
    },
    [beginSession]
  );

  // reîncadrează camera când punctul comun se schimbă
  const destVersion = session?.dest?.version;
  useEffect(() => {
    if (!sessionView?.dest || !destVersion) return;
    frame([...sessionView.participants.filter((p) => p.active), sessionView.dest], 70);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destVersion]);

  const confirmMeet = useCallback(() => {
    const others = session?.participants.filter((p) => !p.isMe).map((p) => p.id) || [];
    setMeetings((m) => [...m, ...others.map((id) => ({ withId: id, at: snapRef.current.t }))]);
    meet.confirm();
  }, [session, meet]);

  // ---------- asistentul AI (acțiuni independente de furnizor) ----------
  // Construite la cerere (în handler-ul asistentului), nu în render.
  const getActions = useCallback(
    () =>
      createMapActions({
        getSnapshot: () => snapRef.current,
        select,
        highlightZone: (zoneId) => {
          const z = zoneById[zoneId];
          if (z) {
            setHighlight({ x: z.x, y: z.y, r: z.r });
            focus(z.x, z.y, 1.8);
          }
        },
        startNavigation: (p, title) => startNavigation(p, title),
        startMeet: (ids, mode) => startMeet(ids, mode),
      }),
    [select, focus, startNavigation, startMeet]
  );

  const changeViewMode = useCallback(
    (m) => {
      setViewMode(m);
      camera.actions.setMode(m);
    },
    [camera.actions]
  );

  const remindTrain = useCallback((train, leave) => {
    if (!train) return;
    mapEvents.emit(MAP_EVENT_TYPES.trainDeparture, {
      key: `${train.id}-remind`,
      t: snapRef.current.t,
      title: `Amintire: ${train.id} spre ${train.to}`,
      body: `Pleacă spre gară la ${formatClock(leave)} (trenul la ${train.time})`,
      link: { poi: 'train' },
      payload: { trainId: train.id, leaveAt: leave },
    });
  }, []);

  // ---------- deep link-uri: nibiruheatmap://map?poi=… / friend / activity / zone,
  // plus ?area=<id> trimis de Home (id-urile aplicației, vezi integration/appAreas.js).
  // Rulează la fiecare focus al tab-ului: a doua apăsare pe același loc din Home re-centrează. ----------
  const lastFocusAt = useRef(0);
  const startRouteRef = useRef(startRoute);
  useEffect(() => {
    startRouteRef.current = startRoute;
  }, [startRoute]);
  useFocusEffect(
    useCallback(() => {
    const id = requestAnimationFrame(() => {
      const nonce = params.at; // aceeași destinație apăsată din nou (Home) re-declanșează efectul
      const any = nonce || params.area || params.poi || params.friend || params.activity || params.zone || params.stageZone;
      if (any) lastFocusAt.current = Date.now(); // intro-ul nu mai suprascrie centrarea
      const area = selectionForArea(params.area ? String(params.area) : null);
      // ?go=1 (butonul de mers din story-uri, „Du-mă acolo” din Seara ta): direct traseul.
      // Spre un POI se înregistrează și intenția; spre o zonă (scenă, parc) doar traseul.
      const goPoi = params.go && area?.type === 'poi' ? poiById[area.id] : null;
      const goZone = params.go && area?.type === 'zone' ? zoneById[area.id] : null;
      if (goPoi) startRouteRef.current(goPoi, goPoi.name, goPoi.id);
      else if (goZone) startRouteRef.current(goZone, goZone.name);
      else if (area) select(area);
      else if (params.poi) select({ type: 'poi', id: String(params.poi) });
      else if (params.friend) select({ type: 'friend', id: String(params.friend) });
      else if (params.activity) select({ type: 'activity', id: String(params.activity) });
      else if (params.zone) select({ type: 'zone', id: String(params.zone) });
      else if (params.stageZone) setPanel('festival');
    });
    return () => cancelAnimationFrame(id);
  }, [params.area, params.go, params.at, params.poi, params.friend, params.activity, params.zone, params.stageZone, select])
  );

  // ---------- tab inactiv: simularea se oprește (nu consumă baterie în fundal) ----------
  const isFocused = useIsFocused();
  useEffect(() => {
    if (!isFocused) sim.setPlaying(false);
  }, [isFocused, sim]);

  // ---------- bara de tab-uri se ascunde cât timp un panou e deschis (panoul are tot ecranul) ----------
  const navigation = useNavigation();
  const sheetVisible = sheetOpen || panel === 'festival' || panel === 'layers' || panel === 'search';
  useEffect(() => {
    navigation.setOptions({ tabBarStyle: sheetVisible ? { display: 'none' } : undefined });
  }, [navigation, sheetVisible]);

  // ---------- intro: zbor din 2D în 3D după primul layout ----------
  const onLayout = useCallback(
    (e) => {
      const { width, height: h } = e.nativeEvent.layout;
      // Tab ascuns (web: display none) → layout 0×0. Fără această gardă camera credea că e
      // prima afișare și se reseta la intro, peste centrarea cerută din Home ("go to").
      if (width < 10 || h < 10) return;
      if (camera.setViewport(width, h, topInset, bottomInset)) {
        setTimeout(() => {
          // dacă am venit din Home pe un loc anume, rămânem pe el (fără zborul de intro)
          if (Date.now() - lastFocusAt.current < 1500) return;
          camera.actions.fitSite('3d', 1600);
        }, 450);
      }
    },
    [camera, topInset, bottomInset]
  );

  // ---------- web: zoom cu rotița + acces pentru testele automate ----------
  const rootRef = useRef(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const node = rootRef.current;
    const onWheel = (ev) => {
      ev.preventDefault();
      const rect = node.getBoundingClientRect();
      camera.actions.zoomAt(Math.exp(-ev.deltaY * 0.0016), ev.clientX - rect.left, ev.clientY - rect.top);
    };
    node?.addEventListener?.('wheel', onWheel, { passive: false });
    if (__DEV__) {
      window.__nibiru = {
        camera, sim, meet, select, setFilter: changeFilter, setLayers, setPanel, changeViewMode, startRoute, startMeet,
        startNavigation, setTheme, setAppMode, getActions, setPreview, sceneRef,
      };
    }
    return () => node?.removeEventListener?.('wheel', onWheel);
  }, [camera, sim, meet, select, changeFilter, changeViewMode, startRoute, startMeet, startNavigation, getActions]);

  // ---------- conținut ----------
  const selectedPoi = selection?.type === 'poi' ? poiById[selection.id] : null;
  const selectedFriend = selection?.type === 'friend' ? snapshot.friends.find((f) => f.id === selection.id) : null;
  const selectedActivity = selection?.type === 'activity' ? snapshot.activities.find((a) => a.id === selection.id) : null;
  const trendingZone = snapshot.trending[0] ? zoneById[snapshot.trending[0]] : null;
  const liveParty = snapshot.activities.find((a) => a.status === 'live' && a.trend === 'up');
  const ticker =
    snapshot.notices[0] ||
    (liveParty ? `Live Pulse: ${liveParty.type.toLowerCase()} · ${liveParty.genre} (probabil)` : null) ||
    (trendingZone ? `${trendingZone.name}: activitate în creștere` : null);
  const event = EVENTS.find((e) => e.id === eventId);

  return (
    <View ref={rootRef} style={[styles.screen, { backgroundColor: palette.background }]} onLayout={onLayout}>
      <MapCanvasLoader camera={camera} gesture={gesture} palette={palette} scene={visibleScene} simT={sim.simT} modeSV={sim.modeSV} />

      <TopBar
        top={insets.top}
        filter={filter}
        onFilter={changeFilter}
        onSearch={() => setPanel('search')}
        onRecommend={() => setPanel('search')}
        onLayers={() => setPanel('layers')}
        badge={appMode === 'festival' ? event?.name : 'Resort'}
        onBadge={() => {
          // evenimentul activ: planul spre următorul artist favorit; fără plan, alegerea evenimentului (Straturi)
          if (appMode === 'festival' && plan?.slot) {
            setPanel('festival');
            frame(plan.options.flatMap((o) => o.zone.poly.map(([x, y]) => ({ x, y }))), 30);
          } else setPanel('layers');
        }}
      />

      <MapControls
        style={{ top: topInset + 8 }}
        rot={camera.sv.rot}
        viewMode={viewMode}
        onToggleView={() => changeViewMode(viewMode === '3d' ? '2d' : '3d')}
        heatOn={layers.crowd}
        onToggleHeat={() => {
          setLayers((l) => ({ ...l, crowd: !l.crowd }));
          showToast(layers.crowd ? 'Heatmap ascuns' : 'Heatmap: aglomerația în timp real');
        }}
        onHeatLongPress={() => setPanel('layers')}
        onNorth={camera.actions.resetNorth}
        onLocate={() => {
          setSelection(null);
          camera.actions.flyTo(snapshot.me.x, snapshot.me.y, 2.4);
        }}
      />

      {toast ? (
        <NotificationToast top={insets.top + 58} title={toast} onClose={() => setToast(null)} />
      ) : feed.toast ? (
        <NotificationToast
          top={insets.top + 58}
          kicker="NOTIFICARE · previzualizare"
          title={feed.toast.title}
          body={feed.toast.body}
          onClose={feed.dismissToast}
          onPress={() => {
            const target = linkTarget(feed.toast.payload, feed.toast.deepLink);
            feed.dismissToast();
            if (target) select(target);
          }}
        />
      ) : null}

      <View pointerEvents="box-none" style={[styles.bottomStack, { bottom: stackBottom }]}>
        {panel === 'legend' && <Legend onClose={() => setPanel(null)} />}
        {sessionView ? (
          <MeetPanel
            session={sessionView}
            participants={sessionView.participants}
            onCancel={meet.cancel}
            onConfirm={confirmMeet}
            onDeviate={meet.deviate}
            onCrowd={meet.crowd}
            onAlternative={meet.alternative}
            onSignal={meet.signalLoss}
          />
        ) : route ? (
          <RouteCard
            route={route}
            title={route.title}
            onMode={(mode) => setRouteReq((r) => ({ ...r, mode }))}
            onClose={() => setRouteReq(null)}
            onStart={() => startNavigation(route.target, route.title)}
          />
        ) : (
          <TimeControl
            t={sim.t}
            playing={sim.playing}
            onToggle={sim.togglePlay}
            onSeek={(v, animate) => sim.jumpTo(v, animate)}
            story={snapshot.story}
            ticker={ticker}
            expanded={timelineOpen}
            onExpand={() => setTimelineOpen(true)}
            onCollapse={() => setTimelineOpen(false)}
            onLegend={() => setPanel((p) => (p === 'legend' ? null : 'legend'))}
            next={
              plan?.pick
                ? {
                    text: `${plan.slot.artist.replace(' (demo)', '')} · ${plan.minutesUntilLeave <= 0 ? 'pleacă acum' : formatClock(plan.leaveAt)}`,
                    urgent: plan.minutesUntilLeave <= 10,
                  }
                : null
            }
            onNext={() => {
              setPanel('festival');
              // încadrează zonele din fața scenei, ca densitatea fiecăreia să se vadă
              frame(plan.options.flatMap((o) => o.zone.poly.map(([x, y]) => ({ x, y }))), 30);
            }}
          />
        )}
      </View>

      <BottomSheet
        open={sheetOpen}
        sheetKey={selection?.id}
        onClose={() => setSelection(null)}
        peek={SHEET_PEEK}
        header={
          selectedPoi ? (
            <PoiHeader poi={selectedPoi} state={snapshot.pois[selectedPoi.id]} onClose={() => setSelection(null)} />
          ) : selectedFriend ? (
            <FriendHeader friend={selectedFriend} onClose={() => setSelection(null)} />
          ) : selectedActivity ? (
            <ActivityHeader activity={selectedActivity} onClose={() => setSelection(null)} />
          ) : null
        }
      >
        {selectedPoi && (
          <PoiDetails
            poi={selectedPoi}
            snapshot={snapshot}
            going={going[selectedPoi.id]}
            onRoute={(p) => startRoute(p, p.label || p.name, p.id)}
            onCenter={(p) => camera.actions.flyTo(p.x, p.y, 3)}
            onFeedback={sim.addFeedback}
            onSelect={select}
            onRemind={remindTrain}
          />
        )}
        {selectedFriend && (
          <FriendDetails
            friend={selectedFriend}
            snapshot={snapshot}
            onCenter={(f) => camera.actions.flyTo(f.x, f.y, 3)}
            onMeet={(f, mode, fixed) => startMeet([f.id], mode, fixed)}
            onGroupMeet={(f) =>
              startMeet([f.id, ...snapshot.friends.filter((x) => x.sharing && x.id !== f.id).map((x) => x.id)].slice(0, 4), 'optimal')
            }
          />
        )}
        {selectedActivity && (
          <ActivityDetails
            activity={selectedActivity}
            snapshot={snapshot}
            compat={compatibility(selectedActivity, profile)}
            onRoute={(a) => startRoute(a, a.type)}
            onOpenPosts={(a) => showToast(`Se deschid ${a.posts} postări în Feed (modulul echipei)`)}
          />
        )}
      </BottomSheet>

      <FestivalSheet
        open={panel === 'festival'}
        onClose={() => {
          setPanel(null);
          setPreview(null);
        }}
        plan={plan}
        between={between}
        pickedZoneId={pickedZoneId}
        onPickZone={setPickedZoneId}
        previewId={preview?.id}
        onShowRoute={(opt) => opt && startRoute({ x: opt.route.points.at(-1)[0], y: opt.route.points.at(-1)[1] }, `${plan.stage.name} · ${opt.zone.label}`)}
        onRemind={() =>
          plan?.pick &&
          mapEvents.emit(MAP_EVENT_TYPES.artistDeparture, {
            key: `${plan.slot.artist}-remind`,
            t: snapshot.t,
            title: `Amintire setată: ${plan.slot.artist}`,
            body: `Te anunțăm la ${formatClock(plan.leaveAt)} să pleci spre „${plan.pick.zone.label.toLowerCase()}”`,
            link: { stageZone: plan.pick.zone.id },
          })
        }
        onPreviewActivity={(b) => {
          setPreview({ id: b.id, legs: [{ points: b.leg1.points, color: '#ADE2FF' }, { points: b.leg2.points, color: '#FF5FB4' }] });
          frame([...b.leg1.points, ...b.leg2.points].map(([x, y]) => ({ x, y })), 40);
        }}
      />

      <LayersSheet
        open={panel === 'layers'}
        onClose={() => setPanel(null)}
        layers={layers}
        onToggle={(id) => {
          // la pornirea stratului „Transport” arătăm unde sunt gara și stațiile (altfel rămân în afara ecranului)
          if (id === 'transport' && !layers.transport) frame(TRANSIT, 90);
          setLayers((l) => ({ ...l, [id]: !l[id] }));
        }}
        mode={appMode}
        onMode={setAppMode}
        eventId={eventId}
        onEvent={setEventId}
        theme={theme}
        onTheme={setTheme}
        history={history}
        consent={consent}
        onConsent={(v) => {
          setConsent(v);
          if (!v) setLayers((l) => ({ ...l, history: false }));
        }}
        onClearHistory={() => {
          setHistoryFrom(snapshot.t);
          setMeetings([]);
          showToast('Istoricul de azi a fost șters');
        }}
        events={feed.events}
        notifPrefs={notifPrefs}
        onNotifPref={(type) => setNotifPrefs((p) => ({ ...p, [type]: !p[type] }))}
      />

      {panel === 'search' && (
        <SearchPanel
          top={insets.top}
          snapshot={snapshot}
          getActions={getActions}
          onClose={() => setPanel(null)}
          onPick={(r) => select({ type: r.type, id: r.id })}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  bottomStack: { position: 'absolute', left: 12, right: 12, gap: 8 },
});
