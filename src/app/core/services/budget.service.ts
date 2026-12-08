import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { ExpenseCategory } from './expenses.service';

export type BudgetStatus = 'on-track' | 'warning' | 'over';
export type CategoryBudgets = Partial<Record<ExpenseCategory, string>>;

export interface Budget {
  id: string;
  userId: string;
  month: number;
  year: number;
  totalBudget: string;
  currency: string;
  categoryBudgets: CategoryBudgets;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetSettingsPayload {
  totalBudget?: string;
  currency?: string;
  categoryBudgets?: CategoryBudgets;
}

export interface CategoryEvaluation {
  category: ExpenseCategory;
  budget: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  status: BudgetStatus;
}

export interface BudgetEvaluation {
  month: number;
  year: number;
  currency: string;
  totalBudget: number;
  totalSpent: number;
  totalRemaining: number;
  percentUsed: number;
  status: BudgetStatus;
  categories: CategoryEvaluation[];
  suggestions: string[];
}

@Injectable({
  providedIn: 'root',
})
export class BudgetService {
  private readonly apiBaseUrl = API_BASE_URL;
  private readonly refreshSubject = new BehaviorSubject<number>(0);
  readonly refresh$ = this.refreshSubject.asObservable();

  constructor(private readonly http: HttpClient) {}

  async getBudget(): Promise<Budget> {
    try {
      return await firstValueFrom(this.http.get<Budget>(`${this.apiBaseUrl}/budget`));
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not load your budget.');
    }
  }

  async saveBudget(payload: BudgetSettingsPayload): Promise<Budget> {
    try {
      const budget = await firstValueFrom(this.http.patch<Budget>(`${this.apiBaseUrl}/budget`, payload));
      this.requestRefresh();
      return budget;
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not save your budget. Please try again.');
    }
  }

  async getEvaluation(): Promise<BudgetEvaluation> {
    try {
      return await firstValueFrom(this.http.get<BudgetEvaluation>(`${this.apiBaseUrl}/budget/evaluation`));
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not load your budget status.');
    }
  }

  requestRefresh(): void {
    this.refreshSubject.next(Date.now());
  }

  private toFriendlyError(error: unknown, fallbackMessage: string): Error {
    if (error instanceof HttpErrorResponse) {
      const backendMessage = typeof error.error?.message === 'string' ? error.error.message : '';
      return new Error(backendMessage || fallbackMessage);
    }

    return new Error(fallbackMessage);
  }
}
