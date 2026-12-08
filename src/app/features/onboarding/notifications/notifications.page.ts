import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { NavigationFocusService } from '../../../core/services/navigation-focus.service';

import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonButton,
  IonProgressBar,
  IonFooter
} from '@ionic/angular/standalone';

import {
  NotificationSettings,
  allNotificationsOn,
  toNotificationSettings,
} from '../../../core/notifications/notification-types';
import {
  NotificationSwitchChange,
  NotificationSwitchesComponent,
} from '../../../shared/components/notification-switches/notification-switches.component';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-notifications',
  standalone: true,
  templateUrl: './notifications.page.html',
  styleUrls: ['./notifications.page.scss'],
  imports: [
    TranslatePipe,
    CommonModule,
    IonContent,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonButton,
    IonProgressBar,
    IonFooter,
    NotificationSwitchesComponent
  ]
})
export class NotificationsPage {
  isNavigating = false;

  /** Every type starts on; the user switches off what they don't want. */
  settings: NotificationSettings = this.readSavedSettings();

  constructor(
    private router: Router,
    private readonly navigationFocusService: NavigationFocusService,
  ) {}

  onSettingChange(change: NotificationSwitchChange): void {
    this.settings = { ...this.settings, [change.type]: change.enabled };
  }

  async continue() {
    if (this.isNavigating) return;
    this.isNavigating = true;
    this.navigationFocusService.blurActiveElement();
    localStorage.setItem('notificationSettings', JSON.stringify(this.settings));
    await this.router.navigateByUrl('/ai-introduction');
  }

  private readSavedSettings(): NotificationSettings {
    try {
      const raw = localStorage.getItem('notificationSettings');
      return raw ? toNotificationSettings(JSON.parse(raw)) : allNotificationsOn();
    } catch {
      return allNotificationsOn();
    }
  }
}
