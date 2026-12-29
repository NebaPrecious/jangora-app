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

import { I18nService, LANGUAGE_OPTIONS } from '../../../core/i18n/i18n.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { AppLanguage } from '../../../core/i18n/locale';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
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
    TranslatePipe,
  ],
})
export class AppSettingsPage implements OnInit {
  private readonly router = inject(Router);
  private readonly themeService = inject(ThemeService);
  private readonly preferencesService = inject(UserPreferencesService);
  private readonly feedbackService = inject(FeedbackService);
  private readonly languageService = inject(LanguageService);
  private readonly i18n = inject(I18nService);

  readonly currencies = SUPPORTED_CURRENCIES;
  readonly themes: Array<{ id: ThemePreference; label: string; icon: string }> = [
    { id: 'light', label: tr('Light'), icon: 'sunny-outline' },
    { id: 'dark', label: tr('Dark'), icon: 'moon-outline' },
    { id: 'system', label: tr('System'), icon: 'phone-portrait-outline' },
  ];
  /** Each language is written in its own language, so anyone can find theirs. */
  readonly languages = LANGUAGE_OPTIONS;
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

  get language(): AppLanguage {
    return this.languageService.language;
  }

  async changeLanguage(language: AppLanguage): Promise<void> {
    if (!language || language === this.language) return;
    await this.languageService.choose(language);
    void this.feedbackService.tap();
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
      await this.feedbackService.success(this.i18n.t('Currency set to {code}', { code }));
    } catch (error) {
      await this.feedbackService.error(error instanceof Error ? error.message : this.i18n.t('Could not change currency.'));
    } finally {
      this.savingCurrency = false;
    }
  }

  open(route: string): void {
    void this.router.navigateByUrl(route);
  }
}
