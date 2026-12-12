import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from '@expo-google-fonts/manrope';
import { useEffect } from 'react';
import { AppStateProvider } from '../state/AppState';
// Imported here so the background location task is defined at startup (top-level scope).
import { startLocationTracking } from '../services/location';
import { colors } from '../theme';

export default function RootLayout() {
  // Location pings feed the heatmap, so they start as soon as the app opens.
  useEffect(() => {
    startLocationTracking();
  }, []);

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
    <SafeAreaProvider>
      <AppStateProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="post" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="previews" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        </Stack>
      </AppStateProvider>
    </SafeAreaProvider>
  );
}
