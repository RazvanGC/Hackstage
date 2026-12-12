import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Check, Footprints } from 'lucide-react-native';
import { hhmm } from '../../lib/clock';
import { colors, fonts, radius, space } from '../../theme';
import StepActions, { StepMeta } from './StepActions';

// One step on the route timeline. Tapping the circle marks it done.
// current: the next thing to do, shown with its picture and the actions.
export default function StepRow({ step, view, current, last, onDone, onGo, onSwap, onSkip }) {
  const done = step.status === 'done';
  const { title, subtitle, image, walk } = view;

  return (
    <View style={styles.row}>
      <View style={styles.timeCol}>
        <Text style={[styles.start, done && styles.faint]}>{hhmm(step.start)}</Text>
        <Text style={styles.end}>{hhmm(step.end)}</Text>
      </View>

      <View style={styles.rail}>
        <Pressable
          onPress={onDone}
          disabled={done}
          hitSlop={10}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={`${title}, am fost`}
          style={[styles.dot, current && styles.dotCurrent, done && styles.dotDone]}
        >
          {done && <Check size={14} color={colors.onAccent} strokeWidth={3} />}
        </Pressable>
        {!last && <View style={[styles.line, done && styles.lineDone]} />}
      </View>

      <View style={styles.content}>
        <Text style={[styles.title, done && styles.faint]} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.subRow}>
          <Text style={styles.sub} numberOfLines={1}>
            {subtitle}
          </Text>
          {!done && walk > 0 && (
            <View style={styles.walk}>
              <Footprints size={12} color={colors.textMuted} />
              <Text style={styles.sub}>{walk} min</Text>
            </View>
          )}
        </View>

        {!done && (
          <View style={styles.meta}>
            <StepMeta step={step} />
          </View>
        )}

        {current && (
          <View style={styles.current}>
            <Image source={image} style={styles.image} contentFit="cover" transition={200} />
            <StepActions onGo={onGo} onSwap={onSwap} onSkip={onSkip} compact />
          </View>
        )}
      </View>
    </View>
  );
}

const DOT = 22;

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  timeCol: { width: 48, paddingTop: 1 },
  start: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.text },
  end: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textFaint, marginTop: 1 },
  faint: { color: colors.textFaint },

  rail: { width: 34, alignItems: 'center' },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotCurrent: { borderColor: colors.pink },
  dotDone: { borderColor: colors.pink, backgroundColor: colors.pink },
  line: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 4 },
  lineDone: { backgroundColor: colors.pink },

  content: { flex: 1, paddingBottom: space.xl, paddingLeft: space.xs },
  title: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.text },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: 2 },
  sub: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted, flexShrink: 1 },
  walk: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { marginTop: space.sm },
  current: { marginTop: space.md, gap: space.md },
  image: { height: 140, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
});
