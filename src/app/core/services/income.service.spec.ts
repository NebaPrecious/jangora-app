import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { IncomeService } from './income.service';

describe('IncomeService', () => {
  let service: IncomeService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(IncomeService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('creates an income entry through the authenticated API and requests a refresh', async () => {
    const refreshes: number[] = [];
    const subscription = service.refresh$.subscribe((value) => refreshes.push(value));

    const promise = service.createIncome({
      amount: '150000',
      currency: 'XAF',
      source: 'Salary',
      date: '2026-07-21T08:00:00.000Z',
      note: 'July salary',
      isRecurring: true,
      recurrenceType: 'Monthly',
    });

    const request = httpMock.expectOne('http://localhost:3000/income');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      amount: '150000',
      currency: 'XAF',
      source: 'Salary',
      date: '2026-07-21T08:00:00.000Z',
      note: 'July salary',
      isRecurring: true,
      recurrenceType: 'Monthly',
    });
    request.flush({ id: 'income-id', ...request.request.body });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ id: 'income-id' }));
    expect(refreshes.length).toBe(2);
    subscription.unsubscribe();
  });

  it('sends list filters as query params and skips empty ones', async () => {
    const promise = service.getIncome({ search: 'salary', source: 'Salary', dateFrom: '', page: 1, limit: 50 });

    const request = httpMock.expectOne((req) => req.url === 'http://localhost:3000/income');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('salary');
    expect(request.request.params.get('source')).toBe('Salary');
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('limit')).toBe('50');
    expect(request.request.params.has('dateFrom')).toBeFalse();
    request.flush({ data: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ data: [] }));
  });

  it('loads a single income entry', async () => {
    const promise = service.getIncomeById('income-1');

    const request = httpMock.expectOne('http://localhost:3000/income/income-1');
    expect(request.request.method).toBe('GET');
    request.flush({ id: 'income-1', source: 'Gift' });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ id: 'income-1' }));
  });

  it('updates an income entry with PATCH', async () => {
    const promise = service.updateIncome('income-1', { note: 'Updated' });

    const request = httpMock.expectOne('http://localhost:3000/income/income-1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ note: 'Updated' });
    request.flush({ id: 'income-1', note: 'Updated' });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ note: 'Updated' }));
  });

  it('deletes an income entry', async () => {
    const promise = service.deleteIncome('income-1');

    const request = httpMock.expectOne('http://localhost:3000/income/income-1');
    expect(request.request.method).toBe('DELETE');
    request.flush({ message: 'Income deleted.' });

    await expectAsync(promise).toBeResolved();
  });

  it('maps a missing entry to a friendly message instead of the backend text', async () => {
    const promise = service.getIncomeById('missing-id');
    const request = httpMock.expectOne('http://localhost:3000/income/missing-id');
    request.flush({ message: 'Income with id missing-id not found' }, { status: 404, statusText: 'Not Found' });

    await expectAsync(promise).toBeRejectedWithError('We could not find this income entry. It may have been deleted.');
  });

  it('never exposes backend validation text', async () => {
    const promise = service.createIncome({
      amount: '-1',
      currency: 'XAF',
      source: 'Other',
      date: '2026-07-21T08:00:00.000Z',
      note: null,
      isRecurring: false,
      recurrenceType: null,
    });
    const request = httpMock.expectOne('http://localhost:3000/income');
    request.flush({ message: ['amount must be a positive number'] }, { status: 400, statusText: 'Bad Request' });

    await expectAsync(promise).toBeRejectedWithError('We could not save this income. Please try again.');
  });

  it('maps an expired session to a friendly message', async () => {
    const promise = service.getIncome();
    const request = httpMock.expectOne('http://localhost:3000/income');
    request.flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    await expectAsync(promise).toBeRejectedWithError('Your session expired. Please sign in again.');
  });
});
