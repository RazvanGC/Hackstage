import { View, StyleSheet } from 'react-native';
import { Clock3 } from 'lucide-react-native';
import { localTime } from '../data/visitTiming';
import { colors, fonts } from '../theme';
import { Label, s } from './ProfileUI';

const messages = {
  loading: 'Se actualizează prognoza…',
  schedule: 'Nu există un interval confirmat pentru alegerile tale în următoarele 60 de minute.',
  forecast: 'Nu sunt suficiente măsurători recente pentru o estimare.',
};

export function VisitAdvice({ advice }) {
  if (advice.status === 'empty') return null;
  return (
    <View style={styles.card}>
      <View style={s.row}>
        <Clock3 size={18} color={colors.blue} />
        <Label style={styles.title}>Când să mergi</Label>
      </View>
      {advice.status !== 'ok' ? (
        <Label style={s.muted}>{messages[advice.status]}</Label>
      ) : (
        advice.results.slice(0, 3).map((item) => (
          <View key={item.id} style={{ gap: 4 }}>
            <Label style={{ fontFamily: fonts.bold }}>
              {item.chosen.offset ? localTime(item.chosen.at) : 'Acum'} · {item.title}
            </Label>
            <Label style={s.muted}>
              {item.area} · {item.reason}
              {item.when ? ' · ' + item.when : ''}
            </Label>
            <Label>
              {item.chosen.offset
                ? 'Ocupare estimată atunci · ' +
                  item.chosen.percent +
                  '%, față de ' +
                  item.current +
                  '% acum.'
                : 'Ocupare estimată acum · ' + item.current + '%.'}
            </Label>
          </View>
        ))
      )}
      {advice.status === 'ok' && (
        <Label style={styles.caption}>
          Estimare pe baza aglomerației recente · ora României. Verifică programul înainte de
          plecare.
        </Label>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 16, gap: 12 },
  title: { fontFamily: fonts.extrabold, color: colors.blue, fontSize: 17 },
  caption: { fontSize: 12, color: colors.textMuted },
});
