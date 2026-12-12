// Ecranul Live Map: leagă camera, simularea, scena și panourile UI.
//
// Flux de date (unidirecțional):
//   useSimulation → snapshot ─┐
//   stare UI (filtru, straturi, selecție, traseu, LOD) ─┴→ buildScene → MapCanvas
//   tap pe hartă → hitTest → selecție → bottom sheet
//
// Nimic din acest fișier nu importă Skia direct (pe web Skia se încarcă asincron
// prin MapCanvasLoader).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInUp, FadeOutUp, useAnimatedReaction } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../../../theme';
import BottomNav from '../../../components/BottomNav';
import MapCanvasLoader from '../engine/MapCanvasLoader';
import { useCamera } from '../engine/useCamera';
import { useMapGestures } from '../engine/useMapGestures';
import { PALETTES } from '../engine/palette';
import { LOD } from '../constants';
import { useSimulation } from '../sim/useSimulation';
import { poiById } from '../data/pois';
import { zoneById } from '../data/zones';
import { EVENTS } from '../data/modes';
import { buildScene } from '../logic/scene';
import { hitTest } from '../logic/hitTest';
import { findRoute } from '../logic/routing';
import { suggestMeetingPoint } from '../logic/recommendations';
import TopBar from './TopBar';
import MapControls from './MapControls';
import TimeControl, { Legend } from './TimeControl';
import BottomSheet from './BottomSheet';
import RouteCard from './RouteCard';
import SearchPanel from './SearchPanel';
import LayersSheet from './LayersSheet';
import { PoiDetails, PoiHeader } from './details/PoiDetails';
import { FriendDetails, FriendHeader } from './details/FriendDetails';

const TOP_UI = 150; // înălțimea barei de sus (căutare + filtre + 3D/2D), fără safe area
const NAV_H = 68;
const BOTTOM_CARD = 150;
const SHEET_PEEK = 0.48;

const DEFAULT_LAYERS = { heatmap: true, waits: true, friends: true, toilets: true, live: true, pois: true };

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const camera = useCamera();

  // ---------- stare UI ----------
  const [appMode, setAppMode] = useState('festival');
  const [eventId, setEventId] = useState('beach-please');
  const [theme, setTheme] = useState('night');
  const [viewMode, setViewMode] = useState('3d');
  const [filter, setFilter] = useState('all');
  const [layers, setLayers] = useState(DEFAULT_LAYERS);
  const [selection, setSelection] = useState(null); // { type: 'poi' | 'friend', id }
  const [routeReq, setRouteReq] = useState(null); // { target: {x,y}, title, targetPoiId?, mode }
  const [panel, setPanel] = useState(null); // 'search' | 'layers' | 'legend'
  const [lodTier, setLodTier] = useState(0);
  const [toast, setToast] = useState(null);

  const sim = useSimulation({ initial: 90, mode: appMode });
  const { snapshot } = sim;
  const palette = PALETTES[theme];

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

  // ---------- traseul se recalculează când se schimbă aglomerația ----------
  const route = useMemo(() => {
    if (!routeReq) return null;
    const r = findRoute(snapshot.me, routeReq.target, routeReq.mode, snapshot.zones);
    return r ? { ...r, ...routeReq } : null;
  }, [routeReq, snapshot.me, snapshot.zones]);

  const scene = useMemo(
    () => buildScene({ snapshot, filter, layers, selection, route, lodTier }),
    [snapshot, filter, layers, selection, route, lodTier]
  );
  // hit-test-ul (callback de gest) citește mereu scena curentă
  const sceneRef = useRef(scene);
  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  const showToast = useCallback((text) => {
    setToast(text);
    setTimeout(() => setToast((t) => (t === text ? null : t)), 3200);
  }, []);

  // ---------- selecție + cameră ----------
  const sheetOpen = !!selection && !routeReq;
  useEffect(() => {
    camera.sv.insetBottom.set(sheetOpen ? height * SHEET_PEEK : routeReq ? stackBottom + 190 : bottomInset);
  }, [sheetOpen, routeReq, height, bottomInset, stackBottom, camera.sv.insetBottom]);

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
      setSelection(sel);
      if (!sel) return;
      if (sel.type === 'poi') {
        const p = poiById[sel.id];
        focus(p.x, p.y);
      } else if (sel.type === 'friend') {
        const f = snapshot.friends.find((x) => x.id === sel.id);
        if (f?.x != null) focus(f.x, f.y);
      } else if (sel.type === 'zone') {
        const z = zoneById[sel.id];
        setSelection(null);
        focus(z.x, z.y, 1.8);
      }
    },
    [focus, snapshot.friends]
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

  const startRoute = useCallback(
    (target, title, targetPoiId) => {
      const req = { target: { x: target.x, y: target.y }, title, targetPoiId, mode: routeReq?.mode || 'fast' };
      setRouteReq(req);
      setPanel(null);
      const r = findRoute(snapshot.me, req.target, req.mode, snapshot.zones);
      if (r) {
        const xs = r.points.map((p) => p[0]);
        const ys = r.points.map((p) => p[1]);
        requestAnimationFrame(() =>
          camera.actions.fitBounds({ minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }, 50)
        );
      }
    },
    [camera.actions, routeReq?.mode, snapshot.me, snapshot.zones]
  );

  const meetFriend = useCallback(
    (friend) => {
      const mp = suggestMeetingPoint(snapshot, snapshot.me, friend);
      if (!mp) return;
      showToast(`Punct de întâlnire propus: ${mp.name.replace('Punct de întâlnire — ', '')}`);
      setSelection({ type: 'poi', id: mp.id });
      startRoute(mp, mp.name, mp.id);
    },
    [snapshot, showToast, startRoute]
  );

  const changeViewMode = useCallback(
    (m) => {
      setViewMode(m);
      camera.actions.setMode(m);
    },
    [camera.actions]
  );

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
    if (__DEV__) window.__nibiru = { camera, sim, select, setFilter, setLayers, setPanel, changeViewMode, startRoute, setTheme, setAppMode };
    return () => node?.removeEventListener?.('wheel', onWheel);
  }, [camera, sim, select, changeViewMode, startRoute]);

  // ---------- conținut ----------
  const selectedPoi = selection?.type === 'poi' ? poiById[selection.id] : null;
  const selectedFriend = selection?.type === 'friend' ? snapshot.friends.find((f) => f.id === selection.id) : null;
  const trendingZone = snapshot.trending[0] ? zoneById[snapshot.trending[0]] : null;
  const ticker = snapshot.notices[0] || (trendingZone ? `${trendingZone.name}: activitate în creștere` : null);
  const event = EVENTS.find((e) => e.id === eventId);

  return (
    <View ref={rootRef} style={[styles.screen, { backgroundColor: palette.background }]} onLayout={onLayout}>
      <MapCanvasLoader
        camera={camera}
        gesture={gesture}
        palette={palette}
        scene={scene}
        simT={sim.simT}
        modeSV={sim.modeSV}
      />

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

      {toast && (
        <Animated.View entering={FadeInUp} exiting={FadeOutUp} style={[styles.toast, { top: topInset + 4 }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </Animated.View>
      )}

      <View pointerEvents="box-none" style={[styles.bottomStack, { bottom: stackBottom }]}>
        {panel === 'legend' && <Legend onClose={() => setPanel(null)} />}
        {route ? (
          <RouteCard
            route={route}
            title={route.title}
            onMode={(mode) => setRouteReq((r) => ({ ...r, mode }))}
            onClose={() => setRouteReq(null)}
          />
        ) : (
          <TimeControl
            t={sim.t}
            playing={sim.playing}
            onToggle={sim.togglePlay}
            onSeek={(v, animate) => sim.jumpTo(v, animate)}
            story={snapshot.story}
            ticker={ticker}
            onLegend={() => setPanel((p) => (p === 'legend' ? null : 'legend'))}
          />
        )}
      </View>

      <BottomNav active="map" />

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
          ) : null
        }
      >
        {selectedPoi && (
          <PoiDetails
            poi={selectedPoi}
            snapshot={snapshot}
            onRoute={(p) => startRoute(p, p.name, p.id)}
            onCenter={(p) => camera.actions.flyTo(p.x, p.y, 3)}
            onFeedback={sim.addFeedback}
            onSelect={select}
          />
        )}
        {selectedFriend && (
          <FriendDetails
            friend={selectedFriend}
            snapshot={snapshot}
            onRoute={(f) => startRoute(f, f.name.split(' ')[0])}
            onCenter={(f) => camera.actions.flyTo(f.x, f.y, 3)}
            onMeet={meetFriend}
          />
        )}
      </BottomSheet>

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
      />

      {panel === 'search' && (
        <SearchPanel
          top={insets.top}
          snapshot={snapshot}
          onClose={() => setPanel(null)}
          onPick={(r) => select({ type: r.type, id: r.id })}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  bottomStack: { position: 'absolute', left: 12, right: 12, gap: 10 },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: colors.pink,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
    maxWidth: '88%',
  },
  toastText: { fontFamily: fonts.bold, fontSize: 13, color: colors.onAccent, textAlign: 'center' },
});
