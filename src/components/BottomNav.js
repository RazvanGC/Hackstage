import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, House, Map, Plus, User } from 'lucide-react-native';
import { colors, radius } from '../theme';

// Home and Map are wired to routes; the other tabs are still visual-only.
const ROUTES = { home: '/', map: '/map' };
export default function BottomNav({ active = 'home' }) {
  const insets = useSafeAreaInsets();
  const items = [
    { key: 'home', Icon: House },
    { key: 'map', Icon: Map },
    { key: 'post', Icon: Plus, primary: true },
    { key: 'activity', Icon: Bell },
    { key: 'profile', Icon: User },
  ];

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.bar}>
        {items.map(({ key, Icon, primary }) =>
          primary ? (
            <Pressable key={key} style={styles.primary}>
              <Plus size={24} color={colors.onAccent} strokeWidth={2.5} />
            </Pressable>
          ) : (
            <Pressable
              key={key}
              style={styles.item}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={key}
              onPress={() => ROUTES[key] && key !== active && router.replace(ROUTES[key])}
            >
              <Icon size={22} color={active === key ? colors.pink : colors.textMuted} />
              {active === key && <View style={styles.dot} />}
            </Pressable>
          )
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 20, right: 20 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(17,17,17,0.96)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  item: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute',
    bottom: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.pink,
  },
  primary: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
