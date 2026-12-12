import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, space } from '../../theme';

// Steps done and places discovered this evening.
export default function Progress({ progress, style = undefined }) {
  const { done, total, discovered, places } = progress;
  const share = total ? done / total : 0;
  return (
    <View style={style}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.round(share * 100)}%` }]} />
      </View>
      <View style={styles.row}>
        <Text style={styles.text}>
          <Text style={styles.strong}>
            {done}/{total}
          </Text>{' '}
          pași
        </Text>
        <Text style={styles.text}>
          <Text style={styles.strong}>
            {discovered}/{places}
          </Text>{' '}
          locuri descoperite
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.pink },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.sm },
  text: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.textMuted },
  strong: { fontFamily: fonts.extrabold, color: colors.text },
});
