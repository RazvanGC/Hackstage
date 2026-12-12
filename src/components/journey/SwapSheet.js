import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight } from 'lucide-react-native';
import { hhmm } from '../../lib/clock';
import { colors, fonts, radius, space } from '../../theme';
import { useStepInfo } from './useStepInfo';

// „Schimbă”: 2–3 other things that fit in the same slot (planner's alternatives).
// options: null = closed.
export default function SwapSheet({ options, onPick, onClose }) {
  const insets = useSafeAreaInsets();
  const info = useStepInfo();

  return (
    <Modal visible={!!options} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Închide" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.handle} />
        <Text style={styles.title}>Schimbă</Text>
        {options?.length === 0 && <Text style={styles.empty}>Nimic altceva acum</Text>}
        {options?.map((o) => {
          const { title, subtitle, image } = info(o);
          return (
            <Pressable
              key={o.id}
              onPress={() => onPick(o)}
              style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.surfaceRaised }]}
            >
              <Image source={image} style={styles.thumb} contentFit="cover" />
              <View style={styles.body}>
                <Text style={styles.time}>{hhmm(o.start)}</Text>
                <Text style={styles.name} numberOfLines={1}>
                  {title}
                </Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {subtitle} · {o.reason}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.textFaint} />
            </Pressable>
          );
        })}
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
  title: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text, marginBottom: space.sm },
  empty: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted, paddingVertical: space.lg },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    paddingHorizontal: space.xs,
    borderRadius: radius.sm,
  },
  thumb: { width: 56, height: 56, borderRadius: radius.sm, backgroundColor: colors.surfaceRaised },
  body: { flex: 1 },
  time: { fontFamily: fonts.bold, fontSize: 12, color: colors.pink },
  name: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.text, marginTop: 1 },
  sub: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted, marginTop: 1 },
});
