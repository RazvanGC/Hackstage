// Compoziția straturilor hărții într-un singur <Canvas> Skia.
//
// Ordinea (de jos în sus; spec. §09 și 2.0 §4–6 "heatmap pe sol, clădiri, markere deasupra"):
//   0. cer (spațiu ecran)                               – SkyBackground
//   1. baza dioramei + teren static (SkPicture)         – extrusion.js / basePicture.js
//   2. heatmap-uri pe sol: Crowd, Party, Queue          – heatmap.js (+ discuri de coadă)
//   3. zone din fața scenelor, istoric, rute, selecție  – OverlayLayer / RouteLayer
//   4. vegetație (coroane ridicate)                     – vegetation.js
//   5. contururile zonelor aglomerate (peste copaci)    – heatmap.js
//   6. clădiri, modele, planete, roata panoramică       – extrusion.js
//   7. markere și etichete (billboard)                  – markers.js
//
// Toate straturile de lume stau sub UN singur <Group matrix={camera}>.
// Pe JS rulează doar React (când se schimbă datele); mișcarea camerei,
// pulsațiile și heatmap-ul animat rulează pe UI thread.
import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { Canvas, FontEdging, Group, Path, Picture, useFont } from '@shopify/react-native-skia';
import { Easing, useAnimatedReaction, useDerivedValue, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { buildBasePicture } from './basePicture';
import { buildExtrusionPicture, buildSlabPicture } from './extrusion';
import { buildHeatPicture, buildPartyPicture, buildWalkableClip } from './heatmap';
import { buildVegetationPaths, TREE_HEIGHTS } from './vegetation';
import { billboardMatrix, clamp, heightOffset } from './camera';
import {
  BusMarker, FriendMarker, MeMarker, MeetPointMarker, ParticipantMarker, PoiMarker, PulseMarker, SelectionRing, ZoneLabel,
} from './markers';
import OverlayLayer from './OverlayLayer';
import RouteLayer from './RouteLayer';
import { PALETTES } from './palette';
import SkyBackground from './SkyBackground';
import { LOD } from '../constants';

const FONT_BOLD = require('@expo-google-fonts/manrope/800ExtraBold/Manrope_800ExtraBold.ttf');
const FONT_SEMI = require('@expo-google-fonts/manrope/700Bold/Manrope_700Bold.ttf');

function useLift(sv, z) {
  return useDerivedValue(() => {
    const o = heightOffset(sv.rot.value, sv.tilt.value, z);
    return [{ translateX: o.x }, { translateY: o.y }];
  });
}

const smooth = (a, b, x) => {
  'worklet';
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

export default function MapCanvas({ camera, gesture, palette, scene, simT, modeSV }) {
  const { sv, matrix, cam } = camera;

  // ---- fonturi (Skia are nevoie de fișierul .ttf) ----
  const groundFont = useFont(FONT_BOLD, 28);
  const zoneFont = useFont(FONT_BOLD, 12);
  const labelFont = useFont(FONT_SEMI, 11);
  const badgeFont = useFont(FONT_BOLD, 10);
  const avatarFont = useFont(FONT_BOLD, 12);
  const fonts = useMemo(() => {
    // poziționare subpixel: fără ea, literele mici scalate apar cu spațiere neuniformă ("PARC UL")
    [zoneFont, labelFont, badgeFont, avatarFont].forEach((f) => {
      f?.setSubpixel?.(true);
      f?.setEdging?.(FontEdging.SubpixelAntiAlias);
    });
    return { zone: zoneFont, label: labelFont, badge: badgeFont, avatar: avatarFont };
  }, [zoneFont, labelFont, badgeFont, avatarFont]);

  // ---- straturi statice ----
  const base = useMemo(() => buildBasePicture(palette, groundFont), [palette, groundFont]);
  const veg = useMemo(() => buildVegetationPaths(), []);
  const walkClip = useMemo(() => buildWalkableClip(), []);

  // ---- straturi dependente de rotație/înclinare (UI thread) ----
  const roofs = palette.roofs;
  const outline = palette.outline;
  const slabColors = palette.slab;
  const extrusion = useDerivedValue(() => buildExtrusionPicture(sv.rot.value, sv.tilt.value, roofs, outline));
  const slab = useDerivedValue(() => buildSlabPicture(sv.rot.value, sv.tilt.value, slabColors));
  const liftLow = useLift(sv, TREE_HEIGHTS.low);
  const liftHigh = useLift(sv, TREE_HEIGHTS.high);
  const liftPalm = useLift(sv, TREE_HEIGHTS.palm);

  // ---- heatmap-uri: se regenerează doar când ora simulată trece la alt minut ----
  // (simT e animată cadru cu cadru; densitatea se schimbă lent, deci un pas de
  // 1 minut e imperceptibil, dar reduce de ~7× munca în timpul simulării)
  const simStep = useSharedValue(0); // setat de reacția de mai jos (nu citim simT.value în render)
  useAnimatedReaction(
    () => Math.round(simT.value),
    (v, prev) => {
      if (v !== prev) simStep.set(v);
    }
  );
  const dayTheme = palette.background !== PALETTES.night.background;
  const heat = useDerivedValue(() => buildHeatPicture(simStep.value, modeSV.value, dayTheme));
  const party = useDerivedValue(() => buildPartyPicture(simStep.value));

  // ---- markere: o singură matrice inversă pentru toate ----
  const relZoom = useDerivedValue(() => sv.zoom.value / sv.fit.value);
  const markerScale = useDerivedValue(() => 0.82 + 0.18 * smooth(0.8, 1.6, relZoom.value));
  const bb = useDerivedValue(() => billboardMatrix(cam.value, markerScale.value));
  // fade-in imediat după pragul de LOD (markerele se montează când se trece pragul)
  const tier1 = useDerivedValue(() => smooth(LOD.far, LOD.far * 1.12, relZoom.value));
  const tier2 = useDerivedValue(() => smooth(LOD.mid, LOD.mid * 1.1, relZoom.value));
  const tierOpacity = [1, tier1, tier2];
  const farOnly = useDerivedValue(() => 1 - smooth(LOD.far * 0.9, LOD.far * 1.15, relZoom.value));
  // Transparență adaptivă: heatmap-ul e plin la zoom mic și lasă detaliile să se vadă de aproape.
  const heatOpacity = useDerivedValue(() => 1 - 0.3 * smooth(1.2, 4, relZoom.value));

  // ceas pentru animații discrete (pulsații, liniuțele traseului)
  const clock = useSharedValue(0);
  useEffect(() => {
    clock.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.linear }), -1, false));
  }, [clock]);

  const {
    markers = [], friends = [], me, zoneLabels = [], selected, routes = [], layers = {}, pulses = [], participants = [],
    meetPoint, buses = [],
  } = scene || {};
  const dimHeat = participants.length > 0 || routes.length > 0;

  return (
    <GestureDetector gesture={gesture}>
      <Canvas style={StyleSheet.flatten([StyleSheet.absoluteFill, { backgroundColor: palette.background }])}>
        <SkyBackground sv={sv} palette={palette} />
        <Group matrix={matrix}>
          <Picture picture={slab} />
          <Picture picture={base} />
          <Group clip={walkClip} opacity={heatOpacity}>
            <Group opacity={dimHeat ? 0.45 : 1}>
              {layers.crowd && <Picture picture={heat} />}
              {layers.party && <Picture picture={party} />}
            </Group>
          </Group>
          <OverlayLayer scene={scene} zoom={sv.zoom} />
          {routes.map((r) => (
            <RouteLayer key={r.id} route={r} zoom={sv.zoom} clock={clock} color={r.color} />
          ))}
          {selected && <SelectionRing x={selected.x} y={selected.y} color={selected.color} pulse={clock} />}
          <Group transform={liftLow}>
            <Path path={veg.low} color={palette.treeDark} />
          </Group>
          <Group transform={liftHigh}>
            <Path path={veg.high} color={palette.treeLight} />
          </Group>
          <Group transform={liftPalm}>
            <Path path={veg.palms} color={palette.palm} />
          </Group>
          <Picture picture={extrusion} />

          {zoneLabels.map((z) => (
            <ZoneLabel
              key={z.zone.id}
              zone={z.zone}
              text={z.text}
              trend={z.trend}
              compactTrend={z.compactTrend}
              matrix={bb}
              opacity={z.farOnly ? farOnly : 1}
              fonts={fonts}
              palette={palette}
            />
          ))}
          {markers.map((m) => (
            <PoiMarker
              key={m.poi.id}
              poi={m.poi}
              category={m.category}
              matrix={bb}
              opacity={m.selected || m.prioritized ? 1 : tierOpacity[m.poi.lod]}
              wait={m.wait}
              waitColor={m.waitColor}
              status={m.status}
              live={m.live}
              selected={m.selected}
              dimmed={m.dimmed}
              kind={m.kind}
              pulse={clock}
              showLabel={m.showLabel}
              fonts={fonts}
              palette={palette}
            />
          ))}
          {pulses.map((p) => (
            <PulseMarker key={p.activity.id} activity={p.activity} matrix={bb} pulse={clock} selected={p.selected} dimmed={p.dimmed} showGenre={p.showGenre} fonts={fonts} />
          ))}
          {buses.map((b) => (
            <BusMarker key={b.id} bus={b} matrix={bb} fonts={fonts} />
          ))}
          {/* prietenii deasupra POI-urilor și a petrecerilor: sunt oamenii pe care îi cauți */}
          {friends.map((f) => (
            <FriendMarker key={f.id} friend={f} count={f.count} showName={f.showName} nameSide={f.nameSide} matrix={bb} pulse={clock} selected={f.selected} fonts={fonts} />
          ))}
          {meetPoint && <MeetPointMarker point={meetPoint} matrix={bb} pulse={clock} fonts={fonts} />}
          {participants.map((p) => (
            <ParticipantMarker key={p.id} p={p} matrix={bb} pulse={clock} rot={sv.rot} fonts={fonts} />
          ))}
          {me && <MeMarker me={me} matrix={bb} pulse={clock} />}
        </Group>
      </Canvas>
    </GestureDetector>
  );
}
