import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { I18nService, LANGUAGE_STORAGE_KEY } from '../../../core/i18n/i18n.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { AppLanguage } from '../../../core/i18n/locale';
import { FeedbackService } from '../../../core/services/feedback.service';
import { ThemeService } from '../../../core/services/theme.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { AppSettingsPage } from './app-settings.page';

describe('AppSettingsPage language picker', () => {
  const savedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  let i18n: I18nService;
  let choose: jasmine.Spy<(language: AppLanguage) => Promise<void>>;

  beforeEach(() => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
    // Behaves like the real service on this device: switches the app (saving to the account is its own spec).
    choose = jasmine.createSpy('choose').and.callFake(async (language: AppLanguage) => i18n.setLanguage(language));
    TestBed.configureTestingModule({
      imports: [AppSettingsPage],
      providers: [
        provideRouter([]),
        { provide: ThemeService, useValue: { current: 'system', set: jasmine.createSpy('set') } },
        { provide: UserPreferencesService, useValue: { getPreferences: () => null } },
        {
          provide: LanguageService,
          useFactory: () => ({ get language() { return TestBed.inject(I18nService).language; }, choose }),
        },
        { provide: FeedbackService, useValue: jasmine.createSpyObj('FeedbackService', { tap: Promise.resolve(), success: Promise.resolve(), error: Promise.resolve() }) },
      ],
    });
    i18n = TestBed.inject(I18nService);
  });

  afterEach(() => {
    i18n.setLanguage('en');
    if (savedLanguage === null) localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    else localStorage.setItem(LANGUAGE_STORAGE_KEY, savedLanguage);
  });

  function render() {
    const fixture = TestBed.createComponent(AppSettingsPage);
    fixture.detectChanges();
    return fixture;
  }

  it('offers English and Français, each in its own language, with the current one selected', async () => {
    const fixture = render();
    await fixture.whenStable();

    const select = fixture.nativeElement.querySelector('ion-select.language-select');
    const options = Array.from(select.querySelectorAll('ion-select-option') as NodeListOf<HTMLElement>).map((option) =>
      option.textContent?.trim(),
    );

    expect(options).toEqual(['English', 'Français']);
    expect(fixture.componentInstance.language).toBe('en');
  });

  it('switches the app to French through LanguageService', async () => {
    const fixture = render();

    await fixture.componentInstance.changeLanguage('fr');
    fixture.detectChanges();

    expect(choose).toHaveBeenCalledOnceWith('fr');
    expect(fixture.componentInstance.language).toBe('fr');
    expect(fixture.nativeElement.querySelector('ion-title').textContent).toContain('Paramètres de l\'app');
    // The language names never change with the language.
    const labels = Array.from(fixture.nativeElement.querySelectorAll('ion-select.language-select ion-select-option') as NodeListOf<HTMLElement>);
    expect(labels.map((option) => option.textContent?.trim())).toEqual(['English', 'Français']);
  });

  it('does nothing when the current language is picked again', async () => {
    const fixture = render();

    await fixture.componentInstance.changeLanguage('en');

    expect(choose).not.toHaveBeenCalled();
  });
});
