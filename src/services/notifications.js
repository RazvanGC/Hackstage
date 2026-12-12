import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';

// Cum arată notificările când app-ul e în prim-plan.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// Cere permisiuni și înregistrează token-ul în Supabase (tabel push_tokens).
// SQL necesar în Supabase:
//   create table push_tokens (
//     id uuid primary key default uuid_generate_v4(),
//     user_id uuid references auth.users on delete cascade,
//     token text not null,
//     created_at timestamptz default now(),
//     unique(user_id, token)
//   );
export async function registerForPushNotifications(userId) {
  if (Platform.OS === 'web') return null;

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') return null;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  const { data: tokenData } = await Notifications.getExpoPushTokenAsync(
    projectId ? { projectId } : undefined
  );
  const token = tokenData;
  if (!token) return null;

  if (supabase && userId) {
    await supabase
      .from('push_tokens')
      .upsert({ user_id: userId, token }, { onConflict: 'user_id,token' });
  }

  return token;
}

// Reminder cu 15 min înainte de un concert.
// event: { id, artist, time (string "19:30"), areaName, datetime (Date) }
export async function scheduleConcertReminder(event) {
  if (!event.datetime) return;
  const triggerDate = new Date(event.datetime.getTime() - 15 * 60 * 1000);
  if (triggerDate <= new Date()) return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Concert în 15 minute! 🎵',
      body: `${event.artist} începe la ${event.time} la ${event.areaName}.`,
      data: { type: 'concert_reminder', areaId: event.areaId, eventId: event.id },
    },
    trigger: { type: 'date', date: triggerDate },
  });
}

// Alertă imediată când o zonă depășește 80% din capacitate.
export async function sendCrowdAlert(area) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${area.name} se aglomerează! ⚠️`,
      body: 'Crowd-ul a depășit 80%. Mergi acum sau mai târziu.',
      data: { type: 'crowd_alert', areaId: area.id },
    },
    trigger: null,
  });
}

// Notificare la răspuns la comentariu.
export async function notifyCommentReply({ commenterName, postId, commentText }) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${commenterName} a comentat la postarea ta`,
      body: commentText,
      data: { type: 'comment_reply', postId },
    },
    trigger: null,
  });
}
