// Transport în bottom sheet (spec. 2.0 §10): gara (sosiri/plecări, întârzieri,
// ocupare, ora recomandată de plecare, navigare + amintire) și stațiile de autobuz
// (următoarele curse, ETA, ocupare, locuri, aglomerația din stație, alternative).
// Toate valorile sunt DEMO; în versiunea reală vin de la operatori.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell, Route as RouteIcon } from 'lucide-react-native';
import { colors, fonts, radius } from '../../../../theme';
import { BUS_STOPS, STATION } from '../../data/transport';
import { nextBuses, recommendedLeave, stopCrowd, trainBoard } from '../../sim/transport';
import { formatClock } from '../../sim/scenario';
import { findRoute, nodePosition } from '../../logic/routing';
import { DemoTag, KeyValue, PrimaryButton, Row, SectionTitle, Tag } from '../kit';

const occColor = (o) => (o == null ? colors.textFaint : o > 0.8 ? '#FF5A5F' : o > 0.5 ? '#F5D547' : '#3DDC97');

export function TrainSection({ snapshot, onRoute, onRemind }) {
  const [picked, setPicked] = useState(null);
  const board = trainBoard(snapshot.t, 6);
  const route = findRoute(snapshot.me, nodePosition(STATION.node), 'fast', snapshot.zones, { closures: snapshot.closures });
  const walk = route ? Math.ceil(route.minutes) : null;
  const train = board.find((b) => b.id === picked) || board.find((b) => b.dir === 'dep');
  const leave = train && walk != null ? recommendedLeave(train.at + train.delay, walk) : null;

  return (
    <View>
      <SectionTitle right={<DemoTag />}>Sosiri și plecări</SectionTitle>
      {board.map((b) => {
        const sel = train?.id === b.id;
        return (
          <Pressable key={b.id} disabled={b.dir !== 'dep'} onPress={() => setPicked(b.id)} style={[styles.row, sel && styles.rowSel]}>
            <Text style={styles.time}>{b.time}</Text>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.place} numberOfLines={1}>
                {b.dir === 'dep' ? `→ ${b.to}` : `← din ${b.from}`}
              </Text>
              <Text style={styles.sub}>
                {b.id} · linia {b.platform} · {b.minutesLeft > 0 ? `în ${Math.round(b.minutesLeft)} min` : 'acum'}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 3 }}>
              {b.delay ? <Tag label={`+${b.delay} min`} color="#FF9F43" bg="rgba(255,159,67,0.14)" /> : <Tag label="la timp" color="#3DDC97" bg="rgba(61,220,151,0.12)" />}
              <Text style={[styles.occ, { color: occColor(b.occupancy) }]}>Ocupare: {b.occupancyLabel}</Text>
            </View>
          </Pressable>
        );
      })}
      {train && (
        <View style={styles.plan}>
          <Text style={styles.planTitle}>
            {train.id} spre {train.to} · {train.time}
            {train.delay ? ` (+${train.delay})` : ''}
          </Text>
          <Text style={styles.planText}>
            {walk != null ? `${walk} min până la gară · pleacă la ${formatClock(leave)}` : 'Nu există traseu acum'}
            {leave != null && leave <= snapshot.t ? ' — pleacă acum!' : ''}
          </Text>
          <Row style={{ gap: 10, marginTop: 12 }}>
            <PrimaryButton label="Navighează la gară" flex icon={<RouteIcon size={17} color={colors.onAccent} />} onPress={() => onRoute(STATION)} />
            <PrimaryButton label="" tone="ghost" icon={<Bell size={17} color={colors.text} />} onPress={() => onRemind(train, leave)} />
          </Row>
        </View>
      )}
      <Text style={styles.note}>{STATION.operator}. {STATION.note} Datele indisponibile nu se inventează în versiunea reală.</Text>
    </View>
  );
}

export function BusSection({ stopId, snapshot, onRoute }) {
  const stop = BUS_STOPS.find((s) => s.id === stopId);
  const buses = nextBuses(stopId, snapshot.t, 5);
  const crowd = stopCrowd(stopId, snapshot.t);
  const route = findRoute(snapshot.me, stop, 'fast', snapshot.zones, { closures: snapshot.closures });
  // alternativa mai puțin aglomerată: următoarea cursă pe aceeași linie cu ocupare mai mică
  const first = buses[0];
  const alt = first && buses.find((b) => b !== first && b.line.id === first.line.id && b.occupancy < first.occupancy - 0.2);

  return (
    <View>
      <SectionTitle right={<DemoTag />}>Următoarele autobuze</SectionTitle>
      {buses.map((b) => (
        <View key={b.id} style={[styles.row, alt?.id === b.id && styles.rowAlt]}>
          <View style={[styles.line, { backgroundColor: b.line.color }]}>
            <Text style={styles.lineText}>{b.line.id}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.place} numberOfLines={1}>
              {b.line.name.split('· ')[1]}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {b.line.route.join(' → ')}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.eta}>{b.eta < 1 ? 'acum' : `${Math.round(b.eta)} min`}</Text>
            <Text style={[styles.occ, { color: occColor(b.occupancy) }]}>
              {b.occupancyLabel} · {b.seatsFree} locuri
            </Text>
          </View>
        </View>
      ))}
      {alt && <Text style={styles.altText}>Sugestie: cursa de peste {Math.round(alt.eta)} min e mai puțin aglomerată ({alt.occupancyLabel.toLowerCase()}).</Text>}
      <KeyValue label="Aglomerația în stație" value={`${crowd.label} · ~${crowd.people} persoane`} valueColor={occColor(crowd.occ)} />
      <KeyValue label="Până la stație" value={route ? `${Math.ceil(route.minutes)} min pe jos` : '—'} />
      <Row style={{ marginTop: 14 }}>
        <PrimaryButton label="Traseu către stație" flex icon={<RouteIcon size={17} color={colors.onAccent} />} onPress={() => onRoute(stop)} />
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    marginBottom: 4,
  },
  rowSel: { backgroundColor: colors.blueDim },
  rowAlt: { backgroundColor: 'rgba(61,220,151,0.08)' },
  time: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.text, width: 50 },
  place: { fontFamily: fonts.bold, fontSize: 14.5, color: colors.text },
  sub: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted, marginTop: 1 },
  occ: { fontFamily: fonts.semibold, fontSize: 11.5 },
  eta: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.text },
  line: { width: 40, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  lineText: { fontFamily: fonts.extrabold, fontSize: 13, color: colors.onAccent },
  plan: { marginTop: 10, borderRadius: radius.md, backgroundColor: colors.surfaceRaised, padding: 14 },
  planTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  planText: { fontFamily: fonts.medium, fontSize: 13, color: colors.blue, marginTop: 4 },
  note: { fontFamily: fonts.regular, fontSize: 12, color: colors.textFaint, marginTop: 12, lineHeight: 17 },
  altText: { fontFamily: fonts.semibold, fontSize: 12.5, color: '#3DDC97', marginVertical: 6 },
});
