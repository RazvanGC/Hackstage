import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { activities, changeActivity, interests } from '../data/activities';
import { useAreas, useEvents, useFood } from '../data/hooks';
import { areaById } from '../data/mock';
import { localTime } from '../data/visitTiming';
import { openNibiru } from '../lib/links';
import { routeToPlace } from './PostCard';
import { useProfile } from '../state/ProfileState';
import { colors, fonts, radius } from '../theme';
import { Button, Label, s } from './ProfileUI';

function ActivityCard({ item, compact = false }) {
  const { profile, save, bookmark, busy } = useProfile();
  const area = areaById(item.areaId);
  const planned = profile.saved.includes(item.id);
  const visited = profile.visited?.includes(item.id);
  return (
    <View style={styles.card}>
      <View>
        <Image source={area.cover} style={StyleSheet.absoluteFill} contentFit="cover" />
        <LinearGradient colors={['#0005', '#111111']} style={styles.banner}>
          <Label style={styles.category}>{interests[item.category]}</Label>
          <Label style={s.heading}>{item.name}</Label>
          <Label style={styles.place}>
            {item.category === 'screen' ? 'Piațeta Nibiru' : area.name}
          </Label>
        </LinearGradient>
      </View>
      <View style={styles.details}>
        {!!item.reason && <Label style={{ color: colors.blue }}>{item.reason}</Label>}
        {!compact && <Label>{item.description}</Label>}
        {item.scheduled && <Label style={s.muted}>În funcție de programul zilei</Label>}
        <View style={[s.row, { flexWrap: 'wrap' }]}>
          {!visited && !planned && (
            // Pe cardul de idee: îl pune în plan și pornește traseul pe hartă. În lista din Cont
            // doar îl pune în plan (acolo îți faci programul, nu pleci încă).
            <Button
              disabled={busy}
              primary
              onPress={() => {
                bookmark(item.id);
                if (compact) routeToPlace(item.areaId);
              }}
            >
              Vreau să merg
            </Button>
          )}
          {!visited && planned && (
            <Button primary onPress={() => routeToPlace(item.areaId)}>
              Du-mă acolo
            </Button>
          )}
          {!visited && planned && (
            <Button disabled={busy} selected onPress={() => bookmark(item.id)}>
              În plan · elimină
            </Button>
          )}
          {(visited || planned) && (
            <Button disabled={busy} onPress={() => save(changeActivity(profile, item.id))}>
              {visited ? 'Pune înapoi în plan' : 'Am fost'}
            </Button>
          )}
          {!compact && <Button onPress={() => openNibiru(item.url)}>Info Nibiru ↗</Button>}
        </View>
      </View>
    </View>
  );
}

const percent = (value) => Math.round(value * 100);

// Idei „de moment”, din ce se întâmplă acum pe hartă: scena unde urmează un concert, locul în
// care se strânge lumea și un restaurant cu coadă scurtă. [{ id, placeId, tag, name, place, reason, cover, eventId }]
function useLiveIdeas() {
  const areas = useAreas();
  const food = useFood();
  const events = useEvents();
  return useMemo(() => {
    const ideas = [];
    const used = new Set();
    const add = (idea) => {
      if (!idea || used.has(idea.placeId)) return;
      used.add(idea.placeId);
      ideas.push(idea);
    };
    const cover = (place) => place.cover ?? areaById(place.id)?.cover;

    // 1. altă scenă: următorul concert din seara asta
    const next = events
      .filter((e) => e.timed && !e.live && !e.ended && e.area)
      .sort((a, b) => a.start - b.start)[0];
    if (next)
      add({
        id: 'live-stage',
        placeId: next.areaId,
        eventId: next.id,
        tag: 'Urmează pe scenă',
        name: next.artist,
        place: next.area.name,
        reason: 'Începe la ' + localTime(next.start) + '.',
        cover: next.poster ?? cover(next.area),
      });

    // 2. unde pare că urmează să se strângă lumea: cea mai mare creștere în următoarele 30 de minute
    const rising = [...areas, ...food]
      .map((place) => ({ place, now: place.crowd?.at?.(-1), soon: place.forecast?.[30] }))
      .filter((r) => Number.isFinite(r.now) && Number.isFinite(r.soon) && r.soon - r.now >= 0.03 && !used.has(r.place.id))
      .sort((a, b) => b.soon - b.now - (a.soon - a.now))[0];
    if (rising)
      add({
        id: 'live-rising',
        placeId: rising.place.id,
        tag: 'Se strânge lumea',
        name: rising.place.name,
        place: 'Prinde loc înainte să se umple',
        reason: 'Acum ' + percent(rising.now) + '% · în 30 min ' + percent(rising.soon) + '%.',
        cover: cover(rising.place),
      });

    // 3. un restaurant bun, cu coadă scurtă (useFood: coada cea mai mică întâi)
    const quick = food.find((f) => Number.isFinite(f.wait) && !used.has(f.id));
    if (quick)
      add({
        id: 'live-food',
        placeId: quick.id,
        tag: 'Mănânci repede',
        name: quick.name,
        place: [quick.kind, 'Promenadă'].filter(Boolean).join(' · '),
        reason: 'Coadă de aproximativ ' + quick.wait + ' min acum.',
        cover: cover(quick),
      });
    return ideas;
  }, [areas, food, events]);
}

function LiveIdeaCard({ idea }) {
  const { profile, bookmark } = useProfile();
  return (
    <View style={styles.card}>
      <View>
        <Image source={idea.cover} style={StyleSheet.absoluteFill} contentFit="cover" />
        <LinearGradient colors={['#0005', '#111111']} style={styles.banner}>
          <Label style={[styles.category, styles.live]}>{idea.tag}</Label>
          <Label style={s.heading} numberOfLines={1}>
            {idea.name}
          </Label>
          <Label style={styles.place} numberOfLines={1}>
            {idea.place}
          </Label>
        </LinearGradient>
      </View>
      <View style={styles.details}>
        <Label style={{ color: colors.blue }}>{idea.reason}</Label>
        <View style={s.row}>
          <Button
            primary
            onPress={() => {
              // concertul intră și în planul tău; apoi traseul pe hartă
              if (idea.eventId && !profile.saved.includes(idea.eventId)) bookmark(idea.eventId);
              routeToPlace(idea.placeId);
            }}
          >
            Vreau să merg
          </Button>
        </View>
      </View>
    </View>
  );
}

export function ActivityIdeas({ home = false }) {
  const {
    stats: { activities: plan },
  } = useProfile();
  const live = useLiveIdeas();
  // amestecate: o activitate, apoi o idee de moment
  const cards = [];
  for (let i = 0; i < Math.max(plan.suggestions.length, live.length); i += 1) {
    if (plan.suggestions[i]) cards.push({ key: plan.suggestions[i].id, item: plan.suggestions[i] });
    if (live[i]) cards.push({ key: live[i].id, idea: live[i] });
  }
  if (!cards.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <Label style={[s.heading, home && { marginHorizontal: 20, marginTop: 24 }]}>
        Idei între concerte
      </Label>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12, paddingHorizontal: home ? 20 : 0 }}
      >
        {cards.map(({ key, item, idea }) => (
          <View key={key} style={{ width: 270 }}>
            {idea ? <LiveIdeaCard idea={idea} /> : <ActivityCard item={item} compact />}
          </View>
        ))}
      </ScrollView>
      <Label style={[s.muted, home && { marginHorizontal: 20 }]}>
        {plan.planned.length
          ? 'În plan: ' + plan.planned.map((item) => item.name).join(' · ')
          : 'Verifică disponibilitatea la Nibiru.'}{' '}
        {home ? 'Vezi Cont → Activități.' : 'Vezi Activități.'}
      </Label>
    </View>
  );
}

export function ActivityList({ savedOnly = false }) {
  const {
    stats: {
      activities: { planned, history, suggestions },
    },
  } = useProfile();
  const [category, setCategory] = useState('');
  const items = category
    ? activities.filter(
        (item) => item.category === category && !planned.includes(item) && !history.includes(item),
      )
    : suggestions;
  return (
    <View style={s.section}>
      {!!planned.length && (
        <>
          <Label style={s.heading}>Planul meu · {planned.length}</Label>
          {planned.map((item) => (
            <ActivityCard item={item} key={item.id} />
          ))}
        </>
      )}
      {!savedOnly && (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            <Button selected={!category} onPress={() => setCategory('')}>
              Sugestii
            </Button>
            {Object.entries(interests).map(([id, name]) => (
              <Button key={id} selected={category === id} onPress={() => setCategory(id)}>
                {name}
              </Button>
            ))}
          </ScrollView>
          <Label style={s.muted}>Verifică programul la Nibiru. Salvarea nu rezervă locuri.</Label>
          {items.map((item) => (
            <ActivityCard item={item} key={item.id} />
          ))}
          {!items.length && <Label style={s.muted}>Explorează și alte categorii.</Label>}
          {!!history.length && (
            <>
              <Label style={s.heading}>Activități încercate · {history.length}</Label>
              {history.map((item) => (
                <ActivityCard item={item} key={item.id} />
              ))}
            </>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  banner: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8, gap: 5 },
  category: {
    alignSelf: 'flex-start',
    backgroundColor: colors.blue,
    color: colors.bg,
    fontFamily: fonts.bold,
    fontSize: 12,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 16,
    marginBottom: 20,
  },
  live: { backgroundColor: colors.pink },
  place: { fontFamily: fonts.semibold, fontSize: 13 },
  details: { gap: 10, paddingHorizontal: 16, paddingBottom: 16 },
});
