import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { colors, fonts, radius, space } from '../theme';

// Temporary screen for tabs another teammate owns. Replace the whole file.
export default function Placeholder({ title, owner, items = [], modal = false }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingTop: insets.top + space.xl }]}>
      {modal && (
        <Pressable style={styles.close} onPress={() => router.back()} hitSlop={10}>
          <X size={20} color={colors.text} />
        </Pressable>
      )}
      <View style={styles.tag}>
        <Text style={styles.tagText}>În lucru · {owner}</Text>
      </View>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.card}>
        {items.map((t) => (
          <View key={t} style={styles.row}>
            <View style={styles.dot} />
            <Text style={styles.item}>{t}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 20 },
  close: {
    alignSelf: 'flex-end',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.md,
  },
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.pinkDim,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  tagText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.pink },
  title: { fontFamily: fonts.extrabold, fontSize: 30, letterSpacing: -0.6, color: colors.text, marginTop: space.lg },
  card: {
    marginTop: space.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
  row: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.pink, marginTop: 8 },
  item: { flex: 1, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.textMuted },
});
