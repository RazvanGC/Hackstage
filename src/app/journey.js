import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { routeToPlace } from '../components/PostCard';
import CheckInCard from '../components/journey/CheckInCard';
import Itineraries from '../components/journey/Itineraries';
import Progress from '../components/journey/Progress';
import StepRow from '../components/journey/StepRow';
import Summary from '../components/journey/Summary';
import { useStepInfo } from '../components/journey/useStepInfo';
import { useSwapSheet } from '../components/journey/useSwapSheet';
import { useJourney } from '../journey/useJourney';
import { colors, fonts, radius, space } from '../theme';
import { closeScreen } from '../lib/nav';

const GUTTER = 20;

// „Seara ta”: the whole route of the evening as a timeline (done steps are ticked), then other
// visitors' itineraries, for ideas before check-in or after the route is done.
export default function JourneyScreen() {
  const insets = useSafeAreaInsets();
  const journey = useJourney();
  const info = useStepInfo();
  const swap = useSwapSheet(journey);
  const { steps, current, checkedIn } = journey;

  // „Du-mă acolo”: the step stays in the plan, the map opens with the route to its place.
  const go = (step) => {
    journey.accept(step.id);
    closeScreen();
    routeToPlace(step.venueId);
  };
  const route = (placeId) => {
    closeScreen();
    routeToPlace(placeId);
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.xxl }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Seara ta</Text>
          <Pressable onPress={() => closeScreen()} hitSlop={10} style={styles.close} accessibilityLabel="Închide">
            <X size={20} color={colors.text} />
          </Pressable>
        </View>

        {!checkedIn ? (
          <View style={styles.section}>
            <CheckInCard journey={journey} />
          </View>
        ) : (
          <>
            <Progress progress={journey.progress} style={styles.section} />
            <View style={styles.timeline}>
              {steps.map((step, i) => (
                <StepRow
                  key={step.id}
                  step={step}
                  view={info(step, steps[i - 1])}
                  current={step === current}
                  last={i === steps.length - 1}
                  onDone={() => journey.done(step.id)}
                  onGo={() => go(step)}
                  onSwap={() => swap.open(step.id)}
                  onSkip={() => journey.skip(step.id)}
                />
              ))}
            </View>
            {!current && <Summary summary={journey.summary()} style={styles.section} />}
          </>
        )}
        <Itineraries go={route} />
      </ScrollView>
      {swap.sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GUTTER,
    marginBottom: space.lg,
  },
  title: { fontFamily: fonts.extrabold, fontSize: 30, letterSpacing: -0.6, color: colors.text },
  close: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { marginHorizontal: GUTTER, marginBottom: space.xl },
  timeline: { paddingHorizontal: GUTTER },
});
