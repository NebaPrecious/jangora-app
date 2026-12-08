import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { NotificationType } from '../notifications/notification-types';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  /** App screen to open when tapped, e.g. "/budget". */
  route: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsPage {
  data: AppNotification[];
  meta: { page: number; limit: number; total: number; totalPages: number; unreadCount: number };
}

@Injectable({
  providedIn: 'root',
})
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = API_BASE_URL;
  private readonly unreadCountSubject = new BehaviorSubject<number>(0);

  /** How many notifications are unread; drives the badge on the bell. */
  readonly unreadCount$ = this.unreadCountSubject.asObservable();

  get unreadCount(): number {
    return this.unreadCountSubject.getValue();
  }

  async getNotifications(page = 1, limit = 30): Promise<NotificationsPage> {
    try {
      const result = await firstValueFrom(
        this.http.get<NotificationsPage>(`${this.apiBaseUrl}/notifications`, {
          params: { page: String(page), limit: String(limit) },
        }),
      );
      this.unreadCountSubject.next(result.meta.unreadCount);
      return result;
    } catch {
      throw new Error('We could not load your notifications. Please try again.');
    }
  }

  /** Refreshes the badge. A failure keeps the last known count: the bell must never show an error. */
  async refreshUnreadCount(): Promise<number> {
    try {
      const { unreadCount } = await firstValueFrom(
        this.http.get<{ unreadCount: number }>(`${this.apiBaseUrl}/notifications/unread-count`),
      );
      this.unreadCountSubject.next(unreadCount);
    } catch {
      // Keep showing the last count.
    }

    return this.unreadCount;
  }

  async markRead(notification: AppNotification): Promise<AppNotification> {
    try {
      const updated = await firstValueFrom(
        this.http.post<AppNotification>(`${this.apiBaseUrl}/notifications/${notification.id}/read`, {}),
      );

      if (!notification.readAt) {
        this.unreadCountSubject.next(Math.max(0, this.unreadCount - 1));
      }

      return updated;
    } catch {
      throw new Error('We could not update that notification. Please try again.');
    }
  }

  async markAllRead(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${this.apiBaseUrl}/notifications/read-all`, {}));
      this.unreadCountSubject.next(0);
    } catch {
      throw new Error('We could not mark your notifications as read. Please try again.');
    }
  }

  /** Forget the badge when someone signs out. */
  reset(): void {
    this.unreadCountSubject.next(0);
  }
}
