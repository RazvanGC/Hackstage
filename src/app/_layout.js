import { useEffect } from 'react';
import { Stack, useGlobalSearchParams, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { AppStateProvider } from '../state/AppState';
import { ProfileProvider } from '../state/ProfileState';
import JourneyWatcher from '../components/journey/JourneyWatcher';
// Imported here so the background location task is defined at startup (top-level scope).
import { setLocationTrackingAllowed, startLocationTracking, stopLocationTracking } from '../services/location';
import { colors } from '../theme';
import { AuthProvider, useAuth } from '../context/AuthContext';

function AuthGuard({ children }) {
  const { user, guest } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const { next } = useGlobalSearchParams();

  useEffect(() => {
    if (user === undefined && !guest) return;
    const onAuthScreen = segments[0] === 'login' || segments[0] === 'register';
    // The organizer panel checks its own access (src/app/organizer.js).
    if (segments[0] === 'organizer') return;
    if (!user && !guest && !onAuthScreen) {
      router.replace('/login');
    } else if ((user || guest) && onAuthScreen) {
      // Back to the panel after signing in from it (/login?next=/organizer).
      router.replace(next === '/organizer' ? '/organizer' : '/');
    }
  }, [user, guest, segments, router, next]);

  // Location pings feed the heatmap: only for a signed-in account, not the
  // local demo (guest). Stopped on logout or when the account changes.
  useEffect(() => {
    const allowed = !!user?.id && !guest;
    setLocationTrackingAllowed(allowed);
    if (!allowed) {
      stopLocationTracking();
      return undefined;
    }
    let active = true;
    startLocationTracking()
      .then(() => {
        if (!active) stopLocationTracking();
      })
      .catch((error) => console.warn('[location] start failed:', error.message));
    return () => {
      active = false;
      stopLocationTracking();
    };
  }, [user?.id, guest]);

  return children;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <AuthProvider>
          <AuthGuard>
            <AppStateProvider>
              {/* Profile here (not only in the tabs): the Journey screen reads the saved concerts too. */}
              <ProfileProvider>
                {/* „Seara ta”: replanning by itself and the reminders, on every screen. */}
                <JourneyWatcher />
                <Stack
                  id="Root"
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.bg },
                    animation: 'fade',
                  }}
                >
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="login" options={{ animation: 'fade' }} />
                  <Stack.Screen name="register" options={{ animation: 'fade' }} />
                  <Stack.Screen name="notifications" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
                  <Stack.Screen name="post" options={{ presentation: 'fullScreenModal' }} />
                  <Stack.Screen name="previews" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
                  <Stack.Screen name="journey" options={{ presentation: 'fullScreenModal' }} />
                  <Stack.Screen name="moments" options={{ presentation: 'fullScreenModal' }} />
                  <Stack.Screen name="search" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
                  {/* Organizer panel: web only (npx expo start --web, then /organizer). */}
                  <Stack.Screen name="organizer" options={{ title: 'Nibiru · Organizator' }} />
                  <Stack.Screen name="stage/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
                  <Stack.Screen
                    name="comments/[id]"
                    options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }}
                  />
                </Stack>
              </ProfileProvider>
            </AppStateProvider>
          </AuthGuard>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
