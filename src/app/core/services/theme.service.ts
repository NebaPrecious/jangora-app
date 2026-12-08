import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

import {
  DARK_CLASS,
  THEME_STORAGE_KEY,
  ThemePreference,
  isDarkTheme,
  readThemePreference,
} from '../theme/theme';

/**
 * Light / dark / follow-the-phone. The choice lives on this device only
 * (localStorage), and index.html applies it before the app starts so the
 * wrong theme never flashes.
 */
@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly preferenceSubject = new BehaviorSubject<ThemePreference>(readThemePreference());
  private readonly systemQuery: MediaQueryList | null =
    typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

  readonly preference$ = this.preferenceSubject.asObservable();
  private readonly darkSubject = new BehaviorSubject<boolean>(this.isDark);

  /** Emits whenever the dark colors turn on or off (a new choice, or the phone changing while on "system"). */
  readonly isDark$ = this.darkSubject.asObservable();

  get preference(): ThemePreference {
    return this.preferenceSubject.getValue();
  }

  /** True when the dark colors are showing right now. */
  get isDark(): boolean {
    return isDarkTheme(this.preference, this.systemQuery?.matches ?? false);
  }

  /** Call once at startup: applies the saved choice and follows the phone while on "system". */
  init(): void {
    this.apply();
    this.systemQuery?.addEventListener('change', () => this.apply());
  }

  setPreference(preference: ThemePreference): void {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Storage can be unavailable (private mode); the choice still applies until the app closes.
    }

    this.preferenceSubject.next(preference);
    this.apply();
  }

  private apply(): void {
    const dark = this.isDark;
    const root = this.document.documentElement;

    root.classList.toggle(DARK_CLASS, dark);
    root.style.colorScheme = dark ? 'dark' : 'light';

    if (this.darkSubject.getValue() !== dark) {
      this.darkSubject.next(dark);
    }
  }
}
