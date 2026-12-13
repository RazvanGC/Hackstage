import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, Footprints } from 'lucide-react-native';
import { routeToPlace } from '../PostCard';
import { advanceDemoClock } from '../../data/hooks';
import SectionHeader, { GUTTER } from '../home/SectionHeader';
import { useJourney } from '../../journey/useJourney';
import { hhmm } from '../../lib/clock';
import { colors, fonts, radius, space } from '../../theme';
import CheckInCard from './CheckInCard';
import Progress from './Progress';
import StepActions, { StepMeta } from './StepActions';
import Summary from './Summary';
import { useStepInfo } from './useStepInfo';
import { useSwapSheet } from './useSwapSheet';

const openRoute = () => router.push('/journey');

// Development only: a long press on the title moves the demo clock 15 min
// forward, to see the late replanning on the phone without waiting.
const DEMO_STEP_MIN = 15;
const moveClock = __DEV__ ? () => advanceDemoClock(DEMO_STEP_MIN) : undefined;

// „Seara ta” on Home: „Am ajuns” before check-in, then the next step of the
// evening, and the summary once everything is done.
export default function SearaTaCard() {
  const journey = useJourney();
  const info = useStepInfo();
  const swap = useSwapSheet(journey);
  const step = journey.current;

  let body;
  if (!journey.checkedIn) {
    body = <CheckInCard journey={journey} />;
  } else if (!step) {
    body = (
      <Pressable onPress={openRoute}>
        <Summary summary={journey.summary()} />
      </Pressable>
    );
  } else {
    const prev = journey.steps[journey.steps.indexOf(step) - 1] ?? null;
    const { title, subtitle, image, walk } = info(step, prev);
    body = (
      <View style={styles.card}>
        <Pressable onPress={openRoute} style={({ pressed }) => [styles.hero, pressed && { opacity: 0.9 }]}>
          <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
          <LinearGradient
            colors={['rgba(0,0,0,0.35)', 'transparent', 'rgba(0,0,0,0.9)']}
            locations={[0, 0.35, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.top}>
            <View style={styles.pills}>
              <View style={styles.time}>
                <Text style={styles.timeText}>{hhmm(step.start)}</Text>
              </View>
              {!!journey.replanned && (
                <View style={styles.replanned}>
                  <Text style={styles.replannedText}>Traseu refăcut</Text>
                </View>
              )}
            </View>
            <Pressable
              onPress={() => journey.done(step.id)}
              hitSlop={8}
              style={({ pressed }) => [styles.done, pressed && { backgroundColor: colors.pink }]}
              accessibilityLabel="Am fost"
            >
              <Check size={20} color={colors.text} strokeWidth={2.6} />
            </Pressable>
          </View>
          <View>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <View style={styles.subRow}>
              <Text style={styles.sub} numberOfLines={1}>
                {subtitle}
              </Text>
              {walk > 0 && (
                <View style={styles.walk}>
                  <Footprints size={13} color={colors.text} />
                  <Text style={styles.sub}>{walk} min</Text>
                </View>
              )}
            </View>
          </View>
        </Pressable>

        <View style={styles.body}>
          <StepMeta step={step} />
          <StepActions
            onGo={() => {
              journey.accept(step.id);
              routeToPlace(step.venueId);
            }}
            onSwap={() => swap.open(step.id)}
            onSkip={() => journey.skip(step.id)}
          />
          <Progress progress={journey.progress} />
        </View>
      </View>
    );
  }

  return (
    <View>
      <SectionHeader
        title="Seara ta"
        action={journey.checkedIn ? 'Traseul' : 'Idei de traseu'}
        onAction={openRoute}
        onTitleLongPress={journey.checkedIn ? moveClock : undefined}
      />
      <View style={styles.wrap}>{body}</View>
      {swap.sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: GUTTER },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  hero: { height: 190, padding: space.lg, justifyContent: 'space-between', backgroundColor: colors.surfaceRaised },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pills: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  time: { backgroundColor: colors.pink, borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 5 },
  timeText: { fontFamily: fonts.extrabold, fontSize: 13, color: colors.onAccent },
  replanned: {
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.blue,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  replannedText: { fontFamily: fonts.bold, fontSize: 12, color: colors.blue },
  done: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.7)',
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: -0.4, color: colors.text },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: 2 },
  sub: { fontFamily: fonts.semibold, fontSize: 13, color: 'rgba(255,255,255,0.78)', flexShrink: 1 },
  walk: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  body: { padding: space.lg, gap: space.lg },
});
