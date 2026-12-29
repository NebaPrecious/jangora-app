import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { skip } from 'rxjs';

import { I18nService } from '../i18n/i18n.service';
import { NotificationSettings, isWithinQuietHours } from './notifications.service';
import { StreakSummary } from './streak.service';
import { createNotificationCopy } from '../models/notification-copy';

const SPENDING_REMINDER_ID = 1001;
const SAVINGS_REMINDER_ID = 1002;
const STREAK_REMINDER_ID = 1003;

export type ReminderSyncResult = 'scheduled' | 'web' | 'denied' | 'error';

/**
 * Daily reminders scheduled on the device itself (doc Phase 1: "Local notifications:
 * daily reminders"). They work offline and need no server. In the browser this is
 * a no-op - reminders are delivered by the installed Android/iOS app.
 * Their texts are written in the app's language when they are scheduled, so a language change
 * schedules them again with the new wording.
 */
@Injectable({
  providedIn: 'root',
})
export class LocalRemindersService {
  private readonly i18n = inject(I18nService);
  private readonly copy = createNotificationCopy(this.i18n);
  /** What was last scheduled, to schedule it again in a new language. */
  private lastSettings: NotificationSettings | null = null;
  private lastStreak: StreakSummary | null = null;

  constructor() {
    this.i18n.language$.pipe(skip(1)).subscribe(() => void this.rescheduleInNewLanguage());
  }

  /** Tapping a reminder opens the screen it is about. Called once from AppComponent. */
  async listenForTaps(open: (route: string) => void): Promise<void> {
    if (!this.isSupported) return;
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
        const route = event.notification.extra?.route;
        if (typeof route === 'string') open(route);
      });
    } catch {
      // plugin unavailable
    }
  }

  get isSupported(): boolean {
    return Capacitor.isNativePlatform();
  }

  async sync(settings: NotificationSettings): Promise<ReminderSyncResult> {
    if (!this.isSupported) {
      return 'web';
    }

    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      let permission = await LocalNotifications.checkPermissions();
      if (permission.display !== 'granted') {
        permission = await LocalNotifications.requestPermissions();
      }
      if (permission.display !== 'granted') {
        return 'denied';
      }

      if (Capacitor.getPlatform() === 'android') {
        await this.ensureChannels();
      }
      await LocalNotifications.cancel({ notifications: [{ id: SPENDING_REMINDER_ID }, { id: SAVINGS_REMINDER_ID }] });

      const notifications = [];
      if (settings.enabled['daily-spending']) {
        notifications.push(
          this.daily(SPENDING_REMINDER_ID, settings.dailySpendingTime, settings, this.copy.dailySpendingReminder()),
        );
      }
      if (settings.enabled['daily-savings']) {
        notifications.push(
          this.daily(SAVINGS_REMINDER_ID, settings.dailySavingsTime, settings, this.copy.dailySavingsReminder()),
        );
      }
      if (notifications.length) {
        await LocalNotifications.schedule({ notifications });
      }
      this.lastSettings = settings;
      return 'scheduled';
    } catch {
      return 'error';
    }
  }

  /** Only reminders already scheduled (so permission is granted) are rewritten: no permission prompt here. */
  private async rescheduleInNewLanguage(): Promise<void> {
    if (!this.isSupported) return;
    if (this.lastSettings) await this.sync(this.lastSettings);
    if (this.lastStreak) await this.syncStreakReminder(this.lastStreak);
  }

  /**
   * "Your streak ends tonight": one reminder at 7 pm on the last day of the
   * current period, only while the period isn't saved yet.
   */
  async syncStreakReminder(summary: StreakSummary): Promise<void> {
    if (!this.isSupported) return;
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      await LocalNotifications.cancel({ notifications: [{ id: STREAK_REMINDER_ID }] });
      this.lastStreak = summary;
      if (summary.savedThisPeriod || !summary.currentStreak) return;
      const at = new Date(summary.periodEndsAt);
      at.setHours(19, 0, 0, 0);
      if (at.getTime() <= Date.now()) return;
      await LocalNotifications.schedule({
        notifications: [
          {
            id: STREAK_REMINDER_ID,
            channelId: 'jangora-reminders',
            smallIcon: 'ic_stat_jangora',
            iconColor: '#40916C',
            ...this.copy.streakAtRisk(summary.currentStreak, summary.frequency),
            schedule: { at, allowWhileIdle: true },
            extra: { route: '/savings/streak' },
          },
        ],
      });
    } catch {
      // Notifications unavailable - the in-app alert still covers it.
    }
  }

  /** Builds a repeating daily reminder, moved to the end of quiet hours if needed. */
  private daily(id: number, time: string, settings: NotificationSettings, copy: { title: string; body: string }) {
    const deliverAt = isWithinQuietHours(time, settings) ? settings.quietHoursEnd : time;
    const [hour, minute] = deliverAt.split(':').map(Number);
    return {
      id,
      ...copy,
      channelId: 'jangora-reminders',
      smallIcon: 'ic_stat_jangora',
      iconColor: '#40916C',
      schedule: { on: { hour, minute }, repeats: true, allowWhileIdle: true },
      extra: { route: id === SPENDING_REMINDER_ID ? '/home' : '/savings/streak' },
    };
  }

  /**
   * Android notification channels: users see these names in system settings,
   * so they are clear and grouped by importance.
   */
  private async ensureChannels(): Promise<void> {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.createChannel({
      id: 'jangora-reminders',
      name: this.i18n.t('Reminders'),
      description: this.i18n.t('Daily spending and savings reminders, streak reminders'),
      importance: 3,
      visibility: 0,
      lights: true,
      lightColor: '#52B788',
      vibration: true,
    });
    await LocalNotifications.createChannel({
      id: 'jangora-alerts',
      name: this.i18n.t('Budget & goal alerts'),
      description: this.i18n.t('Budget warnings, overspending, goals reached and badges'),
      importance: 4,
      visibility: 0,
      vibration: true,
    });
  }
}
