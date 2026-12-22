import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { ISODate } from '../storage/types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

function dateAt(date: ISODate, hour: number, minute = 0): Date {
  const d = new Date(date + 'T00:00:00');
  d.setHours(hour, minute, 0, 0);
  return d;
}

// Section 16: 7 days and 1 day before a payment due date.
export async function schedulePaymentReminders(paymentId: string, dueDate: ISODate, label: string) {
  const due = new Date(dueDate + 'T09:00:00');
  const sevenDaysBefore = new Date(due.getTime() - 7 * 86400000);
  const oneDayBefore = new Date(due.getTime() - 1 * 86400000);
  const now = Date.now();

  for (const [when, tag] of [[sevenDaysBefore, '7 days'], [oneDayBefore, '1 day']] as const) {
    if (when.getTime() > now) {
      await Notifications.scheduleNotificationAsync({
        identifier: `payment-${paymentId}-${tag}`,
        content: { title: 'Upcoming payment', body: `${label} is due in ${tag}.` },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
      });
    }
  }
}

// Daily 9 AM overdue critical-task check.
export async function scheduleDailyOverdueCheck() {
  await Notifications.scheduleNotificationAsync({
    identifier: 'daily-overdue-check',
    content: { title: 'Checklist check-in', body: 'You have overdue critical tasks — take a look.' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 9,
      minute: 0,
    },
  });
}

// 14 days after the wedding date, prompt for vendor reviews.
export async function scheduleVendorReviewPrompt(weddingDate: ISODate) {
  const fireDate = dateAt(weddingDate, 10, 0);
  fireDate.setDate(fireDate.getDate() + 14);
  if (fireDate.getTime() <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    identifier: 'vendor-review-prompt',
    content: { title: "It's time to review your vendors!", body: 'Share how they did while it is fresh.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireDate },
  });
}

export async function cancelNotification(identifier: string) {
  await Notifications.cancelScheduledNotificationAsync(identifier);
}
