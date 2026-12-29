import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../core/auth/auth.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { SessionRestoreService } from '../../../core/services/session-restore.service';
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
  IonFooter,
  IonIcon
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { analyticsOutline, bulbOutline, compassOutline } from 'ionicons/icons';

@Component({
  selector: 'app-ai-introduction',
  templateUrl: './ai-introduction.page.html',
  styleUrls: ['./ai-introduction.page.scss'],
  standalone: true,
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
    IonFooter,
    IonIcon
  ]
})
export class AiIntroductionPage {

  loading = false;
  errorMessage = '';

  readonly features = [
    { icon: 'analytics-outline', title: tr('Learns your habits'), description: tr('Spots patterns in how you spend') },
    { icon: 'bulb-outline', title: tr('Helps you save smarter'), description: tr('Personal tips based on your data') },
    { icon: 'compass-outline', title: tr('Keeps you on track'), description: tr('Gentle nudges before you overspend') },
  ];

  constructor(
    private router: Router,
    private readonly authService: AuthService,
    private readonly sessionRestoreService: SessionRestoreService,
    private readonly userStateService: UserStateService,
    private readonly userPreferencesService: UserPreferencesService,
    private readonly navigationFocusService: NavigationFocusService,
  ) {
    addIcons({ analyticsOutline, bulbOutline, compassOutline });
  }

  async continue() {
    if (this.loading) {
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.navigationFocusService.blurActiveElement();

    try {
      await new Promise(resolve => setTimeout(resolve, 700));

      const currentUser = this.authService.getCurrentUser();

      if (currentUser?.emailVerified) {
        const { backendUser } = await this.sessionRestoreService.restoreAuthenticatedSession();
        if (backendUser) {
          this.userStateService.setUser(backendUser);
        }
        await this.userPreferencesService.saveCompletedOnboardingFromLocalStorage();
        await this.router.navigateByUrl('/dashboard');
        return;
      }

      await this.router.navigateByUrl('/register');
    } catch {
      this.errorMessage = 'We couldn\'t connect right now. Please try again.';
    } finally {
      this.loading = false;
    }
  }
}
