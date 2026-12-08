import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';

export type AnalyticsPeriod = 'day' | 'week' | 'month';

export interface CategoryBreakdown {
  category: string;
  total: number;
  percent: number;
}

/** Spending for today / this week / this month. Everything is in `currency`, the preferred one. */
export interface ExpenseAnalytics {
  currency: string;
  period: AnalyticsPeriod;
  range: { from: string; to: string };
  total: number;
  transactionCount: number;
  previousTotal: number;
  change: number;
  /** null when there was nothing in the previous period to compare with. */
  changePercent: number | null;
  categories: CategoryBreakdown[];
  topCategory: CategoryBreakdown | null;
  /** Oldest first; the last point is the current period. `key` is the local date the bar starts on. */
  trend: { key: string; total: number }[];
  otherCurrencies: string[];
}

export interface SavingsAnalytics {
  currency: string;
  totalSaved: number;
  /** Last 6 months, oldest first. `key` is the first day of the month. */
  series: { key: string; saved: number; cumulative: number }[];
  goals: { total: number; completed: number; active: number; completionRate: number };
  otherCurrencies: string[];
}

@Injectable({
  providedIn: 'root',
})
export class AnalyticsService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = API_BASE_URL;

  async getExpenseAnalytics(period: AnalyticsPeriod): Promise<ExpenseAnalytics> {
    try {
      return await firstValueFrom(
        this.http.get<ExpenseAnalytics>(`${this.apiBaseUrl}/analytics/expenses`, {
          params: new HttpParams().set('period', period),
        }),
      );
    } catch {
      throw new Error('We could not load your spending analytics. Please try again.');
    }
  }

  async getSavingsAnalytics(): Promise<SavingsAnalytics> {
    try {
      return await firstValueFrom(this.http.get<SavingsAnalytics>(`${this.apiBaseUrl}/analytics/savings`));
    } catch {
      throw new Error('We could not load your savings analytics. Please try again.');
    }
  }
}
