import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { BalanceResponse, BalanceService, CurrencyBalance } from '../../../core/services/balance.service';
import { IncomeService } from '../../../core/services/income.service';
import { InsightsService, toLocalDateKey } from '../../../core/services/insights.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { BudgetEvaluation, BudgetService } from '../../../core/services/budget.service';
import { Expense, ExpensesService, ExpenseSummary } from '../../../core/services/expenses.service';
import { SavingsGoal, SavingsService, SavingsSummary } from '../../../core/services/savings.service';
import { categoryBackground, categoryColor, categoryIcon } from '../../../shared/category-meta';
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';
import { Subscription } from 'rxjs';

import {
  IonContent,
  IonIcon,
  IonProgressBar
} from '@ionic/angular/standalone';

import { addIcons } from 'ionicons';

import {
  homeOutline,
  receiptOutline,
  walletOutline,
  pieChartOutline,
  chatbubbleEllipsesOutline,
  addOutline,
  removeOutline,
  cashOutline,
  sparklesOutline,
  trendingUpOutline,
  trendingDownOutline,
  chevronForwardOutline,
  fastFoodOutline,
  carOutline,
  heartOutline,
  filmOutline,
  bagHandleOutline,
  ellipsisHorizontalOutline,
  notificationsOutline
} from 'ionicons/icons';
import { appLocale } from '../../../core/i18n/locale';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { I18nService } from '../../../core/i18n/i18n.service';

interface CategoryShare {
  category: string;
  total: number;
  percent: number;
  icon: string;
  color: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  imports: [
    TranslatePipe,
    CommonModule,
    IonContent,
    IonIcon,
    IonProgressBar,
    RouterLink,
    DashboardTabsComponent
  ]
})
export class HomePage implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  private readonly authService = inject(AuthService);
  private readonly userStateService = inject(UserStateService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly expensesService = inject(ExpensesService);
  private readonly savingsService = inject(SavingsService);
  private readonly budgetService = inject(BudgetService);
  private readonly balanceService = inject(BalanceService);
  private readonly incomeService = inject(IncomeService);
  private readonly insightsService = inject(InsightsService);
  private readonly notificationsService = inject(NotificationsService);

  userName = 'there';
  /** Unread notifications, shown as a badge on the bell. */
  unreadNotifications = 0;
  currency = localStorage.getItem('currency') || 'XAF';

  /** Null until the API answers - the hero never shows a placeholder number. */
  balance: BalanceResponse | null = null;
  isBalanceLoading = true;
  balanceError = '';
  private balanceRequestId = 0;

  /** Today's tip, or null when there is none / it failed - the card is hidden then. */
  dailyTip: string | null = null;
  private dailyTipDate: string | null = null;

  monthlySpent = 0;
  hasBudget = false;
  monthlyBudget = 0;
  savingsProgress = 0;
  totalSaved = 0;
  closestSavingsGoal: SavingsGoal | null = null;
  isExpenseDataLoading = true;
  isSavingsDataLoading = true;
  isBudgetDataLoading = true;
  expenseDataError = '';
  savingsDataError = '';
  budgetDataError = '';
  expenseSummary: ExpenseSummary | null = null;
  savingsSummary: SavingsSummary | null = null;
  budgetEvaluation: BudgetEvaluation | null = null;
  private expenseRefreshSubscription?: Subscription;
  private savingsRefreshSubscription?: Subscription;
  private budgetRefreshSubscription?: Subscription;
  private incomeRefreshSubscription?: Subscription;
  private unreadSubscription?: Subscription;

  quickActions = [
    { label: 'Add Income', icon: 'cash-outline', action: 'add-income' },
    { label: 'Add Expense', icon: 'remove-outline', action: 'add-expense' },
    { label: 'Add Savings', icon: 'add-outline', action: 'add-savings' },
    { label: 'View Budget', icon: 'pie-chart-outline', action: 'view-budget' }
  ];

  recentTransactions: Expense[] = [];

  constructor() {
    addIcons({
      homeOutline,
      receiptOutline,
      walletOutline,
      pieChartOutline,
      chatbubbleEllipsesOutline,
      addOutline,
      removeOutline,
      cashOutline,
      sparklesOutline,
      trendingUpOutline,
      trendingDownOutline,
      chevronForwardOutline,
      fastFoodOutline,
      carOutline,
      heartOutline,
      filmOutline,
      bagHandleOutline,
      ellipsisHorizontalOutline,
      notificationsOutline
    });
  }

  async ngOnInit(): Promise<void> {
    const backendUser = this.userStateService.getUser();
    const firebaseUser = this.authService.getCurrentUser();
    const preferences = this.userPreferencesService.getPreferences();

    this.userName =
      backendUser?.firstName ||
      firebaseUser?.displayName?.trim().split(/\s+/)[0] ||
      firebaseUser?.email?.split('@')[0] ||
      'there';

    this.currency = preferences?.preferredCurrency || localStorage.getItem('currency') || 'XAF';
    this.unreadSubscription = this.notificationsService.unreadCount$.subscribe((count) => {
      this.unreadNotifications = count;
    });
    this.expenseRefreshSubscription = this.expensesService.refresh$.subscribe(() => {
      // Saving an expense can trigger a budget alert on the server.
      void this.notificationsService.refreshUnreadCount();
      if (!this.isExpenseDataLoading) {
        void this.loadExpenseData(false);
      }
      if (!this.isBalanceLoading) {
        void this.loadBalance(false);
      }
    });
    this.savingsRefreshSubscription = this.savingsService.refresh$.subscribe(() => {
      void this.notificationsService.refreshUnreadCount();
      if (!this.isSavingsDataLoading) {
        void this.loadSavingsData(false);
      }
      if (!this.isBalanceLoading) {
        void this.loadBalance(false);
      }
    });
    this.incomeRefreshSubscription = this.incomeService.refresh$.subscribe(() => {
      if (!this.isBalanceLoading) {
        void this.loadBalance(false);
      }
    });
    this.budgetRefreshSubscription = this.budgetService.refresh$.subscribe(() => {
      void this.notificationsService.refreshUnreadCount();
      if (!this.isBudgetDataLoading) {
        void this.loadBudgetData(false);
      }
    });
    await Promise.all([
      this.notificationsService.refreshUnreadCount(),
      this.loadBalance(),
      this.loadDailyTip(),
      this.loadExpenseData(),
      this.loadSavingsData(),
      this.loadBudgetData(),
    ]);
  }

  ngOnDestroy(): void {
    this.expenseRefreshSubscription?.unsubscribe();
    this.savingsRefreshSubscription?.unsubscribe();
    this.budgetRefreshSubscription?.unsubscribe();
    this.incomeRefreshSubscription?.unsubscribe();
    this.unreadSubscription?.unsubscribe();
  }

  async ionViewWillEnter(): Promise<void> {
    await Promise.all([
      this.notificationsService.refreshUnreadCount(),
      this.loadBalance(false),
      this.loadDailyTip(),
      this.loadExpenseData(false),
      this.loadSavingsData(false),
      this.loadBudgetData(false),
    ]);
  }

  /** Preferred-currency totals - the API always puts them first. */
  get primaryBalance(): CurrencyBalance | null {
    return this.balance?.balances[0] ?? null;
  }

  /** Other currencies the user has used; shown separately, never added into the main figure. */
  get otherBalances(): CurrencyBalance[] {
    return this.balance?.balances.slice(1) ?? [];
  }

  retryBalance(): void {
    void this.loadBalance();
  }

  get greeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  get initials(): string {
    return (this.userName || 'J').trim().charAt(0).toUpperCase();
  }

  get budgetUsedPercentage(): number {
    if (!this.monthlyBudget) return 0;
    return this.monthlySpent / this.monthlyBudget;
  }

  get budgetLeft(): number {
    return this.monthlyBudget - this.monthlySpent;
  }

  get categoryBreakdown(): CategoryShare[] {
    const rows = this.expenseSummary?.spendingByCategory || [];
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
    const shares = this.categoryBreakdown;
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

  get savingsRingGradient(): string {
    const percent = Math.max(0, Math.min(this.savingsProgress, 100));
    return `conic-gradient(var(--app-color-gold) ${percent}%, var(--app-glass-border) ${percent}%)`;
  }

  get monthOverMonthPercent(): number | null {
    const previous = this.expenseSummary?.previousMonthTotal || 0;
    if (!previous || !this.expenseSummary) return null;
    return Math.round((this.expenseSummary.monthOverMonthChange / previous) * 100);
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

  goToProfile(): void {
    void this.router.navigateByUrl('/profile');
  }

  goToNotifications(): void {
    void this.router.navigateByUrl('/notifications-inbox');
  }

  /** What the bell announces and shows: "Notifications, 3 unread". */
  get bellLabel(): string {
    return this.unreadNotifications > 0
      ? this.i18n.t('Notifications, {0} unread', [this.unreadNotifications])
      : this.i18n.t('Notifications');
  }

  get bellBadge(): string {
    return this.unreadNotifications > 9 ? '9+' : String(this.unreadNotifications);
  }

  handleQuickAction(action: string): void {
    switch (action) {
      case 'add-income':
        void this.router.navigateByUrl('/income/add');
        break;
      case 'add-expense':
        void this.router.navigateByUrl('/expenses/add');
        break;
      case 'add-savings':
        void this.router.navigateByUrl('/savings/add');
        break;
      case 'view-budget':
        void this.router.navigateByUrl('/budget');
        break;
      case 'set-budget':
        void this.router.navigateByUrl('/budget/setup');
        break;
      default:
        break;
    }
  }

  /** e.g. "XAF 1,500", "USD 50.00", "-XAF 2,000". Decimals follow the currency (none for XAF). */
  formatMoney(amount: number, currency: string = this.currency || 'XAF'): string {
    const value = Number(amount || 0);
    const digits = this.currencyFractionDigits(currency);
    const formatted = Math.abs(value).toLocaleString(appLocale(), {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    return `${value < 0 ? '-' : ''}${currency} ${formatted}`;
  }

  viewAllTransactions(): void {
    void this.router.navigateByUrl('/transactions');
  }

  formatExpenseDate(date: string): string {
    return new Intl.DateTimeFormat(appLocale(), {
      month: 'short',
      day: 'numeric',
    }).format(new Date(date));
  }

  private currencyFractionDigits(currency: string): number {
    try {
      return new Intl.NumberFormat(appLocale(), { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
    } catch {
      return 2;
    }
  }

  private async loadBalance(showLoading = true): Promise<void> {
    const requestId = ++this.balanceRequestId;
    this.isBalanceLoading = showLoading;
    if (showLoading) {
      this.balanceError = '';
    }

    try {
      const balance = await this.balanceService.getBalance();
      if (requestId !== this.balanceRequestId) return;
      // The API always includes the preferred currency; without it there is nothing honest to show.
      if (!balance?.balances?.length) throw new Error('Missing preferred currency balance');
      this.balance = balance;
      this.balanceError = '';
    } catch {
      if (requestId !== this.balanceRequestId) return;
      // Drop the figure rather than keep a number that may no longer be true.
      this.balance = null;
      this.balanceError = 'We could not load your balance right now.';
    } finally {
      if (requestId === this.balanceRequestId) {
        this.isBalanceLoading = false;
      }
    }
  }

  private async loadDailyTip(): Promise<void> {
    const today = toLocalDateKey(new Date());
    // One tip per day: skip if today's has already been fetched (or is being fetched).
    if (this.dailyTipDate === today) return;
    this.dailyTipDate = today;

    try {
      const response = await this.insightsService.getDailyTip();
      const tip = response.tip?.trim();
      this.dailyTip = tip ? tip : null;
    } catch {
      this.dailyTip = null;
      // Allow a later visit to try again.
      this.dailyTipDate = null;
    }
  }

  private async loadExpenseData(showLoading = true): Promise<void> {
    this.isExpenseDataLoading = showLoading;
    this.expenseDataError = '';

    try {
      const [recentExpenses, summary] = await Promise.all([
        this.expensesService.getRecentExpenses(),
        this.expensesService.getExpenseSummary(),
      ]);
      this.recentTransactions = recentExpenses;
      this.expenseSummary = summary;
      this.monthlySpent = summary.totalSpentThisMonth;

      if (recentExpenses[0]?.currency) {
        this.currency = recentExpenses[0].currency;
      }
    } catch {
      this.expenseDataError = 'We could not load your latest expense data.';
    } finally {
      this.isExpenseDataLoading = false;
    }
  }

  private async loadSavingsData(showLoading = true): Promise<void> {
    this.isSavingsDataLoading = showLoading;
    this.savingsDataError = '';

    try {
      const [goals, summary] = await Promise.all([
        this.savingsService.getGoals(),
        this.savingsService.getSummary(),
      ]);
      this.savingsSummary = summary;
      this.totalSaved = summary.totalSaved;
      this.closestSavingsGoal = goals
        .filter((goal) => !goal.isCompleted)
        .sort((a, b) => Number(a.targetAmount) - Number(a.currentAmount) - (Number(b.targetAmount) - Number(b.currentAmount)))[0] || null;
      this.savingsProgress = this.closestSavingsGoal
        ? Math.round(Math.max(0, Math.min(Number(this.closestSavingsGoal.currentAmount) / Number(this.closestSavingsGoal.targetAmount || 1), 1)) * 100)
        : summary.goalCompletionRate;
    } catch {
      this.savingsDataError = 'We could not load your savings data.';
      this.totalSaved = 0;
      this.closestSavingsGoal = null;
      this.savingsProgress = 0;
    } finally {
      this.isSavingsDataLoading = false;
    }
  }

  private async loadBudgetData(showLoading = true): Promise<void> {
    this.isBudgetDataLoading = showLoading;
    this.budgetDataError = '';

    try {
      const evaluation = await this.budgetService.getEvaluation();
      this.budgetEvaluation = evaluation;
      this.hasBudget = evaluation.totalBudget > 0;
      this.monthlyBudget = evaluation.totalBudget;
    } catch {
      this.budgetDataError = 'We could not load your budget.';
      this.budgetEvaluation = null;
      this.hasBudget = false;
      this.monthlyBudget = 0;
    } finally {
      this.isBudgetDataLoading = false;
    }
  }

}
