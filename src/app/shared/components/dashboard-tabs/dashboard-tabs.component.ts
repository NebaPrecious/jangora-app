import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  chatbubbleEllipsesOutline,
  chatbubblesOutline,
  personCircleOutline,
  homeOutline,
  pieChartOutline,
  receiptOutline,
  walletOutline,
} from 'ionicons/icons';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { tr } from '../../../core/i18n/marker';

@Component({
  selector: 'app-dashboard-tabs',
  standalone: true,
  imports: [CommonModule, IonIcon, TranslatePipe],
  templateUrl: './dashboard-tabs.component.html',
  styleUrls: ['./dashboard-tabs.component.scss'],
})
export class DashboardTabsComponent {
  private readonly router = inject(Router);

  readonly tabs = [
    { id: 'home', label: tr('Home'), icon: 'home-outline', route: '/home' },
    { id: 'expenses', label: tr('Expenses'), icon: 'receipt-outline', route: '/expenses' },
    { id: 'savings', label: tr('Savings'), icon: 'wallet-outline', route: '/savings' },
    { id: 'budget', label: tr('Budget'), icon: 'pie-chart-outline', route: '/budget' },
    { id: 'profile', label: tr('Profile'), icon: 'person-circle-outline', route: '/profile' },
  ];

  constructor() {
    addIcons({
      chatbubbleEllipsesOutline,
      chatbubblesOutline,
      personCircleOutline,
      homeOutline,
      pieChartOutline,
      receiptOutline,
      walletOutline,
    });
  }

  get activeTab(): string {
    const firstSegment = this.router.url.split('?')[0].split('/').filter(Boolean)[0];
    return firstSegment === 'dashboard' ? 'home' : firstSegment || 'home';
  }

  /** The floating chat button shows on every tab page except the chat itself. */
  get showChatButton(): boolean {
    return this.activeTab !== 'chat';
  }

  openChat(): void {
    void this.router.navigateByUrl('/chat');
  }

  setTab(route: string): void {
    void this.router.navigateByUrl(route);
  }
}
