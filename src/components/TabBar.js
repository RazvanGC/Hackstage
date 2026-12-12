import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Activity, House, Map, Plus, User } from 'lucide-react-native';
import { colors, fonts, radius } from '../theme';

const ICONS = { index: House, map: Map, zones: Activity, account: User };

// Floating pill tab bar: Acasă · Hartă · + · Zone · Cont.
// "+" isn't a tab: it opens the Live / Preview screen as a modal.
// expo-router 58 passes { state, descriptors, emitter, navigateToTab, insets } to a
// custom tab bar (no `navigation`), same as its own BottomTabBar.
export default function TabBar({ state, descriptors, emitter, navigateToTab }) {
  const insets = useSafeAreaInsets();
  // A screen can hide the bar (e.g. the map, while one of its sheets is open): tabBarStyle.display = 'none'.
  const focusedOptions = descriptors[state.routes[state.index].key]?.options;
  const hidden = focusedOptions?.tabBarStyle?.display === 'none';

  const tabs = state.routes.map((route, index) => {
    const focused = state.index === index;
    const Icon = ICONS[route.name] ?? House;
    const { title } = descriptors[route.key].options;

    const onPress = () => {
      const event = emitter.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });

      if (!focused && !event.defaultPrevented) {
        navigateToTab(route.key);
      }
    };

    return (
      <Pressable
        key={route.key}
        onPress={onPress}
        style={styles.item}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={title}
      >
        <Icon
          size={22}
          color={focused ? colors.pink : colors.textMuted}
          strokeWidth={focused ? 2.4 : 2}
        />
        <Text style={[styles.label, focused && styles.labelActive]}>
          {title}
        </Text>
      </Pressable>
    );
  });

  const plus = (
    <Pressable
      key="post"
      onPress={() => router.push('/post')}
      style={({ pressed }) => [
        styles.primary,
        pressed && { transform: [{ scale: 0.94 }] },
      ]}
      accessibilityLabel="Live sau preview"
    >
      <Plus size={26} color={colors.onAccent} strokeWidth={2.6} />
    </Pressable>
  );

  if (hidden) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: Math.max(insets.bottom, 12) }]}
    >
      <View style={styles.bar}>
        {tabs.slice(0, 2)}
        {plus}
        {tabs.slice(2)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(17,17,17,0.97)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  item: {
    flex: 1,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 10.5,
    color: colors.textMuted,
  },
  labelActive: {
    color: colors.pink,
  },
  primary: {
    width: 54,
    height: 54,
    borderRadius: 27,
    marginHorizontal: 6,
    backgroundColor: colors.pink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});