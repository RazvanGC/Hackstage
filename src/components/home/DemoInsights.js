import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import StageCard from '../StageCard';
import { useFood } from '../../data/hooks';
import { modelLocations } from '../../ml/localData';
import { recommend } from '../../ml/recommendations';
import { useAppState } from '../../state/AppState';
import { colors, fonts, radius, space } from '../../theme';

const genresList = ['rock', 'pop', 'electronic', 'house', 'techno', 'world'];
const activitiesList = ['concert', 'dj set', 'dance', 'silent disco', 'live performance', 'food'];

function Choices({ choices, selected, onSelect }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontal}>
      {choices.map(({ id, label }) => (
        <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: selected.includes(id) }}
          onPress={() => onSelect(id)} style={[styles.chip, selected.includes(id) && styles.active]}>
          <Text style={[styles.chipText, selected.includes(id) && styles.activeText]}>{label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export default function DemoInsights({ areas, onSelectArea, onSelectFood }) {
  const { forecasts, histories, scenario, setScenario, genres, setGenres, activities, setActivities,
    avoidCrowded, setAvoidCrowded, horizon, setHorizon } = useAppState();
  const food = useFood();
  const [view, setView] = useState('current');
  const locations = useMemo(() => [...areas, ...food], [areas, food]);
  const recommendations = useMemo(() => recommend(modelLocations, { genres, activities }, forecasts, {
    avoidCrowded, horizon,
  }), [genres, activities, forecasts, avoidCrowded, horizon]);
  const toggle = (setter) => (value) => setter((current) =>
    current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  const open = (id) => food.some((item) => item.id === id) ? onSelectFood(id) : onSelectArea(id);

  return (
    <View style={styles.section}>
      <Text style={styles.title}>Aglomerație ML · date simulate</Text>
      <Text style={styles.label}>Condiții simulate</Text>
      <Choices choices={[{ id: 'quiet', label: 'Lejer' }, { id: 'balanced', label: 'Mixt' }, { id: 'crowded', label: 'Aglomerat' }]}
        selected={[scenario]} onSelect={setScenario} />
      <Text style={styles.label}>Afișare ocupare</Text>
      <Choices choices={[{ id: 'current', label: 'Acum' }, { id: '30', label: 'Peste 30 min' }, { id: '60', label: 'Peste 60 min' }]}
        selected={[view]} onSelect={(value) => { setView(value); if (value !== 'current') setHorizon(Number(value)); }} />
      <Text style={styles.note}>Capacități estimate. Verde sub 50% · galben sub 75% · roșu de la 75%. Nu sunt praguri de siguranță.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontal}>
        {locations.map((area, index) => {
          const result = forecasts[area.id];
          const last = histories[area.id][histories[area.id].length - 1];
          const value = view === 'current' ? result.crowd[result.crowd.length - 1] : result.forecast[view];
          const level = value < 0.5 ? 'low' : value < 0.75 ? 'medium' : 'high';
          return <StageCard key={area.id} stage={{ ...area, live: area.nowPlaying || area.kind, crowd: value }}
            prediction={{ occupancy: value, people: Math.round(value * last.capacity), capacity: last.capacity, level,
              currentPeople: last.people, forecast30: Math.round(result.forecast[30] * last.capacity),
              forecast60: Math.round(result.forecast[60] * last.capacity) }}
            view={view} tone={index % 2 ? 'blue' : 'pink'} onPress={() => open(area.id)} />;
        })}
      </ScrollView>
      <Text style={styles.title}>Recomandate pentru tine · simulare ML</Text>
      <Text style={styles.note}>Preferințele se păstrează doar în sesiunea curentă. Scorurile nu sunt probabilități.</Text>
      <Text style={styles.label}>Profiluri de test</Text>
      <Choices choices={[{ id: 'electronic', label: 'Electronic + DJ' }, { id: 'concert', label: 'Pop + concert' }, { id: 'reset', label: 'Resetează' }]}
        selected={[]} onSelect={(id) => {
          setGenres(id === 'electronic' ? ['electronic'] : id === 'concert' ? ['pop'] : []);
          setActivities(id === 'electronic' ? ['dj set'] : id === 'concert' ? ['concert'] : []);
        }} />
      <Text style={styles.label}>Genuri muzicale</Text>
      <Choices choices={genresList.map((id) => ({ id, label: id }))} selected={genres} onSelect={toggle(setGenres)} />
      <Text style={styles.label}>Activități</Text>
      <Choices choices={activitiesList.map((id) => ({ id, label: id }))} selected={activities} onSelect={toggle(setActivities)} />
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: avoidCrowded }}
        onPress={() => setAvoidCrowded((value) => !value)} style={styles.row}>
        <Text style={styles.name}>Evită zonele aglomerate</Text>
        <Text style={styles.action}>{avoidCrowded ? 'Activat' : 'Dezactivat'}</Text>
      </Pressable>
      <Text style={styles.note}>Clasarea cu evitare folosește prognoza peste {horizon} minute. Statutul organizatorilor nu este disponibil.</Text>
      {recommendations.map((item) => {
        const area = locations.find((location) => location.id === item.id);
        return <Pressable key={item.id} accessibilityRole="button" onPress={() => open(item.id)} style={styles.row}>
          <View><Text style={styles.name}>{area.name}</Text>
            <Text style={styles.noteInline}>{avoidCrowded ? 'Scor combinat' : item.score_basis === 'popularity' ? 'Popularitate demo' : 'Similaritate'}: {item.score.toFixed(2)}</Text></View>
          <Text style={styles.action}>Vezi →</Text>
        </Pressable>;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.xxl },
  title: { fontFamily: fonts.bold, fontSize: 19, color: colors.text, paddingHorizontal: 20, marginVertical: space.md },
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted, paddingHorizontal: 20, marginBottom: space.sm },
  horizontal: { paddingHorizontal: 20, gap: space.md },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 9, marginBottom: space.md },
  active: { backgroundColor: colors.pink, borderColor: colors.pink },
  chipText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
  activeText: { color: colors.onAccent },
  note: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, paddingHorizontal: 20, marginBottom: space.md },
  noteInline: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  row: { marginHorizontal: 20, marginBottom: space.sm, padding: space.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  action: { fontFamily: fonts.medium, fontSize: 12, color: colors.pink },
});
