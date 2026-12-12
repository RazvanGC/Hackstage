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
import { Circle, Group, Oval, Path, RoundedRect, Skia, Text } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { ICON_PATHS } from './iconPaths';

// ---------- resurse partajate ----------

const iconCache = {};
export function iconPath(key) {
  if (!iconCache[key]) iconCache[key] = Skia.Path.MakeFromSVGString(ICON_PATHS[key] || ICON_PATHS.info);
  return iconCache[key];
}

function pinPath(r) {
  const top = -(r + 11);
  return Skia.Path.MakeFromSVGString(
    `M0 -3 C ${-r * 0.3} -8 ${-r} ${top + r * 0.75} ${-r} ${top} A ${r} ${r} 0 1 1 ${r} ${top} C ${r} ${top + r * 0.75} ${r * 0.3} -8 0 -3 Z`
  );
}

const PIN = { normal: { r: 13, path: null }, big: { r: 17, path: null } };
function getPin(size) {
  const p = PIN[size];
  if (!p.path) p.path = pinPath(p.r);
  return p;
}

const INK = '#1A1226';
const TRIANGLE_UP = Skia.Path.MakeFromSVGString('M-4 3 L0 -4 L4 3 Z');

function textWidth(font, text) {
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

// ---------- POI ----------

// Varianta compactă (zoom mediu): punct colorat cu iconiță mică + coada.
function CompactMarker({ poi, category, matrix, opacity, wait, waitColor, closed, fonts, dimmed }) {
  const icon = iconPath(category.icon);
  const waitText = wait != null ? `${Math.max(1, Math.round(wait))}m` : null;
  const ww = waitText ? textWidth(fonts.badge, waitText) + 9 : 0;
  return (
    <Billboard x={poi.x} y={poi.y} matrix={matrix} opacity={dimmed ? 0.3 : opacity}>
      <Circle cx={0} cy={-9} r={9.5} color="rgba(255,255,255,0.92)" />
      <Circle cx={0} cy={-9} r={8} color={closed ? '#8A8494' : category.color} />
      <Group transform={[{ translateX: -5.5 }, { translateY: -14.5 }, { scale: 11 / 24 }]}>
        <Path path={icon} color={INK} style="stroke" strokeWidth={2.8} strokeCap="round" strokeJoin="round" />
      </Group>
      {waitText && !closed && (
        <Group>
          <RoundedRect x={7} y={-22} width={ww} height={14} r={7} color={INK} />
          <Text x={11.5} y={-11.5} text={waitText} font={fonts.badge} color={waitColor} />
        </Group>
      )}
    </Billboard>
  );
}

export const PoiMarker = memo(function PoiMarker(props) {
  if (props.compact) return <CompactMarker {...props} closed={props.status !== 'open'} />;
  return <FullMarker {...props} />;
});

function FullMarker({
  poi, category, matrix, opacity, wait, waitColor, status, selected, showLabel, live, fonts, palette, dimmed,
}) {
  const big = poi.category === 'stage' || selected;
  const pin = getPin(big ? 'big' : 'normal');
  const top = -(pin.r + 11);
  const closed = status !== 'open';
  const fill = closed ? '#8A8494' : category.color;
  const iconSize = big ? 18 : 14;
  const icon = iconPath(category.icon);
  const label = poi.name.length > 22 ? `${poi.name.slice(0, 21)}…` : poi.name;
  const waitText = wait != null ? `${Math.max(1, Math.round(wait))} min` : null;
  const ww = waitText ? textWidth(fonts.badge, waitText) + 12 : 0;
  const lw = showLabel ? textWidth(fonts.label, label) : 0;

  return (
    <Billboard x={poi.x} y={poi.y} matrix={matrix} opacity={dimmed ? 0.35 : opacity}>
      <Oval x={-7} y={-3} width={14} height={6} color="rgba(0,0,0,0.35)" />
      {selected && <Circle cx={0} cy={top} r={pin.r + 7} color={category.color} opacity={0.28} />}
      <Path path={pin.path} color={fill} />
      <Path path={pin.path} color="rgba(255,255,255,0.92)" style="stroke" strokeWidth={2} />
      <Group transform={[{ translateX: -iconSize / 2 }, { translateY: top - iconSize / 2 }, { scale: iconSize / 24 }]}>
        <Path path={icon} color={INK} style="stroke" strokeWidth={2.4} strokeCap="round" strokeJoin="round" />
      </Group>
      {closed && (
        <Group>
          <Circle cx={pin.r - 2} cy={top - pin.r + 2} r={6} color="#FF5A5F" />
          <Path
            path={Skia.Path.MakeFromSVGString(`M${pin.r - 4.5} ${top - pin.r - 0.5} l5 5 m0 -5 l-5 5`)}
            color="#fff"
            style="stroke"
            strokeWidth={1.6}
            strokeCap="round"
          />
        </Group>
      )}
      {waitText && !closed && (
        <Group>
          <RoundedRect x={pin.r - 3} y={top - 9} width={ww} height={18} r={9} color={INK} />
          <RoundedRect x={pin.r - 3} y={top - 9} width={ww} height={18} r={9} color={waitColor} style="stroke" strokeWidth={1.5} />
          <Text x={pin.r + 3} y={top + 4} text={waitText} font={fonts.badge} color={waitColor} />
        </Group>
      )}
      {live && (
        <Group>
          <RoundedRect x={-17} y={top - pin.r - 18} width={34} height={14} r={7} color="#FF5A5F" />
          <Text x={-12} y={top - pin.r - 7.5} text="LIVE" font={fonts.badge} color="#fff" />
        </Group>
      )}
      {showLabel && (
        <HaloText x={-lw / 2} y={14} text={label} font={fonts.label} color={palette.label} halo={palette.labelHalo} />
      )}
    </Billboard>
  );
}

// ---------- Prieteni ----------

export const FriendMarker = memo(function FriendMarker({ friend, matrix, pulse, selected, fonts, count }) {
  const r = selected ? 17 : 14;
  const ring = useDerivedValue(() => r + 4 + pulse.value * 9);
  const ringOpacity = useDerivedValue(() => (friend.moving || selected ? 0.5 * (1 - pulse.value) : 0));
  const text = count > 1 ? `${count}` : friend.initials;
  const tw = textWidth(fonts.avatar, text);
  const cy = -r - 10;
  return (
    <Billboard x={friend.x} y={friend.y} matrix={matrix}>
      <Oval x={-6} y={-2.5} width={12} height={5} color="rgba(0,0,0,0.35)" />
      <Path path={Skia.Path.MakeFromSVGString(`M-4 ${cy + r - 2} L0 -2 L4 ${cy + r - 2} Z`)} color="#fff" />
      <Circle cx={0} cy={cy} r={ring} color={friend.color} opacity={ringOpacity} />
      <Circle cx={0} cy={cy} r={r + 2.5} color="#fff" />
      <Circle cx={0} cy={cy} r={r} color={count > 1 ? INK : friend.color} />
      <Text x={-tw / 2} y={cy + 4.5} text={text} font={fonts.avatar} color={count > 1 ? '#fff' : INK} />
    </Billboard>
  );
});

// ---------- Poziția ta ----------

export function MeMarker({ me, matrix, pulse }) {
  const halo = useDerivedValue(() => 10 + pulse.value * 16);
  const haloOpacity = useDerivedValue(() => 0.45 * (1 - pulse.value));
  return (
    <Billboard x={me.x} y={me.y} matrix={matrix}>
      <Circle cx={0} cy={0} r={halo} color="#5BB8FF" opacity={haloOpacity} />
      <Circle cx={0} cy={0} r={10} color="#fff" />
      <Circle cx={0} cy={0} r={7} color="#2F8CFF" />
    </Billboard>
  );
}

// ---------- Etichete de zone + tendințe ----------

export const ZoneLabel = memo(function ZoneLabel({ zone, text, matrix, opacity, fonts, palette, trend }) {
  const w = textWidth(fonts.zone, text);
  // ▲ e desenat ca formă: fontul Manrope din Skia nu are glyph-ul
  const badge = trend === 'up' ? 'în creștere' : null;
  const bw = badge ? textWidth(fonts.badge, badge) + 24 : 0;
  return (
    <Billboard x={zone.x} y={zone.y} matrix={matrix} opacity={opacity}>
      <HaloText x={-w / 2} y={0} text={text} font={fonts.zone} color={palette.label} halo={palette.labelHalo} width={4} />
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
// Inele roz care pulsează discret, nota muzicală și genul PROBABIL (cu "?").
// Semnal vechi → estompat; expirat → gri.
export const PulseMarker = memo(function PulseMarker({ activity, matrix, pulse, selected, dimmed, fonts }) {
  const k = activity.intensity;
  const expired = activity.status === 'expired';
  const stale = activity.status === 'stale';
  const color = expired ? '#8A8494' : '#FF5FB4';
  const ring = useDerivedValue(() => 16 + pulse.value * (16 + 18 * k));
  const ringOpacity = useDerivedValue(() => (expired ? 0 : 0.55 * (1 - pulse.value)));
  const label = `${activity.genre.split(' /')[0]}?`;
  const lw = textWidth(fonts.badge, label) + 14;
  const opacity = dimmed ? 0.35 : expired ? 0.45 : stale ? 0.7 : 1;
  return (
    <Billboard x={activity.x} y={activity.y} matrix={matrix} opacity={opacity}>
      <Oval x={-9} y={-3.5} width={18} height={7} color="rgba(0,0,0,0.35)" />
      <Circle cx={0} cy={-22} r={ring} color={color} opacity={ringOpacity} style="stroke" strokeWidth={2.5} />
      <Path path={Skia.Path.MakeFromSVGString('M0 -4 L-5 -12 L5 -12 Z')} color={color} />
      <Circle cx={0} cy={-22} r={selected ? 15 : 13} color="#1A1226" />
      <Circle cx={0} cy={-22} r={selected ? 15 : 13} color={color} style="stroke" strokeWidth={2.5} />
      <Group transform={[{ translateX: -8 }, { translateY: -30 }, { scale: 16 / 24 }]}>
        <Path path={iconPath('music')} color={color} style="stroke" strokeWidth={2.6} strokeCap="round" strokeJoin="round" />
      </Group>
      <RoundedRect x={-lw / 2} y={-55} width={lw} height={16} r={8} color={color} opacity={0.95} />
      <Text x={-lw / 2 + 7} y={-43.5} text={label} font={fonts.badge} color="#1A1226" />
      {activity.trend === 'up' && !expired && (
        <Path path={TRIANGLE_UP} color="#3DDC97" transform={[{ translateX: 17 }, { translateY: -30 }, { scale: 1.3 }]} />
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
