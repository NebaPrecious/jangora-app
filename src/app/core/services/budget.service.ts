import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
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
  carryOverEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetSettingsPayload {
  totalBudget?: string;
  currency?: string;
  categoryBudgets?: CategoryBudgets;
  carryOverEnabled?: boolean;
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
  carryOverEnabled: boolean;
}

export interface BudgetCurrencies {
  preferredCurrency: string;
  /** Preferred currency first. */
  currencies: string[];
}

/** Last month's unused budget, which the user may move to savings. */
export interface CarryOverOffer {
  available: boolean;
  currency: string;
  /** The month the leftover belongs to. */
  month: number;
  year: number;
  totalBudget: number;
  spent: number;
  amount: number;
}

export type BudgetReportPeriod = 'month' | 'week';

export interface BudgetReport {
  period: BudgetReportPeriod;
  currency: string;
  /** First and last local day covered, YYYY-MM-DD. */
  from: string;
  to: string;
  /** False when no budget was set for the period. */
  hasBudget: boolean;
  totalBudget: number;
  totalSpent: number;
  totalRemaining: number;
  percentUsed: number;
  status: BudgetStatus;
  categories: CategoryEvaluation[];
  suggestions: string[];
  /** Newest first: months are YYYY-MM, weeks are the Monday as YYYY-MM-DD. */
  availablePeriods: string[];
}

@Injectable({
  providedIn: 'root',
})
export class BudgetService {
  private readonly apiBaseUrl = API_BASE_URL;
  private readonly refreshSubject = new BehaviorSubject<number>(0);
  readonly refresh$ = this.refreshSubject.asObservable();

  /**
   * The currency whose budget the user is looking at. Budget home, Set Budget and Reports share it, so
   * they all open on the same one.
   */
  viewedCurrency: string | null = null;

  constructor(private readonly http: HttpClient) {}

  async getBudget(currency?: string): Promise<Budget> {
    try {
      return await firstValueFrom(
        this.http.get<Budget>(`${this.apiBaseUrl}/budget`, { params: this.currencyParams(currency) }),
      );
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

  async getEvaluation(currency?: string): Promise<BudgetEvaluation> {
    try {
      return await firstValueFrom(
        this.http.get<BudgetEvaluation>(`${this.apiBaseUrl}/budget/evaluation`, { params: this.currencyParams(currency) }),
      );
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not load your budget status.');
    }
  }

  async getCurrencies(): Promise<BudgetCurrencies> {
    try {
      return await firstValueFrom(this.http.get<BudgetCurrencies>(`${this.apiBaseUrl}/budget/currencies`));
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not load your budget currencies.');
    }
  }

  async getCarryOver(currency?: string): Promise<CarryOverOffer> {
    try {
      return await firstValueFrom(
        this.http.get<CarryOverOffer>(`${this.apiBaseUrl}/budget/carry-over`, { params: this.currencyParams(currency) }),
      );
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not check for unused budget.');
    }
  }

  async moveCarryOverToSavings(currency?: string): Promise<{ amount: number; currency: string }> {
    try {
      return await firstValueFrom(
        this.http.post<{ amount: number; currency: string }>(`${this.apiBaseUrl}/budget/carry-over/move`, null, {
          params: this.currencyParams(currency),
        }),
      );
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not move your unused budget to savings. Please try again.');
    }
  }

  async dismissCarryOver(currency?: string): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post<void>(`${this.apiBaseUrl}/budget/carry-over/dismiss`, null, { params: this.currencyParams(currency) }),
      );
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not dismiss this. Please try again.');
    }
  }

  /** A month's or a week's report. `which` is YYYY-MM for months, any day (YYYY-MM-DD) for weeks. */
  async getReport(period: BudgetReportPeriod, which?: string, currency?: string): Promise<BudgetReport> {
    let params = this.currencyParams(currency);
    if (which) params = params.set(period === 'month' ? 'month' : 'week', which);

    try {
      return await firstValueFrom(
        this.http.get<BudgetReport>(`${this.apiBaseUrl}/budget/reports/${period === 'month' ? 'monthly' : 'weekly'}`, { params }),
      );
    } catch (error) {
      throw this.toFriendlyError(error, 'We could not load this report.');
    }
  }

  requestRefresh(): void {
    this.refreshSubject.next(Date.now());
  }

  private currencyParams(currency?: string): HttpParams {
    return currency ? new HttpParams().set('currency', currency) : new HttpParams();
  }

  private toFriendlyError(error: unknown, fallbackMessage: string): Error {
    if (error instanceof HttpErrorResponse) {
      const backendMessage = typeof error.error?.message === 'string' ? error.error.message : '';
      return new Error(backendMessage || fallbackMessage);
    }

    return new Error(fallbackMessage);
  }
}
