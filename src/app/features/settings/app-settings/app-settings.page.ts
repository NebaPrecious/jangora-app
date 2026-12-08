import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  cashOutline,
  chevronForwardOutline,
  downloadOutline,
  informationCircleOutline,
  languageOutline,
  lockClosedOutline,
  moonOutline,
  notificationsOutline,
  phonePortraitOutline,
  sunnyOutline,
} from 'ionicons/icons';

import { SUPPORTED_CURRENCIES } from '../../../core/models/currencies';
import { FeedbackService } from '../../../core/services/feedback.service';
import { ThemePreference, ThemeService } from '../../../core/services/theme.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';

/** App settings (doc 2.8): theme, currency, language, data export. */
@Component({
  selector: 'app-app-settings',
  standalone: true,
  templateUrl: './app-settings.page.html',
  styleUrls: ['./app-settings.page.scss'],
  imports: [
    CommonModule,
    FormsModule,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSelect,
    IonSelectOption,
    IonTitle,
    IonToolbar,
  ],
})
export class AppSettingsPage implements OnInit {
  private readonly router = inject(Router);
  private readonly themeService = inject(ThemeService);
  private readonly preferencesService = inject(UserPreferencesService);
  private readonly feedbackService = inject(FeedbackService);

  readonly currencies = SUPPORTED_CURRENCIES;
  readonly themes: Array<{ id: ThemePreference; label: string; icon: string }> = [
    { id: 'light', label: 'Light', icon: 'sunny-outline' },
    { id: 'dark', label: 'Dark', icon: 'moon-outline' },
    { id: 'system', label: 'System', icon: 'phone-portrait-outline' },
  ];
  theme: ThemePreference = 'system';
  currency = 'XAF';
  savingCurrency = false;

  constructor() {
    addIcons({
      cashOutline,
      chevronForwardOutline,
      downloadOutline,
      informationCircleOutline,
      languageOutline,
      lockClosedOutline,
      moonOutline,
      notificationsOutline,
      phonePortraitOutline,
      sunnyOutline,
    });
  }

  ngOnInit(): void {
    this.theme = this.themeService.current;
    this.currency = this.preferencesService.getPreferences()?.preferredCurrency || localStorage.getItem('currency') || 'XAF';
  }

  setTheme(theme: ThemePreference): void {
    this.theme = theme;
    this.themeService.set(theme);
    void this.feedbackService.tap();
  }

  async changeCurrency(code: string): Promise<void> {
    if (!code) return;
    this.savingCurrency = true;
    try {
      const current = this.preferencesService.getPreferences() ?? (await this.preferencesService.getMyPreferences());
      await this.preferencesService.saveMyPreferences({
        primaryGoals: current.primaryGoals,
        preferredCurrency: code,
        incomeRange: current.incomeRange,
        notificationPreferences: current.notificationPreferences,
        onboardingCompleted: current.onboardingCompleted,
      });
      this.currency = code;
      await this.feedbackService.success(`Currency set to ${code}`);
    } catch (error) {
      await this.feedbackService.error(error instanceof Error ? error.message : 'Could not change currency.');
    } finally {
      this.savingCurrency = false;
    }
  }

  open(route: string): void {
    void this.router.navigateByUrl(route);
  }
}
