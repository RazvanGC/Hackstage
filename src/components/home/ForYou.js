import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUpRight, Footprints, Navigation } from 'lucide-react-native';
import { interests } from '../../data/activities';
import { useAreas, useEvents, useFood, useRecommendations } from '../../data/hooks';
import { areaById } from '../../data/mock';
import { localTime } from '../../data/visitTiming';
import { currentStep } from '../../journey/journey';
import { mergePicks } from '../../lib/homeFeed';
import { openNibiru } from '../../lib/links';
import { useAppState } from '../../state/AppState';
import { useProfile } from '../../state/ProfileState';
import { colors, fonts, radius, space } from '../../theme';
import { openPlace, routeToPlace } from '../PostCard';
import SectionHeader, { GUTTER } from './SectionHeader';

const CARD = 240;
const SOFT = 'rgba(255,255,255,0.75)';

// What's worth doing right now, from the live data: the concert on stage, the next one,
// suggested activities, the shortest food line, the place that's about to fill up.
// [{ placeId, tag, title, subtitle, cover, walkMin, ticket?, save? }]
function useIdeas() {
  const areas = useAreas();
  const food = useFood();
  const events = useEvents();
  const { stats } = useProfile();
  const suggestions = stats.activities.suggestions;
  return useMemo(() => {
    const ideas = [];
    const upcoming = events.filter((e) => e.timed && !e.ended && e.area).sort((a, b) => a.start - b.start);
    const concert = (e, tag) =>
      e && {
        placeId: e.areaId,
        tag,
        title: e.artist,
        subtitle: e.area.name,
        cover: e.poster ?? e.area.cover,
        walkMin: e.area.walkMin,
        save: e.id,
        // Nibiru sells the tickets: a secondary link out, never the main action.
        ticket: e.price && e.tickets !== 'soldout' ? { label: `Bilet ${e.price} RON`, url: e.url } : null,
      };
    ideas.push(concert(upcoming.find((e) => e.live), 'Live acum'));
    const next = upcoming.find((e) => !e.live);
    ideas.push(next && concert(next, `Urmează · ${localTime(next.start)}`));

    const activity = (item) => {
      const area = item && areaById(item.areaId);
      return (
        area && {
          placeId: item.areaId,
          tag: interests[item.category],
          title: item.name,
          subtitle: area.name,
          cover: area.cover,
          walkMin: area.walkMin,
          save: item.id,
        }
      );
    };
    ideas.push(activity(suggestions[0]));

    const quick = food.find((f) => Number.isFinite(f.wait));
    ideas.push(
      quick && {
        placeId: quick.id,
        tag: `Coadă ${quick.wait} min`,
        title: quick.name,
        subtitle: quick.kind,
        cover: quick.cover,
        walkMin: quick.walkMin,
      }
    );

    // About to fill up: the biggest rise in the next 30 minutes. Only the hint, the numbers live in Zone.
    const rising = areas
      .map((place) => ({ place, rise: (place.forecast?.[30] ?? NaN) - (place.crowd?.at?.(-1) ?? NaN) }))
      .filter((r) => Number.isFinite(r.rise) && r.rise >= 0.05)
      .sort((a, b) => b.rise - a.rise)[0]?.place;
    ideas.push(
      rising && {
        placeId: rising.id,
        tag: 'Se umple curând',
        title: rising.name,
        subtitle: rising.nowPlaying,
        cover: rising.cover,
        walkMin: rising.walkMin,
      }
    );
    ideas.push(activity(suggestions[1]));
    return ideas.filter(Boolean);
  }, [areas, food, events, suggestions]);
}

// ML pick → card. The match % shows only when it's convincing; otherwise (or without interests)
// the tag says what kind of place it is.
const STRONG_MATCH = 0.6;
const fromRec = (rec) => {
  const { area, compatibility } = rec;
  const strong = compatibility != null && compatibility >= STRONG_MATCH;
  return {
    placeId: rec.areaId,
    tag: strong ? `${Math.round(compatibility * 100)}% potrivire` : area.vibe ?? area.kind,
    personal: strong,
    title: area.name,
    subtitle: area.nowPlaying ?? [area.kind, Number.isFinite(area.wait) && `coadă ${area.wait} min`].filter(Boolean).join(' · '),
    cover: area.cover,
    walkMin: area.walkMin,
  };
};

// „Pentru tine” on Home: a short row of things to do, personal picks mixed with what's
// happening now. Tap = see the place (its story, or the map); „Du-mă” = route there.
export default function ForYou() {
  const recommendations = useRecommendations();
  const ideas = useIdeas();
  const { journey } = useAppState();
  const { profile, bookmark } = useProfile();
  const nextStep = currentStep(journey)?.venueId;
  const cards = useMemo(
    () =>
      mergePicks(
        recommendations.filter((r) => r.area).map((r) => ({ ...fromRec(r), id: r.areaId })),
        ideas,
        { skip: nextStep ? [nextStep] : [] }
      ),
    [recommendations, ideas, nextStep]
  );
  const unset = !profile.genres?.length && !profile.interests?.length;
  if (!cards.length) return null;

  const go = (card) => {
    if (card.save && !profile.saved.includes(card.save)) bookmark(card.save);
    routeToPlace(card.placeId);
  };

  return (
    <View>
      <SectionHeader
        title="Pentru tine"
        action={unset ? 'Personalizează' : undefined}
        onAction={() => router.push('/account')}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={CARD + space.md}
        contentContainerStyle={styles.row}
      >
        {cards.map((card) => (
          <PickCard key={card.placeId} card={card} onGo={() => go(card)} />
        ))}
      </ScrollView>
    </View>
  );
}

function PickCard({ card, onGo }) {
  const { placeId, tag, personal, title, subtitle, cover, walkMin, ticket } = card;
  const open = () =>
    areaById(placeId) ? router.push({ pathname: '/stage/[id]', params: { id: placeId } }) : openPlace(placeId);
  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
      accessibilityRole="button"
      accessibilityLabel={[tag, title, subtitle].filter(Boolean).join(', ')}
    >
      <Image source={cover} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
      <LinearGradient
        colors={['rgba(0,0,0,0.4)', 'transparent', 'rgba(0,0,0,0.92)']}
        locations={[0, 0.3, 0.78]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.top}>
        {!!tag && (
          <View style={[styles.tag, personal && styles.tagPersonal]}>
            <Text style={[styles.tagText, personal && { color: colors.onAccent }]} numberOfLines={1}>
              {tag}
            </Text>
          </View>
        )}
        {Number.isFinite(walkMin) && (
          <View style={styles.walk}>
            <Footprints size={12} color={colors.text} />
            <Text style={styles.walkText}>{walkMin} min</Text>
          </View>
        )}
      </View>

      <View>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
        <View style={styles.actions}>
          <Pressable
            onPress={onGo}
            hitSlop={6}
            style={({ pressed }) => [styles.go, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
            accessibilityLabel={`Du-mă la ${title}`}
          >
            <Navigation size={14} color={colors.onAccent} strokeWidth={2.6} />
            <Text style={styles.goText}>Du-mă</Text>
          </Pressable>
          {!!ticket && (
            <Pressable
              onPress={() => openNibiru(ticket.url)}
              hitSlop={8}
              style={({ pressed }) => [styles.ticket, pressed && { opacity: 0.6 }]}
              accessibilityRole="link"
              accessibilityLabel={`${ticket.label}, pe nibiru.net`}
            >
              <Text style={styles.ticketText}>{ticket.label}</Text>
              <ArrowUpRight size={14} color={SOFT} />
            </Pressable>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: GUTTER, gap: space.md },
  card: {
    width: CARD,
    height: 288,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceRaised,
    justifyContent: 'space-between',
    padding: space.lg,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  tag: {
    flexShrink: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  tagPersonal: { backgroundColor: colors.pink },
  tagText: { fontFamily: fonts.bold, fontSize: 12, color: colors.text },
  walk: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  walkText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  title: { fontFamily: fonts.extrabold, fontSize: 21, letterSpacing: -0.4, color: colors.text },
  subtitle: { fontFamily: fonts.semibold, fontSize: 13, color: SOFT, marginTop: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md },
  go: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.pink,
  },
  goText: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.onAccent },
  ticket: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  ticketText: { fontFamily: fonts.semibold, fontSize: 13, color: SOFT },
});
