import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AnalyticsService } from './analytics.service';

const BASE = 'http://localhost:3000/analytics';

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AnalyticsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks for the chosen spending period', async () => {
    const promise = service.getExpenseAnalytics('week');

    const request = http.expectOne((req) => req.url === `${BASE}/expenses`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('period')).toBe('week');
    request.flush({ total: 5, period: 'week' });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ total: 5 }));
  });

  it('shows a friendly error when spending analytics cannot load', async () => {
    const promise = service.getExpenseAnalytics('month');
    http.expectOne((req) => req.url === `${BASE}/expenses`).flush('x', { status: 500, statusText: 'Server Error' });

    await expectAsync(promise).toBeRejectedWithError('We could not load your spending analytics. Please try again.');
  });

  it('loads savings analytics', async () => {
    const promise = service.getSavingsAnalytics();

    http.expectOne(`${BASE}/savings`).flush({ totalSaved: 9 });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ totalSaved: 9 }));
  });

  it('shows a friendly error when savings analytics cannot load', async () => {
    const promise = service.getSavingsAnalytics();
    http.expectOne(`${BASE}/savings`).flush('x', { status: 500, statusText: 'Server Error' });

    await expectAsync(promise).toBeRejectedWithError('We could not load your savings analytics. Please try again.');
  });
});
