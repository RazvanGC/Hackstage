import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowUpRight, Navigation, Shuffle, SkipForward } from 'lucide-react-native';
import { openNibiru } from '../../lib/links';
import { colors, fonts, radius, space } from '../../theme';

// Why this step, and the ticket when it needs its own (only linked, sold on nibiru.net).
export function StepMeta({ step }) {
  const { ticket } = step;
  return (
    <View style={styles.meta}>
      <View style={styles.reason}>
        <Text style={styles.reasonText}>{step.reason}</Text>
      </View>
      {ticket?.required &&
        (ticket.status === 'soldout' ? (
          <View style={styles.soldout}>
            <Text style={styles.soldoutText}>Sold out</Text>
          </View>
        ) : (
          <Pressable
            onPress={() => openNibiru(ticket.url)}
            hitSlop={6}
            style={({ pressed }) => [styles.ticket, pressed && styles.pressed]}
            accessibilityLabel={`Bilete, ${ticket.price} lei`}
          >
            <Text style={styles.ticketText}>{ticket.price} RON</Text>
            <ArrowUpRight size={14} color={colors.pink} strokeWidth={2.5} />
          </Pressable>
        ))}
    </View>
  );
}

// Un dublu-tap pe „Sari” nu trebuie să sară și pasul următor: butonul lui apare în același
// loc imediat după. Comun tuturor pașilor, de aceea e la nivel de modul.
let lastSkipAt = 0;

// Du-mă acolo · Schimbă · Sari
// compact: în lista traseului e loc puțin, „Schimbă” rămâne doar pictogramă (altfel
// „Du-mă acolo” se rupe pe două-trei rânduri).
export default function StepActions({ onGo, onSwap, onSkip, compact = false }) {
  const skip = () => {
    const now = Date.now();
    if (now - lastSkipAt < 700) return;
    lastSkipAt = now;
    onSkip();
  };
  return (
    <View style={styles.row}>
      <Pressable onPress={onGo} style={({ pressed }) => [styles.go, pressed && styles.pressed]}>
        <Navigation size={16} color={colors.onAccent} strokeWidth={2.5} />
        <Text style={styles.goText} numberOfLines={1}>Du-mă acolo</Text>
      </Pressable>
      <Pressable
        onPress={onSwap}
        style={({ pressed }) => [compact ? styles.icon : styles.secondary, pressed && styles.pressed]}
        accessibilityLabel="Schimbă"
      >
        <Shuffle size={16} color={colors.text} strokeWidth={2.2} />
        {!compact && <Text style={styles.secondaryText}>Schimbă</Text>}
      </Pressable>
      <Pressable
        onPress={skip}
        style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
        accessibilityLabel="Sari"
      >
        <SkipForward size={17} color={colors.text} strokeWidth={2.2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },

  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  reason: {
    backgroundColor: colors.blueDim,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    flexShrink: 1,
  },
  reasonText: { fontFamily: fonts.bold, fontSize: 12, color: colors.blue },
  ticket: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderWidth: 1,
    borderColor: colors.pink,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ticketText: { fontFamily: fonts.bold, fontSize: 12, color: colors.pink },
  soldout: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: colors.surfaceRaised },
  soldoutText: { fontFamily: fonts.bold, fontSize: 12, color: colors.textMuted },

  row: { flexDirection: 'row', gap: space.sm },
  go: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
  },
  goText: { fontFamily: fonts.bold, fontSize: 14, color: colors.onAccent },
  secondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryText: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
