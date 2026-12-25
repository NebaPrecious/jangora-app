import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_BASE_URL } from '../api/api.config';
import { BudgetService, mapEvaluation } from './budget.service';

describe('BudgetService', () => {
  let service: BudgetService;
  let http: HttpTestingController;

  const apiBudget = (overrides: Record<string, unknown> = {}) => ({
    id: 'b1',
    userId: 'u1',
    month: 12,
    year: 2026,
    totalBudget: '100000.00',
    currency: 'XAF',
    categoryBudgets: { Food: '20000.00', 'Food & Drinks': '5000.00', Housing: '0.00' },
    carryOverEnabled: true,
    carryOverResolvedAt: null,
    carryOverMovedAmount: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  });

  const apiEvaluation = (overrides: Record<string, unknown> = {}) => ({
    month: 12,
    year: 2026,
    currency: 'XAF',
    totalBudget: 100000,
    totalSpent: 40000,
    totalRemaining: 60000,
    percentUsed: 40,
    status: 'on-track',
    categories: [{ category: 'Food', budget: 20000, spent: 15000, remaining: 5000, percentUsed: 75, status: 'warning' }],
    suggestions: ["You've used 75% of your Food budget."],
    carryOverEnabled: false,
    ...overrides,
  });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(BudgetService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the budget from GET /budget and maps it for the pages', async () => {
    const result = service.getCurrentBudget('USD');
    const request = http.expectOne((req) => req.url === `${API_BASE_URL}/budget`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('currency')).toBe('USD');
    request.flush(apiBudget());

    const budget = await result;
    expect(budget?.carryOverToSavings).toBeTrue();
    // Old names are shown under the new ones and zero amounts are dropped.
    expect(budget?.categoryBudgets).toEqual({ 'Food & Drinks': '25000.00' });
  });

  it('treats the empty budget the server creates (total 0) as "no budget yet"', async () => {
    const result = service.getCurrentBudget();
    http.expectOne(`${API_BASE_URL}/budget`).flush(apiBudget({ totalBudget: '0.00', categoryBudgets: {} }));
    expect(await result).toBeNull();
  });

  it('saves with PATCH /budget, sending only the fields the server accepts', async () => {
    const refreshed = jasmine.createSpy('refreshed');
    service.refresh$.subscribe(refreshed);

    const result = service.saveCurrentBudget({
      totalBudget: '100000.00',
      currency: 'XAF',
      categoryBudgets: { 'Food & Drinks': '25000.00' },
      carryOverToSavings: false,
    });
    const request = http.expectOne(`${API_BASE_URL}/budget`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      totalBudget: '100000.00',
      currency: 'XAF',
      categoryBudgets: { 'Food & Drinks': '25000.00' },
      carryOverEnabled: false,
    });
    request.flush(apiBudget({ carryOverEnabled: false }));

    expect((await result).carryOverToSavings).toBeFalse();
    expect(refreshed).toHaveBeenCalledTimes(2); // initial value + refresh after saving
  });

  it('never shows the server message when saving fails', async () => {
    const result = service.saveCurrentBudget({ totalBudget: '1.00' });
    http.expectOne(`${API_BASE_URL}/budget`).flush({ message: 'Unsupported budget field was provided.' }, { status: 400, statusText: 'Bad Request' });
    await expectAsync(result).toBeRejectedWithError('We could not save your budget. Please try again.');
  });

  it('evaluates with GET /budget/evaluation?period= and fills in what an older server leaves out', async () => {
    const result = service.getEvaluation('week', 'XAF');
    const request = http.expectOne((req) => req.url === `${API_BASE_URL}/budget/evaluation`);
    expect(request.request.params.get('period')).toBe('week');
    expect(request.request.params.get('currency')).toBe('XAF');
    request.flush(apiEvaluation());

    const evaluation = await result;
    expect(evaluation).not.toBeNull();
    expect(evaluation!.period).toBe('week');
    expect(evaluation!.remaining).toBe(60000);
    expect(evaluation!.daysLeft).toBeGreaterThanOrEqual(1);
    expect(evaluation!.daysLeft).toBeLessThanOrEqual(7);
    expect(evaluation!.dailyAllowance).toBeGreaterThan(0);
    expect(evaluation!.categories[0].category).toBe('Food & Drinks');
  });

  it('uses the period figures from the server when it sends them', () => {
    const evaluation = mapEvaluation(
      apiEvaluation({
        period: 'month',
        periodStart: '2026-12-01',
        periodEnd: '2026-12-31',
        remaining: 60000,
        daysLeft: 7,
        dailyAllowance: 8571.43,
      }) as never,
      'month',
    );
    expect(evaluation.periodStart).toBe('2026-12-01');
    expect(evaluation.periodEnd).toBe('2026-12-31');
    expect(evaluation.daysLeft).toBe(7);
    expect(evaluation.dailyAllowance).toBe(8571.43);
  });

  it('works out days left and the daily allowance from the period end', () => {
    const now = new Date(2026, 11, 25, 15, 0);
    const evaluation = mapEvaluation(apiEvaluation() as never, 'month', now);
    expect(evaluation.periodStart).toBe('2026-12-01');
    expect(evaluation.periodEnd).toBe('2026-12-31');
    expect(evaluation.daysLeft).toBe(7);
    expect(evaluation.dailyAllowance).toBe(8571.43);
  });

  it('returns null from the evaluation when no budget is set yet', async () => {
    const result = service.getEvaluation();
    http
      .expectOne((req) => req.url === `${API_BASE_URL}/budget/evaluation`)
      .flush(apiEvaluation({ totalBudget: 0, totalSpent: 5000, percentUsed: 0, categories: [] }));
    expect(await result).toBeNull();
  });

  it('loads the currencies, the unused-budget offer and moves it to savings', async () => {
    const currencies = service.getCurrencies();
    http.expectOne(`${API_BASE_URL}/budget/currencies`).flush({ preferredCurrency: 'XAF', currencies: ['XAF', 'USD'] });
    expect((await currencies).currencies).toEqual(['XAF', 'USD']);

    const offer = service.getCarryOver('XAF');
    http
      .expectOne((req) => req.url === `${API_BASE_URL}/budget/carry-over`)
      .flush({ available: true, currency: 'XAF', month: 11, year: 2026, totalBudget: 100000, spent: 80000, amount: 20000 });
    expect((await offer).amount).toBe(20000);

    const moved = service.moveCarryOverToSavings('XAF');
    const move = http.expectOne((req) => req.url === `${API_BASE_URL}/budget/carry-over/move`);
    expect(move.request.method).toBe('POST');
    expect(move.request.params.get('currency')).toBe('XAF');
    move.flush({ amount: 20000, currency: 'XAF' });
    expect((await moved).amount).toBe(20000);

    const dismissed = service.dismissCarryOver();
    const dismiss = http.expectOne(`${API_BASE_URL}/budget/carry-over/dismiss`);
    expect(dismiss.request.method).toBe('POST');
    dismiss.flush(null, { status: 204, statusText: 'No Content' });
    await dismissed;
  });

  it('loads monthly and weekly reports', async () => {
    const monthly = service.getReport('month', '2026-11');
    const monthRequest = http.expectOne((req) => req.url === `${API_BASE_URL}/budget/reports/monthly`);
    expect(monthRequest.request.params.get('month')).toBe('2026-11');
    monthRequest.flush({
      period: 'month',
      currency: 'XAF',
      from: '2026-11-01',
      to: '2026-11-30',
      hasBudget: true,
      totalBudget: 100000,
      totalSpent: 120000,
      totalRemaining: -20000,
      percentUsed: 120,
      status: 'over',
      categories: [{ category: 'Transport', budget: 10000, spent: 12000, remaining: -2000, percentUsed: 120, status: 'over' }],
      suggestions: [],
      availablePeriods: ['2026-12', '2026-11'],
    });
    const report = await monthly;
    expect(report.remaining).toBe(-20000);
    expect(report.categories[0].category).toBe('Transportation');
    expect(report.availablePeriods).toEqual(['2026-12', '2026-11']);

    const weekly = service.getReport('week', '2026-12-14');
    const weekRequest = http.expectOne((req) => req.url === `${API_BASE_URL}/budget/reports/weekly`);
    expect(weekRequest.request.params.get('week')).toBe('2026-12-14');
    weekRequest.flush({
      period: 'week',
      currency: 'XAF',
      from: '2026-12-14',
      to: '2026-12-20',
      hasBudget: false,
      totalBudget: 0,
      totalSpent: 3000,
      totalRemaining: -3000,
      percentUsed: 0,
      status: 'on-track',
      categories: [],
      suggestions: [],
      availablePeriods: [],
    });
    expect((await weekly).hasBudget).toBeFalse();
  });
});
