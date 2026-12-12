import { useEffect, useState } from 'react';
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
import { Link, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authErrorMessage, signIn, useAuth } from '../context/AuthContext';
import { TEST_PASSWORD, TEST_USERS } from '../services/localAccounts';
import { colors, fonts, radius, space } from '../theme';

export default function Login() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(null);
  const { demoAvailable, enterGuest, localAuth } = useAuth();
  // Doar în development: /login?demo=1 intră direct în modul demo (testare pe simulator prin deep link).
  const { demo } = useLocalSearchParams();
  useEffect(() => {
    if (__DEV__ && demoAvailable && demo === '1') enterGuest();
  }, [demo, demoAvailable, enterGuest]);


  // Un cont de test (fără server): completează câmpurile și intră direct.
  function enterAs(account) {
    setEmail(account.email);
    setPassword(TEST_PASSWORD);
    handleLogin(account.email, TEST_PASSWORD);
  }

  async function handleLogin(address = email, secret = password) {
    if (!address.trim() || !secret) {
      setError('Completează emailul și parola.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await signIn(address.trim(), secret);
      // AuthGuard din _layout.js redirecționează automat spre /
    } catch (e) {
      setError(authErrorMessage(e));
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
        <View style={styles.brand}>
          <Text style={styles.logo}>NIBIRU</Text>
          <View style={styles.brandTag}>
            <Text style={styles.brandTagText}>Heatmap</Text>
          </View>
        </View>

        <Text style={styles.heading}>Bine ai revenit.</Text>
        <Text style={styles.sub}>Intră în cont să vezi ce se întâmplă live pe scene.</Text>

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
            onPress={() => handleLogin()}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={styles.btnText}>Intră în cont</Text>
            )}
          </Pressable>
        </View>
        {/* Fără Supabase: conturile sunt pe dispozitiv; utilizatorii de test intră dintr-o apăsare. */}
        {localAuth && (
          <View style={styles.tests}>
            <Text style={styles.testsTitle}>Conturi de test</Text>
            <Text style={styles.testsNote}>
              Serverul nu e configurat pe acest dispozitiv, așa că toate conturile se păstrează doar aici. Parola
              conturilor de test: {TEST_PASSWORD}
            </Text>
            {TEST_USERS.map((account) => (
              <Pressable
                key={account.id}
                onPress={() => enterAs(account)}
                disabled={loading}
                accessibilityRole="button"
                accessibilityLabel={`Intră ca ${account.name}`}
                style={({ pressed }) => [styles.test, pressed && { opacity: 0.7 }]}
              >
                <View style={styles.testText}>
                  <Text style={styles.testName} numberOfLines={1}>{account.name}</Text>
                  <Text style={styles.testAbout} numberOfLines={2}>{account.about}</Text>
                </View>
                <Text style={styles.testGo}>Intră</Text>
              </Pressable>
            ))}
          </View>
        )}
        {/* Local demo: development / no Supabase config only (see AuthContext DEMO_AVAILABLE). */}
        {demoAvailable && (
          <Pressable style={styles.switchRow} onPress={enterGuest} accessibilityRole="button">
            <Text style={styles.switchLink}>Continuă în modul demo local</Text>
          </Pressable>
        )}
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  inner: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 48 },

  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.xxl },
  logo: { fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: 1.5, color: colors.text },
  brandTag: { backgroundColor: colors.pinkDim, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  brandTagText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.pink },

  heading: { fontFamily: fonts.extrabold, fontSize: 34, letterSpacing: -0.8, color: colors.text },
  sub: {
    fontFamily: fonts.regular, fontSize: 15, lineHeight: 23, color: colors.textMuted,
    marginTop: space.sm, marginBottom: space.xxl, maxWidth: 300,
  },

  form: { gap: space.md },
  input: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.sm, paddingHorizontal: space.lg, paddingVertical: 16,
    fontFamily: fonts.medium, fontSize: 16, color: colors.text,
  },
  inputFocused: { borderColor: colors.pink },
  error: { fontFamily: fonts.medium, fontSize: 13, color: '#FF6B6B', marginTop: -space.xs },

  btn: {
    backgroundColor: colors.pink, borderRadius: radius.sm, paddingVertical: 18,
    alignItems: 'center', marginTop: space.sm,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { fontFamily: fonts.bold, fontSize: 16, color: colors.onAccent, userSelect: 'none' },

  tests: { marginTop: space.xxl, gap: space.sm },
  testsTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  testsNote: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, color: colors.textMuted, marginBottom: space.xs },
  test: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  testText: { flex: 1 },
  testName: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  testAbout: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, color: colors.textMuted, marginTop: 2 },
  testGo: { fontFamily: fonts.bold, fontSize: 14, color: colors.pink, userSelect: 'none' },

  switchRow: { flexDirection: 'row', justifyContent: 'center', marginTop: space.xxl },
  switchText: { fontFamily: fonts.medium, fontSize: 15, color: colors.textMuted },
  switchLink: { color: colors.pink, fontFamily: fonts.semibold },
});
