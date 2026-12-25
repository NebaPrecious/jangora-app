import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from '../api/api.config';
import { firebaseAuthInterceptor } from './firebase-auth.interceptor';

describe('firebaseAuthInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let waitForAuthReady: jasmine.Spy;

  beforeEach(() => {
    waitForAuthReady = jasmine.createSpy('waitForAuthReady');

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([firebaseAuthInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { waitForAuthReady } },
      ],
    });

    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('sends the sign-in token and the device time zone to the backend', async () => {
    waitForAuthReady.and.resolveTo({ getIdToken: () => Promise.resolve('token-123') });

    const response = new Promise((resolve) => http.get(`${API_BASE_URL}/balance`).subscribe(resolve));
    await new Promise((resolve) => setTimeout(resolve));

    const request = controller.expectOne(`${API_BASE_URL}/balance`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer token-123');
    expect(request.request.headers.get('X-Timezone')).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    request.flush({});
    await response;
  });

  it('still sends the time zone when nobody is signed in', async () => {
    waitForAuthReady.and.resolveTo(null);

    const response = new Promise((resolve) => http.get(`${API_BASE_URL}/balance`).subscribe(resolve));
    await new Promise((resolve) => setTimeout(resolve));

    const request = controller.expectOne(`${API_BASE_URL}/balance`);
    expect(request.request.headers.has('Authorization')).toBeFalse();
    expect(request.request.headers.get('X-Timezone')).toBeTruthy();
    request.flush({});
    await response;
  });

  it('adds nothing to requests that are not for the backend', () => {
    http.get('https://example.com/data').subscribe();

    const request = controller.expectOne('https://example.com/data');
    expect(request.request.headers.has('Authorization')).toBeFalse();
    expect(request.request.headers.has('X-Timezone')).toBeFalse();
    request.flush({});
    expect(waitForAuthReady).not.toHaveBeenCalled();
  });
});
