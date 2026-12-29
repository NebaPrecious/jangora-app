import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { NavigationFocusService } from '../../../core/services/navigation-focus.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { LANGUAGE_OPTIONS } from '../../../core/i18n/i18n.service';
import { AppLanguage } from '../../../core/i18n/locale';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

import {
  IonContent,
  IonButton,
  IonIcon
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { shieldCheckmarkOutline } from 'ionicons/icons';

@Component({
  selector: 'app-welcome',
  templateUrl: './welcome.page.html',
  styleUrls: ['./welcome.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    TranslatePipe,
    IonContent,
    IonButton,
    IonIcon
  ]
})
export class WelcomePage {
  isNavigating = false;
  readonly languages = LANGUAGE_OPTIONS;
  private readonly languageService = inject(LanguageService);

  constructor(
    private router: Router,
    private readonly navigationFocusService: NavigationFocusService,
  ) {
    addIcons({ shieldCheckmarkOutline });
  }

  get language(): AppLanguage {
    return this.languageService.language;
  }

  /** EN / FR switch in the top corner: the page changes language at once. */
  chooseLanguage(language: AppLanguage): void {
    void this.languageService.choose(language);
  }

  /** Onboarding starts with the language step (the current language is preselected there). */
  async getStarted() {
    if (this.isNavigating) return;
    this.isNavigating = true;
    this.navigationFocusService.blurActiveElement();
    await this.router.navigateByUrl('/language');
    this.isNavigating = false;
  }

  async goToLogin() {
    if (this.isNavigating) return;
    this.isNavigating = true;
    this.navigationFocusService.blurActiveElement();
    await this.router.navigateByUrl('/login');
    this.isNavigating = false;
  }

}
