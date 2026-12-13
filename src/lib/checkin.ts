import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

// Date check-in. Everything stays on the phone: nothing about the date is sent to Highkey's servers.
// When the date starts, a reminder is set for the check-in time. The person shares their plans with a
// friend themselves (iPhone share sheet), and taps "I'm safe" when they are.

export type CheckIn = { with: string; where: string; endsAt: string; notificationId: string | null };
const KEY = 'highkey.checkin';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function getCheckIn(): Promise<CheckIn | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as CheckIn) : null;
  } catch { return null; }
}

export async function startCheckIn(withName: string, where: string, endsAt: Date): Promise<CheckIn> {
  let notificationId: string | null = null;
  try {
    const perm = await Notifications.requestPermissionsAsync();
    if (perm.granted) {
      notificationId = await Notifications.scheduleNotificationAsync({
        content: { title: 'Are you OK?', body: `How's it going with ${withName}? Open Highkey and tap "I'm safe", or get help.` },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endsAt },
      });
    }
  } catch { /* the check-in still works without the reminder */ }
  const c: CheckIn = { with: withName, where, endsAt: endsAt.toISOString(), notificationId };
  try { await AsyncStorage.setItem(KEY, JSON.stringify(c)); } catch { /* ignore */ }
  return c;
}

export async function endCheckIn() {
  const c = await getCheckIn();
  if (c?.notificationId) { try { await Notifications.cancelScheduledNotificationAsync(c.notificationId); } catch { /* ignore */ } }
  try { await AsyncStorage.removeItem(KEY); } catch { /* ignore */ }
}

export function friendMessage(c: { with: string; where: string; endsAt: string }) {
  const t = new Date(c.endsAt).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' });
  return `Hey, I'm on a date with ${c.with} from Highkey at ${c.where}. If you haven't heard from me by ${t}, please check on me.`;
}
