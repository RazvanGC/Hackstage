import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Navigation, Star, ThumbsDown, ThumbsUp, Trophy } from 'lucide-react-native';
import { placeById } from '../../data/mock';
import { ratingText } from '../../lib/itineraries';
import { useItineraries, usePlaceRatings, voteItinerary } from '../../state/itineraryVotes';
import { colors, fonts, radius, space } from '../../theme';
import { routeToPlace } from '../PostCard';
import SectionHeader, { GUTTER } from './SectionHeader';

const CARD = 304;

// Itinerarii făcute de alți vizitatori: te uiți peste ele și le dai like sau dislike.
// Cele mai apreciate stau primele, iar votul tău urcă (sau coboară) ratingul fiecărui loc
// din itinerar — restaurant, scenă sau atracție. Apasă o oprire ca să pornești traseul spre ea.
export default function Itineraries() {
  const itineraries = useItineraries();
  const ratings = usePlaceRatings();
  return (
    <View>
      <SectionHeader title="Itinerarii de la alți vizitatori" />
      <Text style={styles.intro}>
        Votează-le: cele mai apreciate urcă primele, iar locurile din ele câștigă rating.
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        decelerationRate="fast"
        snapToInterval={CARD + space.md}
      >
        {itineraries.map((itinerary, index) => (
          <ItineraryCard key={itinerary.id} itinerary={itinerary} rank={index + 1} ratings={ratings} />
        ))}
      </ScrollView>
    </View>
  );
}

function ItineraryCard({ itinerary, rank, ratings }) {
  const { id, author, title, note, stops, likes, dislikes, vote } = itinerary;
  const first = stops[0];
  return (
    <View style={styles.card}>
      <View style={[styles.rank, rank === 1 && styles.rankTop]}>
        {rank === 1 && <Trophy size={12} color={colors.onAccent} strokeWidth={2.5} />}
        <Text style={[styles.rankText, rank === 1 && { color: colors.onAccent }]}>
          {rank === 1 ? 'Cel mai apreciat' : `Locul ${rank}`}
        </Text>
      </View>
      <View style={styles.head}>
        <Image source={author.avatar} style={styles.avatar} contentFit="cover" />
        <View style={{ flex: 1 }}>
          <Text style={styles.author} numberOfLines={1}>
            {author.name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {stops.length} opriri · {first.at}–{stops.at(-1).at}
          </Text>
        </View>
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {title}
      </Text>
      <Text style={styles.note} numberOfLines={2}>
        „{note}”
      </Text>

      <View style={styles.stops}>
        {stops.map((stop, index) => {
          const place = placeById(stop.placeId);
          const rating = ratings[stop.placeId];
          return (
            <Pressable
              key={`${stop.placeId}-${stop.at}`}
              onPress={() => routeToPlace(stop.placeId)}
              style={({ pressed }) => [styles.stop, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={`${stop.at}, ${place?.name}, rating ${rating ? ratingText(rating.rating) : 'necunoscut'}. Arată traseul.`}
            >
              <View style={styles.rail}>
                <View style={styles.dot} />
                {index < stops.length - 1 && <View style={styles.line} />}
              </View>
              <Text style={styles.time}>{stop.at}</Text>
              <View style={{ flex: 1 }}>
                <View style={styles.placeRow}>
                  <Text style={styles.place} numberOfLines={1}>
                    {place?.name ?? stop.placeId}
                  </Text>
                  {rating && (
                    <View style={[styles.rating, rating.change > 0 && styles.ratingUp, rating.change < 0 && styles.ratingDown]}>
                      <Star size={11} color={rating.change ? colors.onAccent : colors.pink} fill={rating.change ? colors.onAccent : colors.pink} />
                      <Text style={[styles.ratingText, !!rating.change && { color: colors.onAccent }]}>
                        {ratingText(rating.rating)}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={styles.what} numberOfLines={1}>
                  {stop.what}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.foot}>
        <Vote
          Icon={ThumbsUp}
          count={likes}
          on={vote === 1}
          tone={colors.pink}
          label={`Îmi place, ${likes} voturi`}
          onPress={() => voteItinerary(id, 1)}
        />
        <Vote
          Icon={ThumbsDown}
          count={dislikes}
          on={vote === -1}
          tone={colors.blue}
          label={`Nu îmi place, ${dislikes} voturi`}
          onPress={() => voteItinerary(id, -1)}
        />
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => routeToPlace(first.placeId)}
          style={({ pressed }) => [styles.start, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={`Pornește itinerarul de la ${placeById(first.placeId)?.name}`}
        >
          <Navigation size={14} color={colors.onAccent} strokeWidth={2.5} />
          <Text style={styles.startText}>Pornește</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Vote({ Icon, count, on, tone, label, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.vote, on && { backgroundColor: tone, borderColor: tone }, pressed && { opacity: 0.7 }]}
    >
      <Icon size={15} color={on ? colors.onAccent : colors.text} strokeWidth={2.2} />
      <Text style={[styles.voteText, on && { color: colors.onAccent }]}>{count}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  intro: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
    paddingHorizontal: GUTTER,
    marginTop: -space.xs,
    marginBottom: space.md,
  },
  row: { paddingHorizontal: GUTTER, gap: space.md },
  card: {
    width: CARD,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceRaised },
  author: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  meta: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted, marginTop: 1 },
  rank: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: space.md,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: colors.surfaceRaised,
  },
  rankTop: { backgroundColor: colors.pink },
  rankText: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.textMuted },
  title: { fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 22, letterSpacing: -0.2, color: colors.text, marginTop: space.md },
  note: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted, marginTop: 4 },

  stops: { flex: 1, marginTop: space.md }, // the votes stay at the bottom of every card
  stop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, minHeight: 46 },
  rail: { width: 10, alignItems: 'center', alignSelf: 'stretch', paddingTop: 5 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.pink },
  line: { flex: 1, width: 2, marginTop: 3, backgroundColor: colors.border },
  time: { width: 42, fontFamily: fonts.bold, fontSize: 13, color: colors.blue, fontVariant: ['tabular-nums'] },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  place: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
    backgroundColor: colors.pinkDim,
  },
  ratingUp: { backgroundColor: colors.pink },
  ratingDown: { backgroundColor: colors.blue },
  ratingText: { fontFamily: fonts.bold, fontSize: 12, color: colors.pink, fontVariant: ['tabular-nums'] },
  what: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted, marginTop: 1, marginBottom: 8 },

  foot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.sm },
  vote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
  },
  voteText: { fontFamily: fonts.bold, fontSize: 13, color: colors.text, fontVariant: ['tabular-nums'] },
  start: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    backgroundColor: colors.pink,
  },
  startText: { fontFamily: fonts.bold, fontSize: 13, color: colors.onAccent },
});
