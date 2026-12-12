import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { auth } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { colors, fonts, radius, space } from '../theme';

export default function Login() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(null);
  const { demoEnabled, enterDemo } = useAuth();

  async function handleLogin() {
    if (!email.trim() || !password) {
      setError('Completează emailul și parola.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      // AuthGuard din _layout.js redirecționează automat spre /
    } catch (e) {
      setError(friendlyError(e.code));
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[styles.inner, { paddingTop: insets.top + space.xxl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Brand */}
        <View style={styles.brand}>
          <Text style={styles.logo}>NIBIRU</Text>
          <View style={styles.brandTag}>
            <Text style={styles.brandTagText}>Heatmap</Text>
          </View>
        </View>

        <Text style={styles.heading}>Bine ai revenit.</Text>
        <Text style={styles.sub}>Intră în cont să vezi ce se întâmplă live pe scene.</Text>

        {/* Formular */}
        <View style={styles.form}>
          <TextInput
            style={[styles.input, focused === 'email' && styles.inputFocused]}
            placeholder="Email"
            placeholderTextColor={colors.textFaint}
            value={email}
            onChangeText={setEmail}
            onFocus={() => setFocused('email')}
            onBlur={() => setFocused(null)}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextInput
            style={[styles.input, focused === 'password' && styles.inputFocused]}
            placeholder="Parolă"
            placeholderTextColor={colors.textFaint}
            value={password}
            onChangeText={setPassword}
            onFocus={() => setFocused('password')}
            onBlur={() => setFocused(null)}
            secureTextEntry
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={styles.btnText}>Intră în cont</Text>
            )}
          </Pressable>
        </View>

        {/* Mod demo: doar în development (sau cu EXPO_PUBLIC_DEMO_MODE=1) */}
        {demoEnabled && (
          <Pressable style={styles.demoBtn} onPress={enterDemo} accessibilityRole="button">
            <Text style={styles.demoText}>Intră în modul demo</Text>
            <Text style={styles.demoHint}>fără cont · doar pentru testare</Text>
          </Pressable>
        )}

        {/* Switch la register */}
        <Link href="/register" asChild>
          <Pressable style={styles.switchRow}>
            <Text style={styles.switchText}>Nu ai cont?</Text>
            <Text style={[styles.switchText, styles.switchLink]}> Înregistrează-te</Text>
          </Pressable>
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function friendlyError(code) {
  switch (code) {
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email sau parolă incorectă.';
    case 'auth/too-many-requests':
      return 'Prea multe încercări. Mai încearcă mai târziu.';
    case 'auth/invalid-email':
      return 'Email invalid.';
    case 'auth/network-request-failed':
      return 'Problemă de rețea. Verifică conexiunea.';
    // Firebase project setup, not the user's fault: Authentication isn't enabled
    // or Email/Password is off (Firebase Console → Authentication → Sign-in method).
    case 'auth/configuration-not-found':
    case 'auth/operation-not-allowed':
      return 'Autentificarea nu e activă încă. Revino puțin mai târziu.';
    default:
      return 'A apărut o eroare. Încearcă din nou.';
  }
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  inner: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 48 },

  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.xxl },
  logo: { fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: 1.5, color: colors.text },
  brandTag: {
    backgroundColor: colors.pinkDim,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  brandTagText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.pink },

  heading: {
    fontFamily: fonts.extrabold,
    fontSize: 34,
    letterSpacing: -0.8,
    color: colors.text,
  },
  sub: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 23,
    color: colors.textMuted,
    marginTop: space.sm,
    marginBottom: space.xxl,
    maxWidth: 300,
  },

  form: { gap: space.md },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: space.lg,
    paddingVertical: 16,
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.text,
  },
  inputFocused: { borderColor: colors.pink },
  error: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: '#FF6B6B',
    marginTop: -space.xs,
  },

  btn: {
    backgroundColor: colors.pink,
    borderRadius: radius.sm,
    paddingVertical: 18,
    alignItems: 'center',
    marginTop: space.sm,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { fontFamily: fonts.bold, fontSize: 16, color: colors.onAccent },

  demoBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: space.lg,
  },
  demoText: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  demoHint: { fontFamily: fonts.medium, fontSize: 12, color: colors.textFaint, marginTop: 2 },

  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: space.xxl,
  },
  switchText: { fontFamily: fonts.medium, fontSize: 15, color: colors.textMuted },
  switchLink: { color: colors.pink, fontFamily: fonts.semibold },
});
