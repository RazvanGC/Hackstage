// A message only for the people in one zone, and the ones already sent.
// The zone comes from the map, the alerts or the chips.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Send } from 'lucide-react-native';
import { hhmm } from '../../lib/clock';
import { colors, fonts, radius, space } from '../../theme';
import { fmt } from './ui';

const MAX = 160;

export default function ZoneMessage({ zones, zoneId, onZone, reach, placeById, messages, onSend }) {
  const [text, setText] = useState('');
  const ready = !!zoneId && !!text.trim();
  // A food spot picked on the map isn't among the chips: shown first.
  const chips = zones.some((z) => z.id === zoneId) || !zoneId ? zones : [placeById(zoneId), ...zones];

  const send = () => {
    if (!ready) return;
    onSend({ zoneId, text });
    setText('');
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.chips}>
        {chips.map((z) => {
          const on = z.id === zoneId;
          return (
            <Pressable key={z.id} onPress={() => onZone(z.id)} style={[styles.chip, on && styles.chipOn]}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{z.name}</Text>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Mesajul pentru cei din zonă"
        placeholderTextColor={colors.textFaint}
        maxLength={MAX}
        multiline
        style={styles.input}
      />
      <View style={styles.footer}>
        <Text style={styles.reach}>{zoneId ? `~${fmt(reach)} oameni` : ''}</Text>
        <Pressable
          onPress={send}
          disabled={!ready}
          style={({ pressed }) => [styles.send, !ready && styles.disabled, pressed && styles.pressed]}
        >
          <Send size={15} color={colors.onAccent} strokeWidth={2.5} />
          <Text style={styles.sendText}>Trimite</Text>
        </Pressable>
      </View>

      {messages.length > 0 && (
        <View style={styles.sent}>
          {messages.map((m) => (
            <View key={m.id} style={styles.msg}>
              <Text style={styles.msgMeta}>
                {placeById(m.zoneId)?.name} · {hhmm(m.at)} · ~{fmt(m.reach)} oameni
              </Text>
              <Text style={styles.msgText}>{m.text}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  chipOn: { backgroundColor: colors.pink, borderColor: colors.pink },
  chipText: { fontFamily: fonts.bold, fontSize: 13, color: colors.textMuted },
  chipTextOn: { color: colors.onAccent },
  input: {
    minHeight: 84,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: space.md,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.text,
    textAlignVertical: 'top',
  },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reach: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
  send: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.pink,
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  sendText: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.onAccent },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.7 },
  sent: { gap: space.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md },
  msg: { gap: 3 },
  msgMeta: { fontFamily: fonts.bold, fontSize: 12, color: colors.blue },
  msgText: { fontFamily: fonts.medium, fontSize: 14, color: colors.text },
});
