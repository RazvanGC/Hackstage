// Componente UI mici, refolosite de toate panourile hărții.
// Respectă design-ul aplicației (src/theme.js): negru, roz #FFA0D1, albastru #ADE2FF, Manrope.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Accessibility, Beer, Bus, Coffee, Cross, Crown, Drama, Dumbbell, FerrisWheel, Gamepad2, Info, Lock,
  LogIn, Music, PartyPopper, Shield, ShoppingBag, SquareParking, Tent, Ticket, Toilet, Trees, Users,
  Utensils, Wallet, Sparkles,
} from 'lucide-react-native';
import { colors, fonts, radius } from '../../../theme';

const ICONS = {
  music: Music, partyPopper: PartyPopper, drama: Drama, utensils: Utensils, beer: Beer, coffee: Coffee,
  toilet: Toilet, shoppingBag: ShoppingBag, ferrisWheel: FerrisWheel, dumbbell: Dumbbell, gamepad2: Gamepad2,
  cross: Cross, info: Info, logIn: LogIn, wallet: Wallet, lock: Lock, ticket: Ticket, bus: Bus,
  squareParking: SquareParking, tent: Tent, shield: Shield, crown: Crown, users: Users, trees: Trees,
  accessibility: Accessibility, sparkles: Sparkles,
};

export const glass = {
  backgroundColor: 'rgba(17,17,17,0.95)',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.08)',
};

export function CategoryIcon({ icon, size = 18, color = colors.onAccent, strokeWidth = 2.2 }) {
  const Icon = ICONS[icon] || Info;
  return <Icon size={size} color={color} strokeWidth={strokeWidth} />;
}

export function IconBadge({ icon, color, size = 40, iconSize = 20 }) {
  return (
    <View style={[styles.iconBadge, { backgroundColor: color, width: size, height: size, borderRadius: size / 2 }]}>
      <CategoryIcon icon={icon} size={iconSize} />
    </View>
  );
}

export function RoundButton({ children, onPress, size = 44, active, style, label }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        styles.round,
        glass,
        { width: size, height: size, borderRadius: size / 2 },
        active && styles.roundActive,
        pressed && styles.pressed,
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

export function Chip({ label, active, onPress, icon, tone = 'pink' }) {
  const bg = tone === 'blue' ? colors.blue : colors.pink;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.chip, glass, active && { backgroundColor: bg, borderColor: bg }, pressed && styles.pressed]}
    >
      {icon}
      <Text style={[styles.chipText, active && { color: colors.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

export function Tag({ label, color = colors.textMuted, bg = 'rgba(255,255,255,0.06)' }) {
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      <Text style={[styles.tagText, { color }]}>{label}</Text>
    </View>
  );
}

export function DemoTag() {
  return <Tag label="DEMO" color={colors.blue} bg={colors.blueDim} />;
}

export function Dot({ color, size = 8 }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

export function Stat({ label, value, sub, color = colors.text, accent }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <View style={styles.statRow}>
        {accent && <Dot color={accent} />}
        <Text style={[styles.statValue, { color }]} numberOfLines={1}>
          {value}
        </Text>
      </View>
      {sub ? (
        <Text style={styles.statSub} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

export function SectionTitle({ children, right }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {right}
    </View>
  );
}

export function PrimaryButton({ label, icon, onPress, tone = 'pink', flex }) {
  const bg = tone === 'blue' ? colors.blue : tone === 'ghost' ? 'rgba(255,255,255,0.07)' : colors.pink;
  const fg = tone === 'ghost' ? colors.text : colors.onAccent;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.primary, { backgroundColor: bg }, flex && { flex: 1 }, pressed && styles.pressed]}
    >
      {icon}
      <Text style={[styles.primaryText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, style }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function KeyValue({ label, value, valueColor }) {
  return (
    <View style={styles.kv}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={[styles.kvValue, valueColor && { color: valueColor }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  iconBadge: { alignItems: 'center', justifyContent: 'center' },
  round: { alignItems: 'center', justifyContent: 'center' },
  roundActive: { backgroundColor: colors.pink, borderColor: colors.pink },
  pressed: { opacity: 0.75, transform: [{ scale: 0.97 }] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    height: 36,
  },
  chipText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  tag: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  tagText: { fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 0.4 },
  stat: {
    flex: 1,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minWidth: 0,
  },
  statLabel: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textMuted },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  statValue: { fontFamily: fonts.extrabold, fontSize: 17, flexShrink: 1 },
  statSub: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textFaint, marginTop: 2 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 10 },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  primary: {
    height: 48,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  primaryText: { fontFamily: fonts.bold, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kv: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: 12,
  },
  kvLabel: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted },
  kvValue: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, flexShrink: 1, textAlign: 'right' },
});
