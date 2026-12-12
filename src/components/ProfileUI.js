import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FESTIVAL } from '../data/mock';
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

export function StageSummary({ stats, edit }) {
  const { leaders, distribution, total } = stats;
  const tie = leaders.length > 1;
  return (
    <LinearGradient
      colors={[c.pink, '#D7C6FF', c.blue]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0.9 }}
      style={{ padding: 20, borderRadius: radius.lg, gap: 10 }}
    >
      <Label style={[s.ink, { letterSpacing: 1, fontSize: 12 }]}>
        {FESTIVAL.toUpperCase()} / DEMO
      </Label>
      <Label style={s.ink}>
        {total === 1
          ? 'Prima ta scenă la Nibiru'
          : tie
            ? 'Scenele tale la egalitate'
            : 'Scena mea la Nibiru'}
      </Label>
      {total > 0 && (
        <>
          <Label style={[s.title, s.ink]}>{leaders.map((stage) => stage.name).join(' + ')}</Label>
          {total > 1 && (
            <>
              <Label style={s.ink}>
                {tie ? 'La fiecare ai văzut ' : 'Aici ai văzut '}
                {leaders[0].count} din cele {total} seturi confirmate.
              </Label>
              {distribution.map((stage) => (
                <View key={stage.id} style={{ gap: 4 }}>
                  <Label style={s.ink}>
                    {stage.name} · {stage.count}
                  </Label>
                  <View style={{ backgroundColor: '#0002', borderRadius: 5 }}>
                    <View
                      style={{
                        height: 6,
                        borderRadius: 5,
                        backgroundColor: c.bg,
                        width: (stage.count / total) * 100 + '%',
                      }}
                    />
                  </View>
                </View>
              ))}
            </>
          )}
        </>
      )}
      <View style={s.row}>
        <Button onPress={edit}>
          {total ? 'Editează seturile văzute' : 'Marchează primul set văzut'}
        </Button>
      </View>
    </LinearGradient>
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
