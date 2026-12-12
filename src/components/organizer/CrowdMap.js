// Live crowd on a schematic map of the festival (map x / y from the mock
// venues, ~metres). Venues are circles as big as their geofence, food spots
// and the gate are dots. Colour = occupancy band. Tap a place to select it.
// TODO: Razvan's map with the real venue outline once it's ready.
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Text as SvgText } from 'react-native-svg';
import { colors, fonts } from '../../theme';
import { levelColor, pct } from './ui';

// react-native-svg pe web traduce onPress în proprietăți "responder" pe care React 19 nu le
// recunoaște pe elemente SVG (erori în consolă, tap-ul nu ajunge). Pe web folosim onClick;
// onPress: null e necesar, altfel react-native-svg suprascrie onClick cu onPress (undefined).
const press = (fn) =>
  Platform.OS === 'web' ? { onClick: fn, onPress: null, style: { cursor: 'pointer' } } : { onPress: fn };

const VIEW = { x: 0, y: 0, width: 390, height: 500 };
const SCALE = 0.65; // venue circles smaller than the geofence, so they don't hide each other
// Where a name goes when 'above' would hit a neighbour (mock positions).
const LABEL = { thefool: 'right', parc: 'below', gate: 'left' };

function labelAt(p, r) {
  const side = LABEL[p.id] ?? 'above';
  if (side === 'right') return { x: p.x + r + 6, y: p.y + 4, anchor: 'start' };
  if (side === 'left') return { x: p.x - r - 6, y: p.y + 4, anchor: 'end' };
  if (side === 'below') return { x: p.x, y: p.y + r + 14, anchor: 'middle' };
  return { x: p.x, y: p.y - r - 6, anchor: 'middle' };
}

export default function CrowdMap({ places, crowdOf, selected, onSelect }) {
  const venues = places.filter((p) => p.type === 'venue');
  const dots = places.filter((p) => p.type !== 'venue');
  return (
    <View style={styles.wrap}>
      <Svg width="100%" height="100%" viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`}>
        {venues.map((p) => {
          const c = crowdOf(p.id);
          const color = levelColor(c);
          const on = p.id === selected;
          const r = p.radius * SCALE;
          const label = labelAt(p, r);
          return (
            <G key={p.id} {...press(() => onSelect(p.id))}>
              <Circle cx={p.x} cy={p.y} r={r} fill={color} fillOpacity={0.22} stroke={on ? colors.pink : color} strokeWidth={on ? 3 : 1.5} />
              <SvgText x={label.x} y={label.y} textAnchor={label.anchor} fontFamily={fonts.bold} fontSize={11} fill={on ? colors.pink : colors.text}>
                {p.name}
              </SvgText>
              <SvgText x={p.x} y={p.y + 5} textAnchor="middle" fontFamily={fonts.extrabold} fontSize={14} fill={colors.text}>
                {pct(c)}
              </SvgText>
            </G>
          );
        })}
        {dots.map((p) => {
          const on = p.id === selected;
          const label = labelAt(p, 8);
          return (
            <G key={p.id} {...press(() => onSelect(p.id))}>
              <Circle cx={p.x} cy={p.y} r={on ? 8 : 6} fill={levelColor(crowdOf(p.id))} stroke={on ? colors.pink : colors.bg} strokeWidth={on ? 3 : 1.5} />
              {p.type === 'zone' && (
                <SvgText x={label.x} y={label.y} textAnchor={label.anchor} fontFamily={fonts.bold} fontSize={11} fill={on ? colors.pink : colors.text}>
                  {p.name}
                </SvgText>
              )}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', aspectRatio: VIEW.width / VIEW.height, maxHeight: 620, alignSelf: 'center' },
});
