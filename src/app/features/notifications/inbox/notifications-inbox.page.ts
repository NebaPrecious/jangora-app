import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  analyticsOutline,
  calendarOutline,
  chevronForwardOutline,
  flameOutline,
  notificationsOutline,
  receiptOutline,
  trophyOutline,
  walletOutline,
  warningOutline,
} from 'ionicons/icons';

import { notificationIcon } from '../../../core/notifications/notification-types';
import { AppNotification, NotificationsService } from '../../../core/services/notifications.service';
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';

const PAGE_SIZE = 30;

/** "Just now", "5 min ago", "3 h ago", "Yesterday", or the date. */
export function timeAgo(isoDate: string, now = new Date()): string {
  const date = new Date(isoDate);
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);

  if (Number.isNaN(minutes) || minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;

  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;

  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

@Component({
  selector: 'app-notifications-inbox',
  standalone: true,
  imports: [
    CommonModule,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSpinner,
    IonToolbar,
    DashboardTabsComponent,
  ],
  templateUrl: './notifications-inbox.page.html',
  styleUrls: ['./notifications-inbox.page.scss'],
})
export class NotificationsInboxPage {
  private readonly notificationsService = inject(NotificationsService);
  private readonly router = inject(Router);

  notifications: AppNotification[] = [];
  isLoading = true;
  isLoadingMore = false;
  isMarkingAll = false;
  errorMessage = '';
  unreadCount = 0;
  hasMore = false;
  private page = 1;

  constructor() {
    addIcons({
      alertCircleOutline,
      analyticsOutline,
      calendarOutline,
      chevronForwardOutline,
      flameOutline,
      notificationsOutline,
      receiptOutline,
      trophyOutline,
      walletOutline,
      warningOutline,
    });
  }

  async ionViewWillEnter(): Promise<void> {
    await this.load(this.notifications.length === 0);
  }

  async load(showSpinner = true): Promise<void> {
    this.isLoading = showSpinner;
    this.errorMessage = '';
    this.page = 1;

    try {
      const result = await this.notificationsService.getNotifications(1, PAGE_SIZE);
      this.notifications = result.data;
      this.unreadCount = result.meta.unreadCount;
      this.hasMore = result.meta.page < result.meta.totalPages;
    } catch (error) {
      this.errorMessage = (error as Error).message;
    } finally {
      this.isLoading = false;
    }
  }

  async loadMore(): Promise<void> {
    if (this.isLoadingMore || !this.hasMore) return;

    this.isLoadingMore = true;

    try {
      const result = await this.notificationsService.getNotifications(this.page + 1, PAGE_SIZE);
      this.page = result.meta.page;
      this.notifications = [...this.notifications, ...result.data];
      this.unreadCount = result.meta.unreadCount;
      this.hasMore = result.meta.page < result.meta.totalPages;
    } catch (error) {
      this.errorMessage = (error as Error).message;
    } finally {
      this.isLoadingMore = false;
    }
  }

  async open(notification: AppNotification): Promise<void> {
    if (!notification.readAt) {
      try {
        const updated = await this.notificationsService.markRead(notification);
        this.notifications = this.notifications.map((item) => (item.id === updated.id ? updated : item));
        this.unreadCount = this.notificationsService.unreadCount;
      } catch {
        // Opening the screen matters more than marking it read; it stays unread and can be retried.
      }
    }

    if (notification.route) {
      await this.router.navigateByUrl(notification.route);
    }
  }

  async markAllRead(): Promise<void> {
    if (this.isMarkingAll || this.unreadCount === 0) return;

    this.isMarkingAll = true;
    this.errorMessage = '';

    try {
      await this.notificationsService.markAllRead();
      const readAt = new Date().toISOString();
      this.notifications = this.notifications.map((item) => (item.readAt ? item : { ...item, readAt }));
      this.unreadCount = 0;
    } catch (error) {
      this.errorMessage = (error as Error).message;
    } finally {
      this.isMarkingAll = false;
    }
  }

  iconFor(notification: AppNotification): string {
    return notificationIcon(notification.type);
  }

  timeAgo(notification: AppNotification): string {
    return timeAgo(notification.createdAt);
  }

  trackById(_index: number, notification: AppNotification): string {
    return notification.id;
  }
}
