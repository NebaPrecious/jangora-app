import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSkeletonText,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  calendarOutline,
  documentTextOutline,
  flameOutline,
  informationCircleOutline,
  moonOutline,
  receiptOutline,
  trophyOutline,
  walletOutline,
  warningOutline,
} from 'ionicons/icons';

import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { FeedbackService } from '../../../core/services/feedback.service';
import { LocalRemindersService } from '../../../core/services/local-reminders.service';
import {
  NOTIFICATION_KINDS,
  NotificationSettings,
  NotificationsService,
  defaultNotificationSettings,
  isWithinQuietHours,
} from '../../../core/services/notifications.service';

/** Notification preferences (doc 2.6): per-type toggles, reminder times, quiet hours. */
@Component({
  selector: 'app-notification-settings',
  standalone: true,
  templateUrl: './notification-settings.page.html',
  styleUrls: ['./notification-settings.page.scss'],
  imports: [
    CommonModule,
    FormsModule,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSkeletonText,
    IonSpinner,
    IonTitle,
    IonToggle,
    IonToolbar,
    TranslatePipe,
  ],
})
export class NotificationSettingsPage implements OnInit {
  private readonly notificationsService = inject(NotificationsService);
  private readonly remindersService = inject(LocalRemindersService);
  private readonly feedbackService = inject(FeedbackService);
  private readonly i18n = inject(I18nService);

  readonly kinds = NOTIFICATION_KINDS;
  settings: NotificationSettings = defaultNotificationSettings();
  loading = true;
  saving = false;
  errorMessage = '';

  constructor() {
    addIcons({
      alertCircleOutline,
      calendarOutline,
      documentTextOutline,
      flameOutline,
      informationCircleOutline,
      moonOutline,
      receiptOutline,
      trophyOutline,
      walletOutline,
      warningOutline,
    });
  }

  get remindersOnDevice(): boolean {
    return this.remindersService.isSupported;
  }

  get spendingInQuietHours(): boolean {
    return this.settings.enabled['daily-spending'] && isWithinQuietHours(this.settings.dailySpendingTime, this.settings);
  }

  get savingsInQuietHours(): boolean {
    return this.settings.enabled['daily-savings'] && isWithinQuietHours(this.settings.dailySavingsTime, this.settings);
  }

  async ngOnInit(): Promise<void> {
    try {
      this.settings = { ...defaultNotificationSettings(), ...(await this.notificationsService.getSettings()) };
    } catch (error) {
      // Fall back to the choices last saved on this device, if any.
      const cached = this.notificationsService.getCachedSettings();
      if (cached) {
        this.settings = cached;
      } else {
        this.errorMessage = error instanceof Error ? error.message : 'We could not load your settings.';
      }
    } finally {
      this.loading = false;
    }
  }

  async save(): Promise<void> {
    this.saving = true;
    this.errorMessage = '';
    let savedOnServer = true;
    try {
      this.settings = await this.notificationsService.saveSettings(this.settings);
    } catch {
      savedOnServer = false;
    }

    try {
      // Device reminders follow the choices even when the server could not be reached.
      const result = await this.remindersService.sync(this.settings).catch(() => 'error' as const);
      if (!savedOnServer) {
        this.errorMessage = this.remindersOnDevice
          ? 'Your reminders on this phone were updated, but we could not save your settings to your account. Please try again.'
          : 'We could not save your notification settings. Please try again.';
      } else if (result === 'denied') {
        await this.feedbackService.error(this.i18n.t('Saved, but notifications are blocked. Allow them in your phone settings.'));
      } else {
        await this.feedbackService.success(this.i18n.t('Notification settings saved'));
      }
    } finally {
      this.saving = false;
    }
  }
}
