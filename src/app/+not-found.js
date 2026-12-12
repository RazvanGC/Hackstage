import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, radius, space } from '../theme';

// Orice adresă care nu există în aplicație (link vechi, greșit).
export default function NotFound() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Pagina nu există</Text>
      <Text style={styles.text}>Linkul e greșit sau nu mai e valabil.</Text>
      <Pressable
        onPress={() => router.replace('/')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
      >
        <Text style={styles.buttonText}>Înapoi acasă</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  title: { fontFamily: fonts.extrabold, fontSize: 24, color: colors.text },
  text: { fontFamily: fonts.medium, fontSize: 15, color: colors.textMuted, textAlign: 'center' },
  button: { marginTop: space.md, backgroundColor: colors.pink, borderRadius: radius.pill, paddingHorizontal: space.xl, paddingVertical: space.md },
  buttonText: { fontFamily: fonts.bold, fontSize: 15, color: colors.onAccent },
});
