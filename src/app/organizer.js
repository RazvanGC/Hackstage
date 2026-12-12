// Organizer panel (web only: npx expo start --web, then /organizer).
// Live crowd map and fill alerts, messages to one zone, incidents, how many
// people have each place in their route per half hour, ticket states.
//
// Access: without Supabase it opens as a demo. With Supabase only accounts
// with app_metadata.role = 'organizer' (set on the server) get in.
// Data: src/data/hooks.js (useOrganizer, usePlannedLoad); logic: src/organizer/panel.js.
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { useDemoShift, useOrganizer, usePlannedLoad, useTiming } from '../data/hooks';
import { fillAlerts, peopleIn } from '../organizer/panel';
import { hhmm } from '../lib/clock';
import CrowdMap from '../components/organizer/CrowdMap';
import Alerts from '../components/organizer/Alerts';
import ZoneMessage from '../components/organizer/ZoneMessage';
import PlannedLoad from '../components/organizer/PlannedLoad';
import Incidents from '../components/organizer/Incidents';
import Tickets from '../components/organizer/Tickets';
import { Card, Dot, LEVEL_COLOR, Segmented, Tag, fmt, levelColor, pct } from '../components/organizer/ui';
import { colors, fonts, radius, space } from '../theme';

const WIDE = 1024;
const TICK_MS = 15 * 1000;
const SCENARIOS = [
  { id: 'quiet', label: 'Lejer' },
  { id: 'balanced', label: 'Mixt' },
  { id: 'crowded', label: 'Aglomerat' },
];
const HORIZONS = [
  { id: 0, label: 'Acum' },
  { id: 30, label: '30 min' },
  { id: 60, label: '60 min' },
];

// 'demo' | 'organizer' | 'loading' | 'signed-out' | 'denied'
function useAccess() {
  const { user } = useAuth();
  // Without Supabase: the local demo sees the panel on simulated data; a local account
  // (services/localAccounts.js) needs the organizer role, like a real one.
  if (!isSupabaseConfigured) return !user?.local || user.role === 'organizer' ? 'demo' : 'denied';
  if (user === undefined) return 'loading';
  if (!user) return 'signed-out';
  return user.role === 'organizer' ? 'organizer' : 'denied';
}

// The demo clock, refreshed every few seconds (never read while rendering).
function useMinute() {
  const { now: start, minuteNow } = useTiming();
  const shift = useDemoShift();
  const [now, setNow] = useState(start);
  useEffect(() => {
    const tick = () => setNow(minuteNow());
    Promise.resolve().then(tick);
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [minuteNow, shift]);
  return now;
}

export default function OrganizerScreen() {
  const access = useAccess();
  if (Platform.OS !== 'web') return <Redirect href="/" />;
  if (access === 'loading') return <View style={styles.screen} />;
  if (access !== 'demo' && access !== 'organizer') return <Gate access={access} />;
  return <Panel demo={access === 'demo'} />;
}

function Brand() {
  return (
    <View style={styles.brand}>
      <Text style={styles.logo}>NIBIRU</Text>
      <Text style={styles.logoTag}>Organizator</Text>
    </View>
  );
}

function Gate({ access }) {
  return (
    <View style={[styles.screen, styles.gate]}>
      <Brand />
      <Text style={styles.gateText}>{access === 'denied' ? 'Contul tău nu are acces la panou' : 'Doar pentru organizatori'}</Text>
      {access === 'signed-out' && (
        <Pressable
          onPress={() => router.push({ pathname: '/login', params: { next: '/organizer' } })}
          style={({ pressed }) => [styles.gateBtn, pressed && styles.pressed]}
        >
          <Text style={styles.gateBtnText}>Intră în cont</Text>
        </Pressable>
      )}
      {access === 'denied' && (
        <Pressable
          onPress={() => router.replace('/')}
          style={({ pressed }) => [styles.gateBtn, pressed && styles.pressed]}
        >
          <Text style={styles.gateBtnText}>Înapoi în aplicație</Text>
        </Pressable>
      )}
    </View>
  );
}

function Panel({ demo }) {
  const o = useOrganizer();
  const load = usePlannedLoad();
  const now = useMinute();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE;
  const [horizon, setHorizon] = useState(0);
  const [zoneId, setZoneId] = useState(null);

  const byId = useMemo(() => new Map(o.places.map((p) => [p.id, p])), [o.places]);
  const placeById = (id) => byId.get(id);
  const alerts = useMemo(() => fillAlerts(o.places, { now, crowdAt: o.crowdAt }), [o.places, o.crowdAt, now]);
  const zones = o.places.filter((p) => p.type !== 'food');
  const rows = [...o.places.filter((p) => p.type === 'venue'), { id: 'food', name: 'Mâncare' }];
  const selected = zoneId ? byId.get(zoneId) : null;
  const peopleNow = (id) => peopleIn(o.crowdAt(id, now), byId.get(id)?.capacity);
  const newIncidents = o.incidents.filter((i) => i.status === 'new').length;

  const map = (
    <Card
      title="Harta live"
      style={wide && styles.mapCol}
      right={<Segmented items={HORIZONS} value={horizon} onChange={setHorizon} />}
    >
      <CrowdMap places={o.places} crowdOf={(id) => o.crowdAt(id, now + horizon)} selected={zoneId} onSelect={setZoneId} />
      {selected ? (
        <View style={styles.selected}>
          <Text style={styles.selectedName}>{selected.name}</Text>
          <Text style={styles.selectedMeta}>~{fmt(peopleNow(selected.id))} oameni</Text>
          <View style={styles.forecast}>
            {HORIZONS.map((h) => {
              const c = o.crowdAt(selected.id, now + h.id);
              return (
                <View key={h.id} style={styles.forecastItem}>
                  <Dot color={levelColor(c)} />
                  <Text style={styles.forecastText}>
                    {h.label} {pct(c)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={styles.legend}>
          {[
            ['low', 'sub 50%'],
            ['medium', 'sub 75%'],
            ['high', 'peste 75%'],
          ].map(([key, label]) => (
            <View key={key} style={styles.forecastItem}>
              <Dot color={LEVEL_COLOR[key]} />
              <Text style={styles.legendText}>{label}</Text>
            </View>
          ))}
        </View>
      )}
    </Card>
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page}>
      <View style={styles.inner}>
        <View style={styles.header}>
          <Brand />
          <View style={styles.headerRight}>
            {demo && <Tag tone="blue">Demo</Tag>}
            {o.scenario && <Segmented small items={SCENARIOS} value={o.scenario} onChange={o.setScenario} />}
            <View style={styles.clock}>
              <Dot color={colors.pink} />
              <Text style={styles.clockText}>{hhmm(now)}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.cols, wide && styles.colsWide]}>
          {map}
          <View style={[styles.col, wide && styles.sideCol]}>
            <Card title="Alerte" right={alerts.length > 0 && <Tag tone="pink">{alerts.length}</Tag>}>
              <Alerts alerts={alerts} placeById={placeById} onMessage={setZoneId} />
            </Card>
            <Card title="Mesaj către zonă">
              <ZoneMessage
                zones={zones}
                zoneId={zoneId}
                onZone={setZoneId}
                reach={zoneId ? peopleNow(zoneId) : 0}
                placeById={placeById}
                messages={o.messages}
                onSend={o.send}
              />
            </Card>
            <Card title="Incidente" right={newIncidents > 0 && <Tag tone="pink">{newIncidents} noi</Tag>}>
              <Incidents incidents={o.incidents} placeById={placeById} onAdvance={o.advanceIncident} />
            </Card>
          </View>
        </View>

        <Card title="În plan" right={<Tag>{fmt(load.total)} trasee · simulat</Tag>}>
          <PlannedLoad rows={rows} load={load} now={now} />
        </Card>

        <Card title="Bilete">
          <Tickets activities={o.tickets} placeById={placeById} onChange={o.setTicket} columns={wide ? 2 : 1} />
        </Card>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  page: { paddingHorizontal: space.xl, paddingVertical: space.xl },
  inner: { width: '100%', maxWidth: 1320, alignSelf: 'center', gap: space.lg },
  pressed: { opacity: 0.7 },

  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingVertical: space.sm,
  },
  brand: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  logo: { fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: 1.5, color: colors.text },
  logoTag: { fontFamily: fonts.bold, fontSize: 15, color: colors.pink },
  headerRight: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  clock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    height: 40,
  },
  clockText: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.text, fontVariant: ['tabular-nums'] },

  cols: { gap: space.lg },
  colsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  col: { gap: space.lg },
  mapCol: { flex: 1.05 },
  sideCol: { flex: 1 },

  selected: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  selectedName: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.pink },
  selectedMeta: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
  forecast: { flexDirection: 'row', gap: space.md, marginLeft: 'auto' },
  forecastItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  forecastText: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  legend: { flexDirection: 'row', gap: space.lg },
  legendText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },

  gate: { alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl },
  gateText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textMuted },
  gateBtn: { backgroundColor: colors.pink, borderRadius: radius.pill, paddingHorizontal: space.xl, paddingVertical: space.md },
  gateBtnText: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.onAccent },
});
