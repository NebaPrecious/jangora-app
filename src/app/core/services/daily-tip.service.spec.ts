import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../api/api.config';
import { toLocalDateKey } from '../models/local-date';
import { DailyTipService } from './daily-tip.service';

describe('DailyTipService', () => {
  let service: DailyTipService;
  let httpMock: HttpTestingController;
  const url = `${API_BASE_URL}/insights/daily-tip`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(DailyTipService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('asks for the tip of the LOCAL date', async () => {
    // 23:30 local time: toISOString() could give a different (UTC) day.
    const lateEvening = new Date(2026, 0, 5, 23, 30);
    const promise = service.getTodayTip(lateEvening);

    const request = httpMock.expectOne((req) => req.url === url);
    expect(request.request.params.get('date')).toBe('2026-01-05');
    request.flush({ date: '2026-01-05', tip: '  Keep food under 40,000 this week.  ' });

    await expectAsync(promise).toBeResolvedTo('Keep food under 40,000 this week.');
  });

  it('resolves to null when there is no tip', async () => {
    const promise = service.getTodayTip();
    httpMock.expectOne((req) => req.url === url).flush({ date: toLocalDateKey(), tip: null });

    await expectAsync(promise).toBeResolvedTo(null);
  });

  it('resolves to null instead of failing when the request errors', async () => {
    const promise = service.getTodayTip();
    httpMock.expectOne((req) => req.url === url).flush({ message: 'boom' }, { status: 500, statusText: 'Server Error' });

    await expectAsync(promise).toBeResolvedTo(null);
  });

  it('formats local date keys with zero padding', () => {
    expect(toLocalDateKey(new Date(2026, 2, 7, 0, 5))).toBe('2026-03-07');
  });
});
