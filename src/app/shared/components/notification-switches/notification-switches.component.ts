import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  analyticsOutline,
  calendarOutline,
  flameOutline,
  receiptOutline,
  trophyOutline,
  walletOutline,
  warningOutline,
} from 'ionicons/icons';

import {
  NOTIFICATION_TYPE_OPTIONS,
  NotificationSettings,
  NotificationType,
} from '../../../core/notifications/notification-types';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

export interface NotificationSwitchChange {
  type: NotificationType;
  enabled: boolean;
}

/** One on/off switch per notification type. Used in onboarding and in Profile. */
@Component({
  selector: 'app-notification-switches',
  standalone: true,
  imports: [TranslatePipe, CommonModule, IonIcon],
  templateUrl: './notification-switches.component.html',
  styleUrls: ['./notification-switches.component.scss'],
})
export class NotificationSwitchesComponent {
  @Input({ required: true }) settings!: NotificationSettings;
  @Input() disabled = false;
  @Output() settingChange = new EventEmitter<NotificationSwitchChange>();

  readonly options = NOTIFICATION_TYPE_OPTIONS;

  constructor() {
    addIcons({
      alertCircleOutline,
      analyticsOutline,
      calendarOutline,
      flameOutline,
      receiptOutline,
      trophyOutline,
      walletOutline,
      warningOutline,
    });
  }

  onToggle(type: NotificationType, event: Event): void {
    this.settingChange.emit({ type, enabled: (event.target as HTMLInputElement).checked });
  }
}
