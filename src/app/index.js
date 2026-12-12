import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Search } from 'lucide-react-native';
import PostCard from '../components/PostCard';
import StageCard from '../components/StageCard';
import BottomNav from '../components/BottomNav';
import { FESTIVAL, POSTS, STAGES } from '../data/mock';
import { getDemoCrowd, getDemoRecommendations } from '../services/demoApi';
import { colors, fonts, radius, space } from '../theme';

const GUTTER = 20;
const GENRES = [
  { id: 'rock', label: 'Rock' },
  { id: 'pop', label: 'Pop' },
  { id: 'electronic', label: 'Electronic' },
  { id: 'house', label: 'House' },
  { id: 'techno', label: 'Techno' },
  { id: 'world', label: 'World' },
];
const ACTIVITIES = [
  { id: 'concert', label: 'Concert' },
  { id: 'dj set', label: 'DJ set' },
  { id: 'dance', label: 'Dans' },
  { id: 'silent disco', label: 'Silent disco' },
  { id: 'live performance', label: 'Spectacol live' },
];
const SCENARIOS = [
  { id: 'balanced', label: 'Mixt' },
  { id: 'quiet', label: 'Lejer' },
  { id: 'crowded', label: 'Aglomerat' },
];

function toggleChoice(setChoices, value) {
  setChoices((choices) =>
    choices.includes(value) ? choices.filter((choice) => choice !== value) : [...choices, value]
  );
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState('all');
  const [genres, setGenres] = useState([]);
  const [activities, setActivities] = useState([]);
  const [scenario, setScenario] = useState('balanced');
  const [occupancyView, setOccupancyView] = useState('current');
  const [avoidCrowded, setAvoidCrowded] = useState(false);
  const [crowd, setCrowd] = useState({ scenario: null, loading: true, data: null, error: null });
  const [recommendations, setRecommendations] = useState({ key: null, loading: true, data: null, error: null });
  const [crowdRetry, setCrowdRetry] = useState(0);
  const [recommendationRetry, setRecommendationRetry] = useState(0);
  const profile = useMemo(
    () => ({ genres, activities, scenario, avoid_crowded: avoidCrowded }),
    [genres, activities, scenario, avoidCrowded]
  );
  const profileKey = JSON.stringify(profile);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setCrowd({ scenario, loading: true, data: null, error: null });
    getDemoCrowd(scenario, controller.signal)
      .then((items) => {
        const byStage = Object.fromEntries(items.map((item) => [item.stage_id, item]));
        if (STAGES.some((stage) => !byStage[stage.id])) {
          throw new Error('API-ul demo nu a trimis date pentru toate scenele.');
        }
        if (active) setCrowd({ scenario, loading: false, data: byStage, error: null });
      })
      .catch((error) => {
        if (active) setCrowd({ scenario, loading: false, data: null, error: error.message });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [scenario, crowdRetry]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setRecommendations({ key: profileKey, loading: true, data: null, error: null });
    getDemoRecommendations(profile, controller.signal)
      .then((items) => {
        if (items.some((item) => !STAGES.some((stage) => stage.id === item.stage_id))) {
          throw new Error('API-ul demo a recomandat o scenă necunoscută.');
        }
        if (active) setRecommendations({ key: profileKey, loading: false, data: items, error: null });
      })
      .catch((error) => {
        if (active) setRecommendations({ key: profileKey, loading: false, data: null, error: error.message });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [profile, profileKey, recommendationRetry]);

  const currentCrowd = crowd.scenario === scenario ? crowd : { loading: true, data: null, error: null };
  const currentRecommendations = recommendations.key === profileKey
    ? recommendations
    : { loading: true, data: null, error: null };

  const posts = useMemo(
    () => (filter === 'all' ? POSTS : POSTS.filter((p) => p.stageId === filter)),
    [filter]
  );

  const header = (
    <View>
      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.brand}>
          <Text style={styles.logo}>NIBIRU</Text>
          <View style={styles.brandTag}>
            <Text style={styles.brandTagText}>Heatmap</Text>
          </View>
        </View>
        <View style={styles.topActions}>
          <Pressable style={styles.iconBtn}>
            <Search size={20} color={colors.text} />
          </Pressable>
          <Pressable style={styles.iconBtn}>
            <Bell size={20} color={colors.text} />
            <View style={styles.badge} />
          </Pressable>
        </View>
      </View>

      {/* Title */}
      <View style={styles.hero}>
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.livePillText}>Demo · {FESTIVAL}</Text>
        </View>
        <Text style={styles.title}>Ce se întâmplă{'\n'}acum pe scene</Text>
        <Text style={styles.subtitle}>
          Clipuri și poze de la oamenii din festival, cu locul exact de unde au fost postate.
        </Text>
      </View>

      {/* Stages */}
      <Text style={styles.sectionTitle}>Aglomerație · simulare</Text>
      <Text style={styles.controlLabel}>Condiții simulate</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
        {SCENARIOS.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected: scenario === item.id }}
            onPress={() => setScenario(item.id)}
            style={[styles.controlChip, scenario === item.id && styles.chipActive]}
          >
            <Text style={[styles.chipText, scenario === item.id && styles.chipTextActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Text style={styles.controlLabel}>Afișare ocupare</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
        {[{ id: 'current', label: 'Acum' }, { id: 'forecast', label: 'Peste 15 min' }].map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected: occupancyView === item.id }}
            onPress={() => setOccupancyView(item.id)}
            style={[styles.controlChip, occupancyView === item.id && styles.chipActive]}
          >
            <Text style={[styles.chipText, occupancyView === item.id && styles.chipTextActive]}>{item.label}</Text>
          </Pressable>
        ))}
        <Pressable disabled accessibilityRole="button" accessibilityState={{ disabled: true }} style={styles.disabledChip}>
          <Text style={styles.chipText}>Peste 30 min · indisponibil</Text>
        </Pressable>
      </ScrollView>
      <Text style={styles.apiStatus}>
        Verde: sub 50% · galben: 50% până sub 75% · roșu: de la 75%. Praguri vizuale, nu de siguranță.
      </Text>
      {currentCrowd.loading && <Text style={styles.apiStatus}>Se încarcă predicțiile demo...</Text>}
      {currentCrowd.error && (
        <View style={styles.apiMessage}>
          <Text style={styles.apiStatusInline}>{currentCrowd.error} Se afișează datele locale simulate.</Text>
          <Pressable onPress={() => setCrowdRetry((value) => value + 1)} accessibilityRole="button">
            <Text style={styles.retry}>Reîncearcă</Text>
          </Pressable>
        </View>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.hScroll}
      >
        {STAGES.map((s, i) => {
          const prediction = currentCrowd.data && currentCrowd.data[s.id];
          const stage = prediction
            ? { ...s, crowd: prediction.current_people / prediction.capacity }
            : s;
          return (
            <StageCard
              key={s.id}
              stage={stage}
              prediction={prediction}
              view={occupancyView}
              tone={i % 2 === 0 ? 'pink' : 'blue'}
              onPress={() => setFilter(s.id)}
            />
          );
        })}
      </ScrollView>

      <View style={styles.recommendationHead}>
        <Text style={styles.sectionTitleInline}>Recomandate pentru tine · simulare</Text>
        <Text style={styles.recommendationHint}>
          Alege genuri și activități. Preferințele sunt doar pentru această sesiune.
        </Text>
      </View>
      <Text style={styles.controlLabel}>Profiluri de test</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
        <Pressable
          accessibilityRole="button"
          onPress={() => { setGenres(['electronic']); setActivities(['dj set']); }}
          style={styles.controlChip}
        >
          <Text style={styles.chipText}>Electronic + DJ</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => { setGenres(['rock']); setActivities(['concert']); }}
          style={styles.controlChip}
        >
          <Text style={styles.chipText}>Rock + concert</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => { setGenres([]); setActivities([]); }}
          style={styles.controlChip}
        >
          <Text style={styles.chipText}>Resetează</Text>
        </Pressable>
      </ScrollView>
      <Text style={styles.controlLabel}>Genuri muzicale</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
        {GENRES.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected: genres.includes(item.id) }}
            onPress={() => toggleChoice(setGenres, item.id)}
            style={[styles.controlChip, genres.includes(item.id) && styles.chipActive]}
          >
            <Text style={[styles.chipText, genres.includes(item.id) && styles.chipTextActive]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <Text style={styles.controlLabel}>Activități</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScroll}>
        {ACTIVITIES.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected: activities.includes(item.id) }}
            onPress={() => toggleChoice(setActivities, item.id)}
            style={[styles.controlChip, activities.includes(item.id) && styles.chipActive]}
          >
            <Text style={[styles.chipText, activities.includes(item.id) && styles.chipTextActive]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: avoidCrowded }}
        onPress={() => setAvoidCrowded((value) => !value)}
        style={styles.avoidToggle}
      >
        <Text style={styles.toggleText}>Evită zonele aglomerate</Text>
        <Text style={styles.toggleValue}>{avoidCrowded ? 'Activat' : 'Dezactivat'}</Text>
      </Pressable>
      <Text style={styles.apiStatus}>
        {avoidCrowded
          ? 'Clasare după preferințe și spațiul estimat peste 15 minute.'
          : 'Clasare după preferințe; fără preferințe se folosește popularitatea demo.'}
        {' '}Scorurile nu sunt probabilități.
      </Text>
      {currentRecommendations.loading && <Text style={styles.apiStatus}>Se încarcă recomandările demo...</Text>}
      {currentRecommendations.error && (
        <View style={styles.apiMessage}>
          <Text style={styles.apiStatusInline}>{currentRecommendations.error}</Text>
          <Pressable onPress={() => setRecommendationRetry((value) => value + 1)} accessibilityRole="button">
            <Text style={styles.retry}>Reîncearcă</Text>
          </Pressable>
        </View>
      )}
      {currentRecommendations.data && (
        <View style={styles.recommendationList}>
          {currentRecommendations.data.length === 0 && (
            <Text style={styles.apiStatusInline}>Nu există recomandări pentru această selecție.</Text>
          )}
          {avoidCrowded && currentRecommendations.data.some((item) => item.score_basis === 'popularity') && (
            <Text style={styles.apiStatusInline}>
              Fără preferințe aplicabile, clasarea folosește doar spațiul estimat.
            </Text>
          )}
          {currentRecommendations.data.map((item) => {
            const stage = STAGES.find((candidate) => candidate.id === item.stage_id);
            return (
              <Pressable
                key={item.stage_id}
                accessibilityRole="button"
                onPress={() => setFilter(item.stage_id)}
                style={styles.recommendation}
              >
                <View style={styles.recommendationDetails}>
                  <Text style={styles.recommendationName}>{stage.name}</Text>
                  <Text style={styles.recommendationScore}>
                    {avoidCrowded ? 'Scor combinat' : item.score_basis === 'popularity' ? 'Popularitate demo' : 'Similaritate'}: {item.score.toFixed(2)}
                  </Text>
                </View>
                <Text style={styles.recommendationAction}>Vezi postările →</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Filters */}
      <View style={styles.feedHead}>
        <Text style={styles.sectionTitleInline}>Postări recente</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.hScroll, { gap: space.sm }]}
      >
        {[{ id: 'all', name: 'Toate' }, ...STAGES].map((s) => {
          const active = filter === s.id;
          return (
            <Pressable
              key={s.id}
              onPress={() => setFilter(s.id)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{s.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: GUTTER }}>
            <PostCard post={item} />
          </View>
        )}
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View style={{ height: space.xl }} />}
        ListEmptyComponent={
          <Text style={styles.empty}>Încă nu sunt postări de la scena asta.</Text>
        }
        contentContainerStyle={{ paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
      />
      <BottomNav active="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GUTTER,
    paddingVertical: space.sm,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  logo: { fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: 1.5, color: colors.text },
  brandTag: {
    backgroundColor: colors.pinkDim,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  brandTagText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.pink },
  topActions: { flexDirection: 'row', gap: space.sm },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.pink,
  },

  hero: { paddingHorizontal: GUTTER, paddingTop: space.xxl, paddingBottom: space.xxl },
  livePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.pink },
  livePillText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.8,
    color: colors.text,
    marginTop: space.lg,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 23,
    color: colors.textMuted,
    marginTop: space.md,
    maxWidth: 330,
  },

  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
    color: colors.text,
    paddingHorizontal: GUTTER,
    marginBottom: space.md,
  },
  hScroll: { paddingHorizontal: GUTTER, gap: space.md },
  controlLabel: {
    fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted,
    paddingHorizontal: GUTTER, marginBottom: space.sm,
  },
  controlChip: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill,
    paddingHorizontal: 16, paddingVertical: 9, marginBottom: space.md,
  },
  disabledChip: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill,
    paddingHorizontal: 16, paddingVertical: 9, marginBottom: space.md, opacity: 0.5,
  },
  apiStatus: {
    fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted,
    paddingHorizontal: GUTTER, marginBottom: space.md,
  },
  apiMessage: { paddingHorizontal: GUTTER, marginBottom: space.md, gap: space.xs },
  apiStatusInline: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  retry: { fontFamily: fonts.semibold, fontSize: 13, color: colors.pink },
  recommendationHead: { paddingHorizontal: GUTTER, marginTop: space.xxl, marginBottom: space.md },
  recommendationHint: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, marginTop: space.xs },
  recommendationList: { paddingHorizontal: GUTTER, gap: space.sm },
  avoidToggle: {
    marginHorizontal: GUTTER, marginBottom: space.sm, padding: space.md,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  toggleText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  toggleValue: { fontFamily: fonts.semibold, fontSize: 13, color: colors.pink },
  recommendation: {
    backgroundColor: colors.surface, borderRadius: radius.sm, borderWidth: 1,
    borderColor: colors.border, padding: space.md,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  recommendationName: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  recommendationDetails: { flex: 1, gap: space.xs },
  recommendationScore: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  recommendationAction: { fontFamily: fonts.medium, fontSize: 12, color: colors.pink },
  feedHead: { paddingHorizontal: GUTTER, marginTop: space.xxl + space.sm, marginBottom: space.md },
  sectionTitleInline: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },

  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginBottom: space.xl,
  },
  chipActive: { backgroundColor: colors.pink, borderColor: colors.pink },
  chipText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
  chipTextActive: { color: colors.onAccent },

  empty: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.textFaint,
    textAlign: 'center',
    paddingTop: space.xl,
  },
});
