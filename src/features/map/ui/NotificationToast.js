// Previzualizarea unei notificări emise de hartă (livrarea reală e a modulului de
// notificări al echipei). Tap → deschide locul/traseul relevant; X → închide.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { Bell, X } from 'lucide-react-native';
import { colors, fonts } from '../../../theme';

export default function NotificationToast({ top, title, body, kicker, onPress, onClose }) {
  return (
    <Animated.View entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(160)} style={[styles.wrap, { top }]}>
      <Pressable onPress={onPress} disabled={!onPress} style={styles.card} accessibilityRole="button">
        <View style={styles.icon}>
          <Bell size={15} color={colors.onAccent} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {body ? (
            <Text style={styles.body} numberOfLines={2}>
              {body}
            </Text>
          ) : null}
        </View>
        <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityLabel="Închide notificarea">
          <X size={16} color={colors.onAccent} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.pink,
    borderRadius: 18,
    paddingLeft: 10,
    paddingRight: 8,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  icon: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(26,26,26,0.12)', alignItems: 'center', justifyContent: 'center' },
  kicker: { fontFamily: fonts.extrabold, fontSize: 9.5, letterSpacing: 0.8, color: 'rgba(26,26,26,0.6)' },
  title: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.onAccent },
  body: { fontFamily: fonts.medium, fontSize: 12, color: 'rgba(26,26,26,0.8)', marginTop: 1 },
  close: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(26,26,26,0.1)' },
});
