// Markerele hărții (spec. §07–§09): POI-uri, prieteni, poziția ta, etichete de zone.
//
// Tehnica "billboard": fiecare marker e translatat în punctul lui din lume, apoi
// desenat sub matricea INVERSĂ a camerei (aceeași pentru toate) → stă drept și are
// mărime fixă în pixeli, indiferent de zoom/rotație/înclinare. Nu calculăm nimic
// per marker la fiecare cadru; GPU-ul compune matricile.
//
// Coordonatele din interiorul unui billboard sunt în PIXELI, cu originea în
// punctul de pe sol (vârful pinului).
import { memo } from 'react';
import { BlurMask, Circle, Group, LinearGradient, Oval, Path, RoundedRect, Skia, Text, vec } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { ICON_PATHS } from './iconPaths';

// ---------- resurse partajate ----------

const iconCache = {};
export function iconPath(key) {
  if (!iconCache[key]) iconCache[key] = Skia.Path.MakeFromSVGString(ICON_PATHS[key] || ICON_PATHS.info);
  return iconCache[key];
}

const INK = '#1A1226';
const NIGHT = '#0B0713';
const TRIANGLE_UP = Skia.Path.MakeFromSVGString('M-4 3 L0 -4 L4 3 Z');
const CROSS = Skia.Path.MakeFromSVGString('M-3 -3 L3 3 M3 -3 L-3 3');

// Dimensiunile markerelor (px). logic/declutter.js folosește aceleași valori pentru coliziuni.
export const MARKER_SIZE = {
  hero: { r: 20, cy: -30 }, // scene: disc mare cu gradient
  badge: { r: 14, cy: -21 }, // POI la zoom apropiat
  dot: { r: 8, cy: -10 }, // POI la zoom mediu
  avatar: { r: 15, cy: -27 }, // pin-avatar prieten (centrul discului)
  pulse: { r: 15, cy: -22 },
};

export function textWidth(font, text) {
  return font ? font.measureText(text).width : 0;
}

// Text cu contur ("halo") pentru lizibilitate pe orice fundal.
function HaloText({ x, y, text, font, color, halo, width = 3.5 }) {
  if (!font) return null;
  return (
    <Group>
      <Text x={x} y={y} text={text} font={font} color={halo} style="stroke" strokeWidth={width} strokeJoin="round" />
      <Text x={x} y={y} text={text} font={font} color={color} />
    </Group>
  );
}

export function Billboard({ x, y, matrix, opacity = 1, children }) {
  return (
    <Group transform={[{ translateX: x }, { translateY: y }]} opacity={opacity}>
      <Group matrix={matrix}>{children}</Group>
    </Group>
  );
}

function Icon({ name, size, cy, color = INK, stroke = 2.4 }) {
  return (
    <Group transform={[{ translateX: -size / 2 }, { translateY: cy - size / 2 }, { scale: size / 24 }]}>
      <Path path={iconPath(name)} color={color} style="stroke" strokeWidth={stroke} strokeCap="round" strokeJoin="round" />
    </Group>
  );
}

// Timpul de așteptare: o pastilă discretă sub marker, în culoarea nivelului.
function WaitPill({ y, wait, color, font }) {
  const text = `${Math.max(1, Math.round(wait))} min`;
  const w = textWidth(font, text) + 12;
  return (
    <Group>
      <RoundedRect x={-w / 2} y={y} width={w} height={16} r={8} color="rgba(11,7,19,0.88)" />
      <Text x={-w / 2 + 6} y={y + 11.5} text={text} font={font} color={color} />
    </Group>
  );
}

function Label({ y, text, fonts, palette }) {
  const label = text.length > 24 ? `${text.slice(0, 23)}…` : text;
  const w = textWidth(fonts.label, label);
  return <HaloText x={-w / 2} y={y} text={label} font={fonts.label} color={palette.label} halo={palette.labelHalo} width={3} />;
}

function GroundDot() {
  return <Oval x={-5} y={-2} width={10} height={4} color="rgba(0,0,0,0.4)" />;
}

// ---------- Scenă (hero) ----------
function HeroMarker({ poi, category, live, selected, showLabel, pulse, fonts, palette }) {
  const { r, cy } = MARKER_SIZE.hero;
  const ring = useDerivedValue(() => r + 2 + pulse.value * 14);
  const ringOp = useDerivedValue(() => (live ? 0.55 * (1 - pulse.value) : 0));
  const rr = selected ? r + 3 : r;
  return (
    <Group>
      <GroundDot />
      <Path path={Skia.Path.MakeFromSVGString(`M0 ${cy + rr - 2} L0 -2`)} color="rgba(255,255,255,0.7)" style="stroke" strokeWidth={1.5} />
      <Circle cx={0} cy={cy} r={ring} color={category.color} opacity={ringOp} style="stroke" strokeWidth={1.8} />
      <Circle cx={0} cy={cy + 3} r={rr + 1} color="rgba(0,0,0,0.45)">
        <BlurMask blur={4} style="normal" />
      </Circle>
      <Circle cx={0} cy={cy} r={rr}>
        <LinearGradient start={vec(0, cy - rr)} end={vec(0, cy + rr)} colors={['#FF5FB4', '#B44BFF']} />
      </Circle>
      <Circle cx={0} cy={cy} r={rr} color="#FFFFFF" style="stroke" strokeWidth={3} />
      <Icon name={category.icon} size={20} cy={cy} color="#FFFFFF" stroke={2.4} />
      {showLabel && <Label y={16} text={poi.name.replace('NIBIRU ', '')} fonts={fonts} palette={palette} />}
    </Group>
  );
}

// ---------- POI: insignă (zoom apropiat) ----------
function BadgeMarker({ poi, category, wait, waitColor, closed, selected, showLabel, fonts, palette }) {
  const { r, cy } = MARKER_SIZE.badge;
  const rr = selected ? r + 4 : r;
  const fill = closed ? '#8A8494' : category.color;
  return (
    <Group>
      <GroundDot />
      <Path path={Skia.Path.MakeFromSVGString(`M0 ${cy + rr} L0 -1`)} color="rgba(255,255,255,0.85)" style="stroke" strokeWidth={1.5} />
      {selected && <Circle cx={0} cy={cy} r={rr + 8} color={category.color} opacity={0.25} />}
      <Circle cx={0} cy={cy} r={rr + 3} color="rgba(255,255,255,0.85)" />
      <Circle cx={0} cy={cy} r={rr + 2} color={NIGHT} />
      <Circle cx={0} cy={cy} r={rr} color={fill} />
      <Icon name={category.icon} size={selected ? 18 : 14} cy={cy} />
      {closed && (
        <Group>
          <Circle cx={rr - 1} cy={cy - rr + 1} r={5.5} color="#FF5A5F" />
          <Path path={CROSS} color="#fff" style="stroke" strokeWidth={1.6} strokeCap="round" transform={[{ translateX: rr - 1 }, { translateY: cy - rr + 1 }, { scale: 0.75 }]} />
        </Group>
      )}
      {wait != null && !closed && <WaitPill y={6} wait={wait} color={waitColor} font={fonts.badge} />}
      {showLabel && <Label y={wait != null && !closed ? 36 : 16} text={poi.name} fonts={fonts} palette={palette} />}
    </Group>
  );
}

// ---------- POI: punct (zoom mediu) ----------
function DotMarker({ category, wait, waitColor, closed, fonts }) {
  const { r, cy } = MARKER_SIZE.dot;
  const ringColor = wait != null && !closed ? waitColor : NIGHT;
  return (
    <Group>
      <Circle cx={0} cy={cy} r={r + 2} color={ringColor} />
      <Circle cx={0} cy={cy} r={r} color={closed ? '#8A8494' : category.color} />
      <Icon name={category.icon} size={9} cy={cy} stroke={2.8} />
      {wait != null && !closed && <WaitPill y={2} wait={wait} color={waitColor} font={fonts.badge} />}
    </Group>
  );
}

export const PoiMarker = memo(function PoiMarker({
  poi, category, matrix, opacity, wait, waitColor, status, selected, showLabel, live, fonts, palette, dimmed, kind, pulse,
}) {
  const closed = status !== 'open';
  const o = dimmed ? 0.3 : opacity;
  return (
    <Billboard x={poi.x} y={poi.y} matrix={matrix} opacity={o}>
      {kind === 'hero' ? (
        <HeroMarker poi={poi} category={category} live={live} selected={selected} showLabel={showLabel} pulse={pulse} fonts={fonts} palette={palette} />
      ) : kind === 'dot' ? (
        <DotMarker category={category} wait={wait} waitColor={waitColor} closed={closed} fonts={fonts} />
      ) : (
        <BadgeMarker poi={poi} category={category} wait={wait} waitColor={waitColor} closed={closed} selected={selected} showLabel={showLabel} fonts={fonts} palette={palette} />
      )}
    </Billboard>
  );
});

// ---------- Prieteni ----------
// Pin-avatar: disc în culoarea prietenului pe un "picior" alb, cu aură colorată (se vede
// pe harta întunecată de la orice zoom) și prenumele într-o pastilă sub vârf.
const pinCache = {};
function pinPath(R, cy) {
  const key = `${R}:${cy}`;
  if (!pinCache[key]) {
    const hx = R * 0.42; // lățimea "gâtului" pinului
    const hy = cy + Math.sqrt(R * R - hx * hx);
    pinCache[key] = Skia.Path.MakeFromSVGString(`M0 0 L${-hx} ${hy} A${R} ${R} 0 1 1 ${hx} ${hy} Z`);
  }
  return pinCache[key];
}

export const FriendMarker = memo(function FriendMarker({ friend, matrix, pulse, selected, fonts, count, showName, nameSide }) {
  const { r: base, cy } = MARKER_SIZE.avatar;
  const R = selected ? base + 3 : base;
  const cluster = count > 1;
  const live = friend.moving || selected;
  const ring = useDerivedValue(() => R + 3 + pulse.value * 11);
  const ringOpacity = useDerivedValue(() => (live ? 0.6 : 0.32) * (1 - pulse.value));
  const text = cluster ? `${count}` : friend.initials;
  const tw = textWidth(fonts.avatar, text);
  const name = cluster ? `${count} prieteni` : friend.name.split(' ')[0];
  const nw = textWidth(fonts.label, name);
  return (
    <Billboard x={friend.x} y={friend.y} matrix={matrix}>
      <Oval x={-6} y={-2.5} width={12} height={5} color="rgba(0,0,0,0.4)" />
      <Circle cx={0} cy={cy} r={R + 8} color={friend.color} opacity={selected ? 0.6 : 0.42}>
        <BlurMask blur={9} style="normal" />
      </Circle>
      <Circle cx={0} cy={cy} r={ring} color={friend.color} opacity={ringOpacity} style="stroke" strokeWidth={2.5} />
      <Path path={pinPath(R + 2.5, cy)} color="#fff" />
      <Circle cx={0} cy={cy} r={R} color={cluster ? INK : friend.color} />
      {cluster && <Circle cx={0} cy={cy} r={R - 1} color={friend.color} style="stroke" strokeWidth={2} />}
      <Text x={-tw / 2} y={cy + 4.5} text={text} font={fonts.avatar} color={cluster ? '#fff' : INK} />
      {friend.moving && !cluster && <Circle cx={R * 0.72} cy={cy - R * 0.72} r={4} color="#3DDC97" />}
      {showName && fonts.label && (
        // sub vârful pinului sau, dacă acolo nu e loc (vezi declutter), în dreapta capului
        <Group transform={nameSide === 'right' ? [{ translateX: R + 6 + nw / 2 + 8 }, { translateY: cy - 14 }] : []}>
          <RoundedRect x={-nw / 2 - 8} y={5} width={nw + 16} height={18} r={9} color="rgba(14,10,22,0.92)" />
          <RoundedRect x={-nw / 2 - 8} y={5} width={nw + 16} height={18} r={9} color={friend.color} style="stroke" strokeWidth={1.2} />
          <Text x={-nw / 2} y={18} text={name} font={fonts.label} color="#fff" />
        </Group>
      )}
    </Billboard>
  );
});

// ---------- Poziția ta ----------
export function MeMarker({ me, matrix, pulse }) {
  const halo = useDerivedValue(() => 9 + pulse.value * 18);
  const haloOpacity = useDerivedValue(() => 0.4 * (1 - pulse.value));
  return (
    <Billboard x={me.x} y={me.y} matrix={matrix}>
      <Circle cx={0} cy={0} r={halo} color="#5BB8FF" opacity={haloOpacity} />
      <Circle cx={0} cy={1.5} r={10} color="rgba(0,0,0,0.35)">
        <BlurMask blur={3} style="normal" />
      </Circle>
      <Circle cx={0} cy={0} r={9.5} color="#fff" />
      <Circle cx={0} cy={0} r={6.5} color="#2F8CFF" />
    </Billboard>
  );
}

// ---------- Etichete de zone + tendințe ----------
// Tier 0: doar un ▲ mic lângă etichetă; de la tier 1: pastila "în creștere".
export const ZoneLabel = memo(function ZoneLabel({ zone, text, matrix, opacity, fonts, palette, trend, compactTrend }) {
  const w = textWidth(fonts.zone, text);
  const badge = trend === 'up' && !compactTrend ? 'în creștere' : null;
  const bw = badge ? textWidth(fonts.badge, badge) + 24 : 0;
  return (
    <Billboard x={zone.x} y={zone.y} matrix={matrix} opacity={opacity}>
      <HaloText x={-w / 2} y={0} text={text} font={fonts.zone} color={palette.zoneLabel || palette.label} halo={palette.labelHalo} width={3} />
      {trend === 'up' && compactTrend && (
        <Path path={TRIANGLE_UP} color="#FF5A5F" transform={[{ translateX: w / 2 + 7 }, { translateY: -4 }]} />
      )}
      {badge && (
        <Group>
          <RoundedRect x={-bw / 2} y={6} width={bw} height={16} r={8} color="rgba(255,90,95,0.92)" />
          <Path path={TRIANGLE_UP} color="#fff" transform={[{ translateX: -bw / 2 + 11 }, { translateY: 14 }]} />
          <Text x={-bw / 2 + 18} y={18} text={badge} font={fonts.badge} color="#fff" />
        </Group>
      )}
    </Billboard>
  );
});

// Inel pe sol sub obiectul selectat (în coordonate de lume, pulsează discret).
export function SelectionRing({ x, y, color, pulse }) {
  const r = useDerivedValue(() => 18 + pulse.value * 10);
  const op = useDerivedValue(() => 0.55 * (1 - pulse.value));
  return (
    <Group>
      <Circle cx={x} cy={y} r={r} color={color} opacity={op} />
      <Circle cx={x} cy={y} r={14} color={color} opacity={0.25} />
    </Group>
  );
}

// ---------- Live Pulse: activitate spontană (spec. 2.0 §6) ----------
// Disc închis cu contur roz și notă muzicală; genul PROBABIL (cu "?") doar de la zoom mediu.
// Semnal vechi → estompat; expirat → gri.
export const PulseMarker = memo(function PulseMarker({ activity, matrix, pulse, selected, dimmed, fonts, showGenre = true }) {
  const { r, cy } = MARKER_SIZE.pulse;
  const k = activity.intensity;
  const expired = activity.status === 'expired';
  const stale = activity.status === 'stale';
  const color = expired ? '#8A8494' : '#FF5FB4';
  const ring = useDerivedValue(() => r + pulse.value * (12 + 16 * k));
  const ringOpacity = useDerivedValue(() => (expired ? 0 : 0.55 * (1 - pulse.value)));
  const label = `${activity.genre.split(' /')[0]}?`;
  const lw = textWidth(fonts.badge, label) + 14;
  const opacity = dimmed ? 0.35 : expired ? 0.45 : stale ? 0.7 : 1;
  const rr = selected ? r + 3 : r;
  return (
    <Billboard x={activity.x} y={activity.y} matrix={matrix} opacity={opacity}>
      <GroundDot />
      <Circle cx={0} cy={cy} r={ring} color={color} opacity={ringOpacity} style="stroke" strokeWidth={2} />
      <Circle cx={0} cy={cy} r={rr} color={NIGHT} opacity={0.92} />
      <Circle cx={0} cy={cy} r={rr} color={color} style="stroke" strokeWidth={2} />
      <Icon name="music" size={15} cy={cy} color={color} stroke={2.6} />
      {showGenre && (
        <Group>
          <RoundedRect x={-lw / 2} y={cy - rr - 22} width={lw} height={16} r={8} color={color} opacity={0.95} />
          <Text x={-lw / 2 + 7} y={cy - rr - 10.5} text={label} font={fonts.badge} color={INK} />
        </Group>
      )}
      {activity.trend === 'up' && !expired && (
        <Path path={TRIANGLE_UP} color="#3DDC97" transform={[{ translateX: rr + 5 }, { translateY: cy - rr + 2 }, { scale: 1.2 }]} />
      )}
    </Billboard>
  );
});

// ---------- Smart Meet: punctul comun ----------
export function MeetPointMarker({ point, matrix, pulse, fonts }) {
  const r = useDerivedValue(() => 18 + pulse.value * 14);
  const op = useDerivedValue(() => 0.6 * (1 - pulse.value));
  const text = point.kind === 'nav' ? 'DESTINAȚIE' : `PUNCT COMUN · v${point.version}`;
  const w = textWidth(fonts.badge, text) + 16;
  return (
    <Billboard x={point.x} y={point.y} matrix={matrix}>
      <Circle cx={0} cy={0} r={r} color="#F5D547" opacity={op} />
      <Circle cx={0} cy={0} r={11} color="#1A1226" />
      <Circle cx={0} cy={0} r={11} color="#F5D547" style="stroke" strokeWidth={3} />
      <Circle cx={0} cy={0} r={4.5} color="#F5D547" />
      <Path path={Skia.Path.MakeFromSVGString('M0 -12 L0 -44')} color="#F5D547" style="stroke" strokeWidth={2.5} />
      <RoundedRect x={0} y={-58} width={w} height={18} r={4} color="#F5D547" />
      <Text x={8} y={-45.5} text={text} font={fonts.badge} color="#1A1226" />
    </Billboard>
  );
}

// ---------- Smart Meet: participant (poziție + direcție + "veche") ----------
const ARROW = Skia.Path.MakeFromSVGString('M24 0 L10 -7 L10 7 Z');

export const ParticipantMarker = memo(function ParticipantMarker({ p, matrix, pulse, rot, fonts }) {
  const color = p.isMe ? '#2F8CFF' : p.color;
  const ring = useDerivedValue(() => 15 + pulse.value * 12);
  const ringOp = useDerivedValue(() => (p.stale ? 0 : 0.45 * (1 - pulse.value)));
  const tw = textWidth(fonts.avatar, p.initials);
  // direcția de mers e în coordonate de lume; pe ecran scădem rotația camerei
  const heading = p.heading || 0;
  const arrowT = useDerivedValue(() => [{ translateY: -16 }, { rotate: heading - rot.value }]);
  return (
    <Billboard x={p.x} y={p.y} matrix={matrix} opacity={p.stale ? 0.55 : 1}>
      <Oval x={-6} y={-2.5} width={12} height={5} color="rgba(0,0,0,0.35)" />
      <Circle cx={0} cy={-16} r={ring} color={color} opacity={ringOp} />
      {p.status === 'moving' && (
        <Group transform={arrowT}>
          <Path path={ARROW} color={color} />
        </Group>
      )}
      <Circle cx={0} cy={-16} r={13.5} color="#fff" />
      <Circle cx={0} cy={-16} r={11.5} color={color} />
      <Text x={-tw / 2} y={-11.5} text={p.initials} font={fonts.avatar} color={p.isMe ? '#fff' : INK} />
      {p.stale && (
        <Group>
          <RoundedRect x={-24} y={-46} width={48} height={15} r={7} color="#8A8494" />
          <Text x={-19} y={-35} text="VECHE" font={fonts.badge} color="#fff" />
        </Group>
      )}
    </Billboard>
  );
});

// ---------- Autobuz în mișcare ----------
export const BusMarker = memo(function BusMarker({ bus, matrix, fonts }) {
  const w = textWidth(fonts.badge, bus.lineId) + 26;
  return (
    <Billboard x={bus.x} y={bus.y} matrix={matrix}>
      <RoundedRect x={-w / 2} y={-30} width={w} height={20} r={6} color={bus.color} />
      <Group transform={[{ translateX: -w / 2 + 4 }, { translateY: -27 }, { scale: 14 / 24 }]}>
        <Path path={iconPath('bus')} color={INK} style="stroke" strokeWidth={2.6} strokeCap="round" strokeJoin="round" />
      </Group>
      <Text x={-w / 2 + 20} y={-16} text={bus.lineId} font={fonts.badge} color={INK} />
      <Path path={Skia.Path.MakeFromSVGString('M-4 -10 L0 -3 L4 -10 Z')} color={bus.color} />
    </Billboard>
  );
});
