import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom, timeout } from 'rxjs';
import { API_BASE_URL } from '../api/api.config';
import { retryTransient, toFriendlyNetworkError } from '../errors/network-error.util';
import { I18nService } from '../i18n/i18n.service';
import { AppLanguage } from '../i18n/locale';

export interface UserPreferencesPayload {
  primaryGoals: string[];
  preferredCurrency: string;
  incomeRange: string | null;
  notificationPreferences: string[];
  onboardingCompleted: boolean;
}

export interface BackendUserPreferences extends UserPreferencesPayload {
  id: string | null;
  /** The language the server writes AI replies, tips and notifications in. */
  language?: AppLanguage;
}

@Injectable({
  providedIn: 'root',
})
export class UserPreferencesService {
  private readonly apiBaseUrl = API_BASE_URL;
  private readonly requestTimeoutMs = 12000;
  private readonly preferencesSubject = new BehaviorSubject<BackendUserPreferences | null>(null);
  readonly preferences$ = this.preferencesSubject.asObservable();

  private readonly i18n = inject(I18nService);

  constructor(private readonly http: HttpClient) {}

  getPreferences(): BackendUserPreferences | null {
    return this.preferencesSubject.getValue();
  }

  async getMyPreferences(): Promise<BackendUserPreferences> {
    try {
      const preferences = await retryTransient(() =>
        firstValueFrom(
          this.http.get<BackendUserPreferences>(`${this.apiBaseUrl}/user-preferences/me`).pipe(timeout(this.requestTimeoutMs)),
        ),
      );
      this.setPreferences(preferences);
      this.keepAccountLanguageInStep(preferences);
      return preferences;
    } catch (error) {
      throw toFriendlyNetworkError(error, 'We could not load your preferences. Please try again.');
    }
  }

  async saveMyPreferences(payload: UserPreferencesPayload): Promise<BackendUserPreferences> {
    try {
      const preferences = await retryTransient(() =>
        firstValueFrom(
          this.http
            .put<BackendUserPreferences>(`${this.apiBaseUrl}/user-preferences/me`, { ...payload, language: this.i18n.language })
            .pipe(timeout(this.requestTimeoutMs)),
        ),
      );
      this.setPreferences(preferences);
      this.preserveOfflineDisplayValues(preferences);
      return preferences;
    } catch (error) {
      throw toFriendlyNetworkError(error, 'We could not save your preferences. Please try again.');
    }
  }

  /** Saves only the language to the account. */
  async saveLanguage(language: AppLanguage): Promise<void> {
    try {
      const preferences = await firstValueFrom(
        this.http
          .put<BackendUserPreferences>(`${this.apiBaseUrl}/user-preferences/me`, { language })
          .pipe(timeout(this.requestTimeoutMs)),
      );
      this.preferencesSubject.next({ ...(this.getPreferences() ?? preferences), language: preferences.language ?? language });
    } catch (error) {
      throw toFriendlyNetworkError(error, 'We could not save your language. Please try again.');
    }
  }

  async ensurePreferencesForAuthenticatedUser(): Promise<BackendUserPreferences> {
    const preferences = await this.getMyPreferences();

    if (!preferences.id) {
      return this.saveMyPreferences({
        primaryGoals: preferences.primaryGoals,
        preferredCurrency: preferences.preferredCurrency,
        incomeRange: preferences.incomeRange,
        notificationPreferences: preferences.notificationPreferences,
        onboardingCompleted: preferences.onboardingCompleted,
      });
    }

    return preferences;
  }

  async saveCompletedOnboardingFromLocalStorage(): Promise<BackendUserPreferences> {
    return this.saveMyPreferences(this.buildOnboardingPayload(true));
  }

  hasLocalOnboardingValues(): boolean {
    const payload = this.buildOnboardingPayload(false);
    return !!payload.primaryGoals.length || !!payload.incomeRange || !!localStorage.getItem('currency');
  }

  buildOnboardingPayload(onboardingCompleted: boolean): UserPreferencesPayload {
    return {
      primaryGoals: this.readStringArray('primaryGoals'),
      preferredCurrency: localStorage.getItem('currency') || 'XAF',
      incomeRange: localStorage.getItem('incomeRange'),
      notificationPreferences: this.readStringArray('notifications'),
      onboardingCompleted,
    };
  }

  getNextOnboardingRoute(preferences = this.getPreferences()): string {
    const localPayload = this.buildOnboardingPayload(false);
    const primaryGoals = preferences?.primaryGoals?.length ? preferences.primaryGoals : localPayload.primaryGoals;
    const preferredCurrency = preferences?.preferredCurrency || localPayload.preferredCurrency;
    const incomeRange = preferences?.incomeRange ?? localPayload.incomeRange;

    if (!primaryGoals.length) {
      // Someone just starting picks their language first; the language step sets this flag when completed.
      return localStorage.getItem('languageChosen') ? '/goal' : '/language';
    }

    if (!preferredCurrency) {
      return '/currency';
    }

    if (!incomeRange) {
      return '/income';
    }

    return '/ai-introduction';
  }

  setPreferences(preferences: BackendUserPreferences | null): void {
    this.preferencesSubject.next(preferences);

    // Only mirror preferences that were actually saved. A brand-new account gets
    // empty defaults (id: null) from the API, and copying those would wipe the
    // goals/notification choices made during onboarding before they are saved.
    if (preferences && (preferences.id || preferences.onboardingCompleted)) {
      this.preserveOfflineDisplayValues(preferences);
    }
  }

  /**
   * The language picked on this device (or the phone's language) is the one the person reads, so the
   * account follows it: if they differ after sign-in, the account is updated quietly.
   */
  private keepAccountLanguageInStep(preferences: BackendUserPreferences): void {
    if (preferences.id && preferences.language && preferences.language !== this.i18n.language) {
      void this.saveLanguage(this.i18n.language).catch(() => undefined);
    }
  }

  clearPreferences(): void {
    this.preferencesSubject.next(null);
  }

  private preserveOfflineDisplayValues(preferences: UserPreferencesPayload): void {
    localStorage.setItem('primaryGoals', JSON.stringify(preferences.primaryGoals ?? []));
    localStorage.setItem('currency', preferences.preferredCurrency || 'XAF');

    if (preferences.incomeRange) {
      localStorage.setItem('incomeRange', preferences.incomeRange);
    }

    localStorage.setItem('notifications', JSON.stringify(preferences.notificationPreferences ?? []));
  }

  private readStringArray(key: string): string[] {
    const rawValue = localStorage.getItem(key);

    if (!rawValue) {
      return [];
    }

    try {
      const parsedValue = JSON.parse(rawValue);
      return Array.isArray(parsedValue)
        ? parsedValue.filter((item): item is string => typeof item === 'string')
        : [];
    } catch {
      return [];
    }
  }
}
