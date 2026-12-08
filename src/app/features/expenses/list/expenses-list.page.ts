import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  analyticsOutline,
  bagHandleOutline,
  calendarOutline,
  carOutline,
  ellipsisHorizontalOutline,
  fastFoodOutline,
  filmOutline,
  heartOutline,
  refreshOutline,
  removeOutline,
  receiptOutline,
  searchOutline,
  walletOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';

import {
  Expense,
  ExpenseCategory,
  ExpenseFilters,
  ExpenseSummary,
  ExpenseView,
  ExpensesService,
} from '../../../core/services/expenses.service';
import { categoryBackground, categoryColor, categoryIcon } from '../../../shared/category-meta';
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';
import { appLocale } from '../../../core/i18n/locale';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

interface CategoryShare {
  category: string;
  total: number;
  percent: number;
  icon: string;
  color: string;
}

@Component({
  selector: 'app-expenses-list',
  standalone: true,
  imports: [
    TranslatePipe,
    CommonModule,
    FormsModule,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSpinner,
    IonToolbar,
    DashboardTabsComponent,
  ],
  templateUrl: './expenses-list.page.html',
  styleUrls: ['./expenses-list.page.scss'],
})
export class ExpensesListPage implements OnInit, OnDestroy {
  private readonly expensesService = inject(ExpensesService);
  private readonly router = inject(Router);
  private refreshSubscription?: Subscription;

  readonly categories: Array<ExpenseCategory | ''> = ['', 'Food', 'Transport', 'Bills', 'Health', 'Entertainment', 'Shopping', 'Other'];
  readonly views: Array<ExpenseView | ''> = ['daily', 'weekly', 'monthly'];

  expenses: Expense[] = [];
  summary: ExpenseSummary | null = null;
  filters: ExpenseFilters = {
    search: '',
    category: '',
    minAmount: '',
    maxAmount: '',
    view: '',
    page: 1,
    limit: 20,
  };

  isLoading = true;
  isRetrying = false;
  errorMessage = '';
  hasLoadedSuccessfully = false;
  isCategoryOpen = false;
  isDateOpen = false;
  isAmountOpen = false;
  /** What is typed in the Min/Max boxes; copied into `filters` once both are valid. */
  minAmountInput: string | number | null = null;
  maxAmountInput: string | number | null = null;
  amountError = '';

  constructor() {
    addIcons({
      addOutline,
      analyticsOutline,
      calendarOutline,
      refreshOutline,
      removeOutline,
      receiptOutline,
      searchOutline,
      walletOutline,
      fastFoodOutline,
      carOutline,
      heartOutline,
      filmOutline,
      bagHandleOutline,
      ellipsisHorizontalOutline,
    });
  }

  get categoryShares(): CategoryShare[] {
    const rows = this.summary?.spendingByCategory || [];
    const total = rows.reduce((sum, row) => sum + Number(row.total || 0), 0);
    if (!total) return [];

    return [...rows]
      .sort((a, b) => Number(b.total) - Number(a.total))
      .map((row) => ({
        category: row.category,
        total: Number(row.total || 0),
        percent: Math.round((Number(row.total || 0) / total) * 100),
        icon: categoryIcon(row.category),
        color: categoryColor(row.category),
      }));
  }

  get categoryConicGradient(): string {
    const shares = this.categoryShares;
    if (!shares.length) return 'none';

    let cursor = 0;
    const stops = shares.map((share, index) => {
      const from = cursor;
      cursor += share.percent;
      const to = index === shares.length - 1 ? 100 : Math.min(cursor, 100);
      return `${share.color} ${from}% ${to}%`;
    });
    return `conic-gradient(${stops.join(', ')})`;
  }

  categoryIcon(category: string): string {
    return categoryIcon(category);
  }

  categoryColor(category: string): string {
    return categoryColor(category);
  }

  categoryBackground(category: string): string {
    return categoryBackground(category);
  }

  async ngOnInit(): Promise<void> {
    this.refreshSubscription = this.expensesService.refresh$.subscribe(() => {
      if (!this.isLoading) {
        void this.loadExpenses(false);
      }
    });
    await this.loadExpenses(true);
  }

  async ionViewWillEnter(): Promise<void> {
    await this.loadExpenses(false);
  }

  ngOnDestroy(): void {
    this.refreshSubscription?.unsubscribe();
  }

  async loadExpenses(showLoading = true): Promise<void> {
    this.isLoading = showLoading;
    this.isRetrying = !showLoading;
    this.errorMessage = '';

    try {
      const [expenses, summary] = await Promise.all([
        this.expensesService.getExpenses(this.filters),
        this.expensesService.getExpenseSummary(),
      ]);
      this.expenses = expenses.data;
      this.summary = summary;
      this.hasLoadedSuccessfully = true;
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load your expenses. Please try again.';
      this.hasLoadedSuccessfully = false;
    } finally {
      this.isLoading = false;
      this.isRetrying = false;
    }
  }

  toggleCategoryOptions(): void {
    this.isCategoryOpen = !this.isCategoryOpen;
  }

  toggleAmountOptions(): void {
    this.isAmountOpen = !this.isAmountOpen;
  }

  /** True while a minimum or maximum amount is narrowing the list. */
  get hasAmountFilter(): boolean {
    return !!this.filters.minAmount || !!this.filters.maxAmount;
  }

  /** Checks the Min/Max boxes and reloads the list; nothing is sent while they are wrong. */
  applyAmountFilter(): void {
    const min = this.parseAmount(this.minAmountInput);
    const max = this.parseAmount(this.maxAmountInput);

    if (min === 'invalid' || max === 'invalid') {
      this.amountError = 'Enter an amount above 0, with at most two decimals.';
      return;
    }

    if (min !== null && max !== null && min > max) {
      this.amountError = 'The minimum amount must not be higher than the maximum.';
      return;
    }

    this.amountError = '';
    this.filters.minAmount = min === null ? '' : String(min);
    this.filters.maxAmount = max === null ? '' : String(max);
    this.applyFilters();
  }

  clearAmountFilter(): void {
    this.minAmountInput = null;
    this.maxAmountInput = null;
    this.applyAmountFilter();
  }

  /** null when the box is empty, 'invalid' when it is not a number above 0. */
  private parseAmount(value: string | number | null): number | null | 'invalid' {
    if (value === null || value === undefined || String(value).trim() === '') return null;

    // Same rule as the server: a positive amount with at most two decimals.
    const text = String(value).trim();
    return /^\d+(\.\d{1,2})?$/.test(text) && Number(text) > 0 ? Number(text) : 'invalid';
  }

  toggleDateOptions(): void {
    this.isDateOpen = !this.isDateOpen;
  }

  selectCategory(category: ExpenseCategory | ''): void {
    this.filters.category = category;
    this.isCategoryOpen = false;
    this.applyFilters();
  }

  applyFilters(): void {
    this.filters.page = 1;
    void this.loadExpenses(false);
  }

  setView(view: ExpenseView | ''): void {
    this.filters.view = view;
    this.applyFilters();
  }

  viewLabel(view: ExpenseView | ''): string {
    switch (view) {
      case 'daily':
        return 'Today';
      case 'weekly':
        return 'This week';
      case 'monthly':
        return 'This month';
      default:
        return 'All';
    }
  }

  openExpense(expense: Expense): void {
    void this.router.navigateByUrl(`/expenses/${expense.id}`);
  }

  openAnalytics(): void {
    void this.router.navigateByUrl('/expenses/analytics');
  }

  addExpense(): void {
    void this.router.navigateByUrl('/expenses/add');
  }

  addSavings(): void {
    void this.router.navigateByUrl('/savings/add');
  }

  formatMoney(amount: string | number, currency = this.expenses[0]?.currency || 'XAF'): string {
    return `${currency} ${Number(amount || 0).toLocaleString(appLocale())}`;
  }

  formatDate(date: string): string {
    return new Intl.DateTimeFormat(appLocale(), {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(date));
  }

  trackByExpenseId(_: number, expense: Expense): string {
    return expense.id;
  }
}
