import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { I18nService } from '../i18n/i18n.service';
import { UserPreferencesService } from './user-preferences.service';

describe('UserPreferencesService', () => {
  let service: UserPreferencesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(UserPreferencesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    TestBed.inject(I18nService).setLanguage('en');
    localStorage.clear();
  });

  const stored = (language: string, id: string | null = 'pref-id') => ({
    id,
    primaryGoals: [],
    preferredCurrency: 'XAF',
    language,
    incomeRange: null,
    notificationPreferences: [],
    onboardingCompleted: true,
  });

  describe('language', () => {
    it('adopts the account language on a device that has not picked one', async () => {
      const promise = service.getMyPreferences();
      httpMock.expectOne('http://localhost:3000/user-preferences/me').flush(stored('fr'));
      await promise;

      expect(TestBed.inject(I18nService).language).toBe('fr');
      expect(localStorage.getItem('language')).toBe('fr');
    });

    it('keeps the language picked on this device and sends it to the account', async () => {
      localStorage.setItem('language', 'fr');

      const promise = service.getMyPreferences();
      httpMock.expectOne('http://localhost:3000/user-preferences/me').flush(stored('en'));
      await promise;

      const save = httpMock.expectOne('http://localhost:3000/user-preferences/me');
      expect(save.request.method).toBe('PUT');
      expect(save.request.body).toEqual({ language: 'fr' });
      save.flush(stored('fr'));
    });

    it('does not touch the language before the account has saved preferences', async () => {
      localStorage.setItem('language', 'fr');
      TestBed.inject(I18nService).setLanguage('fr');

      const promise = service.getMyPreferences();
      httpMock.expectOne('http://localhost:3000/user-preferences/me').flush(stored('en', null));
      await promise;

      expect(TestBed.inject(I18nService).language).toBe('fr');
      httpMock.expectNone('http://localhost:3000/user-preferences/me');
    });

    it('saves only the language', async () => {
      const promise = service.saveLanguage('fr');
      const request = httpMock.expectOne('http://localhost:3000/user-preferences/me');
      expect(request.request.method).toBe('PUT');
      expect(request.request.body).toEqual({ language: 'fr' });
      request.flush(stored('fr'));
      await promise;
    });

    it('includes the language picked on this device when onboarding is saved', () => {
      localStorage.setItem('language', 'fr');
      expect(service.buildOnboardingPayload(true).language).toBe('fr');

      localStorage.removeItem('language');
      expect(service.buildOnboardingPayload(true).language).toBeUndefined();
    });
  });

  it('should save only the preferred currency', async () => {
    const promise = service.saveCurrency('USD');
    const request = httpMock.expectOne('http://localhost:3000/user-preferences/me');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ preferredCurrency: 'USD' });
    request.flush({ ...stored('en'), preferredCurrency: 'USD' });
    await promise;

    expect(localStorage.getItem('currency')).toBe('USD');
  });

  it('should load authenticated user preferences into state', async () => {
    const promise = service.getMyPreferences();

    const request = httpMock.expectOne('http://localhost:3000/user-preferences/me');
    expect(request.request.method).toBe('GET');
    request.flush({
      id: 'pref-id',
      primaryGoals: ['Save More'],
      preferredCurrency: 'XAF',
      incomeRange: '100,000 - 300,000',
      notificationPreferences: [],
      onboardingCompleted: true,
    });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ onboardingCompleted: true }));
    expect(service.getPreferences()?.primaryGoals).toEqual(['Save More']);
  });

  it('should map local onboarding values for backend persistence', () => {
    localStorage.setItem('primaryGoals', JSON.stringify(['Save More']));
    localStorage.setItem('currency', 'USD');
    localStorage.setItem('incomeRange', 'Under 100,000');
    localStorage.setItem('notifications', JSON.stringify(['Smart Reminders']));

    expect(service.buildOnboardingPayload(true)).toEqual({
      primaryGoals: ['Save More'],
      preferredCurrency: 'USD',
      incomeRange: 'Under 100,000',
      notificationPreferences: ['Smart Reminders'],
      onboardingCompleted: true,
    });
  });

  it('should include the saved notification switches in the onboarding payload', () => {
    localStorage.setItem('notificationSettings', JSON.stringify({ weekly_digest: false, bogus: true }));

    const payload = service.buildOnboardingPayload(true);

    expect(payload.notificationSettings?.weekly_digest).toBeFalse();
    expect(payload.notificationSettings?.budget_warning).toBeTrue();
    expect(Object.keys(payload.notificationSettings || {}).length).toBe(8);
  });

  it('should save only the notification switches that changed', async () => {
    const promise = service.saveNotificationSettings({ weekly_digest: false });

    const request = httpMock.expectOne('http://localhost:3000/user-preferences/me');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ notificationSettings: { weekly_digest: false } });
    request.flush({
      id: 'pref-id',
      primaryGoals: [],
      preferredCurrency: 'XAF',
      incomeRange: null,
      notificationPreferences: [],
      notificationSettings: { weekly_digest: false },
      onboardingCompleted: true,
    });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ onboardingCompleted: true }));
    expect(service.getPreferences()?.notificationSettings?.weekly_digest).toBeFalse();
  });

  it('should retry a transient preference save once before succeeding', async () => {
    const payload = service.buildOnboardingPayload(true);
    const promise = service.saveMyPreferences(payload);

    const firstRequest = httpMock.expectOne('http://localhost:3000/user-preferences/me');
    expect(firstRequest.request.method).toBe('PUT');
    firstRequest.flush({}, { status: 503, statusText: 'Service Unavailable' });

    await new Promise((resolve) => setTimeout(resolve, 400));

    const retryRequest = httpMock.expectOne('http://localhost:3000/user-preferences/me');
    expect(retryRequest.request.method).toBe('PUT');
    retryRequest.flush({
      id: 'pref-id',
      primaryGoals: [],
      preferredCurrency: 'XAF',
      incomeRange: null,
      notificationPreferences: [],
      onboardingCompleted: true,
    });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ onboardingCompleted: true }));
  });
});
