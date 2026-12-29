import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonIcon, IonRefresher, IonRefresherContent, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowDownCircleOutline,
  arrowUpCircleOutline,
  briefcaseOutline,
  chevronForwardOutline,
  ellipsisHorizontalOutline,
  giftOutline,
  laptopOutline,
  refreshOutline,
  receiptOutline,
  storefrontOutline,
  walletOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';

import { appLocale } from '../../../core/i18n/locale';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { Expense, ExpensesService } from '../../../core/services/expenses.service';
import { INCOME_SOURCE_ICONS, Income, IncomeService } from '../../../core/services/income.service';
import { DailySavings, SavingsGoal, SavingsService } from '../../../core/services/savings.service';
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';

type TransactionFilter = 'all' | 'expenses' | 'income' | 'savings';

interface TransactionItem {
  id: string;
  type: 'expense' | 'income' | 'savings';
  amount: string;
  currency: string;
  date: string;
  categoryOrGoal: string;
  /** True for category, income source and the fallback name (English data shown through `| t`); false for goal names people typed. */
  translateLabel: boolean;
  note: string | null;
  expenseId?: string;
  incomeId?: string;
  goalId?: string | null;
  icon?: string;
}

const RETURN_TO = '/transactions';

const FILTER_LABELS: Record<TransactionFilter, string> = {
  all: tr('All'),
  expenses: tr('Expenses'),
  income: tr('Income'),
  savings: tr('Savings'),
};

@Component({
  selector: 'app-transactions-history',
  standalone: true,
  imports: [CommonModule, IonContent, IonRefresher, IonRefresherContent, IonIcon, IonSpinner, DashboardTabsComponent, TranslatePipe],
  templateUrl: './transactions-history.page.html',
  styleUrls: ['./transactions-history.page.scss'],
})
export class TransactionsHistoryPage implements OnInit, OnDestroy {
  private readonly expensesService = inject(ExpensesService);
  private readonly savingsService = inject(SavingsService);
  private readonly incomeService = inject(IncomeService);
  private readonly router = inject(Router);
  private expenseRefreshSubscription?: Subscription;
  private savingsRefreshSubscription?: Subscription;
  private incomeRefreshSubscription?: Subscription;

  readonly filters: TransactionFilter[] = ['all', 'expenses', 'income', 'savings'];

  activeFilter: TransactionFilter = 'all';
  transactions: TransactionItem[] = [];
  isLoading = true;
  isRetrying = false;
  errorMessage = '';
  /** Set when only the income list failed: the rest of the timeline still shows. */
  incomeErrorMessage = '';

  constructor() {
    addIcons({
      arrowDownCircleOutline,
      arrowUpCircleOutline,
      briefcaseOutline,
      chevronForwardOutline,
      ellipsisHorizontalOutline,
      giftOutline,
      laptopOutline,
      refreshOutline,
      receiptOutline,
      storefrontOutline,
      walletOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.expenseRefreshSubscription = this.expensesService.refresh$.subscribe(() => {
      if (!this.isLoading) {
        void this.loadTransactions(false);
      }
    });
    this.savingsRefreshSubscription = this.savingsService.refresh$.subscribe(() => {
      if (!this.isLoading) {
        void this.loadTransactions(false);
      }
    });
    this.incomeRefreshSubscription = this.incomeService.refresh$.subscribe(() => {
      if (!this.isLoading) {
        void this.loadTransactions(false);
      }
    });
    await this.loadTransactions(true);
  }

  async ionViewWillEnter(): Promise<void> {
    await this.loadTransactions(false);
  }

  ngOnDestroy(): void {
    this.expenseRefreshSubscription?.unsubscribe();
    this.savingsRefreshSubscription?.unsubscribe();
    this.incomeRefreshSubscription?.unsubscribe();
  }

  get visibleTransactions(): TransactionItem[] {
    if (this.activeFilter === 'expenses') {
      return this.transactions.filter((transaction) => transaction.type === 'expense');
    }

    if (this.activeFilter === 'income') {
      return this.transactions.filter((transaction) => transaction.type === 'income');
    }

    if (this.activeFilter === 'savings') {
      return this.transactions.filter((transaction) => transaction.type === 'savings');
    }

    return this.transactions;
  }

  async pullToRefresh(event: CustomEvent): Promise<void> {
    await this.loadTransactions(false);
    (event.target as HTMLIonRefresherElement).complete();
  }

  async loadTransactions(showLoading = true): Promise<void> {
    this.isLoading = showLoading;
    this.isRetrying = !showLoading;
    this.errorMessage = '';
    this.incomeErrorMessage = '';

    try {
      const [expenses, income, dailySavings, goals] = await Promise.all([
        this.expensesService.getExpenses({ page: 1, limit: 50 }),
        this.loadIncome(),
        this.savingsService.getDailySavings(),
        this.savingsService.getGoals(),
      ]);
      this.transactions = [
        ...expenses.data.map((expense) => this.mapExpense(expense)),
        ...income.map((entry) => this.mapIncome(entry)),
        ...dailySavings.entries.map((entry) => this.mapSavings(entry, goals)),
      ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : tr('We could not load your transaction history. Please try again.');
    } finally {
      this.isLoading = false;
      this.isRetrying = false;
    }
  }

  setFilter(filter: TransactionFilter): void {
    this.activeFilter = filter;
  }

  openTransaction(transaction: TransactionItem): void {
    if (transaction.type === 'expense' && transaction.expenseId) {
      void this.router.navigateByUrl(`/expenses/${transaction.expenseId}`);
      return;
    }

    if (transaction.type === 'income' && transaction.incomeId) {
      void this.router.navigateByUrl(`/income/${encodeURIComponent(transaction.incomeId)}/edit?returnTo=${encodeURIComponent(RETURN_TO)}`);
      return;
    }

    if (transaction.type === 'savings' && transaction.goalId) {
      void this.router.navigateByUrl(`/savings/goals/${transaction.goalId}`);
      return;
    }

    void this.router.navigateByUrl('/savings');
  }

  /** English label; the template shows it through `| t`. */
  filterLabel(filter: TransactionFilter): string {
    return FILTER_LABELS[filter];
  }

  addIncome(): void {
    void this.router.navigateByUrl(`/income/add?returnTo=${encodeURIComponent(RETURN_TO)}`);
  }

  transactionIcon(transaction: TransactionItem): string {
    if (transaction.type === 'income') {
      return transaction.icon || 'arrow-up-circle-outline';
    }
    return transaction.type === 'expense' ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline';
  }

  formatMoney(transaction: TransactionItem): string {
    const sign = transaction.type === 'expense' ? '-' : '+';
    return `${sign}${transaction.currency} ${Number(transaction.amount || 0).toLocaleString(appLocale())}`;
  }

  formatDateTime(date: string): string {
    return new Intl.DateTimeFormat(appLocale(), {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(date));
  }

  trackByTransactionId(_: number, transaction: TransactionItem): string {
    return `${transaction.type}-${transaction.id}`;
  }

  private mapExpense(expense: Expense): TransactionItem {
    return {
      id: expense.id,
      type: 'expense',
      amount: expense.amount,
      currency: expense.currency,
      date: expense.date,
      categoryOrGoal: expense.category,
      translateLabel: true,
      note: expense.note,
      expenseId: expense.id,
    };
  }

  /** Income failing alone should not hide expenses and savings: show them with a small notice. */
  private async loadIncome(): Promise<Income[]> {
    try {
      return (await this.incomeService.getIncome({ page: 1, limit: 50 })).data;
    } catch {
      this.incomeErrorMessage = tr('Your income could not be loaded right now. Pull down to try again.');
      return [];
    }
  }

  private mapIncome(income: Income): TransactionItem {
    return {
      id: income.id,
      type: 'income',
      amount: income.amount,
      currency: income.currency,
      date: income.date,
      categoryOrGoal: income.source,
      translateLabel: true,
      note: income.note,
      incomeId: income.id,
      icon: INCOME_SOURCE_ICONS[income.source],
    };
  }

  private savingsLabel(goalName: string | undefined): Pick<TransactionItem, 'categoryOrGoal' | 'translateLabel'> {
    return goalName ? { categoryOrGoal: goalName, translateLabel: false } : { categoryOrGoal: tr('General Savings'), translateLabel: true };
  }

  private mapSavings(entry: DailySavings, goals: SavingsGoal[]): TransactionItem {
    return {
      id: entry.id,
      type: 'savings',
      amount: entry.amount,
      currency: entry.currency,
      date: entry.date,
      ...this.savingsLabel(goals.find((goal) => goal.id === entry.goalId)?.name),
      note: entry.note,
      goalId: entry.goalId,
    };
  }
}
