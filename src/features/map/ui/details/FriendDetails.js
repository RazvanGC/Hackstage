// Bottom sheet pentru un prieten (spec. §08): zonă, distanță, timp estimat,
// ultima actualizare, traseu, punct de întâlnire. Partajare voluntară.
import { StyleSheet, Text, View } from 'react-native';
import { Crosshair, Handshake, Route as RouteIcon, X } from 'lucide-react-native';
import { colors, fonts } from '../../../../theme';
import { zoneById } from '../../data/zones';
import { dist, formatDistance, formatMinutes, walkMinutes } from '../../logic/geo';
import { DemoTag, KeyValue, PrimaryButton, RoundButton, Row, SectionTitle, Stat } from '../kit';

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

export function FriendDetails({ friend, snapshot, onRoute, onCenter, onMeet }) {
  if (!friend.sharing) {
    return (
      <Text style={styles.paused}>
        {friend.name.split(' ')[0]} și-a oprit partajarea locației. Poziția nu este afișată.
      </Text>
    );
  }
  const d = dist(snapshot.me, friend);
  const zone = zoneById[friend.zoneId];
  return (
    <View>
      <Row style={{ gap: 8 }}>
        <Stat label="Distanță" value={formatDistance(d)} />
        <Stat label="Timp estimat" value={formatMinutes(walkMinutes(d) * 1.2)} sub="pe jos" />
        <Stat label="Actualizat" value={friend.updatedAgo ? `${friend.updatedAgo} min` : 'acum'} />
      </Row>
      <Row style={styles.actions}>
        <PrimaryButton label="Traseu" flex icon={<RouteIcon size={18} color={colors.onAccent} />} onPress={() => onRoute(friend)} />
        <PrimaryButton label="Întâlnire" tone="blue" flex icon={<Handshake size={18} color={colors.onAccent} />} onPress={() => onMeet(friend)} />
        <PrimaryButton label="" tone="ghost" icon={<Crosshair size={17} color={colors.text} />} onPress={() => onCenter(friend)} />
      </Row>
      <SectionTitle>Locație</SectionTitle>
      <KeyValue label="Zonă" value={zone ? zone.name : 'Între zone'} />
      <KeyValue label="Ultima actualizare" value={friend.updatedAgo ? `acum ${friend.updatedAgo} min` : 'chiar acum'} />
      <Text style={styles.privacy}>
        Partajarea locației este voluntară, revocabilă oricând și vizibilă doar prietenilor autorizați. În prototip,
        pozițiile și mișcarea sunt simulate — nu se urmărește nimeni.
      </Text>
      <Row style={{ marginTop: 16 }}>
        <DemoTag />
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  initials: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.onAccent },
  title: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text },
  meta: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  actions: { marginTop: 16, gap: 10 },
  privacy: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.textFaint, marginTop: 14 },
  paused: { fontFamily: fonts.medium, fontSize: 14, color: colors.textMuted, lineHeight: 21 },
});
