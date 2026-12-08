import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../api/api.config';
import { InsightsService, toLocalDateKey } from './insights.service';

describe('InsightsService', () => {
  let service: InsightsService;
  let httpMock: HttpTestingController;
  const tipUrl = `${API_BASE_URL}/insights/daily-tip`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(InsightsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('builds the date key from the local calendar date, zero-padded', () => {
    expect(toLocalDateKey(new Date(2026, 0, 5, 23, 45))).toBe('2026-01-05');
    expect(toLocalDateKey(new Date(2026, 11, 31, 0, 5))).toBe('2026-12-31');
  });

  it('requests the tip for the given local date', async () => {
    const promise = service.getDailyTip(new Date(2026, 6, 21, 23, 30));

    const request = httpMock.expectOne((req) => req.url === tipUrl);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('date')).toBe('2026-07-21');
    request.flush({ date: '2026-07-21', tip: 'Food is your top category this month.' });

    await expectAsync(promise).toBeResolvedTo({ date: '2026-07-21', tip: 'Food is your top category this month.' });
  });

  it('passes through a null tip when there is none today', async () => {
    const promise = service.getDailyTip(new Date(2026, 6, 21));

    httpMock.expectOne((req) => req.url === tipUrl).flush({ date: '2026-07-21', tip: null });

    await expectAsync(promise).toBeResolvedTo({ date: '2026-07-21', tip: null });
  });

  it('throws a friendly error when the request fails', async () => {
    const promise = service.getDailyTip(new Date(2026, 6, 21));

    httpMock.expectOne((req) => req.url === tipUrl).flush(null, { status: 503, statusText: 'Unavailable' });

    await expectAsync(promise).toBeRejectedWithError("We could not load today's tip.");
  });
});
