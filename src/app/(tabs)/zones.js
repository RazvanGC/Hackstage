import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ForecastList from '../../components/home/ForecastList';
import { useAreas } from '../../data/hooks';
import { colors, fonts, space } from '../../theme';

// Crowd now vs. ML forecast for every area, busiest-soon first.
// Owner: neatribuit. Still to come: 1h forecast, filters by genre / vibe.
export default function ZonesScreen() {
  const insets = useSafeAreaInsets();
  const areas = useAreas();
  const sorted = useMemo(() => [...areas].sort((a, b) => b.forecast[30] - a.forecast[30]), [areas]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 120 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Zone</Text>
      <ForecastList
        areas={sorted}
        onPressArea={(a) => router.push({ pathname: '/map', params: { area: a.id } })}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 20 },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 28,
    letterSpacing: -0.6,
    color: colors.text,
    marginBottom: space.lg,
  },
});
