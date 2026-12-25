import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_BASE_URL } from '../../../core/api/api.config';
import { ExpenseAnalyticsService, mergeCategoryTotals } from './expense-analytics.service';

describe('ExpenseAnalyticsService', () => {
  let service: ExpenseAnalyticsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ExpenseAnalyticsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads GET /analytics/expenses and merges old category names', async () => {
    const result = service.getExpenseAnalytics('week');
    const request = http.expectOne((req) => req.url === `${API_BASE_URL}/analytics/expenses`);
    expect(request.request.params.get('period')).toBe('week');
    request.flush({
      currency: 'XAF',
      period: 'week',
      range: { from: '', to: '' },
      total: 1000,
      transactionCount: 120,
      previousTotal: 0,
      change: 1000,
      changePercent: null,
      categories: [
        { category: 'Food & Drinks', total: 300, percent: 30 },
        { category: 'Food', total: 300, percent: 30 },
        { category: 'Transport', total: 400, percent: 40 },
      ],
      topCategory: null,
      trend: [{ key: '2026-12-14', total: '250.50' }],
      otherCurrencies: ['USD'],
    });

    const analytics = await result;
    expect(analytics.transactionCount).toBe(120);
    expect(analytics.categories).toEqual([
      { category: 'Food & Drinks', total: 600, percent: 60 },
      { category: 'Transportation', total: 400, percent: 40 },
    ]);
    expect(analytics.trend).toEqual([{ key: '2026-12-14', total: 250.5 }]);
    expect(analytics.otherCurrencies).toEqual(['USD']);
  });

  it('turns failures into a friendly message', async () => {
    const result = service.getExpenseAnalytics();
    http
      .expectOne((req) => req.url === `${API_BASE_URL}/analytics/expenses`)
      .flush({ message: 'period must be day, week or month.' }, { status: 400, statusText: 'Bad Request' });
    await expectAsync(result).toBeRejectedWithError('We could not load your analytics. Please try again.');
  });

  it('keeps custom categories and drops empty ones', () => {
    expect(mergeCategoryTotals([{ category: 'School fees', total: 50 }, { category: 'Other', total: 0 }], 50)).toEqual([
      { category: 'School fees', total: 50, percent: 100 },
    ]);
  });
});
