import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../api/api.config';
import { IncomeService } from './income.service';

describe('IncomeService', () => {
  let service: IncomeService;
  let httpMock: HttpTestingController;
  const url = `${API_BASE_URL}/income`;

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

  it('creates an income entry and announces a refresh', async () => {
    const refreshes: number[] = [];
    const subscription = service.refresh$.subscribe((value) => refreshes.push(value));
    const payload = {
      amount: '150000.00',
      currency: 'XAF',
      source: 'Salary' as const,
      date: '2026-07-21T08:00:00.000Z',
      note: 'July salary',
      isRecurring: true,
      recurrenceType: 'Monthly' as const,
    };

    const promise = service.createIncome(payload);

    const request = httpMock.expectOne(url);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush({ id: 'income-id', ...payload });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ id: 'income-id' }));
    expect(refreshes.length).toBe(1);
    subscription.unsubscribe();
  });

  it('sends list filters as query params and skips empty ones', async () => {
    const promise = service.getIncome({ search: 'salary', source: 'Salary', dateFrom: '', page: 1, limit: 50 });

    const request = httpMock.expectOne((req) => req.url === url);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('search')).toBe('salary');
    expect(request.request.params.get('source')).toBe('Salary');
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('limit')).toBe('50');
    expect(request.request.params.has('dateFrom')).toBeFalse();
    request.flush({ data: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } });

    await expectAsync(promise).toBeResolvedTo(jasmine.objectContaining({ data: [] }));
  });

  it('loads, updates and deletes a single entry', async () => {
    const getPromise = service.getIncomeById('income-1');
    const getRequest = httpMock.expectOne(`${url}/income-1`);
    expect(getRequest.request.method).toBe('GET');
    getRequest.flush({ id: 'income-1', source: 'Gift' });
    await expectAsync(getPromise).toBeResolvedTo(jasmine.objectContaining({ id: 'income-1' }));

    const patchPromise = service.updateIncome('income-1', { note: 'Updated' });
    const patchRequest = httpMock.expectOne(`${url}/income-1`);
    expect(patchRequest.request.method).toBe('PATCH');
    expect(patchRequest.request.body).toEqual({ note: 'Updated' });
    patchRequest.flush({ id: 'income-1', note: 'Updated' });
    await expectAsync(patchPromise).toBeResolvedTo(jasmine.objectContaining({ note: 'Updated' }));

    const deletePromise = service.deleteIncome('income-1');
    const deleteRequest = httpMock.expectOne(`${url}/income-1`);
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush({ message: 'Income deleted successfully.' });
    await expectAsync(deletePromise).toBeResolved();
  });

  it('maps a missing entry to a friendly message', async () => {
    const promise = service.getIncomeById('missing-id');
    httpMock.expectOne(`${url}/missing-id`).flush({ message: 'Income was not found.' }, { status: 404, statusText: 'Not Found' });

    await expectAsync(promise).toBeRejectedWithError('We could not find this income entry. It may have been deleted.');
  });

  it('never exposes backend validation text', async () => {
    const promise = service.createIncome({
      amount: '1.00',
      currency: 'XAF',
      source: 'Other',
      date: '2026-07-21T08:00:00.000Z',
      note: null,
      isRecurring: false,
      recurrenceType: null,
    });
    httpMock.expectOne(url).flush({ message: 'Unsupported income field was provided.' }, { status: 400, statusText: 'Bad Request' });

    await expectAsync(promise).toBeRejectedWithError('We could not save this income. Please try again.');
  });

  it('maps an expired session to a friendly message', async () => {
    const promise = service.getIncome();
    httpMock.expectOne(url).flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    await expectAsync(promise).toBeRejectedWithError('Your session expired. Please sign in again.');
  });
});
