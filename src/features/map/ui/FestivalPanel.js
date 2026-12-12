// Navigare personalizată către artiști + activități între concerte (spec. 2.0 §11–12).
//   FestivalCard  – rândul compact de deasupra cronologiei: următorul favorit și ora de plecare
//   FestivalSheet – detaliile: zonele scenei (densitate, acces), ruta, pauza dintre concerte
// Harta furnizează trasee, costuri și timpi; decizia aparține modulului de planificare
// al echipei (aici: reguli DEMO). Nu se garantează un loc în fața scenei.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bell, CalendarClock, ChevronRight, Lock, Route as RouteIcon, Star, X } from 'lucide-react-native';
import { colors, fonts, radius } from '../../../theme';
import { formatClock } from '../sim/scenario';
import { crowdLevel } from '../logic/levels';
import { DemoTag, glass, PrimaryButton, RoundButton, Row, SectionTitle } from './kit';
import BottomSheet from './BottomSheet';

export function FestivalCard({ plan, onPress }) {
  if (!plan?.slot) return null;
  const now = plan.pick && plan.minutesUntilLeave <= 0;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, glass, now && styles.cardNow, pressed && { opacity: 0.85 }]}>
      <View style={[styles.star, now && { backgroundColor: colors.pink }]}>
        <Star size={15} color={now ? colors.onAccent : colors.pink} fill={now ? colors.onAccent : 'transparent'} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {plan.slot.artist} · {formatClock(plan.slot.start)}
        </Text>
        <Text style={[styles.cardSub, now && { color: colors.pink }]} numberOfLines={1}>
          {!plan.pick
            ? 'Nicio zonă accesibilă acum'
            : now
              ? `Pleacă acum spre ${plan.stage.name.replace('NIBIRU ', '')} · ${plan.walk} min`
              : `Pleacă la ${formatClock(plan.leaveAt)} (în ${plan.minutesUntilLeave} min) · ${plan.pick.zone.label.toLowerCase()}`}
        </Text>
      </View>
      <ChevronRight size={18} color={colors.textFaint} />
    </Pressable>
  );
}

function ZoneRow({ option, picked, onPress }) {
  const level = crowdLevel(option.state?.occ);
  const blocked = !option.route;
  return (
    <Pressable onPress={onPress} disabled={blocked} style={[styles.zone, picked && styles.zonePicked, blocked && { opacity: 0.55 }]}>
      <View style={[styles.zoneDot, { backgroundColor: level.color }]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.zoneLabel}>{option.zone.label}</Text>
        <Text style={styles.zoneSub}>{blocked ? option.reason : `${level.label} la sosire · ${Math.ceil(option.route.minutes)} min de mers`}</Text>
      </View>
      {blocked ? <Lock size={15} color={colors.textFaint} /> : picked ? <Text style={styles.pickedText}>ales</Text> : null}
    </Pressable>
  );
}

export function FestivalSheet({ open, onClose, plan, between, pickedZoneId, onPickZone, onShowRoute, onRemind, onPreviewActivity, previewId }) {
  if (!plan?.slot) return null;
  const picked = plan.options.find((o) => o.zone.id === pickedZoneId && o.route) || plan.pick;
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      peek={0.62}
      header={
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Row>
              <Text style={styles.title}>{plan.slot.artist}</Text>
              <DemoTag />
            </Row>
            <Text style={styles.meta}>
              {plan.stage.name} · {formatClock(plan.slot.start)}–{formatClock(plan.slot.end)} · {plan.slot.genre}
            </Text>
          </View>
          <RoundButton onPress={onClose} size={36} label="Închide">
            <X size={18} color={colors.text} />
          </RoundButton>
        </View>
      }
    >
      {picked && (
        <View style={styles.leave}>
          <CalendarClock size={20} color={colors.onAccent} />
          <View style={{ flex: 1 }}>
            <Text style={styles.leaveTime}>
              {plan.minutesUntilLeave <= 0 ? 'Pleacă acum' : `Pleacă la ${formatClock(plan.slot.start - Math.ceil(picked.route.minutes) - plan.buffer)}`}
            </Text>
            <Text style={styles.leaveSub}>
              {Math.ceil(picked.route.minutes)} min de mers (aglomerația prognozată) + {plan.buffer} min rezervă pentru „{picked.zone.label.toLowerCase()}”
            </Text>
          </View>
        </View>
      )}
      {plan.fallbackReason && <Text style={styles.fallback}>Zona preferată: {plan.fallbackReason}. Ți-am propus o alternativă accesibilă.</Text>}
      <Row style={{ gap: 10, marginTop: 12 }}>
        <PrimaryButton label="Arată traseul" flex icon={<RouteIcon size={17} color={colors.onAccent} />} onPress={() => onShowRoute(picked)} />
        <PrimaryButton label="" tone="ghost" icon={<Bell size={17} color={colors.text} />} onPress={onRemind} />
      </Row>

      <SectionTitle>Unde vrei să stai?</SectionTitle>
      {plan.options.map((o) => (
        <ZoneRow key={o.zone.id} option={o} picked={picked?.zone.id === o.zone.id} onPress={() => onPickZone(o.zone.id)} />
      ))}

      {between.length > 0 && (
        <View>
          <SectionTitle>Până la concert</SectionTitle>
          <Text style={styles.hint}>Poziția ta → activitate → scenă. Recomandări simulate de la AI, filtrate după timp și preferințe.</Text>
          {between.map((b) => (
            <Pressable key={b.id} onPress={() => onPreviewActivity(b)} style={[styles.act, previewId === b.id && styles.actSel]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.actTitle} numberOfLines={1}>
                  {b.title}
                </Text>
                <Text style={styles.actSub} numberOfLines={1}>
                  {b.subtitle}
                  {b.stale ? ' · semnal vechi' : ''}
                </Text>
                <Text style={styles.actTimes}>
                  {b.walk1} min până acolo · ~{b.enjoy} min de distracție · pleci la {formatClock(b.leaveBy)} ({b.walk2} min spre scenă)
                </Text>
              </View>
              <Text style={styles.compat}>{Math.round(b.compat * 100)}%</Text>
            </Pressable>
          ))}
        </View>
      )}
      <Text style={styles.note}>
        Harta calculează trasee și timpi; recomandarea finală vine din modulul de program al echipei. Nu se garantează un loc
        în fața scenei. Orele și artiștii sunt fictivi.
      </Text>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  cardNow: { borderColor: colors.pink },
  star: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.pinkDim, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  cardSub: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted, marginTop: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 10 },
  title: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text },
  meta: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  leave: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.pink, borderRadius: radius.md, padding: 14 },
  leaveTime: { fontFamily: fonts.extrabold, fontSize: 18, color: colors.onAccent },
  leaveSub: { fontFamily: fonts.medium, fontSize: 12.5, color: 'rgba(26,26,26,0.75)', marginTop: 2 },
  fallback: { fontFamily: fonts.medium, fontSize: 12.5, color: '#F5D547', marginTop: 10 },
  zone: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 10, borderRadius: radius.sm },
  zonePicked: { backgroundColor: colors.pinkDim },
  zoneDot: { width: 10, height: 10, borderRadius: 5 },
  zoneLabel: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  zoneSub: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted, marginTop: 1 },
  pickedText: { fontFamily: fonts.bold, fontSize: 12, color: colors.pink },
  hint: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.textMuted, marginBottom: 6, lineHeight: 18 },
  act: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginTop: 8 },
  actSel: { borderColor: colors.pink },
  actTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  actSub: { fontFamily: fonts.semibold, fontSize: 12, color: colors.pink, marginTop: 1 },
  actTimes: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted, marginTop: 3, lineHeight: 16 },
  compat: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.blue },
  note: { fontFamily: fonts.regular, fontSize: 12, color: colors.textFaint, marginTop: 16, lineHeight: 17 },
});
