import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { FESTIVAL, areaById } from '../data/mock';
import { colors as c, fonts, radius } from '../theme';

export function Label({ children, style = undefined, ...props }) {
  return (
    <Text {...props} style={[s.text, style]}>
      {children}
    </Text>
  );
}

export function Button({
  children,
  onPress,
  selected = undefined,
  primary = false,
  disabled = false,
}) {
  const [focus, setFocus] = useState(false);
  const filled = selected || primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      style={({ pressed }) => [
        s.button,
        filled && { backgroundColor: primary ? c.pink : c.blue },
        focus && { borderColor: c.text },
        (pressed || disabled) && { opacity: 0.65 },
      ]}
    >
      <Label style={{ fontFamily: fonts.bold, color: filled ? c.bg : c.text }}>
        {selected ? '✓ ' : ''}
        {children}
      </Label>
    </Pressable>
  );
}

export function StageSummary({ stats }) {
  const { leaders, distribution, total } = stats;
  const tie = leaders.length > 1;
  const cover = areaById(leaders[0]?.id || 'promenada')?.cover;
  return (
    <View
      style={{
        borderRadius: radius.lg,
        overflow: 'hidden',
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: c.border,
      }}
    >
      <Image source={cover} contentFit="cover" style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={['#00000066', '#090711ed', '#0c0b10']}
        style={{ padding: 16, gap: 8 }}
      >
        <View style={s.row}>
          <Label
            style={{
              backgroundColor: c.pink,
              color: c.bg,
              fontFamily: fonts.extrabold,
              paddingVertical: 5,
              paddingHorizontal: 10,
              borderRadius: 16,
              fontSize: 12,
            }}
          >
            {FESTIVAL}
          </Label>
          <Label style={{ fontFamily: fonts.bold }}>
            {total === 1 ? 'Prima ta scenă' : tie ? 'Scene la egalitate' : 'Scena mea'}
          </Label>
        </View>
        <Label style={[s.title, { marginTop: 8 }]}>
          {total ? leaders.map((stage) => stage.name).join(' + ') : 'Unde ai fost?'}
        </Label>
        {total > 1 && (
          <>
            <Label>
              {tie ? 'La fiecare ai văzut ' : 'Aici ai văzut '}
              {leaders[0].count} din cele {total} seturi confirmate.
            </Label>
            {distribution.map((stage, i) => (
              <View key={stage.id} style={{ gap: 5 }}>
                <View style={[s.row, { justifyContent: 'space-between' }]}>
                  <Label>{stage.name}</Label>
                  <Label style={{ fontFamily: fonts.extrabold }}>{stage.count}</Label>
                </View>
                <View style={{ backgroundColor: '#ffffff30', borderRadius: 6 }}>
                  <View
                    style={{
                      height: 6,
                      borderRadius: 6,
                      backgroundColor: i ? c.blue : c.pink,
                      width: (stage.count / total) * 100 + '%',
                    }}
                  />
                </View>
              </View>
            ))}
          </>
        )}
        {!!total && (
          <Label style={{ color: c.blue }}>
            Seturi văzute ·{' '}
            {Object.entries(stats.observed)
              .map(([genre, count]) => genre + ' × ' + count)
              .join('   ')}
          </Label>
        )}
      </LinearGradient>
    </View>
  );
}

export const s = StyleSheet.create({
  text: {
    color: c.text,
    fontFamily: fonts.medium,
    fontSize: 15,
    flexShrink: 1,
  },
  ink: { color: c.bg, fontFamily: fonts.bold },
  muted: { color: c.textMuted },
  title: { fontSize: 29, fontFamily: fonts.extrabold },
  heading: { fontSize: 21, fontFamily: fonts.extrabold },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  section: { gap: 12 },
  line: {
    gap: 8,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: c.border,
  },
  button: {
    maxWidth: '100%',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: c.surfaceRaised,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: 'transparent',
  },
});
