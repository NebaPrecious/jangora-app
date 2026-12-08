import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { ExpenseCategory } from './expenses.service';

/**
 * Budget endpoints:
 *   GET  /budgets/current                      -> Budget (404 when none set yet)
 *   PUT  /budgets/current                      -> Budget
 *   GET  /budgets/evaluation?period=month|week -> BudgetEvaluation (404 when none set yet)
 */
export type BudgetStatus = 'on-track' | 'warning' | 'over';
export type BudgetPeriod = 'month' | 'week';

export const BUDGET_CATEGORIES: ExpenseCategory[] = [
  'Food & Drinks',
  'Shopping',
  'Housing',
  'Vehicle',
  'Transportation',
  'Life & Entertainment',
  'Communication',
  'Investments',
  'Financial expenses',
  'Health',
  'Other',
];

export interface Budget {
  id: string;
  userId: string;
  month: number;
  year: number;
  totalBudget: string;
  currency: string;
  categoryBudgets: Partial<Record<ExpenseCategory, string>>;
  /** When true, money left at the end of the month moves to savings. */
  carryOverToSavings: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaveBudgetPayload {
  month: number;
  year: number;
  totalBudget: string;
  currency: string;
  categoryBudgets: Partial<Record<ExpenseCategory, string>>;
  carryOverToSavings: boolean;
}

export interface BudgetCategoryEvaluation {
  category: ExpenseCategory;
  budget: number;
  spent: number;
  /** 0-100+ */
  percentUsed: number;
  status: BudgetStatus;
}

export interface BudgetEvaluation {
  period: BudgetPeriod;
  periodStart: string;
  periodEnd: string;
  currency: string;
  totalBudget: number;
  totalSpent: number;
  remaining: number;
  percentUsed: number;
  status: BudgetStatus;
  daysLeft: number;
  /** How much can still be spent per remaining day to stay within budget. */
  dailyAllowance: number;
  categories: BudgetCategoryEvaluation[];
  suggestions: string[];
}

export function budgetStatusFor(percentUsed: number): BudgetStatus {
  if (percentUsed >= 100) return 'over';
  if (percentUsed >= 70) return 'warning';
  return 'on-track';
}

export function budgetStatusLabel(status: BudgetStatus): string {
  switch (status) {
    case 'over':
      return 'Over budget';
    case 'warning':
      return 'Warning';
    default:
      return 'On track';
  }
}

@Injectable({
  providedIn: 'root',
})
export class BudgetService {
  private readonly http = inject(HttpClient);

  private readonly apiBaseUrl = API_BASE_URL;
  private readonly refreshSubject = new BehaviorSubject<number>(0);
  readonly refresh$ = this.refreshSubject.asObservable();

  /** Returns the budget for the current month, or null if the user hasn't set one. */
  async getCurrentBudget(): Promise<Budget | null> {
    try {
      return await firstValueFrom(this.http.get<Budget>(`${this.apiBaseUrl}/budgets/current`));
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        return null;
      }
      throw this.toFriendlyError(error, 'We could not load your budget.');
    }
  }

  async saveCurrentBudget(payload: SaveBudgetPayload): Promise<Budget> {
    try {
      const budget = await firstValueFrom(this.http.put<Budget>(`${this.apiBaseUrl}/budgets/current`, payload));
      this.requestRefresh();
      return budget;
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not save your budget. Please try again.');
    }
  }

  /** Returns null if no budget is set yet. */
  async getEvaluation(period: BudgetPeriod = 'month'): Promise<BudgetEvaluation | null> {
    try {
      return await firstValueFrom(
        this.http.get<BudgetEvaluation>(`${this.apiBaseUrl}/budgets/evaluation`, {
          params: new HttpParams().set('period', period),
        }),
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        return null;
      }
      throw this.toFriendlyError(error, 'We could not evaluate your budget.');
    }
  }

  requestRefresh(): void {
    this.refreshSubject.next(Date.now());
  }

  private toFriendlyError(error: unknown, fallbackMessage: string): Error {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return new Error("We couldn't reach the server. Please check your connection.");
      }
      const backendMessage = typeof error.error?.message === 'string' ? error.error.message : '';
      return new Error(backendMessage || fallbackMessage);
    }
    return new Error(fallbackMessage);
  }
}
