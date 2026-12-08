import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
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
  notificationsOutline,
  addOutline,
  removeOutline,
  sparklesOutline,
  trendingUpOutline,
  trendingDownOutline,
  chevronForwardOutline,
  fastFoodOutline,
  carOutline,
  heartOutline,
  filmOutline,
  bagHandleOutline,
  ellipsisHorizontalOutline
} from 'ionicons/icons';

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
    CommonModule,
    IonContent,
    IonIcon,
    IonProgressBar,
    DashboardTabsComponent
  ]
})
export class HomePage implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly userStateService = inject(UserStateService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly expensesService = inject(ExpensesService);
  private readonly savingsService = inject(SavingsService);
  private readonly budgetService = inject(BudgetService);

  userName = 'there';
  currency = localStorage.getItem('currency') || 'XAF';
  /** No notifications backend exists yet - stays 0 (badge hidden) until one is wired up. */
  notificationCount = 0;

  totalBalance = 0;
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

  quickActions = [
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
      notificationsOutline,
      addOutline,
      removeOutline,
      sparklesOutline,
      trendingUpOutline,
      trendingDownOutline,
      chevronForwardOutline,
      fastFoodOutline,
      carOutline,
      heartOutline,
      filmOutline,
      bagHandleOutline,
      ellipsisHorizontalOutline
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
    this.expenseRefreshSubscription = this.expensesService.refresh$.subscribe(() => {
      if (!this.isExpenseDataLoading) {
        void this.loadExpenseData(false);
      }
    });
    this.savingsRefreshSubscription = this.savingsService.refresh$.subscribe(() => {
      if (!this.isSavingsDataLoading) {
        void this.loadSavingsData(false);
      }
    });
    this.budgetRefreshSubscription = this.budgetService.refresh$.subscribe(() => {
      if (!this.isBudgetDataLoading) {
        void this.loadBudgetData(false);
      }
    });
    await Promise.all([this.loadExpenseData(), this.loadSavingsData(), this.loadBudgetData()]);
  }

  ngOnDestroy(): void {
    this.expenseRefreshSubscription?.unsubscribe();
    this.savingsRefreshSubscription?.unsubscribe();
    this.budgetRefreshSubscription?.unsubscribe();
  }

  async ionViewWillEnter(): Promise<void> {
    await Promise.all([this.loadExpenseData(false), this.loadSavingsData(false), this.loadBudgetData(false)]);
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

  handleQuickAction(action: string): void {
    switch (action) {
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

  formatMoney(amount: number): string {
    return `${this.currency || 'XAF'} ${Number(amount || 0).toLocaleString()}`;
  }

  viewAllTransactions(): void {
    void this.router.navigateByUrl('/transactions');
  }

  openAiAssistant(): void {
    void this.router.navigateByUrl('/chat');
  }

  formatExpenseDate(date: string): string {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
    }).format(new Date(date));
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
