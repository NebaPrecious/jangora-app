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
});
