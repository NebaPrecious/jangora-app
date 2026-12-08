import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { BalanceResponse, BalanceService } from '../../../core/services/balance.service';
import { InsightsService } from '../../../core/services/insights.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { BudgetService } from '../../../core/services/budget.service';
import { ExpensesService } from '../../../core/services/expenses.service';
import { SavingsService } from '../../../core/services/savings.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { HomePage } from './home.page';

describe('HomePage', () => {
  let component: HomePage;
  let fixture: ComponentFixture<HomePage>;
  let balanceService: { getBalance: jasmine.Spy };
  let insightsService: { getDailyTip: jasmine.Spy };

  const balanceResponse: BalanceResponse = {
    preferredCurrency: 'XAF',
    balances: [
      {
        currency: 'XAF',
        income: 200000,
        expenses: 50000,
        savings: 25000,
        available: 125000,
        incomeThisMonth: 100000,
        expensesThisMonth: 1500,
      },
    ],
  };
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
  const budgetRefreshSubject = new Subject<number>();
  const budgetService = {
    refresh$: budgetRefreshSubject.asObservable(),
    getEvaluation: jasmine.createSpy('getEvaluation').and.resolveTo({
      month: 7,
      year: 2026,
      currency: 'XAF',
      totalBudget: 2000,
      totalSpent: 1500,
      totalRemaining: 500,
      percentUsed: 75,
      status: 'warning',
      categories: [],
      suggestions: [],
    }),
  };
  const authService = {
    getCurrentUser: jasmine.createSpy('getCurrentUser').and.returnValue({ email: 'test@example.com', displayName: null }),
  };
  const userStateService = {
    getUser: jasmine.createSpy('getUser').and.returnValue({ firstName: 'Test', lastName: 'User', displayName: 'Test User' }),
  };
  const userPreferencesService = {
    getPreferences: jasmine.createSpy('getPreferences').and.returnValue({ preferredCurrency: 'XAF' }),
  };

  const text = (selector: string): string =>
    ((fixture.nativeElement as HTMLElement).querySelector(selector)?.textContent || '').replace(/\s+/g, ' ').trim();

  async function createPage(): Promise<void> {
    fixture = TestBed.createComponent(HomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  let unreadSubject: BehaviorSubject<number>;
  let notificationsService: { unreadCount$: Observable<number>; refreshUnreadCount: jasmine.Spy };

  beforeEach(() => {
    unreadSubject = new BehaviorSubject<number>(0);
    notificationsService = {
      unreadCount$: unreadSubject.asObservable(),
      refreshUnreadCount: jasmine.createSpy('refreshUnreadCount').and.resolveTo(0),
    };
    balanceService = {
      getBalance: jasmine.createSpy('getBalance').and.resolveTo(balanceResponse),
    };
    insightsService = {
      getDailyTip: jasmine.createSpy('getDailyTip').and.resolveTo({
        date: '2026-07-21',
        tip: 'Food is 60% of your spending this month.',
      }),
    };

    TestBed.configureTestingModule({
      imports: [HomePage, RouterTestingModule],
      providers: [
        provideHttpClient(),
        { provide: AuthService, useValue: authService },
        { provide: ExpensesService, useValue: expensesService },
        { provide: SavingsService, useValue: savingsService },
        { provide: BudgetService, useValue: budgetService },
        { provide: BalanceService, useValue: balanceService },
        { provide: InsightsService, useValue: insightsService },
        { provide: NotificationsService, useValue: notificationsService },
        { provide: UserPreferencesService, useValue: userPreferencesService },
        { provide: UserStateService, useValue: userStateService },
      ],
    });
  });

  it('should create', async () => {
    await createPage();

    expect(component).toBeTruthy();
  });

  it('should expose the main dashboard quick actions', async () => {
    await createPage();
    expect(component.quickActions.map((action) => action.label)).toEqual([
      'Add Income',
      'Add Expense',
      'Add Savings',
      'View Budget'
    ]);
  });

  it('should open the add income page from the Add Income quick action', async () => {
    await createPage();
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigateByUrl');

    component.handleQuickAction('add-income');

    expect(navigateSpy).toHaveBeenCalledWith('/income/add');
  });

  it('should show a notification bell next to the profile button, with no badge when nothing is unread', async () => {
    await createPage();
    const header = (fixture.nativeElement as HTMLElement).querySelector('header.top-bar');

    expect(header?.querySelectorAll('button').length).toBe(2);
    expect(header?.querySelector('.bell-btn ion-icon[name="notifications-outline"]')).not.toBeNull();
    expect(header?.querySelector('.bell-badge')).toBeNull();
    expect(header?.querySelector('.bell-btn')?.getAttribute('aria-label')).toBe('Notifications');
    expect(notificationsService.refreshUnreadCount).toHaveBeenCalled();
  });

  it('should show the unread count on the bell and announce it', async () => {
    await createPage();

    unreadSubject.next(3);
    fixture.detectChanges();

    expect(text('.bell-badge')).toBe('3');
    expect((fixture.nativeElement as HTMLElement).querySelector('.bell-btn')?.getAttribute('aria-label')).toBe(
      'Notifications, 3 unread',
    );
  });

  it('should cap the bell badge at 9+', async () => {
    await createPage();

    unreadSubject.next(12);
    fixture.detectChanges();

    expect(text('.bell-badge')).toBe('9+');
  });

  it('should open the notifications inbox from the bell', async () => {
    await createPage();
    const navigateSpy = spyOn(TestBed.inject(Router), 'navigateByUrl');

    component.goToNotifications();

    expect(navigateSpy).toHaveBeenCalledWith('/notifications-inbox');
  });

  it('should navigate to the profile page from the home top bar', async () => {
    await createPage();
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigateByUrl');

    component.goToProfile();

    expect(navigateSpy).toHaveBeenCalledWith('/profile');
  });

  it('should load recent expenses and monthly summary', async () => {
    await createPage();
    expect(component.monthlySpent).toBe(1500);
    expect(component.recentTransactions.length).toBe(1);
    expect(component.recentTransactions[0].category).toBe('Food');
  });

  it('should load the budget evaluation and expose it for the spending summary', async () => {
    await createPage();
    expect(component.hasBudget).toBe(true);
    expect(component.monthlyBudget).toBe(2000);
    expect(component.budgetEvaluation?.status).toBe('warning');
  });

  it('should show available money with this month and savings totals from the balance API', async () => {
    await createPage();

    expect(balanceService.getBalance).toHaveBeenCalled();
    expect(text('.balance-label')).toBe('Available money');
    expect(text('.balance-figure')).toBe(component.formatMoney(125000, 'XAF'));
    const stats = text('.balance-stats');
    expect(stats).toContain('Income this month');
    expect(stats).toContain(component.formatMoney(100000, 'XAF'));
    expect(stats).toContain('Spent this month');
    expect(stats).toContain(component.formatMoney(1500, 'XAF'));
    expect(stats).toContain('In savings');
    expect(stats).toContain(component.formatMoney(25000, 'XAF'));
    expect((fixture.nativeElement as HTMLElement).querySelector('.balance-figure.negative')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('.balance-others')).toBeNull();
  });

  it('should show a negative available amount with a minus sign and the danger style', async () => {
    balanceService.getBalance.and.resolveTo({
      preferredCurrency: 'XAF',
      balances: [{ ...balanceResponse.balances[0], available: -2000 }],
    });
    await createPage();

    expect(text('.balance-figure')).toBe(`-XAF ${(2000).toLocaleString()}`);
    expect((fixture.nativeElement as HTMLElement).querySelector('.balance-figure.negative')).not.toBeNull();
  });

  it('should list other currencies separately without adding them to the main figure', async () => {
    balanceService.getBalance.and.resolveTo({
      preferredCurrency: 'XAF',
      balances: [
        balanceResponse.balances[0],
        { currency: 'USD', income: 50, expenses: 0, savings: 0, available: 50, incomeThisMonth: 0, expensesThisMonth: 0 },
      ],
    });
    await createPage();

    expect(text('.balance-figure')).toBe(component.formatMoney(125000, 'XAF'));
    expect(text('.balance-others')).toBe(`Also: USD ${(50).toLocaleString(undefined, { minimumFractionDigits: 2 })} available`);
  });

  it('should show a placeholder, never a number, while the balance is loading', async () => {
    balanceService.getBalance.and.returnValue(new Promise(() => undefined));
    await createPage();

    expect((fixture.nativeElement as HTMLElement).querySelector('.balance-skeleton')).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('.balance-figure')).toBeNull();
  });

  it('should show a friendly error with retry when the balance fails, then recover', async () => {
    balanceService.getBalance.and.rejectWith(new Error('We could not load your balance right now.'));
    await createPage();

    expect((fixture.nativeElement as HTMLElement).querySelector('.balance-figure')).toBeNull();
    expect(text('.balance-error p')).toBe('We could not load your balance right now.');

    balanceService.getBalance.and.resolveTo(balanceResponse);
    ((fixture.nativeElement as HTMLElement).querySelector('.balance-retry') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.balance-error')).toBeNull();
    expect(text('.balance-figure')).toBe(component.formatMoney(125000, 'XAF'));
  });

  it('should show the daily tip from the API linking to chat', async () => {
    await createPage();

    expect(insightsService.getDailyTip).toHaveBeenCalled();
    expect(text('.daily-tip p')).toBe('Food is 60% of your spending this month.');
    const link = (fixture.nativeElement as HTMLElement).querySelector('.daily-tip a.ai-banner');
    expect(link?.getAttribute('href')).toBe('/chat');
  });

  it('should hide the daily tip card when there is no tip today', async () => {
    insightsService.getDailyTip.and.resolveTo({ date: '2026-07-21', tip: null });
    await createPage();

    expect((fixture.nativeElement as HTMLElement).querySelector('.daily-tip')).toBeNull();
  });

  it('should hide the daily tip card when the tip request fails', async () => {
    insightsService.getDailyTip.and.rejectWith(new Error("We could not load today's tip."));
    await createPage();

    expect((fixture.nativeElement as HTMLElement).querySelector('.daily-tip')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain("We could not load today's tip.");
  });

  it('should open the combined transaction history from View all', async () => {
    await createPage();
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigateByUrl');

    component.viewAllTransactions();

    expect(navigateSpy).toHaveBeenCalledWith('/transactions');
  });
});
