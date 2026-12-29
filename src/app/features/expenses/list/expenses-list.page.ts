import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon, IonRefresher, IonRefresherContent } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  barChartOutline,
  chevronForwardOutline,
  calendarOutline,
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
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';

import { QuickAddService } from '../../../core/services/quick-add.service';
import { EXPENSE_CATEGORIES, categoryInfo } from '../../../core/models/categories';
import { CategoriesService } from '../../../core/services/categories.service';
import { getPaymentMethod } from '../../../core/models/payment-method';
import { IonSkeletonText } from '@ionic/angular/standalone';
import { appLocale } from '../../../core/i18n/locale';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-expenses-list',
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonIcon, IonRefresher, IonRefresherContent, IonSkeletonText, DashboardTabsComponent, TranslatePipe],
  templateUrl: './expenses-list.page.html',
  styleUrls: ['./expenses-list.page.scss'],
})
export class ExpensesListPage implements OnInit, OnDestroy {
  private readonly expensesService = inject(ExpensesService);
  private readonly router = inject(Router);
  private readonly quickAddService = inject(QuickAddService);
  private readonly categoriesService = inject(CategoriesService);
  readonly categoryInfo = categoryInfo;
  readonly paymentMethod = getPaymentMethod;
  private refreshSubscription?: Subscription;

  categories: Array<ExpenseCategory | ''> = ['', ...EXPENSE_CATEGORIES.map((item) => item.id)];
  readonly views: Array<ExpenseView | ''> = ['', 'daily', 'weekly', 'monthly'];

  expenses: Expense[] = [];
  summary: ExpenseSummary | null = null;
  filters: ExpenseFilters = {
    search: '',
    category: '',
    view: '',
    page: 1,
    limit: 20,
  };

  isLoading = true;
  isRetrying = false;
  errorMessage = '';
  hasLoadedSuccessfully = false;
  isCategoryOpen = false;

  constructor() {
    addIcons({
      addOutline,
      barChartOutline,
      chevronForwardOutline,
      calendarOutline,
      refreshOutline,
      removeOutline,
      receiptOutline,
      searchOutline,
      walletOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    void this.categoriesService.load().then((list) => (this.categories = ['', ...list.map((item) => item.id)]));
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

  /** English label; the template shows it through `| t`. */
  viewLabel(view: ExpenseView | ''): string {
    switch (view) {
      case 'daily':
        return tr('Daily');
      case 'weekly':
        return tr('Weekly');
      case 'monthly':
        return tr('Monthly');
      default:
        return tr('All');
    }
  }

  openExpense(expense: Expense): void {
    void this.router.navigateByUrl(`/expenses/${expense.id}`);
  }

  /** Pull down to refresh. */
  async pullToRefresh(event: CustomEvent): Promise<void> {
    await this.loadExpenses(false);
    (event.target as HTMLIonRefresherElement).complete();
  }

  openAnalytics(): void {
    void this.router.navigateByUrl('/expenses/analytics');
  }

  openQuickAdd(): void {
    void this.quickAddService.open('expense');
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
