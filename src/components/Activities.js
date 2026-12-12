import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { activities, changeActivity, interests } from '../data/activities';
import { areaById } from '../data/mock';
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
  place: { fontFamily: fonts.semibold, fontSize: 13 },
  details: { gap: 10, paddingHorizontal: 16, paddingBottom: 16 },
});
