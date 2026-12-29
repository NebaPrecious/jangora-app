import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { tr } from '../i18n/marker';

/**
 * Alert endpoints:
 *   GET  /notifications?page=&limit=  -> { data: ApiNotification[], meta: { page, limit, total, totalPages, unreadCount } }
 *   GET  /notifications/unread-count  -> { unreadCount }
 *   POST /notifications/:id/read      -> ApiNotification
 *   POST /notifications/read-all      -> { updated: number }
 *   GET  /notifications/settings      -> NotificationSettings
 *   PUT  /notifications/settings      -> NotificationSettings
 * Server types are snake_case (budget_warning) and are mapped to the app's kebab-case kinds.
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

export interface NotificationPage {
  items: AppNotification[];
  page: number;
  totalPages: number;
  total: number;
  unreadCount: number;
}

interface ApiNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  route: string | null;
  readAt: string | null;
  createdAt: string;
}

interface ApiNotificationList {
  data: ApiNotification[];
  meta: { page: number; limit: number; total: number; totalPages: number; unreadCount: number };
}

/** Server type -> app kind. Anything unknown shows as a general "system" alert. */
const SERVER_TYPES: Record<string, NotificationKind> = {
  daily_spending_reminder: 'daily-spending',
  daily_savings_nudge: 'daily-savings',
  budget_warning: 'budget-warning',
  budget_exceeded: 'budget-exceeded',
  weekly_digest: 'weekly-digest',
  monthly_report: 'monthly-report',
  savings_streak: 'savings-streak',
  goal_achieved: 'goal-achieved',
};

export function mapNotificationType(type: string | null | undefined): AppNotificationType {
  return (type && SERVER_TYPES[type]) || 'system';
}

export function mapNotification(raw: ApiNotification): AppNotification {
  return {
    id: raw.id,
    type: mapNotificationType(raw.type),
    title: raw.title,
    body: raw.body,
    createdAt: raw.createdAt,
    read: !!raw.readAt,
    route: raw.route ?? null,
  };
}

/** Last settings seen or saved on this device, used when the server cannot be reached. */
const SETTINGS_CACHE_KEY = 'jangora.notificationSettings';

export interface NotificationSettings {
  enabled: Record<NotificationKind, boolean>;
  /** 24h "HH:mm" */
  dailySpendingTime: string;
  dailySavingsTime: string;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

/** Labels and descriptions are English; show them through `| t`. */
export interface NotificationKindInfo {
  kind: NotificationKind;
  label: string;
  description: string;
  icon: string;
}

export const NOTIFICATION_KINDS: NotificationKindInfo[] = [
  { kind: 'daily-spending', label: tr('Daily spending reminder'), description: tr("Nudge to log today's expenses"), icon: 'receipt-outline' },
  { kind: 'daily-savings', label: tr('Daily savings nudge'), description: tr('Reminder to add to a savings goal'), icon: 'wallet-outline' },
  { kind: 'budget-warning', label: tr('Budget warnings'), description: tr('When a budget reaches 70% and 90%'), icon: 'warning-outline' },
  { kind: 'budget-exceeded', label: tr('Budget exceeded'), description: tr('As soon as you go over a budget'), icon: 'alert-circle-outline' },
  { kind: 'weekly-digest', label: tr('Weekly digest'), description: tr('Summary every Saturday evening'), icon: 'calendar-outline' },
  { kind: 'monthly-report', label: tr('Monthly report'), description: tr('Full summary on the 1st of each month'), icon: 'document-text-outline' },
  { kind: 'savings-streak', label: tr('Savings streaks'), description: tr('Celebrate consecutive saving days'), icon: 'flame-outline' },
  { kind: 'goal-achieved', label: tr('Goal achieved'), description: tr('When you complete a savings goal'), icon: 'trophy-outline' },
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

  /** Last known number of unread alerts. */
  get unreadCount(): number {
    return this.unreadCountSubject.getValue();
  }

  async getNotificationPage(page = 1, limit = 30): Promise<NotificationPage> {
    try {
      const params = new HttpParams().set('page', page).set('limit', limit);
      const result = await firstValueFrom(this.http.get<ApiNotificationList>(`${this.apiBaseUrl}/notifications`, { params }));
      const items = (result?.data ?? []).map(mapNotification);
      const unreadCount = result?.meta?.unreadCount ?? items.filter((item) => !item.read).length;
      this.unreadCountSubject.next(unreadCount);
      return {
        items,
        page: result?.meta?.page ?? page,
        totalPages: result?.meta?.totalPages ?? 1,
        total: result?.meta?.total ?? items.length,
        unreadCount,
      };
    } catch {
      throw new Error('We could not load your alerts. Please try again.');
    }
  }

  /** Newest alerts first (first page). */
  async getNotifications(): Promise<AppNotification[]> {
    return (await this.getNotificationPage()).items;
  }

  /** Refreshes the unread badge without throwing (used by the home screen bell). */
  async refreshUnreadCount(): Promise<void> {
    try {
      const result = await firstValueFrom(this.http.get<{ unreadCount: number }>(`${this.apiBaseUrl}/notifications/unread-count`));
      this.unreadCountSubject.next(Math.max(0, Number(result?.unreadCount) || 0));
    } catch {
      // Keep the last known count.
    }
  }

  async markAsRead(id: string): Promise<void> {
    await firstValueFrom(this.http.post<ApiNotification>(`${this.apiBaseUrl}/notifications/${encodeURIComponent(id)}/read`, {}));
    this.unreadCountSubject.next(Math.max(0, this.unreadCountSubject.getValue() - 1));
  }

  async markAllAsRead(): Promise<void> {
    await firstValueFrom(this.http.post<{ updated: number }>(`${this.apiBaseUrl}/notifications/read-all`, {}));
    this.unreadCountSubject.next(0);
  }

  async getSettings(): Promise<NotificationSettings> {
    try {
      const settings = this.withDefaults(
        await firstValueFrom(this.http.get<NotificationSettings>(`${this.apiBaseUrl}/notifications/settings`)),
      );
      this.cacheSettings(settings);
      return settings;
    } catch {
      throw new Error('We could not load your notification settings.');
    }
  }

  async saveSettings(settings: NotificationSettings): Promise<NotificationSettings> {
    // Remember the choice on this device first, so reminders follow it even if the server is down.
    this.cacheSettings(settings);
    try {
      const saved = this.withDefaults(
        await firstValueFrom(this.http.put<NotificationSettings>(`${this.apiBaseUrl}/notifications/settings`, settings)),
      );
      this.cacheSettings(saved);
      return saved;
    } catch {
      throw new Error('We could not save your notification settings. Please try again.');
    }
  }

  /** Settings last seen or saved on this device, or null. */
  getCachedSettings(): NotificationSettings | null {
    try {
      const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
      return raw ? this.withDefaults(JSON.parse(raw) as Partial<NotificationSettings>) : null;
    } catch {
      return null;
    }
  }

  private cacheSettings(settings: NotificationSettings): void {
    try {
      localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings));
    } catch {
      // Storage full or unavailable: nothing else to do.
    }
  }

  private withDefaults(settings: Partial<NotificationSettings> | null | undefined): NotificationSettings {
    const defaults = defaultNotificationSettings();
    return { ...defaults, ...(settings ?? {}), enabled: { ...defaults.enabled, ...(settings?.enabled ?? {}) } };
  }
}
