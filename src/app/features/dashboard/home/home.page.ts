import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription, skip } from 'rxjs';
import { IonContent, IonIcon, IonProgressBar, IonRefresher, IonRefresherContent, IonSkeletonText, MenuController } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  add,
  addOutline,
  analyticsOutline,
  bagHandleOutline,
  carOutline,
  chatbubbleEllipsesOutline,
  cashOutline,
  chevronForwardOutline,
  ellipsisHorizontalCircleOutline,
  flame,
  flameOutline,
  eyeOffOutline,
  eyeOutline,
  menuOutline,
  filmOutline,
  flashOutline,
  homeOutline,
  medkitOutline,
  notificationsOutline,
  pieChartOutline,
  receiptOutline,
  removeOutline,
  restaurantOutline,
  sparklesOutline,
  trendingUpOutline,
  walletOutline,
} from 'ionicons/icons';

import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { appLocale } from '../../../core/i18n/locale';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { toLocalDateKey } from '../../../core/models/local-date';
import { BalanceResponse, BalanceService, CurrencyBalance } from '../../../core/services/balance.service';
import { DailyTipService } from '../../../core/services/daily-tip.service';
import { IncomeService } from '../../../core/services/income.service';
import { QuickAddMode } from '../../../shared/components/quick-add/quick-add-sheet.component';
import { categoryInfo } from '../../../core/models/categories';
import { getPaymentMethod } from '../../../core/models/payment-method';
import { BudgetEvaluation, BudgetService, budgetStatusLabel } from '../../../core/services/budget.service';
import { Expense, ExpensesService, ExpenseSummary } from '../../../core/services/expenses.service';
import { DailyNudge, buildDailyNudge, greetingForHour, initialsFor } from '../../../core/services/insights';
import { NotificationsService } from '../../../core/services/notifications.service';
import { QuickAddService } from '../../../core/services/quick-add.service';
import { SavingsGoal, SavingsService, SavingsSummary } from '../../../core/services/savings.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';
import { BudgetRingComponent } from '../../../shared/ui/budget-ring/budget-ring.component';
import { BalancePrivacyService } from '../../../core/services/balance-privacy.service';
import { CategoriesService } from '../../../core/services/categories.service';
import { StreakService, StreakSummary } from '../../../core/services/streak.service';
import { DEFAULT_USER_NAME, displayName, fullName } from '../../../core/models/user-name';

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
    IonRefresher,
    IonRefresherContent,
    IonSkeletonText,
    BudgetRingComponent,
    DashboardTabsComponent,
    TranslatePipe,
  ],
})
export class HomePage implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly userStateService = inject(UserStateService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly expensesService = inject(ExpensesService);
  private readonly savingsService = inject(SavingsService);
  private readonly budgetService = inject(BudgetService);
  private readonly notificationsService = inject(NotificationsService);
  private readonly quickAddService = inject(QuickAddService);
  private readonly menuController = inject(MenuController);
  private readonly balancePrivacy = inject(BalancePrivacyService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly streakService = inject(StreakService);
  private readonly balanceService = inject(BalanceService);
  private readonly incomeService = inject(IncomeService);
  private readonly dailyTipService = inject(DailyTipService);
  private readonly i18n = inject(I18nService);
  private readonly languageService = inject(LanguageService);
  streak: StreakSummary | null = null;

  userName = DEFAULT_USER_NAME;
  greeting = greetingForHour();
  initials = '?';
  photoUrl: string | null = null;
  balancesHidden = false;
  currency = localStorage.getItem('currency') || 'XAF';

  /** Null until GET /balance answers, so the card never shows a made-up number. */
  balance: BalanceResponse | null = null;
  isBalanceLoading = true;
  balanceError = '';
  private balanceRequestId = 0;

  /** Today's AI tip from the backend; null means "use the local nudge instead". */
  aiTip: string | null = null;
  private aiTipDate: string | null = null;

  monthlySpent = 0;
  savingsProgress = 0;
  totalSaved = 0;
  closestSavingsGoal: SavingsGoal | null = null;
  isExpenseDataLoading = true;
  isSavingsDataLoading = true;
  isBudgetLoading = true;
  expenseDataError = '';
  savingsDataError = '';
  expenseSummary: ExpenseSummary | null = null;
  savingsSummary: SavingsSummary | null = null;
  budget: BudgetEvaluation | null = null;
  unreadCount = 0;
  nudge: DailyNudge | null = null;

  readonly statusLabel = budgetStatusLabel;
  readonly categoryInfo = categoryInfo;
  readonly paymentMethod = getPaymentMethod;

  quickActions = [
    { label: tr('Add Income'), icon: 'cash-outline', action: 'add-income' },
    { label: tr('Add Expense'), icon: 'remove-outline', action: 'add-expense' },
    { label: tr('Add Savings'), icon: 'add-outline', action: 'add-savings' },
    { label: tr('View Budget'), icon: 'pie-chart-outline', action: 'view-budget' },
  ];

  recentTransactions: Expense[] = [];
  private readonly subscriptions = new Subscription();

  constructor() {
    addIcons({
      add,
      addOutline,
      analyticsOutline,
      bagHandleOutline,
      carOutline,
      chatbubbleEllipsesOutline,
      cashOutline,
      chevronForwardOutline,
      ellipsisHorizontalCircleOutline,
      flame,
      flameOutline,
      eyeOffOutline,
      eyeOutline,
      menuOutline,
      filmOutline,
      flashOutline,
      homeOutline,
      medkitOutline,
      notificationsOutline,
      pieChartOutline,
      receiptOutline,
      removeOutline,
      restaurantOutline,
      sparklesOutline,
      trendingUpOutline,
      walletOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    const backendUser = this.userStateService.getUser();
    const firebaseUser = this.authService.getCurrentUser();
    const preferences = this.userPreferencesService.getPreferences();

    this.userName = displayName(fullName(backendUser?.firstName, backendUser?.lastName), firebaseUser?.displayName);
    this.initials = initialsFor(this.userName);
    this.currency = preferences?.preferredCurrency || localStorage.getItem('currency') || 'XAF';

    this.subscriptions.add(
      this.expensesService.refresh$.subscribe(() => {
        if (!this.isExpenseDataLoading) {
          void this.loadExpenseData(false);
          void this.loadBudget();
        }
        this.reloadBalanceIfIdle();
      }),
    );
    this.subscriptions.add(
      this.savingsService.refresh$.subscribe(() => {
        if (!this.isSavingsDataLoading) {
          void this.loadSavingsData(false);
        }
        this.reloadBalanceIfIdle();
      }),
    );
    this.subscriptions.add(this.incomeService.refresh$.subscribe(() => this.reloadBalanceIfIdle()));
    this.subscriptions.add(this.budgetService.refresh$.subscribe(() => !this.isBudgetLoading && void this.loadBudget()));
    this.subscriptions.add(this.notificationsService.unreadCount$.subscribe((count) => (this.unreadCount = count)));
    this.subscriptions.add(this.balancePrivacy.hidden$.subscribe((hidden) => (this.balancesHidden = hidden)));
    this.subscriptions.add(this.streakService.summary$.subscribe((summary) => (this.streak = summary)));
    // Texts built here (the local nudge) follow the new language at once...
    this.subscriptions.add(this.i18n.language$.pipe(skip(1)).subscribe(() => this.updateNudge()));
    // ...and texts the server writes in the account's language (AI tip, budget) are fetched again once it is saved.
    this.subscriptions.add(this.languageService.accountLanguage$.subscribe(() => void this.reloadServerTexts()));
    this.subscriptions.add(
      this.userStateService.user$.subscribe((user) => {
        if (user) {
          this.photoUrl = user.profileImageUrl;
          const name = fullName(user.firstName, user.lastName);
          if (name) {
            this.userName = name;
            this.initials = initialsFor(name);
          }
        }
      }),
    );

    await this.loadAll();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  async ionViewWillEnter(): Promise<void> {
    this.greeting = greetingForHour();
    await Promise.all([
      this.loadExpenseData(false),
      this.loadSavingsData(false),
      this.loadBudget(),
      this.loadBalance(false),
      this.loadDailyTip(),
      this.streakService.getSummary().catch(() => null),
    ]);
    this.updateNudge();
  }

  async refresh(event: CustomEvent): Promise<void> {
    // A pull-to-refresh may pick up a tip that was not available earlier today.
    if (!this.aiTip) {
      this.aiTipDate = null;
    }
    await this.loadAll(false);
    (event.target as HTMLIonRefresherElement).complete();
  }

  /** Preferred-currency totals: the API always puts them first. */
  get primaryBalance(): CurrencyBalance | null {
    return this.balance?.balances?.[0] ?? null;
  }

  /** Other currencies the user has used; shown on their own, never added into the main figure. */
  get otherBalances(): CurrencyBalance[] {
    return this.balance?.balances?.slice(1) ?? [];
  }

  /** e.g. "USD 50 · EUR 20", shown after "Also:" */
  get otherBalancesLabel(): string {
    return this.otherBalances.map((other) => this.formatMoney(other.available, other.currency)).join(' · ');
  }

  /** True for a brand-new user with nothing recorded yet in the preferred currency. */
  get isBalanceEmpty(): boolean {
    const primary = this.primaryBalance;
    return !!primary && !primary.income && !primary.expenses && !primary.savings;
  }

  retryBalance(): void {
    void this.loadBalance(true);
  }

  get budgetUsedPercentage(): number {
    return this.budget ? this.budget.percentUsed / 100 : 0;
  }

  get budgetLeft(): number {
    return this.budget?.remaining ?? 0;
  }

  get hasBudget(): boolean {
    return !!this.budget;
  }

  get budgetWatchCategory(): string {
    const risky = this.budget?.categories.find((item) => item.status !== 'on-track');
    return risky ? this.i18n.t('{category} at {percent}%', { category: this.i18n.t(risky.category), percent: risky.percentUsed }) : '';
  }

  get streakChipLabel(): string {
    if (!this.streak?.currentStreak) return this.i18n.t('Start a savings streak');
    const n = this.streak.currentStreak;
    switch (this.streak.frequency) {
      case 'weekly':
        return n === 1 ? this.i18n.t('1 week savings streak') : this.i18n.t('{n} weeks savings streak', { n });
      case 'monthly':
        return n === 1 ? this.i18n.t('1 month savings streak') : this.i18n.t('{n} months savings streak', { n });
      default:
        return n === 1 ? this.i18n.t('1 day savings streak') : this.i18n.t('{n} days savings streak', { n });
    }
  }

  openStreak(): void {
    void this.router.navigateByUrl('/savings/streak');
  }

  openMenu(): void {
    void this.menuController.open('main');
  }

  toggleBalances(): void {
    this.balancePrivacy.toggle();
  }

  goToProfile(): void {
    void this.router.navigateByUrl('/profile');
  }

  openAlerts(): void {
    void this.router.navigateByUrl('/alerts');
  }

  openQuickAdd(mode: QuickAddMode = 'expense'): void {
    void this.quickAddService.open(mode);
  }

  openNudge(): void {
    if (this.aiTip) {
      void this.router.navigateByUrl('/chat');
    } else if (this.nudge?.route) {
      void this.router.navigateByUrl(this.nudge.route);
    } else {
      this.openQuickAdd('expense');
    }
  }

  handleQuickAction(action: string): void {
    switch (action) {
      case 'add-income':
        this.openQuickAdd('income');
        break;
      case 'add-expense':
        this.openQuickAdd('expense');
        break;
      case 'add-savings':
        this.openQuickAdd('savings');
        break;
      case 'view-budget':
        void this.router.navigateByUrl('/budget');
        break;
      default:
        break;
    }
  }

  openTransaction(expense: Expense): void {
    void this.router.navigateByUrl(`/expenses/${expense.id}`);
  }

  formatMoney(amount: number, currency: string = this.currency || 'XAF'): string {
    if (this.balancesHidden) {
      return `${currency} ••••`;
    }
    const value = Number(amount || 0);
    return `${value < 0 ? '-' : ''}${currency} ${Math.abs(value).toLocaleString(appLocale())}`;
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

  private async loadAll(showLoading = true): Promise<void> {
    await Promise.all([
      this.loadExpenseData(showLoading),
      this.loadSavingsData(showLoading),
      this.loadBudget(),
      this.loadBalance(showLoading),
      this.loadDailyTip(),
      this.notificationsService.refreshUnreadCount(),
      this.categoriesService.load(),
      this.streakService.getSummary().catch(() => null),
    ]);
    this.updateNudge();
  }

  private updateNudge(): void {
    this.nudge = buildDailyNudge({
      evaluation: this.budget,
      summary: this.expenseSummary,
      recent: this.recentTransactions,
      closestGoal: this.closestSavingsGoal,
    }, this.i18n);
  }

  /** After the language is saved to the account: the AI tip and the budget evaluation come back in that language. */
  private async reloadServerTexts(): Promise<void> {
    this.aiTipDate = null;
    await Promise.all([this.loadDailyTip(), this.loadBudget()]);
    this.updateNudge();
  }

  private reloadBalanceIfIdle(): void {
    if (!this.isBalanceLoading) {
      void this.loadBalance(false);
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
      this.balanceError = tr('We could not load your balance right now.');
    } finally {
      if (requestId === this.balanceRequestId) {
        this.isBalanceLoading = false;
      }
    }
  }

  /** Fetches today's AI tip once per local day. Any failure just leaves the local nudge in place. */
  private async loadDailyTip(): Promise<void> {
    const today = toLocalDateKey(new Date());
    if (this.aiTipDate === today) return;
    this.aiTipDate = today;
    this.aiTip = await this.dailyTipService.getTodayTip();
  }

  private async loadBudget(): Promise<void> {
    try {
      this.budget = await this.budgetService.getEvaluation('month');
    } catch {
      this.budget = null;
    } finally {
      this.isBudgetLoading = false;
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
      this.expenseDataError = tr('We could not load your latest expense data.');
    } finally {
      this.isExpenseDataLoading = false;
    }
  }

  private async loadSavingsData(showLoading = true): Promise<void> {
    this.isSavingsDataLoading = showLoading;
    this.savingsDataError = '';

    try {
      const [goals, summary] = await Promise.all([this.savingsService.getGoals(), this.savingsService.getSummary()]);
      this.savingsSummary = summary;
      this.totalSaved = summary.totalSaved;
      this.closestSavingsGoal =
        goals
          .filter((goal) => !goal.isCompleted)
          .sort(
            (a, b) =>
              Number(a.targetAmount) - Number(a.currentAmount) - (Number(b.targetAmount) - Number(b.currentAmount)),
          )[0] || null;
      this.savingsProgress = this.closestSavingsGoal
        ? Math.round(
            Math.max(0, Math.min(Number(this.closestSavingsGoal.currentAmount) / Number(this.closestSavingsGoal.targetAmount || 1), 1)) *
              100,
          )
        : summary.goalCompletionRate;
    } catch {
      this.savingsDataError = tr('We could not load your savings data.');
      this.totalSaved = 0;
      this.closestSavingsGoal = null;
      this.savingsProgress = 0;
    } finally {
      this.isSavingsDataLoading = false;
    }
  }
}
