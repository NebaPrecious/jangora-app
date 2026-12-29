import { Injectable, inject } from '@angular/core';
import { Subject } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { UserPreferencesService } from '../services/user-preferences.service';
import { I18nService } from './i18n.service';
import { AppLanguage } from './locale';

/**
 * What the language pickers (welcome screen, onboarding, App settings) call. Switches the app at once,
 * remembers the choice on this device and, when someone is signed in, saves it to their account so the
 * server writes AI replies, daily tips and notifications in the same language.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly i18n = inject(I18nService);
  private readonly authService = inject(AuthService);
  private readonly preferencesService = inject(UserPreferencesService);

  readonly language$ = this.i18n.language$;

  private readonly accountLanguageSubject = new Subject<AppLanguage>();
  /**
   * Emits after a language change has been saved to the account (or the save was skipped or failed),
   * so screens can reload texts the server writes in that language (daily tip, budget suggestions).
   */
  readonly accountLanguage$ = this.accountLanguageSubject.asObservable();

  get language(): AppLanguage {
    return this.i18n.language;
  }

  async choose(language: AppLanguage): Promise<void> {
    this.i18n.setLanguage(language);

    if (this.authService.getCurrentUser()) {
      // The app has already switched; if saving fails it is saved again at the next sign-in.
      await this.preferencesService.saveLanguage(language).catch(() => undefined);
    }

    this.accountLanguageSubject.next(language);
  }
}
