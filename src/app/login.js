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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { colors, fonts, radius, space } from '../theme';

export default function Login() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(null);

  async function handleLogin() {
    if (!email.trim() || !password) {
      setError('Completează emailul și parola.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (err) setError(friendlyError(err.message));
      // AuthGuard din _layout.js redirecționează automat spre / la schimbarea sesiunii
    } catch {
      setError('A apărut o eroare. Încearcă din nou.');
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

function friendlyError(message) {
  if (message.includes('Invalid login credentials') || message.includes('invalid_credentials')) {
    return 'Email sau parolă incorectă.';
  }
  if (message.includes('Email not confirmed')) {
    return 'Confirmă emailul înainte de a te autentifica.';
  }
  if (message.includes('Too many requests')) {
    return 'Prea multe încercări. Mai încearcă mai târziu.';
  }
  if (message.includes('network') || message.includes('fetch')) {
    return 'Problemă de rețea. Verifică conexiunea.';
  }
  return 'A apărut o eroare. Încearcă din nou.';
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
  btnText: { fontFamily: fonts.bold, fontSize: 16, color: colors.onAccent },

  switchRow: { flexDirection: 'row', justifyContent: 'center', marginTop: space.xxl },
  switchText: { fontFamily: fonts.medium, fontSize: 15, color: colors.textMuted },
  switchLink: { color: colors.pink, fontFamily: fonts.semibold },
});
