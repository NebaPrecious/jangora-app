import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom, timeout } from 'rxjs';
import { API_BASE_URL } from '../api/api.config';
import { AppLanguage } from '../i18n/locale';
import { I18nService, LANGUAGE_STORAGE_KEY, isAppLanguage } from '../i18n/i18n.service';
import { retryTransient, toFriendlyNetworkError } from '../errors/network-error.util';
import { NotificationSettings, toNotificationSettings } from '../notifications/notification-types';

export interface UserPreferencesPayload {
  primaryGoals: string[];
  preferredCurrency: string;
  /** Language of the app, and of the texts the server writes (chat replies, daily tip, notifications). */
  language?: AppLanguage;
  incomeRange: string | null;
  notificationPreferences: string[];
  /** On/off per notification type; types left out keep their current value. */
  notificationSettings?: Partial<NotificationSettings>;
  onboardingCompleted: boolean;
}

export interface BackendUserPreferences extends Omit<UserPreferencesPayload, 'notificationSettings'> {
  id: string | null;
  /** Always present from the API: the switch for every type, as saved or as implied by older choices. */
  notificationSettings?: NotificationSettings;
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
      this.reconcileLanguage(preferences);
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
            .put<BackendUserPreferences>(`${this.apiBaseUrl}/user-preferences/me`, payload)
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

  /** Saves just the language, leaving every other preference alone. */
  async saveLanguage(language: AppLanguage): Promise<BackendUserPreferences> {
    try {
      const preferences = await retryTransient(() =>
        firstValueFrom(
          this.http
            .put<BackendUserPreferences>(`${this.apiBaseUrl}/user-preferences/me`, { language })
            .pipe(timeout(this.requestTimeoutMs)),
        ),
      );
      this.setPreferences(preferences);
      return preferences;
    } catch (error) {
      throw toFriendlyNetworkError(error, 'We could not save your language. Please try again.');
    }
  }

  /** Saves just the preferred currency. Existing amounts are not converted. */
  async saveCurrency(preferredCurrency: string): Promise<BackendUserPreferences> {
    try {
      const preferences = await retryTransient(() =>
        firstValueFrom(
          this.http
            .put<BackendUserPreferences>(`${this.apiBaseUrl}/user-preferences/me`, { preferredCurrency })
            .pipe(timeout(this.requestTimeoutMs)),
        ),
      );
      this.setPreferences(preferences);
      return preferences;
    } catch (error) {
      throw toFriendlyNetworkError(error, 'We could not save your currency. Please try again.');
    }
  }

  /** Saves just the notification switches, leaving every other preference alone. */
  async saveNotificationSettings(settings: Partial<NotificationSettings>): Promise<BackendUserPreferences> {
    try {
      const preferences = await retryTransient(() =>
        firstValueFrom(
          this.http
            .put<BackendUserPreferences>(`${this.apiBaseUrl}/user-preferences/me`, { notificationSettings: settings })
            .pipe(timeout(this.requestTimeoutMs)),
        ),
      );
      this.setPreferences(preferences);
      return preferences;
    } catch (error) {
      throw toFriendlyNetworkError(error, 'We could not save your notification settings. Please try again.');
    }
  }

  async ensurePreferencesForAuthenticatedUser(): Promise<BackendUserPreferences> {
    const preferences = await this.getMyPreferences();

    if (!preferences.id) {
      return this.saveMyPreferences({
        primaryGoals: preferences.primaryGoals,
        preferredCurrency: preferences.preferredCurrency,
        ...this.languagePayload(),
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
      ...this.languagePayload(),
      incomeRange: localStorage.getItem('incomeRange'),
      notificationPreferences: this.readStringArray('notifications'),
      ...this.onboardingNotificationSettings(),
      onboardingCompleted,
    };
  }

  /** The language picked on this device, if any; the server keeps its default otherwise. */
  private languagePayload(): Pick<UserPreferencesPayload, 'language'> {
    const language = this.readSavedLanguage();
    return language ? { language } : {};
  }

  private readSavedLanguage(): AppLanguage | null {
    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      return isAppLanguage(saved) ? saved : null;
    } catch {
      return null;
    }
  }

  /**
   * A language picked on this device wins and is sent to the server; a device with no pick yet takes
   * the language saved on the account. Does nothing before the account has saved preferences, so a
   * language chosen before sign-up is not overwritten by the server default.
   */
  private reconcileLanguage(preferences: BackendUserPreferences): void {
    if (!preferences.id) return;

    const local = this.readSavedLanguage();
    const server = isAppLanguage(preferences.language) ? preferences.language : null;

    if (local && local !== server) {
      void this.saveLanguage(local).catch(() => undefined);
    } else if (!local && server) {
      this.i18n.setLanguage(server);
    }
  }

  private onboardingNotificationSettings(): Pick<UserPreferencesPayload, 'notificationSettings'> {
    const notificationSettings = this.readNotificationSettings();
    return notificationSettings ? { notificationSettings } : {};
  }

  getNextOnboardingRoute(preferences = this.getPreferences()): string {
    const localPayload = this.buildOnboardingPayload(false);
    const primaryGoals = preferences?.primaryGoals?.length ? preferences.primaryGoals : localPayload.primaryGoals;
    const preferredCurrency = preferences?.preferredCurrency || localPayload.preferredCurrency;
    const incomeRange = preferences?.incomeRange ?? localPayload.incomeRange;

    if (!primaryGoals.length) {
      return '/goal';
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

    if (preferences) {
      this.preserveOfflineDisplayValues(preferences);
    }
  }

  clearPreferences(): void {
    this.preferencesSubject.next(null);
  }

  private preserveOfflineDisplayValues(preferences: Pick<UserPreferencesPayload, 'primaryGoals' | 'preferredCurrency' | 'incomeRange' | 'notificationPreferences'> & { notificationSettings?: Partial<NotificationSettings> }): void {
    localStorage.setItem('primaryGoals', JSON.stringify(preferences.primaryGoals ?? []));
    localStorage.setItem('currency', preferences.preferredCurrency || 'XAF');

    if (preferences.incomeRange) {
      localStorage.setItem('incomeRange', preferences.incomeRange);
    }

    localStorage.setItem('notifications', JSON.stringify(preferences.notificationPreferences ?? []));

    if (preferences.notificationSettings) {
      localStorage.setItem('notificationSettings', JSON.stringify(preferences.notificationSettings));
    }
  }

  /** The switches picked during onboarding, or undefined if that step has not been done on this device. */
  private readNotificationSettings(): NotificationSettings | undefined {
    const rawValue = localStorage.getItem('notificationSettings');

    if (!rawValue) {
      return undefined;
    }

    try {
      return toNotificationSettings(JSON.parse(rawValue));
    } catch {
      return undefined;
    }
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
