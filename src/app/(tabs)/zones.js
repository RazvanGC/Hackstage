import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VisitAdvice } from '../../components/VisitAdvice';
import { useProfile } from '../../state/ProfileState';
import DemoInsights from '../../components/home/DemoInsights';
import ForecastList from '../../components/home/ForecastList';
import { useForecastAreas } from '../../data/hooks';
import { isSupabaseConfigured } from '../../lib/supabase';
import { openPlace } from '../../components/PostCard';
import { colors, fonts, space } from '../../theme';

const openStory = (id) => router.push({ pathname: '/stage/[id]', params: { id } });

// Crowd now vs. local ML forecast, followed by demo controls and recommendations.
export default function ZonesScreen() {
  const insets = useSafeAreaInsets();
  const areas = useForecastAreas();
  const {advice,active}=useProfile();
  const sorted = useMemo(() => [...areas].sort((a, b) => b.forecast[30] - a.forecast[30]), [areas]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 120 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.gutter}>
        <Text style={styles.title}>Zone</Text>
        {active && <VisitAdvice advice={advice} />}
        {!isSupabaseConfigured && <Text style={styles.simulated}>Observații și prognoze simulate</Text>}
        {sorted.length ? <ForecastList areas={sorted} onPressArea={(a) => openStory(a.id)} /> :
          <Text style={{color:colors.textMuted,marginVertical:16}}>Nu există măsurători recente suficiente pentru prognoză.</Text>}
      </View>
      <DemoInsights areas={areas} onSelectArea={openStory} onSelectFood={openPlace} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  gutter: { paddingHorizontal: 20 },
  simulated: { fontFamily: fonts.regular, color: colors.textMuted, marginBottom: space.md },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 28,
    letterSpacing: -0.6,
    color: colors.text,
    marginBottom: space.lg,
  },
});
