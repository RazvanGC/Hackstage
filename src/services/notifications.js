// Notifications on this phone. Push (remote) registration lives in ./push.js:
// the database sends likes / comments / follows through the Expo push service
// (table push_tokens, see supabase/migrations/20261213000000_core_schema.sql).
// The helpers below schedule local notifications (concert reminders, crowd alerts,
// the Journey reminders). They work in Expo Go too; on web they quietly do nothing.
import { notifications, registerForPush } from './push';

// Kept for older imports: registers this phone's push token for the signed-in user.
export const registerForPushNotifications = () => registerForPush();

// ---- Journey („Seara ta”) ------------------------------------------------------

const JOURNEY = 'journey-';

// One reminder before each step („Pleacă spre Berăria în 5 min”), from
// src/components/journey/JourneyWatcher.js. list: [{ id: 'journey-…', date, title, body, stepId }].
// Replaces everything scheduled before for the journey; [] cancels it all.
// Call after allowNotifications() (push.js) said yes, except to cancel.
export async function scheduleJourneyReminders(list) {
  const Notifications = notifications();
  if (!Notifications) return;
  try {
    const keep = new Set(list.map((r) => r.id));
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => n.identifier.startsWith(JOURNEY) && !keep.has(n.identifier))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
    );
    for (const r of list) {
      // Same identifier: replaces the one scheduled before for that step.
      await Notifications.scheduleNotificationAsync({
        identifier: r.id,
        content: { title: r.title, body: r.body, sound: true, data: { type: 'journey', stepId: r.stepId } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.date, channelId: 'default' },
      });
    }
  } catch (e) {
    console.warn('[notifications] journey reminders failed:', e?.message ?? e);
  }
}

// Tap on a Journey reminder (also when it opened the app) → onOpen(stepId).
// The other notifications are handled by listenForNotificationTaps (push.js).
export function listenForJourneyTaps(onOpen) {
  const Notifications = notifications();
  if (!Notifications) return () => {};
  const open = (response) => {
    const data = response?.notification?.request?.content?.data ?? {};
    if (data.type !== 'journey') return false;
    onOpen(data.stepId);
    return true;
  };
  const sub = Notifications.addNotificationResponseReceivedListener(open);
  // Opened the app: handled once, not again when the screens remount (login).
  Notifications.getLastNotificationResponseAsync?.()
    .then((r) => r && open(r) && Notifications.clearLastNotificationResponseAsync?.())
    .catch(() => {});
  return () => sub.remove();
}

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
