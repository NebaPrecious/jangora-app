/** How the app picks its colors: follow the phone, or always light, or always dark. */
export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'themePreference';

export const THEME_PREFERENCES: ThemePreference[] = ['system', 'light', 'dark'];

/** Class Ionic's dark palette (and our dark tokens) hang off. */
export const DARK_CLASS = 'ion-palette-dark';

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as string[]).includes(value);
}

/** Reads the saved choice; anything missing or unreadable means "system". */
export function readThemePreference(storage: Pick<Storage, 'getItem'> = localStorage): ThemePreference {
  try {
    const value = storage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(value) ? value : 'system';
  } catch {
    return 'system';
  }
}

export function isDarkTheme(preference: ThemePreference, systemPrefersDark: boolean): boolean {
  return preference === 'dark' || (preference === 'system' && systemPrefersDark);
}
