import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../../../core/api/api.config';
import { tr } from '../../../core/i18n/marker';
import { normalizeCategory } from '../../../core/models/categories';

/**
 * GET /analytics/expenses?period=day|week|month
 * Totals are worked out on the server (in the user's preferred currency and time zone), so the
 * charts are complete however many expenses there are.
 */
export type AnalyticsPeriod = 'day' | 'week' | 'month';

export interface CategoryTotal {
  category: string;
  total: number;
  percent: number;
}

export interface ExpenseAnalytics {
  currency: string;
  period: AnalyticsPeriod;
  total: number;
  transactionCount: number;
  previousTotal: number;
  /** Null when there was nothing in the previous period to compare with. */
  changePercent: number | null;
  /** Largest first; old category names are merged into the new ones. */
  categories: CategoryTotal[];
  /** Oldest first; the last entry is the current period. `key` is the local start day, YYYY-MM-DD. */
  trend: Array<{ key: string; total: number }>;
  /** Currencies left out of the figures above. */
  otherCurrencies: string[];
}

interface ApiExpenseAnalytics {
  currency: string;
  period: AnalyticsPeriod;
  total: number | string;
  transactionCount: number | string;
  previousTotal: number | string;
  changePercent: number | null;
  categories?: Array<{ category: string; total: number | string; percent?: number }>;
  trend?: Array<{ key: string; total: number | string }>;
  otherCurrencies?: string[];
}

function toNumber(value: unknown): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

/** Merges old names (Food, Transport, ...) into the current ones so nothing drops out of the chart. */
export function mergeCategoryTotals(rows: Array<{ category: string; total: number | string }>, overall: number): CategoryTotal[] {
  const totals = new Map<string, number>();
  rows.forEach((row) => {
    const name = normalizeCategory(row.category || 'Other');
    totals.set(name, (totals.get(name) ?? 0) + toNumber(row.total));
  });
  const sum = overall > 0 ? overall : [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .map(([category, total]) => ({ category, total, percent: sum > 0 ? Math.round((total / sum) * 100) : 0 }))
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total);
}

export function mapExpenseAnalytics(raw: ApiExpenseAnalytics): ExpenseAnalytics {
  const total = toNumber(raw.total);
  return {
    currency: raw.currency,
    period: raw.period,
    total,
    transactionCount: toNumber(raw.transactionCount),
    previousTotal: toNumber(raw.previousTotal),
    changePercent: raw.changePercent ?? null,
    categories: mergeCategoryTotals(raw.categories ?? [], total),
    trend: (raw.trend ?? []).map((point) => ({ key: point.key, total: toNumber(point.total) })),
    otherCurrencies: raw.otherCurrencies ?? [],
  };
}

@Injectable({
  providedIn: 'root',
})
export class ExpenseAnalyticsService {
  private readonly http = inject(HttpClient);

  async getExpenseAnalytics(period: AnalyticsPeriod = 'month'): Promise<ExpenseAnalytics> {
    try {
      const raw = await firstValueFrom(
        this.http.get<ApiExpenseAnalytics>(`${API_BASE_URL}/analytics/expenses`, { params: new HttpParams().set('period', period) }),
      );
      return mapExpenseAnalytics(raw);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 0) {
        throw new Error(tr("We couldn't reach the server. Please check your connection."));
      }
      throw new Error(tr('We could not load your analytics. Please try again.'));
    }
  }
}
