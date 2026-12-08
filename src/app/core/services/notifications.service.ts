import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';

/**
 * Alert endpoints:
 *   GET   /notifications              -> AppNotification[] (newest first)
 *   PATCH /notifications/:id/read     -> AppNotification
 *   POST  /notifications/read-all     -> { updated: number }
 *   GET   /notifications/settings     -> NotificationSettings
 *   PUT   /notifications/settings     -> NotificationSettings
 * Push delivery (FCM) is the backend's job; daily reminders are scheduled on
 * the device by LocalRemindersService.
 */
export type NotificationKind =
  | 'daily-spending'
  | 'daily-savings'
  | 'budget-warning'
  | 'budget-exceeded'
  | 'weekly-digest'
  | 'monthly-report'
  | 'savings-streak'
  | 'goal-achieved';

export type AppNotificationType = NotificationKind | 'system';

export interface AppNotification {
  id: string;
  type: AppNotificationType;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  /** Where tapping the alert should take the user. */
  route: string | null;
}

export interface NotificationSettings {
  enabled: Record<NotificationKind, boolean>;
  /** 24h "HH:mm" */
  dailySpendingTime: string;
  dailySavingsTime: string;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

export interface NotificationKindInfo {
  kind: NotificationKind;
  label: string;
  description: string;
  icon: string;
}

export const NOTIFICATION_KINDS: NotificationKindInfo[] = [
  { kind: 'daily-spending', label: 'Daily spending reminder', description: "Nudge to log today's expenses", icon: 'receipt-outline' },
  { kind: 'daily-savings', label: 'Daily savings nudge', description: 'Reminder to add to a savings goal', icon: 'wallet-outline' },
  { kind: 'budget-warning', label: 'Budget warnings', description: 'When a budget reaches 70% and 90%', icon: 'warning-outline' },
  { kind: 'budget-exceeded', label: 'Budget exceeded', description: 'As soon as you go over a budget', icon: 'alert-circle-outline' },
  { kind: 'weekly-digest', label: 'Weekly digest', description: 'Summary every Saturday evening', icon: 'calendar-outline' },
  { kind: 'monthly-report', label: 'Monthly report', description: 'Full summary on the 1st of each month', icon: 'document-text-outline' },
  { kind: 'savings-streak', label: 'Savings streaks', description: 'Celebrate consecutive saving days', icon: 'flame-outline' },
  { kind: 'goal-achieved', label: 'Goal achieved', description: 'When you complete a savings goal', icon: 'trophy-outline' },
];

export function defaultNotificationSettings(): NotificationSettings {
  return {
    enabled: {
      'daily-spending': true,
      'daily-savings': true,
      'budget-warning': true,
      'budget-exceeded': true,
      'weekly-digest': true,
      'monthly-report': true,
      'savings-streak': true,
      'goal-achieved': true,
    },
    dailySpendingTime: '20:00',
    dailySavingsTime: '19:00',
    quietHoursEnabled: true,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
  };
}

/** True when "HH:mm" falls inside the quiet window (which may cross midnight). */
export function isWithinQuietHours(time: string, settings: NotificationSettings): boolean {
  if (!settings.quietHoursEnabled) return false;
  const toMinutes = (value: string) => {
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
  };
  const value = toMinutes(time);
  const start = toMinutes(settings.quietHoursStart);
  const end = toMinutes(settings.quietHoursEnd);
  return start <= end ? value >= start && value < end : value >= start || value < end;
}

@Injectable({
  providedIn: 'root',
})
export class NotificationsService {
  private readonly http = inject(HttpClient);

  private readonly apiBaseUrl = API_BASE_URL;
  private readonly unreadCountSubject = new BehaviorSubject<number>(0);
  readonly unreadCount$ = this.unreadCountSubject.asObservable();

  async getNotifications(): Promise<AppNotification[]> {
    try {
      const items = await firstValueFrom(this.http.get<AppNotification[]>(`${this.apiBaseUrl}/notifications`));
      this.unreadCountSubject.next(items.filter((item) => !item.read).length);
      return items;
    } catch {
      throw new Error('We could not load your alerts. Please try again.');
    }
  }

  /** Refreshes the unread badge without throwing (used by the home screen bell). */
  async refreshUnreadCount(): Promise<void> {
    try {
      await this.getNotifications();
    } catch {
      // Keep the last known count.
    }
  }

  async markAsRead(id: string): Promise<void> {
    await firstValueFrom(this.http.patch<AppNotification>(`${this.apiBaseUrl}/notifications/${id}/read`, {}));
    this.unreadCountSubject.next(Math.max(0, this.unreadCountSubject.getValue() - 1));
  }

  async markAllAsRead(): Promise<void> {
    await firstValueFrom(this.http.post<{ updated: number }>(`${this.apiBaseUrl}/notifications/read-all`, {}));
    this.unreadCountSubject.next(0);
  }

  async getSettings(): Promise<NotificationSettings> {
    try {
      return await firstValueFrom(this.http.get<NotificationSettings>(`${this.apiBaseUrl}/notifications/settings`));
    } catch {
      throw new Error('We could not load your notification settings.');
    }
  }

  async saveSettings(settings: NotificationSettings): Promise<NotificationSettings> {
    try {
      return await firstValueFrom(this.http.put<NotificationSettings>(`${this.apiBaseUrl}/notifications/settings`, settings));
    } catch {
      throw new Error('We could not save your notification settings. Please try again.');
    }
  }
}
