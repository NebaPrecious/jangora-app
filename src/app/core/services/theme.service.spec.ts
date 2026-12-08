import { TestBed } from '@angular/core/testing';

import { THEME_STORAGE_KEY } from '../theme/theme';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  const root = document.documentElement;
  let systemDark: boolean;
  let changeListener: (() => void) | null;

  function createService(): ThemeService {
    changeListener = null;
    spyOn(window, 'matchMedia').and.callFake(
      () =>
        ({
          get matches() {
            return systemDark;
          },
          addEventListener: (_type: string, listener: () => void) => (changeListener = listener),
        }) as unknown as MediaQueryList,
    );

    return TestBed.inject(ThemeService);
  }

  beforeEach(() => {
    systemDark = false;
    localStorage.removeItem(THEME_STORAGE_KEY);
    root.classList.remove('ion-palette-dark');
    root.style.colorScheme = '';
  });

  afterEach(() => {
    localStorage.removeItem(THEME_STORAGE_KEY);
    root.classList.remove('ion-palette-dark');
    root.style.colorScheme = '';
  });

  it('follows the phone by default', () => {
    systemDark = true;
    const service = createService();

    service.init();

    expect(service.preference).toBe('system');
    expect(root.classList.contains('ion-palette-dark')).toBeTrue();
    expect(root.style.colorScheme).toBe('dark');
  });

  it('stays light on a light phone by default', () => {
    const service = createService();

    service.init();

    expect(root.classList.contains('ion-palette-dark')).toBeFalse();
    expect(root.style.colorScheme).toBe('light');
  });

  it('applies and remembers the saved choice at startup', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    const service = createService();

    service.init();

    expect(service.preference).toBe('dark');
    expect(service.isDark).toBeTrue();
    expect(root.classList.contains('ion-palette-dark')).toBeTrue();
  });

  it('switches and saves when the choice changes, and announces it', () => {
    const service = createService();
    const seen: string[] = [];
    service.preference$.subscribe((preference) => seen.push(preference));
    service.init();

    service.setPreference('dark');
    expect(root.classList.contains('ion-palette-dark')).toBeTrue();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    service.setPreference('light');
    expect(root.classList.contains('ion-palette-dark')).toBeFalse();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(seen).toEqual(['system', 'dark', 'light']);
  });

  it('announces when the dark colors turn on or off, once per change', () => {
    const service = createService();
    const seen: boolean[] = [];
    service.isDark$.subscribe((dark) => seen.push(dark));
    service.init();

    service.setPreference('dark');
    service.setPreference('dark');
    service.setPreference('light');

    expect(seen).toEqual([false, true, false]);
  });

  it('keeps light when forced light even on a dark phone', () => {
    systemDark = true;
    const service = createService();
    service.init();

    service.setPreference('light');

    expect(service.isDark).toBeFalse();
    expect(root.classList.contains('ion-palette-dark')).toBeFalse();
  });

  it('follows the phone live while on system, but not when forced', () => {
    const service = createService();
    service.init();

    systemDark = true;
    changeListener?.();
    expect(root.classList.contains('ion-palette-dark')).toBeTrue();

    // Forced light: the phone staying dark must not pull the app back to dark.
    service.setPreference('light');
    changeListener?.();
    expect(root.classList.contains('ion-palette-dark')).toBeFalse();
  });
});
