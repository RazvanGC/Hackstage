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

export default function Register() {
  const insets = useSafeAreaInsets();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(null);

  async function handleRegister() {
    if (!displayName.trim() || !email.trim() || !password || !confirm) {
      setError('Completează toate câmpurile.');
      return;
    }
    if (password !== confirm) {
      setError('Parolele nu coincid.');
      return;
    }
    if (password.length < 6) {
      setError('Parola trebuie să aibă cel puțin 6 caractere.');
      return;
    }
    setConfirmation('');
    setError('');
    setLoading(true);
    try {
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { display_name: displayName.trim() },
        },
      });
      if (err) setError(friendlyError(err.message));
      else if (!data.session) {
        setConfirmation('Verifică adresa ' + email.trim() + ' și confirmă contul din linkul primit. Apoi intră în cont.');
        setPassword('');
        setConfirm('');
      }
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

        <Text style={styles.heading}>Creează-ți contul.</Text>
        <Text style={styles.sub}>Fii prima persoană care postează de la scena ta preferată.</Text>

        <View style={styles.form}>
          <TextInput
            style={[styles.input, focused === 'name' && styles.inputFocused]}
            placeholder="Nume afișat"
            placeholderTextColor={colors.textFaint}
            value={displayName}
            onChangeText={setDisplayName}
            onFocus={() => setFocused('name')}
            onBlur={() => setFocused(null)}
            autoCapitalize="words"
            autoCorrect={false}
          />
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
          <TextInput
            style={[styles.input, focused === 'confirm' && styles.inputFocused]}
            placeholder="Confirmă parola"
            placeholderTextColor={colors.textFaint}
            value={confirm}
            onChangeText={setConfirm}
            onFocus={() => setFocused('confirm')}
            onBlur={() => setFocused(null)}
            secureTextEntry
          />

          {!!confirmation && <Text accessibilityLiveRegion="polite" style={{color:colors.blue}}>{confirmation}</Text>}
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={styles.btnText}>Creează cont</Text>
            )}
          </Pressable>
        </View>

        <Link href="/login" asChild>
          <Pressable style={styles.switchRow}>
            <Text style={styles.switchText}>Ai deja cont?</Text>
            <Text style={[styles.switchText, styles.switchLink]}> Intră în cont</Text>
          </Pressable>
        </Link>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function friendlyError(message) {
  if (message.includes('already registered') || message.includes('already been registered')) {
    return 'Există deja un cont cu acest email.';
  }
  if (message.includes('invalid') && message.includes('email')) {
    return 'Email invalid.';
  }
  if (message.includes('Password should be')) {
    return 'Parola trebuie să aibă cel puțin 6 caractere.';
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
