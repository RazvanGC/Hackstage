import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, space } from '../../theme';

const ROW = 48;
const VISIBLE = 5; // odd, so one row sits in the middle

// The one question of „Seara ta”, at „Am ajuns” when the age is unknown:
// a year wheel, „Gata” and „Sari” (null). choices: { years, initial }.
export default function AgeSheet({ visible, choices, onAnswer, onClose }) {
  const insets = useSafeAreaInsets();
  const { years, initial } = choices;
  const start = Math.max(0, years.indexOf(initial));
  const [index, setIndex] = useState(start);
  const wheel = useRef(null);
  const placed = useRef(false);

  const at = (y) => Math.min(years.length - 1, Math.max(0, Math.round(y / ROW)));
  const onScroll = (e) => {
    const i = at(e.nativeEvent.contentOffset.y);
    if (i !== index) setIndex(i);
  };
  // Android doesn't always honour contentOffset: place it on the first layout.
  const onLayout = () => {
    if (placed.current) return;
    placed.current = true;
    wheel.current?.scrollTo({ y: start * ROW, animated: false });
  };
  const pick = (i) => wheel.current?.scrollTo({ y: i * ROW, animated: true });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Închide" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.handle} />
        <Text style={styles.title}>Anul nașterii</Text>

        <View style={styles.wheel}>
          <View style={styles.band} pointerEvents="none" />
          <ScrollView
            ref={wheel}
            onLayout={onLayout}
            contentOffset={{ x: 0, y: start * ROW }}
            snapToInterval={ROW}
            decelerationRate="fast"
            onScroll={onScroll}
            scrollEventThrottle={16}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: ROW * ((VISIBLE - 1) / 2) }}
          >
            {years.map((y, i) => (
              <Pressable key={y} onPress={() => pick(i)} style={styles.row}>
                <Text style={[styles.year, i === index && styles.picked, Math.abs(i - index) > 1 && styles.far]}>
                  {y}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <Pressable
          onPress={() => onAnswer(years[index])}
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
        >
          <Text style={styles.buttonText}>Gata</Text>
        </Pressable>
        <Pressable onPress={() => onAnswer(null)} hitSlop={8} style={styles.skip}>
          <Text style={styles.skipText}>Sari</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: space.md,
  },
  title: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text, marginBottom: space.md },
  wheel: { height: ROW * VISIBLE, marginBottom: space.lg },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: ROW * ((VISIBLE - 1) / 2),
    height: ROW,
    borderRadius: radius.sm,
    backgroundColor: colors.pinkDim,
  },
  row: { height: ROW, alignItems: 'center', justifyContent: 'center' },
  year: { fontFamily: fonts.bold, fontSize: 18, color: colors.textMuted },
  picked: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.pink },
  far: { color: colors.textFaint },
  button: {
    height: 54,
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontFamily: fonts.extrabold, fontSize: 17, color: colors.onAccent },
  skip: { alignSelf: 'center', paddingVertical: space.md, paddingHorizontal: space.lg },
  skipText: { fontFamily: fonts.bold, fontSize: 14, color: colors.textMuted },
});
