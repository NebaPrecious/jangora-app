import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Capacitor } from '@capacitor/core';
import { NavigationFocusService } from '../../../core/services/navigation-focus.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { tr } from '../../../core/i18n/marker';

import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonButton,
  IonProgressBar,
  IonIcon,
  IonFooter
} from '@ionic/angular/standalone';

import { addIcons } from 'ionicons';
import {
  notificationsOutline,
  walletOutline,
  calendarOutline,
  analyticsOutline,
  checkmark,
  checkmarkDoneOutline,
  closeCircleOutline,
  informationCircleOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-notifications',
  standalone: true,
  templateUrl: './notifications.page.html',
  styleUrls: ['./notifications.page.scss'],
  imports: [
    CommonModule,
    TranslatePipe,
    IonContent,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonButton,
    IonProgressBar,
    IonIcon,
    IonFooter
  ]
})
export class NotificationsPage {
  isNavigating = false;

  // Titles are the values saved to the account (English); only the display is translated.
  notifications = [
    {
      title: tr('Smart Reminders'),
      subtitle: tr('Never miss a financial task'),
      icon: 'notifications-outline'
    },
    {
      title: tr('Savings Goal Alerts'),
      subtitle: tr('Stay on track with your goals'),
      icon: 'wallet-outline'
    },
    {
      title: tr('Bill Payment Reminders'),
      subtitle: tr('Avoid late payment fees'),
      icon: 'calendar-outline'
    },
    {
      title: tr('Weekly Financial Summary'),
      subtitle: tr('Receive your weekly money report'),
      icon: 'analytics-outline'
    }
  ];

  selected: string[] = [];

  /** Phone reminders need the installed app; in a browser they only show inside Jangora. */
  readonly onDevice = Capacitor.isNativePlatform();

  constructor(
    private router: Router,
    private readonly navigationFocusService: NavigationFocusService,
  ) {
    addIcons({
      notificationsOutline,
      walletOutline,
      calendarOutline,
      analyticsOutline,
      checkmark,
      checkmarkDoneOutline,
      closeCircleOutline,
      informationCircleOutline
    });
  }

  toggle(item: string) {
    const index = this.selected.indexOf(item);

    if (index > -1) {
      this.selected.splice(index, 1);
    } else {
      this.selected.push(item);
    }
  }

  isSelected(item: string) {
    return this.selected.includes(item);
  }

  get allSelected(): boolean {
    return this.notifications.every((item) => this.selected.includes(item.title));
  }

  /** Selects every option in one tap, or clears them all if everything is already selected. */
  toggleAll(): void {
    this.selected = this.allSelected ? [] : this.notifications.map((item) => item.title);
  }

  async continue() {
    if (this.isNavigating) return;
    this.isNavigating = true;
    this.navigationFocusService.blurActiveElement();
    localStorage.setItem('notifications', JSON.stringify(this.selected));
    await this.router.navigateByUrl('/ai-introduction');
  }
}
