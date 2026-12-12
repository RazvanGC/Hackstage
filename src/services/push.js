// Push notifications. The database sends them (notifications table → Expo push
// service, see supabase/migrations/20261213000000_core_schema.sql); the app only
// registers this phone's token and opens the right screen on tap.
//
// Needs a development build (eas build --profile development): Expo Go on
// Android has no remote push since SDK 53, so there push quietly does nothing.
// Local notifications (src/services/notifications.js, the Journey reminders)
// work in Expo Go too.
import { LogBox, Platform } from 'react-native';
import { router } from 'expo-router';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { savePushToken } from './db';

const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

// Loaded lazily, on first use. In Expo Go only the local part is used: importing
// is safe there (expo-notifications 58 only warns; the push token calls are
// what throws on Android), so its two warnings about push are hidden.
let N = null;
export function notifications() {
  if (Platform.OS === 'web') return null;
  if (!N) {
    if (inExpoGo) {
      LogBox.ignoreLogs([
        '`expo-notifications` functionality is not fully supported in Expo Go',
        '[expo-notifications] Push notifications (remote notifications) are unavailable in Expo Go',
      ]);
    }
    N = require('expo-notifications');
    N.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  }
  return N;
}

// The Android channel and the permission (asked once), for push and local
// notifications alike. True when this phone may show notifications.
export async function allowNotifications() {
  const Notifications = notifications();
  if (!Notifications) return false;
  try {
    if (Platform.OS === 'android') {
      // Must exist before the permission prompt on Android 13+. "default" matches
      // the channelId the database puts in every push.
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Nibiru Heatmap',
        importance: Notifications.AndroidImportance.HIGH,
        lightColor: '#FFA0D1',
      });
    }
    let perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain) perm = await Notifications.requestPermissionsAsync();
    return perm.granted;
  } catch (e) {
    console.warn('[notifications] permission failed:', e?.message ?? e);
    return false;
  }
}

// Ask permission (once), get the Expo push token and store it for this user.
// Returns the token, or null when unavailable / refused. Not in Expo Go.
export async function registerForPush() {
  const Notifications = notifications();
  if (!Notifications || inExpoGo) return null;
  try {
    const Device = require('expo-device');
    if (!Device.isDevice) return null; // emulators get no push token

    if (!(await allowNotifications())) return null;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) {
      console.warn('[push] no EAS projectId: run `npx eas-cli@latest init` once.');
      return null;
    }
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await savePushToken(token, Platform.OS);
    return token;
  } catch (e) {
    console.warn('[push] registration failed:', e?.message ?? e);
    return null;
  }
}

// Tap on a notification → the post's comments, or the venue's stories.
export function listenForNotificationTaps() {
  const Notifications = notifications();
  if (!Notifications) return () => {};
  const open = (response) => {
    const data = response?.notification?.request?.content?.data ?? {};
    if (data.postId) router.push({ pathname: '/comments/[id]', params: { id: data.postId } });
    else if (data.venueId || data.areaId)
      router.push({ pathname: '/stage/[id]', params: { id: data.venueId ?? data.areaId } });
  };
  const sub = Notifications.addNotificationResponseReceivedListener(open);
  // App opened by tapping a notification while it was closed.
  Notifications.getLastNotificationResponseAsync?.().then((r) => r && open(r)).catch(() => {});
  return () => sub.remove();
}
