// Notifications on this phone. Push (remote) registration lives in ./push.js:
// the database sends likes / comments / follows through the Expo push service
// (table push_tokens, see supabase/migrations/20261213000000_core_schema.sql).
// The helpers below schedule local notifications (concert reminders, crowd alerts).
// They quietly do nothing in Expo Go / on web, where the native module is skipped.
import { notifications, registerForPush } from './push';

// Kept for older imports: registers this phone's push token for the signed-in user.
export const registerForPushNotifications = () => registerForPush();

// Reminder 15 min before a concert.
// event: { id, artist, time (string "19:30"), areaName, areaId, datetime (Date) }
export async function scheduleConcertReminder(event) {
  const Notifications = notifications();
  if (!Notifications || !event.datetime) return;
  const triggerDate = new Date(event.datetime.getTime() - 15 * 60 * 1000);
  if (triggerDate <= new Date()) return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Concert în 15 minute! 🎵',
      body: `${event.artist} începe la ${event.time} la ${event.areaName}.`,
      data: { type: 'concert_reminder', areaId: event.areaId, eventId: event.id },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: triggerDate },
  });
}

// Immediate alert when an area goes over 80% of capacity.
export async function sendCrowdAlert(area) {
  const Notifications = notifications();
  if (!Notifications) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${area.name} se aglomerează! ⚠️`,
      body: 'Crowd-ul a depășit 80%. Mergi acum sau mai târziu.',
      data: { type: 'crowd_alert', areaId: area.id },
    },
    trigger: null,
  });
}

// Reply to a comment (the server already pushes these; this is the local fallback).
export async function notifyCommentReply({ commenterName, postId, commentText }) {
  const Notifications = notifications();
  if (!Notifications) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${commenterName} a comentat la postarea ta`,
      body: commentText,
      data: { type: 'comment_reply', postId },
    },
    trigger: null,
  });
}
