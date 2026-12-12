import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogOut, User } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { colors, fonts, radius, space } from '../../theme';

export default function AccountScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const displayName = user?.user_metadata?.display_name || user?.email?.split('@')[0] || '—';

  return (
    <View style={[styles.screen, { paddingTop: insets.top + space.xl }]}>
      <View style={styles.tag}>
        <Text style={styles.tagText}>Contul meu</Text>
      </View>
      <Text style={styles.title}>Profil</Text>

      <View style={styles.card}>
        <View style={styles.avatar}>
          <User size={28} color={colors.pink} />
        </View>
        <View style={styles.info}>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.email}>{user?.email}</Text>
        </View>
      </View>

      <Pressable style={styles.signOutBtn} onPress={() => supabase.auth.signOut()}>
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
    fontFamily: fonts.extrabold, fontSize: 30, letterSpacing: -0.6, color: colors.text,
    marginTop: space.lg, marginBottom: space.xl,
  },

  card: {
    flexDirection: 'row', alignItems: 'center', gap: space.lg,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.lg, padding: space.lg,
  },
  avatar: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.pinkDim, alignItems: 'center', justifyContent: 'center',
  },
  info: { flex: 1, gap: 4 },
  name: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  email: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },

  signOutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
    backgroundColor: colors.pink, borderRadius: radius.sm, paddingVertical: 16, marginTop: space.xl,
  },
  signOutText: { fontFamily: fonts.bold, fontSize: 15, color: colors.onAccent },
});
