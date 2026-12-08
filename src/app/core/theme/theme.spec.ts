import { THEME_STORAGE_KEY, isDarkTheme, isThemePreference, readThemePreference } from './theme';

describe('theme helpers', () => {
  it('only accepts the three known choices', () => {
    expect(isThemePreference('system')).toBeTrue();
    expect(isThemePreference('light')).toBeTrue();
    expect(isThemePreference('dark')).toBeTrue();
    expect(isThemePreference('sepia')).toBeFalse();
    expect(isThemePreference(null)).toBeFalse();
  });

  it('reads the saved choice and falls back to system', () => {
    expect(readThemePreference({ getItem: () => 'dark' })).toBe('dark');
    expect(readThemePreference({ getItem: () => null })).toBe('system');
    expect(readThemePreference({ getItem: () => 'purple' })).toBe('system');
    expect(readThemePreference({ getItem: () => { throw new Error('blocked'); } })).toBe('system');
  });

  it('uses the same storage key as the script in index.html', () => {
    expect(THEME_STORAGE_KEY).toBe('themePreference');
  });

  it('decides when the dark colors show', () => {
    expect(isDarkTheme('dark', false)).toBeTrue();
    expect(isDarkTheme('light', true)).toBeFalse();
    expect(isDarkTheme('system', true)).toBeTrue();
    expect(isDarkTheme('system', false)).toBeFalse();
  });
});
