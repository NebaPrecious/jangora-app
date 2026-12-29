import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonButton,
  IonProgressBar,
  IonFooter,
  IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmark } from 'ionicons/icons';

import { NavigationFocusService } from '../../../core/services/navigation-focus.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { LANGUAGE_OPTIONS } from '../../../core/i18n/i18n.service';
import { AppLanguage } from '../../../core/i18n/locale';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

/**
 * Set once this step is completed. UserPreferencesService.getNextOnboardingRoute() reads the same key
 * to send new people here before the goals step.
 */
export const LANGUAGE_CHOSEN_KEY = 'languageChosen';

/** First onboarding step: English or French. The app switches as soon as an option is tapped. */
@Component({
  selector: 'app-language',
  templateUrl: './language.page.html',
  styleUrls: ['./language.page.scss'],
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
    IonIcon,
  ],
})
export class LanguagePage {
  private readonly router = inject(Router);
  private readonly navigationFocusService = inject(NavigationFocusService);
  private readonly languageService = inject(LanguageService);

  readonly options = LANGUAGE_OPTIONS;
  /** Starts on the language the app is already in (the phone's, or the one picked on the welcome screen). */
  selected: AppLanguage = this.languageService.language;
  isNavigating = false;

  constructor() {
    addIcons({ checkmark });
  }

  select(language: AppLanguage): void {
    this.selected = language;
    void this.languageService.choose(language);
  }

  async continue(): Promise<void> {
    if (this.isNavigating) return;
    this.isNavigating = true;
    this.navigationFocusService.blurActiveElement();
    // Keeping the preselected language also counts as a choice: remember it on this device.
    void this.languageService.choose(this.selected);
    localStorage.setItem(LANGUAGE_CHOSEN_KEY, 'true');
    await this.router.navigateByUrl('/goal');
    this.isNavigating = false;
  }
}
