import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BehaviorSubject, Subject } from 'rxjs';

import { ExpensesService } from '../../../core/services/expenses.service';
import { IncomeService } from '../../../core/services/income.service';
import { SavingsService } from '../../../core/services/savings.service';
import { TransactionsHistoryPage } from './transactions-history.page';

describe('TransactionsHistoryPage', () => {
  let component: TransactionsHistoryPage;
  let fixture: ComponentFixture<TransactionsHistoryPage>;
  const expenseRefresh$ = new BehaviorSubject<number>(0);
  const savingsRefresh$ = new BehaviorSubject<number>(0);
  const incomeRefresh$ = new Subject<number>();
  const incomeResponse = {
    data: [
      {
        id: 'income-1',
        userId: 'user-1',
        amount: '150000.00',
        currency: 'XAF',
        source: 'Salary',
        date: '2026-07-20T12:00:00.000Z',
        note: 'July salary',
        isRecurring: true,
        recurrenceType: 'Monthly',
        createdAt: '2026-07-20T12:00:00.000Z',
        updatedAt: '2026-07-20T12:00:00.000Z',
      },
    ],
    meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
  };
  const incomeService = {
    refresh$: incomeRefresh$.asObservable(),
    getIncome: jasmine.createSpy('getIncome').and.resolveTo(incomeResponse),
  };
  const expensesService = {
    refresh$: expenseRefresh$.asObservable(),
    getExpenses: jasmine.createSpy('getExpenses').and.resolveTo({
      data: [
        {
          id: 'expense-1',
          userId: 'user-1',
          amount: '1200.00',
          currency: 'XAF',
          category: 'Food',
          date: '2026-07-20T10:00:00.000Z',
          note: 'Lunch',
          isRecurring: false,
          recurrenceType: null,
          createdAt: '2026-07-20T10:00:00.000Z',
          updatedAt: '2026-07-20T10:00:00.000Z',
        },
      ],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    }),
  };
  const savingsService = {
    refresh$: savingsRefresh$.asObservable(),
    getDailySavings: jasmine.createSpy('getDailySavings').and.resolveTo({
      plan: null,
      entries: [
        {
          id: 'saving-1',
          userId: 'user-1',
          goalId: 'goal-1',
          date: '2026-07-21T09:00:00.000Z',
          amount: '5000.00',
          currency: 'XAF',
          note: 'Deposit',
          createdAt: '2026-07-21T09:00:00.000Z',
        },
      ],
      todaySaved: true,
    }),
    getGoals: jasmine.createSpy('getGoals').and.resolveTo([
      {
        id: 'goal-1',
        userId: 'user-1',
        name: 'Emergency Fund',
        targetAmount: '100000.00',
        currentAmount: '5000.00',
        currency: 'XAF',
        targetDate: null,
        isCompleted: false,
        createdAt: '2026-07-01T00:00:00.000Z',
        updatedAt: '2026-07-21T09:00:00.000Z',
      },
    ]),
  };
  const router = { url: '/transactions', navigateByUrl: jasmine.createSpy('navigateByUrl') };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionsHistoryPage],
      providers: [
        { provide: ExpensesService, useValue: expensesService },
        { provide: SavingsService, useValue: savingsService },
        { provide: IncomeService, useValue: incomeService },
        { provide: Router, useValue: router },
      ],
    }).compileComponents();

    expensesService.getExpenses.calls.reset();
    savingsService.getDailySavings.calls.reset();
    savingsService.getGoals.calls.reset();
    router.navigateByUrl.calls.reset();
    incomeService.getIncome.calls.reset();
    incomeService.getIncome.and.resolveTo(incomeResponse);
    fixture = TestBed.createComponent(TransactionsHistoryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('combines expenses, income and savings newest first', () => {
    expect(component.transactions.map((transaction) => transaction.id)).toEqual(['saving-1', 'income-1', 'expense-1']);
    expect(component.transactions[0].categoryOrGoal).toBe('Emergency Fund');
  });

  it('filters by transaction type', () => {
    component.setFilter('expenses');

    expect(component.visibleTransactions.length).toBe(1);
    expect(component.visibleTransactions[0].type).toBe('expense');
  });

  it('opens expense and savings targets', () => {
    component.openTransaction(component.transactions.find((transaction) => transaction.type === 'expense')!);
    component.openTransaction(component.transactions.find((transaction) => transaction.type === 'savings')!);

    expect(router.navigateByUrl).toHaveBeenCalledWith('/expenses/expense-1');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/savings/goals/goal-1');
  });

  it('requests the first page of income (API max 50)', () => {
    expect(incomeService.getIncome).toHaveBeenCalledWith({ page: 1, limit: 50 });
  });

  it('offers an Income filter that shows only income rows', () => {
    expect(component.filters).toEqual(['all', 'expenses', 'income', 'savings']);
    expect(component.filterLabel('income')).toBe('Income');

    component.setFilter('income');

    expect(component.visibleTransactions.map((transaction) => transaction.id)).toEqual(['income-1']);
  });

  it('shows income as a positive amount with its source icon', () => {
    const incomeRow = component.transactions.find((transaction) => transaction.type === 'income')!;

    expect(incomeRow.categoryOrGoal).toBe('Salary');
    expect(component.formatMoney(incomeRow)).toBe(`+XAF ${(150000).toLocaleString()}`);
    expect(component.transactionIcon(incomeRow)).toBe('briefcase-outline');

    fixture.detectChanges();
    const rowElement: HTMLElement = fixture.nativeElement.querySelector('.transaction-row.income');
    expect(rowElement.querySelector('strong')?.textContent).toContain('+XAF');
  });

  it('opens the income edit page and returns to transactions afterwards', () => {
    component.openTransaction(component.transactions.find((transaction) => transaction.type === 'income')!);

    expect(router.navigateByUrl).toHaveBeenCalledWith('/income/income-1/edit?returnTo=%2Ftransactions');
  });

  it('shows an income empty state with an add action', async () => {
    incomeService.getIncome.and.resolveTo({ data: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } });
    await component.loadTransactions(false);
    component.setFilter('income');
    fixture.detectChanges();

    const emptyState: HTMLElement = fixture.nativeElement.querySelector('.state-card.empty');
    expect(emptyState.textContent).toContain('No income recorded yet');
    emptyState.querySelector('button')!.click();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/income/add?returnTo=%2Ftransactions');
  });

  it('keeps expenses and savings visible when only income fails', async () => {
    incomeService.getIncome.and.rejectWith(new Error('We could not load your income. Please try again.'));
    await component.loadTransactions(false);
    fixture.detectChanges();

    expect(component.errorMessage).toBe('');
    expect(component.transactions.map((transaction) => transaction.id)).toEqual(['saving-1', 'expense-1']);
    expect(fixture.nativeElement.querySelector('.inline-notice').textContent).toContain('income could not be loaded');
  });

  it('reloads when income changes', async () => {
    incomeService.getIncome.calls.reset();
    incomeRefresh$.next(Date.now());
    await fixture.whenStable();

    expect(incomeService.getIncome).toHaveBeenCalledTimes(1);
  });
});
