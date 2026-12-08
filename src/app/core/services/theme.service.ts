import { Injectable } from '@angular/core';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'jangora-theme';

/**
 * Light / dark mode. Adds the `ion-palette-dark` class (Ionic's dark palette)
 * and our own dark tokens from variables.scss to <html>.
 */
@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  private preference: ThemePreference = 'system';

  init(): void {
    this.preference = this.readPreference();
    this.apply();
    this.media?.addEventListener?.('change', () => {
      if (this.preference === 'system') this.apply();
    });
  }

  get current(): ThemePreference {
    return this.preference;
  }

  get isDark(): boolean {
    return this.preference === 'dark' || (this.preference === 'system' && !!this.media?.matches);
  }

  set(preference: ThemePreference): void {
    this.preference = preference;
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // ignore storage errors
    }
    this.apply();
  }

  private apply(): void {
    document.documentElement.classList.toggle('ion-palette-dark', this.isDark);
    document.documentElement.style.colorScheme = this.isDark ? 'dark' : 'light';
  }

  private readPreference(): ThemePreference {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
    } catch {
      return 'system';
    }
  }
}
