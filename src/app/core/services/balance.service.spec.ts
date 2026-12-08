import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../api/api.config';
import { BalanceService } from './balance.service';

describe('BalanceService', () => {
  let service: BalanceService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(BalanceService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads balances per currency from the API', async () => {
    const promise = service.getBalance();

    const request = httpMock.expectOne(`${API_BASE_URL}/balance`);
    expect(request.request.method).toBe('GET');
    request.flush({
      preferredCurrency: 'XAF',
      balances: [
        {
          currency: 'XAF',
          income: 200000,
          expenses: 50000,
          savings: 25000,
          available: 125000,
          incomeThisMonth: 100000,
          expensesThisMonth: 20000,
        },
        {
          currency: 'USD',
          income: 50,
          expenses: 0,
          savings: 0,
          available: 50,
          incomeThisMonth: 0,
          expensesThisMonth: 0,
        },
      ],
    });

    const result = await promise;
    expect(result.preferredCurrency).toBe('XAF');
    expect(result.balances.length).toBe(2);
    expect(result.balances[0]).toEqual(jasmine.objectContaining({ currency: 'XAF', available: 125000 }));
  });

  it('throws a friendly error without exposing backend details', async () => {
    const promise = service.getBalance();

    httpMock
      .expectOne(`${API_BASE_URL}/balance`)
      .flush({ message: 'QueryFailedError: relation does not exist' }, { status: 500, statusText: 'Server Error' });

    await expectAsync(promise).toBeRejectedWithError('We could not load your balance right now.');
  });
});
