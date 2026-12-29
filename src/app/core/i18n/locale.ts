export type AppLanguage = 'en' | 'fr';

export const LOCALES: Record<AppLanguage, string> = { en: 'en-US', fr: 'fr-FR' };

let currentLocale = LOCALES.en;

/** Locale used when formatting numbers and dates, so they follow the app's language (not the browser's). */
export function appLocale(): string {
  return currentLocale;
}

/** Called by I18nService whenever the language changes. */
export function setAppLocale(language: AppLanguage): void {
  currentLocale = LOCALES[language];
}

/** The app's current language, for plain functions that cannot inject I18nService. */
export function appLanguage(): AppLanguage {
  return currentLocale === LOCALES.fr ? 'fr' : 'en';
}
