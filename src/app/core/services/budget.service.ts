import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { tr } from '../i18n/marker';
import { normalizeCategory } from '../models/categories';
import { ExpenseCategory } from './expenses.service';

/**
 * Budget endpoints (all accept ?currency=XXX; the preferred currency when left out):
 *   GET   /budget                              -> this month's budget (created on first read, totalBudget "0.00")
 *   PATCH /budget                              -> { totalBudget, currency, categoryBudgets, carryOverEnabled }
 *   GET   /budget/evaluation?period=month|week -> spending against the budget
 *   GET   /budget/currencies                   -> { preferredCurrency, currencies }
 *   GET   /budget/carry-over                   -> last month's unused budget offer
 *   POST  /budget/carry-over/move | /dismiss
 *   GET   /budget/reports/monthly?month=YYYY-MM | /weekly?week=YYYY-MM-DD
 *
 * The backend shapes are mapped here so pages keep using the interfaces below.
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
  /** When true, money left at the end of the month is offered to move to savings. */
  carryOverToSavings: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaveBudgetPayload {
  totalBudget?: string;
  currency?: string;
  /** Replaces all category budgets (categories left out have no budget). */
  categoryBudgets?: Partial<Record<ExpenseCategory, string>>;
  carryOverToSavings?: boolean;
}

export interface BudgetCategoryEvaluation {
  category: ExpenseCategory;
  budget: number;
  spent: number;
  remaining: number;
  /** 0-100+ */
  percentUsed: number;
  status: BudgetStatus;
}

export interface BudgetEvaluation {
  period: BudgetPeriod;
  /** First and last day of the period, YYYY-MM-DD. */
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

export interface BudgetReport {
  period: BudgetPeriod;
  currency: string;
  /** First and last day covered, YYYY-MM-DD. */
  from: string;
  to: string;
  /** False when no budget was set for the period. */
  hasBudget: boolean;
  totalBudget: number;
  totalSpent: number;
  remaining: number;
  percentUsed: number;
  status: BudgetStatus;
  categories: BudgetCategoryEvaluation[];
  suggestions: string[];
  /** Newest first: months are YYYY-MM, weeks are the Monday as YYYY-MM-DD. */
  availablePeriods: string[];
}

/* ---------- Backend shapes ---------- */

interface ApiBudget {
  id: string;
  userId: string;
  month: number;
  year: number;
  totalBudget: string | number;
  currency: string;
  categoryBudgets: Record<string, string | number> | null;
  carryOverEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ApiCategoryEvaluation {
  category: string;
  budget: number;
  spent: number;
  remaining?: number;
  percentUsed: number;
  status: BudgetStatus;
}

interface ApiBudgetFigures {
  currency: string;
  totalBudget: number;
  totalSpent: number;
  totalRemaining?: number;
  remaining?: number;
  percentUsed: number;
  status: BudgetStatus;
  categories?: ApiCategoryEvaluation[];
  suggestions?: string[];
}

interface ApiBudgetEvaluation extends ApiBudgetFigures {
  month?: number;
  year?: number;
  period?: BudgetPeriod;
  periodStart?: string;
  periodEnd?: string;
  daysLeft?: number;
  dailyAllowance?: number;
}

interface ApiBudgetReport extends ApiBudgetFigures {
  period: BudgetPeriod;
  from: string;
  to: string;
  hasBudget: boolean;
  availablePeriods?: string[];
}

export function budgetStatusFor(percentUsed: number): BudgetStatus {
  if (percentUsed >= 100) return 'over';
  if (percentUsed >= 70) return 'warning';
  return 'on-track';
}

/** English label; show it through `| t`. */
export function budgetStatusLabel(status: BudgetStatus): string {
  switch (status) {
    case 'over':
      return tr('Over budget');
    case 'warning':
      return tr('Warning');
    default:
      return tr('On track');
  }
}

function toNumber(value: unknown): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** This month or this week (Monday to Sunday) on the device, used when the server leaves the dates out. */
export function localPeriodRange(period: BudgetPeriod, now = new Date()): { start: Date; end: Date } {
  if (period === 'week') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { start, end };
  }
  return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: new Date(now.getFullYear(), now.getMonth() + 1, 0) };
}

/** Days from today to the last day of the period, today included. */
function daysLeftUntil(periodEnd: string, now = new Date()): number {
  const [year, month, day] = periodEnd.split('-').map(Number);
  if (!year || !month || !day) return 1;
  const end = new Date(year, month - 1, day);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(1, Math.round((end.getTime() - today.getTime()) / 86_400_000) + 1);
}

/** Old category names are shown under their new name; amounts are added up if both exist. */
function normalizeCategoryBudgets(raw: Record<string, string | number> | null | undefined): Partial<Record<ExpenseCategory, string>> {
  const result: Partial<Record<ExpenseCategory, string>> = {};
  Object.entries(raw ?? {}).forEach(([category, amount]) => {
    if (toNumber(amount) <= 0) return;
    const name = normalizeCategory(category);
    const total = toNumber(result[name]) + toNumber(amount);
    result[name] = total.toFixed(2);
  });
  return result;
}

function mapCategories(raw: ApiCategoryEvaluation[] | undefined): BudgetCategoryEvaluation[] {
  const byName = new Map<string, BudgetCategoryEvaluation>();
  (raw ?? []).forEach((item) => {
    const name = normalizeCategory(item.category);
    const existing = byName.get(name);
    const budget = toNumber(item.budget) + (existing?.budget ?? 0);
    const spent = toNumber(item.spent) + (existing?.spent ?? 0);
    const percentUsed = existing ? (budget > 0 ? Math.round((spent / budget) * 1000) / 10 : 0) : toNumber(item.percentUsed);
    byName.set(name, {
      category: name,
      budget,
      spent,
      remaining: round2(budget - spent),
      percentUsed,
      status: existing ? budgetStatusFor(percentUsed) : item.status ?? budgetStatusFor(percentUsed),
    });
  });
  return [...byName.values()].sort((a, b) => b.percentUsed - a.percentUsed);
}

export function mapBudget(raw: ApiBudget): Budget {
  return {
    id: raw.id,
    userId: raw.userId,
    month: raw.month,
    year: raw.year,
    totalBudget: toNumber(raw.totalBudget).toFixed(2),
    currency: raw.currency,
    categoryBudgets: normalizeCategoryBudgets(raw.categoryBudgets),
    carryOverToSavings: !!raw.carryOverEnabled,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export function mapEvaluation(raw: ApiBudgetEvaluation, requested: BudgetPeriod, now = new Date()): BudgetEvaluation {
  const period = raw.period ?? requested;
  const local = localPeriodRange(period, now);
  const periodStart = raw.periodStart ?? dayKey(local.start);
  const periodEnd = raw.periodEnd ?? dayKey(local.end);
  const totalBudget = toNumber(raw.totalBudget);
  const totalSpent = toNumber(raw.totalSpent);
  const remaining = round2(raw.remaining ?? raw.totalRemaining ?? totalBudget - totalSpent);
  const daysLeft = raw.daysLeft ?? daysLeftUntil(periodEnd, now);
  const dailyAllowance = raw.dailyAllowance ?? (remaining > 0 ? round2(remaining / Math.max(1, daysLeft)) : 0);
  const percentUsed = toNumber(raw.percentUsed);

  return {
    period,
    periodStart,
    periodEnd,
    currency: raw.currency,
    totalBudget,
    totalSpent,
    remaining,
    percentUsed,
    status: raw.status ?? budgetStatusFor(percentUsed),
    daysLeft,
    dailyAllowance,
    categories: mapCategories(raw.categories),
    suggestions: raw.suggestions ?? [],
  };
}

export function mapReport(raw: ApiBudgetReport): BudgetReport {
  const totalBudget = toNumber(raw.totalBudget);
  const totalSpent = toNumber(raw.totalSpent);
  const percentUsed = toNumber(raw.percentUsed);
  return {
    period: raw.period,
    currency: raw.currency,
    from: raw.from,
    to: raw.to,
    hasBudget: !!raw.hasBudget,
    totalBudget,
    totalSpent,
    remaining: round2(raw.remaining ?? raw.totalRemaining ?? totalBudget - totalSpent),
    percentUsed,
    status: raw.status ?? budgetStatusFor(percentUsed),
    categories: mapCategories(raw.categories),
    suggestions: raw.suggestions ?? [],
    availablePeriods: raw.availablePeriods ?? [],
  };
}

@Injectable({
  providedIn: 'root',
})
export class BudgetService {
  private readonly http = inject(HttpClient);

  private readonly apiBaseUrl = API_BASE_URL;
  private readonly refreshSubject = new BehaviorSubject<number>(0);
  readonly refresh$ = this.refreshSubject.asObservable();

  /**
   * The currency whose budget the user is looking at. The budget screen and budget setup share it so
   * both open on the same one. Null means the preferred currency.
   */
  viewedCurrency: string | null = null;

  /**
   * This month's budget, or null when none is set yet. The server creates an empty budget
   * (total 0) on first read, so a zero total also counts as "no budget yet".
   */
  async getCurrentBudget(currency?: string): Promise<Budget | null> {
    try {
      const raw = await firstValueFrom(this.http.get<ApiBudget>(`${this.apiBaseUrl}/budget`, { params: this.currencyParams(currency) }));
      const budget = mapBudget(raw);
      return Number(budget.totalBudget) > 0 ? budget : null;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        return null;
      }
      throw this.toFriendlyError(error, tr('We could not load your budget.'));
    }
  }

  async saveCurrentBudget(payload: SaveBudgetPayload): Promise<Budget> {
    // Only these keys: the server rejects anything else.
    const body: Record<string, unknown> = {};
    if (payload.totalBudget !== undefined) body['totalBudget'] = payload.totalBudget;
    if (payload.currency !== undefined) body['currency'] = payload.currency;
    if (payload.categoryBudgets !== undefined) body['categoryBudgets'] = payload.categoryBudgets;
    if (payload.carryOverToSavings !== undefined) body['carryOverEnabled'] = payload.carryOverToSavings;

    try {
      const raw = await firstValueFrom(this.http.patch<ApiBudget>(`${this.apiBaseUrl}/budget`, body));
      this.requestRefresh();
      return mapBudget(raw);
    } catch (error) {
      throw this.toFriendlyError(error, tr('We could not save your budget. Please try again.'));
    }
  }

  /** Spending against the budget for this month or week. Null when no budget is set yet. */
  async getEvaluation(period: BudgetPeriod = 'month', currency?: string): Promise<BudgetEvaluation | null> {
    try {
      const raw = await firstValueFrom(
        this.http.get<ApiBudgetEvaluation>(`${this.apiBaseUrl}/budget/evaluation`, {
          params: this.currencyParams(currency).set('period', period),
        }),
      );
      const hasBudget = toNumber(raw.totalBudget) > 0 || (raw.categories ?? []).some((item) => toNumber(item.budget) > 0);
      return hasBudget ? mapEvaluation(raw, period) : null;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        return null;
      }
      throw this.toFriendlyError(error, tr('We could not evaluate your budget.'));
    }
  }

  async getCurrencies(): Promise<BudgetCurrencies> {
    try {
      const raw = await firstValueFrom(this.http.get<BudgetCurrencies>(`${this.apiBaseUrl}/budget/currencies`));
      const currencies = raw.currencies?.length ? raw.currencies : raw.preferredCurrency ? [raw.preferredCurrency] : [];
      return { preferredCurrency: raw.preferredCurrency, currencies };
    } catch (error) {
      throw this.toFriendlyError(error, tr('We could not load your budget currencies.'));
    }
  }

  async getCarryOver(currency?: string): Promise<CarryOverOffer> {
    try {
      const raw = await firstValueFrom(
        this.http.get<CarryOverOffer>(`${this.apiBaseUrl}/budget/carry-over`, { params: this.currencyParams(currency) }),
      );
      return { ...raw, totalBudget: toNumber(raw.totalBudget), spent: toNumber(raw.spent), amount: toNumber(raw.amount) };
    } catch (error) {
      throw this.toFriendlyError(error, tr('We could not check for unused budget.'));
    }
  }

  async moveCarryOverToSavings(currency?: string): Promise<{ amount: number; currency: string }> {
    try {
      const result = await firstValueFrom(
        this.http.post<{ amount: number; currency: string }>(`${this.apiBaseUrl}/budget/carry-over/move`, null, {
          params: this.currencyParams(currency),
        }),
      );
      this.requestRefresh();
      return { amount: toNumber(result.amount), currency: result.currency };
    } catch (error) {
      throw this.toFriendlyError(error, tr('We could not move your unused budget to savings. Please try again.'));
    }
  }

  async dismissCarryOver(currency?: string): Promise<void> {
    try {
      await firstValueFrom(
        this.http.post<void>(`${this.apiBaseUrl}/budget/carry-over/dismiss`, null, { params: this.currencyParams(currency) }),
      );
    } catch (error) {
      throw this.toFriendlyError(error, tr('We could not dismiss this. Please try again.'));
    }
  }

  /** A month's or a week's report. `which` is YYYY-MM for months, any day (YYYY-MM-DD) for weeks. */
  async getReport(period: BudgetPeriod, which?: string, currency?: string): Promise<BudgetReport> {
    let params = this.currencyParams(currency);
    if (which) {
      params = params.set(period, which);
    }

    try {
      const raw = await firstValueFrom(
        this.http.get<ApiBudgetReport>(`${this.apiBaseUrl}/budget/reports/${period === 'month' ? 'monthly' : 'weekly'}`, { params }),
      );
      return mapReport(raw);
    } catch (error) {
      throw this.toFriendlyError(error, tr('We could not load this report.'));
    }
  }

  requestRefresh(): void {
    this.refreshSubject.next(Date.now());
  }

  private currencyParams(currency?: string | null): HttpParams {
    return currency ? new HttpParams().set('currency', currency) : new HttpParams();
  }

  /** Friendly text only: server messages are never shown as-is. English; pages show it through `| t`. */
  private toFriendlyError(error: unknown, fallbackMessage: string): Error {
    if (error instanceof HttpErrorResponse && error.status === 0) {
      return new Error(tr("We couldn't reach the server. Please check your connection."));
    }
    return new Error(fallbackMessage);
  }
}
