import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { NavigationFocusService } from '../../../core/services/navigation-focus.service';

import {
  IonContent,
  IonButton,
  IonIcon
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { flagOutline, receiptOutline, sparklesOutline, walletOutline } from 'ionicons/icons';

@Component({
  selector: 'app-welcome',
  templateUrl: './welcome.page.html',
  styleUrls: ['./welcome.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonContent,
    IonButton,
    IonIcon
  ]
})
export class WelcomePage {
  isNavigating = false;

  readonly benefits = [
    { icon: 'receipt-outline', label: 'Track your expenses effortlessly' },
    { icon: 'wallet-outline', label: 'Build smarter savings habits' },
    { icon: 'flag-outline', label: 'Reach your financial goals faster' },
    { icon: 'sparkles-outline', label: 'Get personalized AI guidance' },
  ];

  constructor(
    private router: Router,
    private readonly navigationFocusService: NavigationFocusService,
  ) {
    addIcons({ flagOutline, receiptOutline, sparklesOutline, walletOutline });
  }

  async goToGoal() {
    if (this.isNavigating) return;
    this.isNavigating = true;
    this.navigationFocusService.blurActiveElement();
    await this.router.navigateByUrl('/goal');
  }

  async goToLogin(event?: Event) {
    event?.preventDefault();
    if (this.isNavigating) return;
    this.isNavigating = true;
    this.navigationFocusService.blurActiveElement();
    try {
      await this.router.navigateByUrl('/login');
    } finally {
      this.isNavigating = false;
    }
  }

}
