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
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInUp, FadeOutUp, useAnimatedReaction } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { colors, fonts } from '../../../theme';
import MapCanvasLoader from '../engine/MapCanvasLoader';
import { useCamera } from '../engine/useCamera';
import { useMapGestures } from '../engine/useMapGestures';
import { PALETTES } from '../engine/palette';
import { LOD } from '../constants';
import { useSimulation } from '../sim/useSimulation';
import { useMeetSession } from '../sim/useMeetSession';
import { remainingPath, sessionSummary } from '../sim/meetSession';
import { poiById } from '../data/pois';
import { zoneById } from '../data/zones';
import { EVENTS } from '../data/modes';
import { buildScene } from '../logic/scene';
import { hitTest } from '../logic/hitTest';
import { findRoute } from '../logic/routing';
import { crowdLevel } from '../logic/levels';
import { betweenConcerts, departurePlan, nextFavoriteSlot } from '../logic/festival';
import { compatibility, getFestivalSchedule, getUserProfile } from '../integration/mockProviders';
import { createMapActions } from '../integration/assistantActions';
import { MAP_EVENT_TYPES, mapEvents } from '../integration/mapEvents';
import { buildDayHistory } from '../integration/locationHistory';
import { selectionForArea } from '../integration/appAreas';
import { formatClock } from '../sim/scenario';
import TopBar from './TopBar';
import MapControls from './MapControls';
import TimeControl, { Legend } from './TimeControl';
import BottomSheet from './BottomSheet';
import RouteCard from './RouteCard';
import SearchPanel from './SearchPanel';
import LayersSheet from './LayersSheet';
import MeetPanel from './MeetPanel';
import { FestivalCard, FestivalSheet } from './FestivalPanel';
import { useMapEventFeed } from './useMapEventFeed';
import { PoiDetails, PoiHeader } from './details/PoiDetails';
import { FriendDetails, FriendHeader } from './details/FriendDetails';
import { ActivityDetails, ActivityHeader } from './details/ActivityDetails';

const TOP_UI = 150; // înălțimea barei de sus (căutare + filtre + 3D/2D), fără safe area
const NAV_H = 68; // bara de tab-uri a aplicației (components/TabBar)
const BOTTOM_CARD = 210; // cronologie + cardul de festival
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
  transport: true,
  history: false,
};

const boundsOf = (pts) => ({
  minX: Math.min(...pts.map((p) => p.x)),
  maxX: Math.max(...pts.map((p) => p.x)),
  minY: Math.min(...pts.map((p) => p.y)),
  maxY: Math.max(...pts.map((p) => p.y)),
});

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
  const [lodTier, setLodTier] = useState(0);
  const [toast, setToast] = useState(null);
  const [pickedZoneId, setPickedZoneId] = useState(null);
  const [preview, setPreview] = useState(null); // { id, legs } — activitate între concerte
  const [highlight, setHighlight] = useState(null); // zonă evidențiată de asistent
  const [consent, setConsent] = useState(true);
  const [historyFrom, setHistoryFrom] = useState(0);
  const [meetings, setMeetings] = useState([]);

  const profile = useMemo(() => getUserProfile(), []);
  const schedule = useMemo(() => getFestivalSchedule(), []);
  const access = useMemo(() => new Set(profile.access), [profile]);

  const sim = useSimulation({ initial: 90, mode: appMode });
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
  // hit-test-ul (callback de gest) și asistentul citesc mereu starea curentă
  const sceneRef = useRef(scene);
  const snapRef = useRef(snapshot);
  useEffect(() => {
    sceneRef.current = scene;
    snapRef.current = snapshot;
  }, [scene, snapshot]);

  const showToast = useCallback((text) => {
    setToast(text);
    setTimeout(() => setToast((t) => (t === text ? null : t)), 3200);
  }, []);

  const feed = useMapEventFeed({ snapshot, plan, session });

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
        if (z) focus(z.x, z.y, 1.8);
      }
    },
    [focus]
  );

  const onTap = useCallback(
    (x, y) => {
      const sv = camera.sv;
      const cam = { cx: sv.cx.value, cy: sv.cy.value, zoom: sv.zoom.value, rot: sv.rot.value, tilt: sv.tilt.value, w: sv.w.value, h: sv.h.value };
      const hit = hitTest(cam, sceneRef.current, x, y);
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

  const startRoute = useCallback(
    (target, title, targetPoiId) => {
      const s = snapRef.current;
      const req = { target: { x: target.x, y: target.y }, title, targetPoiId, mode: routeReq?.mode || 'fast' };
      setRouteReq(req);
      setPanel(null);
      setPreview(null);
      const r = findRoute(s.me, req.target, req.mode, s.zones, { closures: s.closures, access });
      if (r) frame(r.points.map(([x, y]) => ({ x, y })), 50);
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
  // plus ?area=<id> trimis de Home (id-urile aplicației, vezi integration/appAreas.js) ----------
  useEffect(() => {
    // după primul cadru, ca harta să fie montată
    const id = requestAnimationFrame(() => {
      const area = selectionForArea(params.area ? String(params.area) : null);
      if (area) select(area);
      else if (params.poi) select({ type: 'poi', id: String(params.poi) });
      else if (params.friend) select({ type: 'friend', id: String(params.friend) });
      else if (params.activity) select({ type: 'activity', id: String(params.activity) });
      else if (params.zone) select({ type: 'zone', id: String(params.zone) });
      else if (params.stageZone) setPanel('festival');
    });
    return () => cancelAnimationFrame(id);
  }, [params.area, params.poi, params.friend, params.activity, params.zone, params.stageZone, select]);

  // ---------- intro: zbor din 2D în 3D după primul layout ----------
  const onLayout = useCallback(
    (e) => {
      const { width, height: h } = e.nativeEvent.layout;
      if (camera.setViewport(width, h, topInset, bottomInset)) {
        setTimeout(() => camera.actions.fitSite('3d', 1600), 450);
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
        camera, sim, meet, select, setFilter, setLayers, setPanel, changeViewMode, startRoute, startMeet,
        startNavigation, setTheme, setAppMode, getActions, setPreview,
      };
    }
    return () => node?.removeEventListener?.('wheel', onWheel);
  }, [camera, sim, meet, select, changeViewMode, startRoute, startMeet, startNavigation, getActions]);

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
      <MapCanvasLoader camera={camera} gesture={gesture} palette={palette} scene={scene} simT={sim.simT} modeSV={sim.modeSV} />

      <TopBar
        top={insets.top}
        filter={filter}
        onFilter={setFilter}
        onSearch={() => setPanel('search')}
        onRecommend={() => setPanel('search')}
        onLayers={() => setPanel('layers')}
        mode={viewMode}
        onMode={changeViewMode}
        badge={appMode === 'festival' ? event?.name : 'Resort Mode'}
      />

      <MapControls
        style={{ top: topInset - 44 }}
        rot={camera.sv.rot}
        onNorth={camera.actions.resetNorth}
        onZoomIn={() => camera.actions.zoomBy(1.6)}
        onZoomOut={() => camera.actions.zoomBy(1 / 1.6)}
        onLocate={() => {
          setSelection(null);
          camera.actions.flyTo(snapshot.me.x, snapshot.me.y, 2.4);
        }}
      />

      {(toast || feed.toast) && (
        <Animated.View entering={FadeInUp} exiting={FadeOutUp} style={[styles.toast, { top: topInset + 4 }]}>
          {feed.toast && !toast ? (
            <View>
              <Text style={styles.toastKicker}>NOTIFICARE · previzualizare</Text>
              <Text style={styles.toastText}>{feed.toast.title}</Text>
              <Text style={styles.toastBody} numberOfLines={2}>
                {feed.toast.body}
              </Text>
            </View>
          ) : (
            <Text style={styles.toastText}>{toast}</Text>
          )}
        </Animated.View>
      )}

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
          <>
            {plan?.slot && (
              <FestivalCard
                plan={plan}
                onPress={() => {
                  setPanel('festival');
                  // încadrează zonele din fața scenei, ca densitatea fiecăreia să se vadă
                  frame(plan.options.flatMap((o) => o.zone.poly.map(([x, y]) => ({ x, y }))), 30);
                }}
              />
            )}
            <TimeControl
              t={sim.t}
              playing={sim.playing}
              onToggle={sim.togglePlay}
              onSeek={(v, animate) => sim.jumpTo(v, animate)}
              story={snapshot.story}
              ticker={ticker}
              onLegend={() => setPanel((p) => (p === 'legend' ? null : 'legend'))}
            />
          </>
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
        onToggle={(id) => setLayers((l) => ({ ...l, [id]: !l[id] }))}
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
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: colors.pink,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 9,
    maxWidth: '90%',
  },
  toastKicker: { fontFamily: fonts.extrabold, fontSize: 9.5, letterSpacing: 0.8, color: 'rgba(26,26,26,0.6)' },
  toastText: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.onAccent },
  toastBody: { fontFamily: fonts.medium, fontSize: 12, color: 'rgba(26,26,26,0.8)', marginTop: 1 },
});
