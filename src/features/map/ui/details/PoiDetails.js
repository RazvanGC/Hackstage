// Conținutul bottom sheet-ului pentru un punct de interes.
import { StyleSheet, Text, View } from 'react-native';
import { Crosshair, Route as RouteIcon, TrendingDown, TrendingUp, X } from 'lucide-react-native';
import { colors, fonts } from '../../../../theme';
import { CATEGORIES } from '../../data/categories';
import { zoneById } from '../../data/zones';
import { crowdLevel, TREND_LABEL, waitLevel } from '../../logic/levels';
import { dist, formatDistance, formatMinutes, walkMinutes } from '../../logic/geo';
import { nearbyAlternative } from '../../logic/recommendations';
import { DemoTag, IconBadge, PrimaryButton, RoundButton, Row, Stat, Tag } from '../kit';
import {
  AttractionSection, FeedbackSection, LineupSection, RestroomSection, ReviewsSection, ServiceSection, VenueSection,
} from './sections';
import { BusSection, TrainSection } from './TransportDetails';
import { ArrivalsForecast, TopStories } from './PlaceSocial';
import { forecastArrivals } from '../../integration/goingIntents';

const STATUS = {
  open: { label: 'Deschis', color: '#3DDC97' },
  closed: { label: 'Închis', color: '#FF5A5F' },
  cleaning: { label: 'În igienizare', color: '#F5D547' },
};

export function PoiHeader({ poi, state, onClose }) {
  const cat = CATEGORIES[poi.category];
  const zone = zoneById[poi.zoneId];
  const status = STATUS[state.status];
  return (
    <View style={styles.header}>
      <IconBadge icon={cat.icon} color={state.status === 'open' ? cat.color : '#8A8494'} size={46} iconSize={22} />
      <View style={styles.headerText}>
        <Text style={styles.title} numberOfLines={2}>
          {poi.name}
        </Text>
        <Row style={{ marginTop: 5, flexWrap: 'wrap' }}>
          <Tag label={status.label} color={status.color} bg={`${status.color}22`} />
          <Text style={styles.meta} numberOfLines={1}>
            {cat.label}
            {zone && zone.name !== poi.name ? ` · ${zone.name}` : ''}
          </Text>
        </Row>
      </View>
      <RoundButton onPress={onClose} size={36} label="Închide">
        <X size={18} color={colors.text} />
      </RoundButton>
    </View>
  );
}

export function PoiDetails({ poi, snapshot, going, onRoute, onCenter, onFeedback, onSelect, onRemind }) {
  const state = snapshot.pois[poi.id];
  const zoneState = snapshot.zones[poi.zoneId];
  const distance = dist(snapshot.me, poi);
  const cat = CATEGORIES[poi.category];
  const level = crowdLevel(zoneState?.occ);
  const wl = state.queue ? waitLevel(state.queue.wait) : null;
  const friendsHere = snapshot.friends.filter((f) => f.zoneId === poi.zoneId);
  const TrendIcon = zoneState?.trend === 'up' ? TrendingUp : zoneState?.trend === 'down' ? TrendingDown : null;
  const isVenue = ['food', 'bar', 'cafe', 'shop'].includes(poi.category);
  const isFun = ['attraction', 'gaming', 'sport'].includes(poi.category);
  const hasLineup = !!poi.details?.lineup;
  const alternative = isVenue && state.queue && state.queue.wait > 8 ? nearbyAlternative(snapshot, poi) : null;
  // anticipare: cei care au apăsat „Mergi” spre acest loc (integration/goingIntents.js)
  const arrivals = forecastArrivals(poi, snapshot, going);
  const arrivalsAlt = arrivals?.rising && isVenue ? alternative ?? nearbyAlternative(snapshot, poi) : null;

  return (
    <View>
      {state.statusNote && <Text style={styles.statusNote}>{state.statusNote}</Text>}

      <Row style={styles.stats}>
        {state.queue ? (
          <Stat
            label="Așteptare"
            value={formatMinutes(state.queue.wait)}
            sub={`~${state.queue.people} la coadă · ${wl.label.toLowerCase()}`}
            accent={wl.color}
          />
        ) : (
          <Stat label="Aglomerație" value={`${Math.round((zoneState?.occ ?? 0) * 100)}%`} sub={level.id === 'extreme' ? 'Extrem' : level.label} accent={level.color} />
        )}
        <Stat label="Distanță" value={formatDistance(distance)} sub={`${formatMinutes(walkMinutes(distance))} pe jos`} />
        {poi.details?.rating ? (
          <Stat label="Rating" value={`★ ${poi.details.rating.toFixed(1).replace('.', ',')}`} sub="review-uri" />
        ) : (
          <Stat label="Persoane" value={zoneState?.people != null ? `~${zoneState.people}` : '—'} sub={TREND_LABEL[zoneState?.trend || 'stable']} />
        )}
      </Row>

      {state.queue && (
        <Row style={styles.crowdLine}>
          <View style={[styles.levelDot, { backgroundColor: level.color }]} />
          <Text style={styles.crowdText}>
            Zona: {level.label.toLowerCase()} ({Math.round((zoneState?.occ ?? 0) * 100)}% din capacitate)
          </Text>
          {TrendIcon && <TrendIcon size={15} color={zoneState.trend === 'up' ? colors.pink : colors.blue} />}
        </Row>
      )}

      <ArrivalsForecast forecast={arrivals} alternative={arrivalsAlt} onAlternative={(a) => onSelect({ type: 'poi', id: a.poi.id })} />

      <Row style={styles.actions}>
        <PrimaryButton label="Traseu" flex icon={<RouteIcon size={18} color={colors.onAccent} />} onPress={() => onRoute(poi)} />
        <PrimaryButton label="Centrează" tone="ghost" icon={<Crosshair size={17} color={colors.text} />} onPress={() => onCenter(poi)} />
      </Row>

      {!poi.virtual && <TopStories poi={poi} />}

      {hasLineup && <LineupSection poi={poi} state={state} zoneState={zoneState} friendsHere={friendsHere} />}
      {poi.category === 'wc' && <RestroomSection poi={poi} state={state} distance={distance} />}
      {isVenue && <VenueSection poi={poi} state={state} alternative={alternative} onSelect={onSelect} />}
      {isFun && <AttractionSection poi={poi} />}
      {poi.transport === 'train' && <TrainSection snapshot={snapshot} onRoute={(st) => onRoute({ ...poi, label: st.name })} onRemind={onRemind} />}
      {poi.transport === 'bus' && <BusSection stopId={poi.id} snapshot={snapshot} onRoute={() => onRoute(poi)} />}
      {!hasLineup && !isVenue && !isFun && poi.category !== 'wc' && <ServiceSection poi={poi} />}

      {!poi.virtual && cat.filter !== 'services' && poi.category !== 'quiet' && (
        <FeedbackSection poi={poi} state={state} t={snapshot.t} onFeedback={onFeedback} />
      )}
      <ReviewsSection poi={poi} />

      <Row style={styles.footer}>
        <DemoTag />
        <Text style={styles.footerText}>
          Actualizat acum {state.updatedAgo} min · date simulate, nu măsurători reale
          {poi.confirmed === false ? ' · facilitate neconfirmată' : ''}
        </Text>
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  headerText: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text, letterSpacing: -0.3 },
  meta: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, flexShrink: 1 },
  statusNote: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: '#F5D547',
    backgroundColor: 'rgba(245,213,71,0.1)',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  stats: { gap: 8 },
  crowdLine: { marginTop: 12 },
  levelDot: { width: 8, height: 8, borderRadius: 4 },
  crowdText: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, flex: 1 },
  actions: { marginTop: 16, gap: 10 },
  footer: { marginTop: 22, alignItems: 'flex-start' },
  footerText: { fontFamily: fonts.regular, fontSize: 12, color: colors.textFaint, flex: 1, lineHeight: 17 },
});
