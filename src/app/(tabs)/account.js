import { Pressable, StyleSheet, Text, View } from 'react-native';
import { signOut } from 'firebase/auth';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogOut, User } from 'lucide-react-native';
import { auth } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { colors, fonts, radius, space } from '../../theme';

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  return (
    <View style={[styles.screen, { paddingTop: insets.top + space.xl }]}>
      {/* Header */}
      <View style={styles.tag}>
        <Text style={styles.tagText}>Contul meu</Text>
      </View>
      <Text style={styles.title}>Profil</Text>

      {/* User card */}
      <View style={styles.card}>
        <View style={styles.avatar}>
          <User size={28} color={colors.pink} />
        </View>
        <View style={styles.info}>
          <Text style={styles.email}>{user?.email}</Text>
          <Text style={styles.label}>Cont Firebase</Text>
        </View>
      </View>

      {/* Sign out */}
      <Pressable style={styles.signOutBtn} onPress={() => signOut(auth)}>
        <LogOut size={18} color={colors.onAccent} />
        <Text style={styles.signOutText}>Deconectează-te</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 20 },

  tag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.pinkDim,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  tagText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.pink },
  title: {
    fontFamily: fonts.extrabold,
    fontSize: 30,
    letterSpacing: -0.6,
    color: colors.text,
    marginTop: space.lg,
    marginBottom: space.xl,
  },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.pinkDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1, gap: 4 },
  email: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  label: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },

  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    backgroundColor: colors.pink,
    borderRadius: radius.sm,
    paddingVertical: 16,
    marginTop: space.xl,
  },
  signOutText: { fontFamily: fonts.bold, fontSize: 15, color: colors.onAccent },
});
