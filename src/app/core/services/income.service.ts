import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { isTransientNetworkError, toFriendlyNetworkError } from '../errors/network-error.util';

export type IncomeSource = 'Salary' | 'Business' | 'Freelance' | 'Gift' | 'Other';

export type IncomeRecurrenceType = 'Daily' | 'Weekly' | 'Monthly';

export const INCOME_SOURCES: readonly IncomeSource[] = ['Salary', 'Business', 'Freelance', 'Gift', 'Other'];

/** One fixed icon per income source, reused wherever a source needs a visual marker. */
export const INCOME_SOURCE_ICONS: Readonly<Record<IncomeSource, string>> = {
  Salary: 'briefcase-outline',
  Business: 'storefront-outline',
  Freelance: 'laptop-outline',
  Gift: 'gift-outline',
  Other: 'ellipsis-horizontal-outline',
};

export interface Income {
  id: string;
  userId: string;
  amount: string;
  currency: string;
  source: IncomeSource;
  date: string;
  note: string | null;
  isRecurring: boolean;
  recurrenceType: IncomeRecurrenceType | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateIncomePayload {
  amount: string;
  currency: string;
  source: IncomeSource;
  date: string;
  note: string | null;
  isRecurring: boolean;
  recurrenceType: IncomeRecurrenceType | null;
}

export type UpdateIncomePayload = Partial<CreateIncomePayload>;

export interface IncomeFilters {
  search?: string;
  source?: IncomeSource | '';
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface IncomeListResponse {
  data: Income[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

@Injectable({
  providedIn: 'root',
})
export class IncomeService {
  private readonly apiBaseUrl = API_BASE_URL;
  private readonly refreshSubject = new BehaviorSubject<number>(0);
  readonly refresh$ = this.refreshSubject.asObservable();

  constructor(private readonly http: HttpClient) {}

  async createIncome(payload: CreateIncomePayload): Promise<Income> {
    try {
      const income = await firstValueFrom(this.http.post<Income>(`${this.apiBaseUrl}/income`, payload));
      this.requestRefresh();
      return income;
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not save this income. Please try again.');
    }
  }

  async getIncome(filters: IncomeFilters = {}): Promise<IncomeListResponse> {
    try {
      return await firstValueFrom(
        this.http.get<IncomeListResponse>(`${this.apiBaseUrl}/income`, {
          params: this.buildParams(filters),
        }),
      );
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not load your income. Please try again.');
    }
  }

  async getIncomeById(id: string): Promise<Income> {
    try {
      return await firstValueFrom(this.http.get<Income>(`${this.apiBaseUrl}/income/${encodeURIComponent(id)}`));
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not load this income entry.');
    }
  }

  async updateIncome(id: string, payload: UpdateIncomePayload): Promise<Income> {
    try {
      const income = await firstValueFrom(
        this.http.patch<Income>(`${this.apiBaseUrl}/income/${encodeURIComponent(id)}`, payload),
      );
      this.requestRefresh();
      return income;
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not update this income. Please try again.');
    }
  }

  async deleteIncome(id: string): Promise<void> {
    try {
      await firstValueFrom(this.http.delete<{ message: string }>(`${this.apiBaseUrl}/income/${encodeURIComponent(id)}`));
      this.requestRefresh();
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not delete this income. Please try again.');
    }
  }

  requestRefresh(): void {
    this.refreshSubject.next(Date.now());
  }

  private buildParams(filters: IncomeFilters): HttpParams {
    let params = new HttpParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });

    return params;
  }

  /**
   * Never surfaces backend message text to the user: maps the failure to one of a
   * few friendly messages based on its kind (offline, session, not found) instead.
   */
  private toFriendlyError(error: unknown, fallbackMessage: string): Error {
    if (error instanceof HttpErrorResponse && error.status === 404 && !isTransientNetworkError(error)) {
      return new Error('We could not find this income entry. It may have been deleted.');
    }

    return toFriendlyNetworkError(error, fallbackMessage);
  }
}
