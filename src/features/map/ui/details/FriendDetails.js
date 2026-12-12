// Bottom sheet pentru un prieten (spec. §08 și 2.0 §7): zonă, distanță, ultima
// actualizare și pornirea Smart Meet în unul din cele 5 moduri, sau Group Meet.
// Partajarea e voluntară; în prototip pozițiile sunt simulate.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, Crosshair, Flag, Footprints, Handshake, MapPin, Users, X, Zap } from 'lucide-react-native';
import { colors, fonts, radius } from '../../../../theme';
import { zoneById } from '../../data/zones';
import { POIS } from '../../data/pois';
import { LANDMARKS } from '../../data/walkGraph';
import { MEET_MODES } from '../../logic/meet';
import { nodePosition } from '../../logic/routing';
import { dist, formatDistance, formatMinutes, walkMinutes } from '../../logic/geo';
import { DemoTag, KeyValue, PrimaryButton, RoundButton, Row, SectionTitle, Stat } from '../kit';

const MODE_ICONS = { optimal: Zap, halfway: Handshake, toFriend: Footprints, toMe: MapPin, fixed: Flag };

// Puncte fixe recognoscibile: reperele grafului + punctele de întâlnire sugerate.
const FIXED_POINTS = [
  ...Object.entries(LANDMARKS)
    .filter(([id]) => !id.startsWith('gate'))
    .map(([id, label]) => ({ id: `n-${id}`, label, ...nodePosition(id) })),
  ...POIS.filter((p) => p.category === 'meeting').map((p) => ({ id: p.id, label: p.name.replace('Punct de întâlnire — ', ''), x: p.x, y: p.y })),
];

export function FriendHeader({ friend, onClose }) {
  return (
    <View style={styles.header}>
      <View style={[styles.avatar, { backgroundColor: friend.color }]}>
        <Text style={styles.initials}>{friend.initials}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{friend.name}</Text>
        <Text style={styles.meta}>
          {friend.sharing ? (friend.moving ? 'Se deplasează' : 'Staționar') : 'Partajare oprită'}
        </Text>
      </View>
      <RoundButton onPress={onClose} size={36} label="Închide">
        <X size={18} color={colors.text} />
      </RoundButton>
    </View>
  );
}

export function FriendDetails({ friend, snapshot, onCenter, onMeet, onGroupMeet }) {
  const [picking, setPicking] = useState(false);
  if (!friend.sharing) {
    return (
      <Text style={styles.paused}>
        {friend.name.split(' ')[0]} și-a oprit partajarea locației. Poziția nu este afișată și nu se poate porni Smart Meet.
      </Text>
    );
  }
  const d = dist(snapshot.me, friend);
  const zone = zoneById[friend.zoneId];
  const others = snapshot.friends.filter((f) => f.sharing && f.id !== friend.id).length;
  const fixed = [...FIXED_POINTS].sort((a, b) => Math.max(dist(a, snapshot.me), dist(a, friend)) - Math.max(dist(b, snapshot.me), dist(b, friend)));

  return (
    <View>
      <Row style={{ gap: 8 }}>
        <Stat label="Distanță" value={formatDistance(d)} />
        <Stat label="Timp estimat" value={formatMinutes(walkMinutes(d) * 1.2)} sub="pe jos" />
        <Stat label="Actualizat" value={friend.updatedAgo ? `${friend.updatedAgo} min` : 'acum'} sub={zone?.name} />
      </Row>

      <SectionTitle right={<DemoTag />}>Smart Meet</SectionTitle>
      {MEET_MODES.map((m) => {
        const Icon = MODE_ICONS[m.id];
        return (
          <Pressable
            key={m.id}
            onPress={() => (m.id === 'fixed' ? setPicking((v) => !v) : onMeet(friend, m.id))}
            style={({ pressed }) => [styles.mode, m.id === 'optimal' && styles.modeMain, pressed && { opacity: 0.75 }]}
          >
            <View style={[styles.modeIcon, m.id === 'optimal' && { backgroundColor: colors.pink }]}>
              <Icon size={17} color={m.id === 'optimal' ? colors.onAccent : colors.pink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.modeLabel}>{m.label}</Text>
              <Text style={styles.modeHint}>{m.hint}</Text>
            </View>
            <ChevronRight size={18} color={colors.textFaint} />
          </Pressable>
        );
      })}
      {picking && (
        <View style={styles.picker}>
          {fixed.slice(0, 6).map((p) => (
            <Pressable key={p.id} onPress={() => onMeet(friend, 'fixed', p)} style={styles.pick}>
              <Flag size={14} color={colors.blue} />
              <Text style={styles.pickText} numberOfLines={1}>
                {p.label}
              </Text>
              <Text style={styles.pickMeta}>
                {formatDistance(dist(p, snapshot.me))} / {formatDistance(dist(p, friend))}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <Row style={styles.actions}>
        {others > 0 && (
          <PrimaryButton label={`Group Meet (+${others})`} tone="blue" flex icon={<Users size={17} color={colors.onAccent} />} onPress={() => onGroupMeet(friend)} />
        )}
        <PrimaryButton label="Centrează" tone="ghost" icon={<Crosshair size={17} color={colors.text} />} onPress={() => onCenter(friend)} />
      </Row>

      <SectionTitle>Locație</SectionTitle>
      <KeyValue label="Zonă" value={zone ? zone.name : 'Între zone'} />
      <KeyValue label="Ultima actualizare" value={friend.updatedAgo ? `acum ${friend.updatedAgo} min` : 'chiar acum'} />
      <Text style={styles.privacy}>
        Partajarea locației e voluntară, revocabilă și vizibilă doar prietenilor autorizați. Pentru Smart Meet, prietenul
        acceptă invitația; partajarea aferentă întâlnirii încetează la final. În prototip totul e simulat local.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  initials: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.onAccent },
  title: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text },
  meta: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  mode: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 10, borderRadius: radius.md },
  modeMain: { backgroundColor: colors.pinkDim },
  modeIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  modeLabel: { fontFamily: fonts.bold, fontSize: 14.5, color: colors.text },
  modeHint: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, marginTop: 1 },
  picker: { backgroundColor: colors.surfaceRaised, borderRadius: radius.md, padding: 6, marginTop: 4 },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, paddingHorizontal: 8 },
  pickText: { flex: 1, fontFamily: fonts.semibold, fontSize: 13.5, color: colors.text },
  pickMeta: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.textMuted },
  actions: { marginTop: 14, gap: 10 },
  privacy: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.textFaint, marginTop: 14 },
  paused: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted, lineHeight: 21 },
});
