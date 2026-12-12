import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { signOut } from 'firebase/auth';
import Placeholder from '../../components/Placeholder';
import { auth } from '../../lib/firebase';
import { colors, fonts, radius, space } from '../../theme';

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <Placeholder
        title="Cont"
        owner="Account"
        items={[
          'Gusturi muzicale și activități preferate (intră în recomandările ML)',
          'Postările și live-urile mele, setări, notificări',
        ]}
      />
      <Pressable
        style={[styles.signOut, { marginBottom: insets.bottom + 100 }]}
        onPress={() => signOut(auth)}
      >
        <Text style={styles.signOutText}>Deconectare</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  signOut: {
    marginHorizontal: 20,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingVertical: space.md,
    alignItems: 'center',
  },
  signOutText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
});
