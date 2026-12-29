import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';

import { AuthService } from '../../../core/auth/auth.service';
import { I18nService, LANGUAGE_STORAGE_KEY } from '../../../core/i18n/i18n.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { LANGUAGE_CHOSEN_KEY, LanguagePage } from './language.page';

describe('LanguagePage', () => {
  let component: LanguagePage;
  let fixture: ComponentFixture<LanguagePage>;
  let i18n: I18nService;

  const options = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll('.language-list button'));

  beforeEach(() => {
    localStorage.removeItem(LANGUAGE_CHOSEN_KEY);
    TestBed.configureTestingModule({
      imports: [LanguagePage, RouterTestingModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getCurrentUser: () => null } },
      ],
    });
    i18n = TestBed.inject(I18nService);
    i18n.setLanguage('en');
    fixture = TestBed.createComponent(LanguagePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    i18n.setLanguage('en');
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    localStorage.removeItem(LANGUAGE_CHOSEN_KEY);
  });

  it('offers English and Français as a radio group with the current language checked', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('h1')?.textContent).toContain('Which language do you prefer?');
    expect(el.querySelector('.progress-text')?.textContent).toContain('Step 1 of 6');
    expect(el.querySelector('.language-list')?.getAttribute('role')).toBe('radiogroup');
    expect(options().map((button) => button.querySelector('.choice-title')?.textContent?.trim())).toEqual(['English', 'Français']);
    expect(options().map((button) => button.getAttribute('aria-checked'))).toEqual(['true', 'false']);
  });

  it('switches the app to French as soon as Français is tapped', () => {
    options()[1].click();
    fixture.detectChanges();

    expect(component.selected).toBe('fr');
    expect(i18n.language).toBe('fr');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('fr');
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Quelle langue préférez-vous ?');
    expect(fixture.nativeElement.querySelector('ion-footer ion-button')?.textContent).toContain('Continuer');
    expect(options().map((button) => button.getAttribute('aria-checked'))).toEqual(['false', 'true']);
  });

  it('continues to the goals step and remembers that the language was chosen', async () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    await component.continue();
    expect(navigate).toHaveBeenCalledWith('/goal');
    expect(localStorage.getItem(LANGUAGE_CHOSEN_KEY)).toBe('true');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
  });

  describe('getNextOnboardingRoute', () => {
    let preferences: UserPreferencesService;
    const empty = { id: null, primaryGoals: [], preferredCurrency: '', incomeRange: null, notificationPreferences: [], onboardingCompleted: false };

    beforeEach(() => {
      preferences = TestBed.inject(UserPreferencesService);
      localStorage.removeItem('primaryGoals');
      localStorage.removeItem('incomeRange');
    });

    it('sends someone new to the language step first, then to goals once it is done', () => {
      expect(preferences.getNextOnboardingRoute(empty)).toBe('/language');
      localStorage.setItem(LANGUAGE_CHOSEN_KEY, 'true');
      expect(preferences.getNextOnboardingRoute(empty)).toBe('/goal');
    });

    it('skips the language step for someone who already picked goals', () => {
      expect(preferences.getNextOnboardingRoute({ ...empty, primaryGoals: ['Save More'], preferredCurrency: 'XAF' })).toBe('/income');
    });
  });
});
