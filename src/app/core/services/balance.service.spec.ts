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

  it('loads balances per currency', async () => {
    const body = {
      preferredCurrency: 'XAF',
      balances: [
        { currency: 'XAF', income: 200000, expenses: 50000, savings: 25000, available: 125000, incomeThisMonth: 150000, expensesThisMonth: 30000 },
      ],
    };
    const promise = service.getBalance();

    const request = httpMock.expectOne(`${API_BASE_URL}/balance`);
    expect(request.request.method).toBe('GET');
    request.flush(body);

    await expectAsync(promise).toBeResolvedTo(body);
  });

  it('rejects with a friendly message when the request fails', async () => {
    const promise = service.getBalance();
    httpMock.expectOne(`${API_BASE_URL}/balance`).flush({ message: 'boom' }, { status: 500, statusText: 'Server Error' });

    await expectAsync(promise).toBeRejectedWithError('We could not load your balance right now.');
  });
});
