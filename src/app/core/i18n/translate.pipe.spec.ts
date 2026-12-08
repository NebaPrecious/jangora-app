import { TestBed } from '@angular/core/testing';

import { I18nService, LANGUAGE_STORAGE_KEY } from './i18n.service';
import { FR } from './translations.fr';
import { TranslatePipe } from './translate.pipe';

describe('TranslatePipe', () => {
  const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);

  afterEach(() => {
    delete FR['Add Expense'];
    if (saved === null) localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    else localStorage.setItem(LANGUAGE_STORAGE_KEY, saved);
  });

  it('follows the language as it changes', () => {
    FR['Add Expense'] = 'Ajouter une dépense';
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    TestBed.resetTestingModule();
    const pipe = TestBed.runInInjectionContext(() => new TranslatePipe());
    const i18n = TestBed.inject(I18nService);

    expect(pipe.transform('Add Expense')).toBe('Add Expense');
    i18n.setLanguage('fr');
    expect(pipe.transform('Add Expense')).toBe('Ajouter une dépense');
  });

  it('shows nothing for empty text and accepts values', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    TestBed.resetTestingModule();
    const pipe = TestBed.runInInjectionContext(() => new TranslatePipe());

    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
    expect(pipe.transform('Spent {0}', [5])).toBe('Spent 5');
  });
});
