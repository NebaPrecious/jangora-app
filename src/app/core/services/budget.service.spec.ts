import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { BudgetService } from './budget.service';

describe('BudgetService', () => {
  let service: BudgetService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(BudgetService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads the current budget through the authenticated API', async () => {
    const promise = service.getBudget();

    const request = httpMock.expectOne('http://localhost:3000/budget');
    expect(request.request.method).toBe('GET');
    request.flush({
      id: 'budget-id',
      userId: 'user-id',
      month: 7,
      year: 2026,
      totalBudget: '500.00',
      currency: 'XAF',
      categoryBudgets: { Food: '100.00' },
      createdAt: '2026-07-01T00:00:00.000Z',
      updatedAt: '2026-07-01T00:00:00.000Z',
    });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ id: 'budget-id', totalBudget: '500.00' }));
  });

  it('saves budget settings and triggers a refresh', async () => {
    let refreshedAt: number | null = null;
    service.refresh$.subscribe((value) => {
      if (value) refreshedAt = value;
    });

    const promise = service.saveBudget({ totalBudget: '600.00', categoryBudgets: { Food: '150.00' } });

    const request = httpMock.expectOne('http://localhost:3000/budget');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ totalBudget: '600.00', categoryBudgets: { Food: '150.00' } });
    request.flush({ id: 'budget-id', totalBudget: '600.00' });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ totalBudget: '600.00' }));
    expect(refreshedAt).not.toBeNull();
  });

  it('loads the real-time budget evaluation', async () => {
    const promise = service.getEvaluation();

    const request = httpMock.expectOne('http://localhost:3000/budget/evaluation');
    expect(request.request.method).toBe('GET');
    request.flush({
      month: 7,
      year: 2026,
      currency: 'XAF',
      totalBudget: 500,
      totalSpent: 400,
      totalRemaining: 100,
      percentUsed: 80,
      status: 'warning',
      categories: [],
      suggestions: ["You've used 80% of your overall monthly budget."],
    });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ status: 'warning', totalSpent: 400 }));
  });

  it('maps backend failures to friendly errors', async () => {
    const promise = service.getBudget();
    const request = httpMock.expectOne('http://localhost:3000/budget');
    request.flush({ message: 'Authenticated user has not been synchronized.' }, { status: 404, statusText: 'Not Found' });

    await expectAsync(promise).toBeRejectedWithError('Authenticated user has not been synchronized.');
  });

  it('asks for the budget and evaluation of one currency', async () => {
    const budget = service.getBudget('EUR');
    httpMock.expectOne('http://localhost:3000/budget?currency=EUR').flush({ id: 'eur' });
    await budget;

    const evaluation = service.getEvaluation('EUR');
    httpMock.expectOne('http://localhost:3000/budget/evaluation?currency=EUR').flush({ currency: 'EUR' });
    await evaluation;
  });

  it('loads the currencies the user budgets in', async () => {
    const promise = service.getCurrencies();
    httpMock.expectOne('http://localhost:3000/budget/currencies').flush({ preferredCurrency: 'XAF', currencies: ['XAF', 'EUR'] });

    await expectAsync(promise).toBeResolvedTo({ preferredCurrency: 'XAF', currencies: ['XAF', 'EUR'] });
  });

  it('checks, moves and dismisses the unused-budget offer', async () => {
    const offer = service.getCarryOver('XAF');
    httpMock.expectOne('http://localhost:3000/budget/carry-over?currency=XAF').flush({ available: true, amount: 5 });
    await expectAsync(offer).toBeResolvedTo(jasmine.objectContaining({ available: true }));

    const move = service.moveCarryOverToSavings('XAF');
    const moveRequest = httpMock.expectOne('http://localhost:3000/budget/carry-over/move?currency=XAF');
    expect(moveRequest.request.method).toBe('POST');
    moveRequest.flush({ amount: 5, currency: 'XAF' });
    await expectAsync(move).toBeResolvedTo({ amount: 5, currency: 'XAF' });

    const dismiss = service.dismissCarryOver();
    const dismissRequest = httpMock.expectOne('http://localhost:3000/budget/carry-over/dismiss');
    expect(dismissRequest.request.method).toBe('POST');
    dismissRequest.flush(null, { status: 204, statusText: 'No Content' });
    await dismiss;
  });

  it('loads monthly and weekly reports', async () => {
    const monthly = service.getReport('month', '2026-11', 'EUR');
    const monthlyRequest = httpMock.expectOne((r) => r.url === 'http://localhost:3000/budget/reports/monthly');
    expect(monthlyRequest.request.params.get('month')).toBe('2026-11');
    expect(monthlyRequest.request.params.get('currency')).toBe('EUR');
    monthlyRequest.flush({ period: 'month' });
    await monthly;

    const weekly = service.getReport('week');
    const weeklyRequest = httpMock.expectOne('http://localhost:3000/budget/reports/weekly');
    expect(weeklyRequest.request.params.keys()).toEqual([]);
    weeklyRequest.flush({ period: 'week' });
    await weekly;
  });

  it('maps a failed move to a friendly error', async () => {
    const promise = service.moveCarryOverToSavings();
    httpMock
      .expectOne('http://localhost:3000/budget/carry-over/move')
      .flush({ message: 'There is no unused budget to move to savings.' }, { status: 400, statusText: 'Bad Request' });

    await expectAsync(promise).toBeRejectedWithError('There is no unused budget to move to savings.');
  });
});
