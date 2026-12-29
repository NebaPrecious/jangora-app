import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  calendarOutline,
  checkmarkDoneOutline,
  documentTextOutline,
  flameOutline,
  notificationsOffOutline,
  notificationsOutline,
  receiptOutline,
  settingsOutline,
  sparklesOutline,
  trophyOutline,
  walletOutline,
  warningOutline,
} from 'ionicons/icons';

import { I18nService } from '../../core/i18n/i18n.service';
import { appLocale } from '../../core/i18n/locale';
import { tr } from '../../core/i18n/marker';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { AppNotification, AppNotificationType, NotificationsService } from '../../core/services/notifications.service';

interface AlertGroup {
  label: string;
  items: AppNotification[];
}

const TYPE_STYLE: Record<AppNotificationType, { icon: string; tile: string }> = {
  'daily-spending': { icon: 'receipt-outline', tile: '' },
  'daily-savings': { icon: 'wallet-outline', tile: '' },
  'budget-warning': { icon: 'warning-outline', tile: 'tile-warning' },
  'budget-exceeded': { icon: 'alert-circle-outline', tile: 'tile-danger' },
  'weekly-digest': { icon: 'calendar-outline', tile: 'tile-info' },
  'monthly-report': { icon: 'document-text-outline', tile: 'tile-info' },
  'savings-streak': { icon: 'flame-outline', tile: 'tile-gold' },
  'goal-achieved': { icon: 'trophy-outline', tile: 'tile-gold' },
  system: { icon: 'sparkles-outline', tile: '' },
};

const PAGE_SIZE = 30;

/** Alert history behind the bell icon (doc 3.1 "Notifications"). */
@Component({
  selector: 'app-alerts',
  standalone: true,
  templateUrl: './alerts.page.html',
  styleUrls: ['./alerts.page.scss'],
  imports: [
    CommonModule,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonSkeletonText,
    IonTitle,
    IonToolbar,
    TranslatePipe,
  ],
})
export class AlertsPage implements OnInit {
  private readonly router = inject(Router);
  private readonly notificationsService = inject(NotificationsService);
  private readonly i18n = inject(I18nService);

  groups: AlertGroup[] = [];
  loading = true;
  loadingMore = false;
  errorMessage = '';
  loadMoreError = '';
  unread = 0;
  private items: AppNotification[] = [];
  private page = 1;
  private totalPages = 1;

  constructor() {
    addIcons({
      alertCircleOutline,
      calendarOutline,
      checkmarkDoneOutline,
      documentTextOutline,
      flameOutline,
      notificationsOffOutline,
      notificationsOutline,
      receiptOutline,
      settingsOutline,
      sparklesOutline,
      trophyOutline,
      walletOutline,
      warningOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async refresh(event?: CustomEvent): Promise<void> {
    await this.load(false);
    (event?.target as HTMLIonRefresherElement | undefined)?.complete();
  }

  style(type: AppNotificationType) {
    return TYPE_STYLE[type] ?? TYPE_STYLE.system;
  }

  timeLabel(iso: string): string {
    const date = new Date(iso);
    const minutes = Math.round((Date.now() - date.getTime()) / 60000);
    if (minutes < 1) return this.i18n.t('Just now');
    if (minutes < 60) return this.i18n.t('{n} min ago', { n: minutes });
    const hours = Math.round(minutes / 60);
    if (hours < 24) return this.i18n.t('{n} h ago', { n: hours });
    return new Intl.DateTimeFormat(appLocale(), { day: 'numeric', month: 'short' }).format(date);
  }

  get hasMore(): boolean {
    return this.page < this.totalPages;
  }

  async loadMore(): Promise<void> {
    if (this.loadingMore || !this.hasMore) return;
    this.loadingMore = true;
    this.loadMoreError = '';
    try {
      const result = await this.notificationsService.getNotificationPage(this.page + 1, PAGE_SIZE);
      const known = new Set(this.items.map((item) => item.id));
      this.items = [...this.items, ...result.items.filter((item) => !known.has(item.id))];
      this.page = result.page;
      this.totalPages = result.totalPages;
      this.unread = result.unreadCount;
      this.buildGroups();
    } catch {
      this.loadMoreError = tr('We could not load older alerts. Please try again.');
    } finally {
      this.loadingMore = false;
    }
  }

  async open(item: AppNotification): Promise<void> {
    if (!item.read) {
      item.read = true;
      this.unread = Math.max(0, this.unread - 1);
      void this.notificationsService.markAsRead(item.id).catch(() => undefined);
    }
    if (item.route) {
      await this.router.navigateByUrl(item.route);
    }
  }

  async markAllRead(): Promise<void> {
    this.groups.forEach((group) => group.items.forEach((item) => (item.read = true)));
    this.unread = 0;
    await this.notificationsService.markAllAsRead().catch(() => undefined);
  }

  openSettings(): void {
    void this.router.navigateByUrl('/settings/notifications');
  }

  private async load(showSkeleton = true): Promise<void> {
    this.loading = showSkeleton;
    this.errorMessage = '';
    this.loadMoreError = '';
    try {
      const result = await this.notificationsService.getNotificationPage(1, PAGE_SIZE);
      this.items = result.items;
      this.page = result.page;
      this.totalPages = result.totalPages;
      this.unread = result.unreadCount;
      this.buildGroups();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : tr('We could not load your alerts.');
    } finally {
      this.loading = false;
    }
  }

  private buildGroups(): void {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const today = this.items.filter((item) => new Date(item.createdAt) >= startOfToday);
    const earlier = this.items.filter((item) => new Date(item.createdAt) < startOfToday);
    this.groups = [
      { label: tr('Today'), items: today },
      { label: tr('Earlier'), items: earlier },
    ].filter((group) => group.items.length);
  }
}
