import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight } from 'lucide-react-native';
import { colors, fonts, space } from '../../theme';

export const GUTTER = 20;

// Section title with an optional "Vezi tot →" link, as on the Nibiru app.
// onTitleLongPress: optional (used for a development shortcut on „Seara ta”).
export default function SectionHeader({
  title,
  action = undefined,
  onAction = undefined,
  onTitleLongPress = undefined,
  style = undefined,
}) {
  return (
    <View style={[styles.row, style]}>
      <Text style={styles.title} onLongPress={onTitleLongPress} suppressHighlighting>
        {title}
      </Text>
      {!!action && (
        <Pressable onPress={onAction} hitSlop={10} style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
          <Text style={styles.actionText}>{action}</Text>
          <ArrowRight size={15} color={colors.pink} strokeWidth={2.4} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GUTTER,
    marginTop: space.xl + space.xs,
    marginBottom: space.md,
  },
  title: { fontFamily: fonts.extrabold, fontSize: 20, letterSpacing: -0.3, color: colors.text },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionText: { fontFamily: fonts.bold, fontSize: 14, color: colors.pink },
});
