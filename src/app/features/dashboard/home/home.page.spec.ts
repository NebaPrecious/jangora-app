import { BehaviorSubject } from 'rxjs';
import { CategoriesService } from '../../../core/services/categories.service';
import { StreakService } from '../../../core/services/streak.service';
import { MenuController } from '@ionic/angular/standalone';
import { categoriesServiceFake, streakServiceFake } from '../../../testing/test-doubles';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { Subject } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { ExpensesService } from '../../../core/services/expenses.service';
import { SavingsService } from '../../../core/services/savings.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { BudgetService } from '../../../core/services/budget.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { QuickAddService } from '../../../core/services/quick-add.service';
import { BalanceService } from '../../../core/services/balance.service';
import { BalancePrivacyService } from '../../../core/services/balance-privacy.service';
import { DailyTipService } from '../../../core/services/daily-tip.service';
import { IncomeService } from '../../../core/services/income.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { HomePage } from './home.page';

describe('HomePage', () => {
  let component: HomePage;
  let fixture: ComponentFixture<HomePage>;
  const refreshSubject = new Subject<number>();

  const expensesService = {
    refresh$: refreshSubject.asObservable(),
    getRecentExpenses: jasmine.createSpy('getRecentExpenses').and.resolveTo([
      {
        id: 'expense-id',
        userId: 'user-id',
        amount: '1500.00',
        currency: 'XAF',
        category: 'Food',
        date: '2026-07-21T08:00:00.000Z',
        note: 'Lunch',
        isRecurring: false,
        recurrenceType: null,
        createdAt: '2026-07-21T08:00:00.000Z',
        updatedAt: '2026-07-21T08:00:00.000Z',
      },
    ]),
    getExpenseSummary: jasmine.createSpy('getExpenseSummary').and.resolveTo({
      totalSpentThisMonth: 1500,
      transactionCountThisMonth: 1,
      spendingByCategory: [{ category: 'Food', total: 1500 }],
      previousMonthTotal: 0,
      monthOverMonthChange: 1500,
    }),
  };
  const savingsRefreshSubject = new Subject<number>();
  const savingsService = {
    refresh$: savingsRefreshSubject.asObservable(),
    getGoals: jasmine.createSpy('getGoals').and.resolveTo([
      {
        id: 'goal-id',
        userId: 'user-id',
        name: 'Emergency Fund',
        targetAmount: '100000.00',
        currentAmount: '25000.00',
        currency: 'XAF',
        targetDate: null,
        isCompleted: false,
        createdAt: '2026-07-01T00:00:00.000Z',
        updatedAt: '2026-07-21T08:00:00.000Z',
      },
    ]),
    getSummary: jasmine.createSpy('getSummary').and.resolveTo({
      totalSaved: 25000,
      activeGoals: 1,
      completedGoals: 0,
      goalCompletionRate: 25,
      recentSavings: [],
      savingsOverTime: [],
      plan: { currency: 'XAF', isEnabled: false, currentStreak: 0, longestStreak: 0 },
    }),
  };
  const authService = {
    getCurrentUser: jasmine.createSpy('getCurrentUser').and.returnValue({ email: 'test@example.com', displayName: null }),
  };
  const userStateService = {
    getUser: jasmine.createSpy('getUser').and.returnValue({ firstName: 'Test', lastName: 'User', displayName: 'Test User' }),
    user$: new BehaviorSubject({ firstName: 'Test', lastName: 'User', profileImageUrl: null }).asObservable(),
  };
  const budgetService = {
    refresh$: new Subject<number>().asObservable(),
    getEvaluation: jasmine.createSpy('getEvaluation').and.resolveTo({
      period: 'month',
      periodStart: '2026-07-01T00:00:00.000Z',
      periodEnd: '2026-07-31T23:59:59.999Z',
      currency: 'XAF',
      totalBudget: 100000,
      totalSpent: 75000,
      remaining: 25000,
      percentUsed: 75,
      status: 'warning',
      daysLeft: 10,
      dailyAllowance: 2500,
      categories: [{ category: 'Food', budget: 40000, spent: 36000, percentUsed: 90, status: 'warning' }],
      suggestions: [],
    }),
  };
  const notificationsService = {
    unreadCount$: new Subject<number>().asObservable(),
    refreshUnreadCount: jasmine.createSpy('refreshUnreadCount').and.resolveTo(),
  };
  const quickAddService = {
    open: jasmine.createSpy('open').and.resolveTo(null),
  };
  const balanceResponse = {
    preferredCurrency: 'XAF',
    balances: [
      { currency: 'XAF', income: 300000, expenses: 75000, savings: 25000, available: 200000, incomeThisMonth: 150000, expensesThisMonth: 30000 },
      { currency: 'USD', income: 100, expenses: 40, savings: 0, available: 60, incomeThisMonth: 0, expensesThisMonth: 0 },
    ],
  };
  const balanceService = { getBalance: jasmine.createSpy('getBalance') };
  const incomeRefreshSubject = new Subject<number>();
  const incomeService = { refresh$: incomeRefreshSubject.asObservable() };
  const dailyTipService = { getTodayTip: jasmine.createSpy('getTodayTip') };
  const balancePrivacy = { hidden$: new BehaviorSubject(false), toggle: () => balancePrivacy.hidden$.next(!balancePrivacy.hidden$.value) };
  const accountLanguage = new Subject<'en' | 'fr'>();
  const userPreferencesService = {
    getPreferences: jasmine.createSpy('getPreferences').and.returnValue({ preferredCurrency: 'XAF' }),
  };

  beforeEach(async () => {
    balanceService.getBalance.calls.reset();
    balanceService.getBalance.and.resolveTo(balanceResponse);
    dailyTipService.getTodayTip.calls.reset();
    dailyTipService.getTodayTip.and.resolveTo(null);
    balancePrivacy.hidden$.next(false);
    TestBed.configureTestingModule({
      imports: [HomePage, RouterTestingModule],
      providers: [
        provideHttpClient(),
        { provide: AuthService, useValue: authService },
        { provide: ExpensesService, useValue: expensesService },
        { provide: SavingsService, useValue: savingsService },
        { provide: UserPreferencesService, useValue: userPreferencesService },
        { provide: UserStateService, useValue: userStateService },
        { provide: BudgetService, useValue: budgetService },
        { provide: NotificationsService, useValue: notificationsService },
        { provide: QuickAddService, useValue: quickAddService },
        { provide: CategoriesService, useValue: categoriesServiceFake },
        { provide: StreakService, useValue: streakServiceFake },
        { provide: BalanceService, useValue: balanceService },
        { provide: IncomeService, useValue: incomeService },
        { provide: DailyTipService, useValue: dailyTipService },
        { provide: BalancePrivacyService, useValue: balancePrivacy },
        { provide: LanguageService, useValue: { accountLanguage$: accountLanguage.asObservable() } },
        { provide: MenuController, useValue: { open: jasmine.createSpy('open').and.resolveTo(true) } },
      ],
    });

    fixture = TestBed.createComponent(HomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should expose the main dashboard quick actions', () => {
    expect(component.quickActions.map((action) => action.label)).toEqual([
      'Add Income',
      'Add Expense',
      'Add Savings',
      'View Budget'
    ]);
  });

  it('should navigate to the profile page from the home top bar', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigateByUrl');

    component.goToProfile();

    expect(navigateSpy).toHaveBeenCalledWith('/profile');
  });

  it('should load recent expenses and monthly summary', () => {
    expect(component.monthlySpent).toBe(1500);
    expect(component.recentTransactions.length).toBe(1);
    expect(component.recentTransactions[0].category).toBe('Food');
  });

  it('shows the available balance of the preferred currency with this-month income and spend', () => {
    fixture.detectChanges();
    const card: HTMLElement = fixture.nativeElement.querySelector('.balance-card');

    expect(balanceService.getBalance).toHaveBeenCalled();
    expect(component.primaryBalance?.available).toBe(200000);
    expect(card.querySelector('h2')?.textContent).toContain(`XAF ${(200000).toLocaleString()}`);
    expect(card.querySelector('.balance-stats')?.textContent).toContain(`XAF ${(150000).toLocaleString()}`);
    expect(card.querySelector('.balance-stats')?.textContent).toContain(`XAF ${(30000).toLocaleString()}`);
  });

  it('lists other currencies on a small "Also" line instead of adding them up', () => {
    fixture.detectChanges();

    expect(component.otherBalancesLabel).toBe('USD 60');
    expect(fixture.nativeElement.querySelector('.balance-others').textContent).toContain('Also: USD 60');
  });

  it('masks balance amounts when balances are hidden', () => {
    component.toggleBalances();
    fixture.detectChanges();

    const card: HTMLElement = fixture.nativeElement.querySelector('.balance-card');
    expect(card.querySelector('h2')?.textContent).toContain('XAF ••••');
    expect(card.textContent).not.toContain((200000).toLocaleString());
    expect(component.otherBalancesLabel).toBe('USD ••••');
  });

  it('shows a negative balance with a minus sign', () => {
    expect(component.formatMoney(-2000, 'XAF')).toBe(`-XAF ${(2000).toLocaleString()}`);
  });

  it('shows a friendly error with retry when the balance fails, without breaking the page', async () => {
    balanceService.getBalance.and.rejectWith(new Error('boom'));
    component.retryBalance();
    await fixture.whenStable();
    fixture.detectChanges();

    const card: HTMLElement = fixture.nativeElement.querySelector('.balance-card');
    expect(component.balance).toBeNull();
    expect(card.querySelector('.balance-error')?.textContent).toContain('We could not load your balance right now.');
    expect(component.recentTransactions.length).toBe(1);

    balanceService.getBalance.and.resolveTo(balanceResponse);
    (card.querySelector('.balance-error button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(component.primaryBalance?.available).toBe(200000);
  });

  it('reloads the balance when income, expenses or savings change', async () => {
    balanceService.getBalance.calls.reset();

    incomeRefreshSubject.next(1);
    await fixture.whenStable();
    expect(balanceService.getBalance).toHaveBeenCalledTimes(1);

    refreshSubject.next(2);
    await fixture.whenStable();
    savingsRefreshSubject.next(3);
    await fixture.whenStable();
    expect(balanceService.getBalance).toHaveBeenCalledTimes(3);
  });

  it('falls back to the local nudge when there is no AI tip', () => {
    fixture.detectChanges();
    expect(component.aiTip).toBeNull();
    expect(fixture.nativeElement.querySelector('.ai-nudge').textContent).toContain('Food is at 90%');
  });

  it('shows the home texts in French when the app is in French', () => {
    spyOnProperty(TestBed.inject(I18nService), 'language').and.returnValue('fr');
    fixture.detectChanges();

    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('#balance-heading')?.textContent).toContain('Solde disponible');
    expect(page.querySelector('.quick-action')?.textContent).toContain('Ajouter un revenu');
  });

  it('asks again for the server-written tip and budget once a new language is saved to the account', async () => {
    dailyTipService.getTodayTip.calls.reset();
    budgetService.getEvaluation.calls.reset();

    accountLanguage.next('fr');
    await fixture.whenStable();

    expect(dailyTipService.getTodayTip).toHaveBeenCalledTimes(1);
    expect(budgetService.getEvaluation).toHaveBeenCalledTimes(1);
  });

  it('opens the quick-add sheet in income mode from Add Income', () => {
    component.handleQuickAction('add-income');
    expect(quickAddService.open).toHaveBeenCalledWith('income');
  });

  it('should show budget health from the budget evaluation', () => {
    expect(component.hasBudget).toBeTrue();
    expect(component.budgetLeft).toBe(25000);
    expect(component.budgetWatchCategory).toBe('Food at 90%');
  });

  it('should build a daily nudge that warns about a category near its limit', () => {
    expect(component.nudge?.title).toBe('Food is at 90%');
  });

  it('should show initials and a time-of-day greeting', () => {
    expect(component.initials).toBe('TU');
    expect(['Good morning', 'Good afternoon', 'Good evening']).toContain(component.greeting);
  });

  it('should open the quick-add sheet from the Add Expense action', () => {
    component.handleQuickAction('add-expense');
    expect(quickAddService.open).toHaveBeenCalledWith('expense');
  });

  it('should open the combined transaction history from View all', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigateByUrl');

    component.viewAllTransactions();

    expect(navigateSpy).toHaveBeenCalledWith('/transactions');
  });

  describe('with an AI tip', () => {
    beforeEach(async () => {
      dailyTipService.getTodayTip.and.resolveTo('You spent 20% less on food this week. Nice work.');
      dailyTipService.getTodayTip.calls.reset();
      fixture = TestBed.createComponent(HomePage);
      component = fixture.componentInstance;
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    });

    it('shows the AI tip in the nudge card instead of the local nudge', () => {
      const cards: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('.ai-nudge'));
      expect(cards.length).toBe(1);
      expect(cards[0].textContent).toContain('You spent 20% less on food this week.');
      expect(cards[0].textContent).not.toContain('Food is at 90%');
    });

    it('asks for the tip only once per day and opens the chat from it', async () => {
      await component.ionViewWillEnter();
      expect(dailyTipService.getTodayTip).toHaveBeenCalledTimes(1);

      const router = TestBed.inject(Router);
      const navigateSpy = spyOn(router, 'navigateByUrl');
      component.openNudge();
      expect(navigateSpy).toHaveBeenCalledWith('/chat');
    });
  });
});
