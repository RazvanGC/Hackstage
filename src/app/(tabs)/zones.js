<<<<<<< Updated upstream
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DemoInsights from '../../components/home/DemoInsights';
import ForecastList from '../../components/home/ForecastList';
import { useAreas } from '../../data/hooks';
import { areaById } from '../../data/mock';
import { colors, fonts, space } from '../../theme';

// The Python demo API (backend/, Adriana) still uses the first draft's four
// stage ids. Until its data moves to the real venues, map each one to a venue.
const DEMO_STAGES = { main: 'promenada', beach: 'arena', promenada: 'beraria', planet: 'planete' };
const openStory = (id) => router.push({ pathname: '/stage/[id]', params: { id } });

// Crowd now vs. ML forecast for every area, busiest-soon first,
// then the ML demo (crowd prediction + recommendations from backend/).
export default function ZonesScreen() {
  const insets = useSafeAreaInsets();
  const areas = useAreas();
  const sorted = useMemo(() => [...areas].sort((a, b) => b.forecast[30] - a.forecast[30]), [areas]);
  const demoAreas = useMemo(
    () => Object.entries(DEMO_STAGES).map(([demoId, venueId]) => ({ ...areaById(venueId), id: demoId })),
    []
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 120 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.gutter}>
        <Text style={styles.title}>Zone</Text>
        <ForecastList areas={sorted} onPressArea={(a) => openStory(a.id)} />
      </View>
      <DemoInsights areas={demoAreas} onSelectArea={(demoId) => openStory(DEMO_STAGES[demoId])} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  gutter: { paddingHorizontal: 20 },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 28,
    letterSpacing: -0.6,
    color: colors.text,
    marginBottom: space.lg,
  },
});
=======
import Placeholder from '../../components/Placeholder';

export default function ZonesScreen() {
  return (
    <Placeholder
      title="Zone & prognoză"
      owner="neatribuit"
      items={[
        'Lista tuturor zonelor, ca timpii de așteptare de la Disneyland',
        'Aglomerare acum, în 30 min și în 1h (modelul ML)',
        'Filtre după gen muzical și vibe; sortare după potrivirea pentru tine',
      ]}
    />
  );
}
>>>>>>> Stashed changes
