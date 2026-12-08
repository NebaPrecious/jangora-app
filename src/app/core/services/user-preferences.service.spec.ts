import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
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
