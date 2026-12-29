import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { tr } from '../i18n/marker';
import { toFriendlyNetworkError } from '../errors/network-error.util';

/** Totals for one currency. `available` = income - expenses - savings, all time. */
export interface CurrencyBalance {
  currency: string;
  income: number;
  expenses: number;
  savings: number;
  available: number;
  incomeThisMonth: number;
  expensesThisMonth: number;
}

/**
 * `balances[0]` is always the preferred currency (present even when every value is zero);
 * any further entries are other currencies the user has recorded money in.
 */
export interface BalanceResponse {
  preferredCurrency: string;
  balances: CurrencyBalance[];
}

@Injectable({
  providedIn: 'root',
})
export class BalanceService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = API_BASE_URL;

  async getBalance(): Promise<BalanceResponse> {
    try {
      return await firstValueFrom(this.http.get<BalanceResponse>(`${this.apiBaseUrl}/balance`));
    } catch (error) {
      throw toFriendlyNetworkError(error, tr('We could not load your balance right now.'));
    }
  }
}
