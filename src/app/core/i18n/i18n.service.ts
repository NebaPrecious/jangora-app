import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

import { AppLanguage, LOCALES, setAppLocale } from './locale';
import { FR } from './translations.fr';

export type TranslateParams = Record<string, string | number> | ReadonlyArray<string | number>;

export const LANGUAGE_STORAGE_KEY = 'language';

export const LANGUAGE_OPTIONS: ReadonlyArray<{ code: AppLanguage; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
];

export function isAppLanguage(value: unknown): value is AppLanguage {
  return value === 'en' || value === 'fr';
}

/**
 * The app's texts are written in English; the English text itself is the key. A language other than
 * English looks the text up in its dictionary and falls back to the English text when it has no
 * entry, so a missing translation never shows a blank or a key.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly dictionaries: Record<AppLanguage, Record<string, string>> = { en: {}, fr: FR };
  private readonly languageSubject = new BehaviorSubject<AppLanguage>(this.initialLanguage());
  readonly language$ = this.languageSubject.asObservable();

  constructor() {
    this.apply(this.languageSubject.value);
  }

  get language(): AppLanguage {
    return this.languageSubject.value;
  }

  get locale(): string {
    return LOCALES[this.language];
  }

  /** Switches the language and remembers it on this device. */
  setLanguage(language: AppLanguage): void {
    if (!isAppLanguage(language)) return;

    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Private mode or full storage: the language still changes for this session.
    }

    if (language !== this.language) {
      this.apply(language);
      this.languageSubject.next(language);
    }
  }

  t(text: string, params?: TranslateParams): string {
    const translated = this.dictionaries[this.language][text] ?? text;
    return params ? this.interpolate(translated, params) : translated;
  }

  /** The saved language, else the device's if it is French, else English. */
  private initialLanguage(): AppLanguage {
    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isAppLanguage(saved)) return saved;
    } catch {
      // Fall through to the device language.
    }

    return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en';
  }

  private apply(language: AppLanguage): void {
    setAppLocale(language);
    document.documentElement.lang = language;
  }

  private interpolate(text: string, params: TranslateParams): string {
    return text.replace(/\{(\w+)\}/g, (slot, name: string) => {
      const value = (params as Record<string, string | number>)[name];
      return value === undefined || value === null ? slot : String(value);
    });
  }
}
