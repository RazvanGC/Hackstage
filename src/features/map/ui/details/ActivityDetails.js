// Panoul unei activități Live Pulse (spec. 2.0 §6). Genul și popularitatea sunt
// ESTIMĂRI ale AI-ului echipei — afișate cu "probabil" și nivel de încredere.
// Postările/story-urile asociate se deschid prin modulul Feed al echipei.
import { StyleSheet, Text, View } from 'react-native';
import { Images, Music, Route as RouteIcon, TrendingDown, TrendingUp, X } from 'lucide-react-native';
import { colors, fonts } from '../../../../theme';
import { poiById } from '../../data/pois';
import { dist, formatDistance, formatMinutes, walkMinutes } from '../../logic/geo';
import { DemoTag, KeyValue, PrimaryButton, RoundButton, Row, SectionTitle, Stat, Tag } from '../kit';

const STATUS = {
  live: { label: 'Semnal live', color: '#3DDC97' },
  stale: { label: 'Semnal vechi', color: '#F5D547' },
  expired: { label: 'S-a încheiat', color: '#8A8494' },
};

export function ActivityHeader({ activity, onClose }) {
  const poi = activity.poiId ? poiById[activity.poiId] : null;
  const st = STATUS[activity.status];
  return (
    <View style={styles.header}>
      <View style={styles.icon}>
        <Music size={22} color={colors.onAccent} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.title} numberOfLines={2}>
          {activity.type}
        </Text>
        <Row style={{ marginTop: 5, flexWrap: 'wrap' }}>
          <Tag label={st.label} color={st.color} bg={`${st.color}22`} />
          <Text style={styles.meta} numberOfLines={1}>
            {poi ? poi.name : 'Spațiu deschis'} · Live Pulse
          </Text>
        </Row>
      </View>
      <RoundButton onPress={onClose} size={36} label="Închide">
        <X size={18} color={colors.text} />
      </RoundButton>
    </View>
  );
}

export function ActivityDetails({ activity, snapshot, compat, onRoute, onOpenPosts }) {
  const d = dist(snapshot.me, activity);
  const TrendIcon = activity.trend === 'up' ? TrendingUp : activity.trend === 'down' ? TrendingDown : null;
  const pct = (v) => `${Math.round(v * 100)}%`;
  return (
    <View>
      <Row style={{ gap: 8 }}>
        <Stat label="Gen (probabil)" value={activity.genre.split(' /')[0]} sub={`încredere ${pct(activity.genreConfidence)}`} accent="#FF5FB4" />
        <Stat label="Participanți" value={`~${activity.participants}`} sub="estimare" />
        <Stat label="Pentru tine" value={pct(compat)} sub="compatibilitate" accent="#ADE2FF" />
      </Row>

      <Row style={styles.trend}>
        {TrendIcon && <TrendIcon size={15} color={activity.trend === 'up' ? colors.pink : colors.blue} />}
        <Text style={styles.trendText}>
          {activity.status === 'expired'
            ? 'Activitatea s-a încheiat — semnalul expiră în curând.'
            : activity.trend === 'up'
              ? 'Popularitate în creștere'
              : activity.trend === 'down'
                ? 'Popularitate în scădere'
                : 'Popularitate stabilă'}
        </Text>
      </Row>

      <Row style={styles.actions}>
        <PrimaryButton label="Navighează" flex icon={<RouteIcon size={18} color={colors.onAccent} />} onPress={() => onRoute(activity)} />
        <PrimaryButton
          label={`Postări (${activity.posts})`}
          tone="ghost"
          icon={<Images size={17} color={colors.text} />}
          onPress={() => onOpenPosts(activity)}
        />
      </Row>

      <SectionTitle right={<DemoTag />}>Detalii</SectionTitle>
      <KeyValue label="Distanță / mers" value={`${formatDistance(d)} · ${formatMinutes(walkMinutes(d))}`} />
      <KeyValue label="Popularitate estimată" value={pct(activity.popularity)} />
      <KeyValue label="Atmosferă raportată" value={`${activity.atmosphere.toString().replace('.', ',')}/5`} />
      <KeyValue label="Încrederea detecției" value={pct(activity.confidence)} />
      <KeyValue
        label="Ultima actualizare"
        value={activity.lastSignalMin <= 1 ? 'acum' : `acum ${activity.lastSignalMin} min`}
        valueColor={activity.status === 'live' ? undefined : '#F5D547'}
      />
      <Text style={styles.note}>
        Detectată de AI-ul NIBIRU din postări, story-uri și alte semnale autorizate. Genul muzical și popularitatea sunt
        estimări, nu certitudini. Date simulate.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  icon: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#FF5FB4', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text, letterSpacing: -0.3 },
  meta: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, flexShrink: 1 },
  trend: { marginTop: 12 },
  trendText: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, flex: 1 },
  actions: { marginTop: 16, gap: 10 },
  note: { fontFamily: fonts.regular, fontSize: 12, color: colors.textFaint, marginTop: 12, lineHeight: 17 },
});
