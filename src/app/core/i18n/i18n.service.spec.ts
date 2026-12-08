import { TestBed } from '@angular/core/testing';

import { I18nService, LANGUAGE_STORAGE_KEY, isAppLanguage } from './i18n.service';
import { appLocale } from './locale';
import { FR } from './translations.fr';

describe('I18nService', () => {
  const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);

  const create = (): I18nService => {
    TestBed.resetTestingModule();
    return TestBed.inject(I18nService);
  };

  afterEach(() => {
    if (saved === null) localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    else localStorage.setItem(LANGUAGE_STORAGE_KEY, saved);
    FR['__test'] = undefined as unknown as string;
    delete FR['__test'];
    create();
  });

  it('starts in the saved language', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fr');

    const service = create();

    expect(service.language).toBe('fr');
    expect(document.documentElement.lang).toBe('fr');
    expect(appLocale()).toBe('fr-FR');
  });

  it('ignores a saved value it does not know', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'de');

    expect(['en', 'fr']).toContain(create().language);
  });

  it('changes language, remembers it, and tells listeners', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    const service = create();
    const seen: string[] = [];
    service.language$.subscribe((language) => seen.push(language));

    service.setLanguage('fr');

    expect(seen).toEqual(['en', 'fr']);
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('fr');
    expect(service.locale).toBe('fr-FR');
    expect(appLocale()).toBe('fr-FR');

    service.setLanguage('en');
    expect(appLocale()).toBe('en-US');
  });

  it('refuses an unsupported language', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    const service = create();

    service.setLanguage('de' as never);

    expect(service.language).toBe('en');
    expect(isAppLanguage('de')).toBeFalse();
  });

  it('translates with the dictionary, and falls back to the English text', () => {
    FR['__test'] = 'Bonjour {name}';
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fr');
    const service = create();

    expect(service.t('__test', { name: 'Ada' })).toBe('Bonjour Ada');
    expect(service.t('Nothing translated this')).toBe('Nothing translated this');

    service.setLanguage('en');
    expect(service.t('__test')).toBe('__test');
  });

  it('fills slots by name or by position, and leaves unknown slots alone', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    const service = create();

    expect(service.t('Spent {0} of {1}', [50, 100])).toBe('Spent 50 of 100');
    expect(service.t('Hello {name}, {other}', { name: 'Ada' })).toBe('Hello Ada, {other}');
  });
});
