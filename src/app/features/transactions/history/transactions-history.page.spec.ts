import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { BehaviorSubject } from 'rxjs';

import { ExpensesService } from '../../../core/services/expenses.service';
import { IncomeService } from '../../../core/services/income.service';
import { SavingsService } from '../../../core/services/savings.service';
import { TransactionsHistoryPage } from './transactions-history.page';

describe('TransactionsHistoryPage', () => {
  let component: TransactionsHistoryPage;
  let fixture: ComponentFixture<TransactionsHistoryPage>;
  const expenseRefresh$ = new BehaviorSubject<number>(0);
  const savingsRefresh$ = new BehaviorSubject<number>(0);
  const incomeRefresh$ = new BehaviorSubject<number>(0);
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
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionsHistoryPage, RouterTestingModule],
      providers: [
        { provide: ExpensesService, useValue: expensesService },
        { provide: SavingsService, useValue: savingsService },
        { provide: IncomeService, useValue: incomeService },
      ],
    }).compileComponents();

    expensesService.getExpenses.calls.reset();
    savingsService.getDailySavings.calls.reset();
    savingsService.getGoals.calls.reset();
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

  it('requests the first page of income alongside expenses and savings', () => {
    expect(incomeService.getIncome).toHaveBeenCalledWith({ page: 1, limit: 50 });
  });

  it('offers an Income filter between Expenses and Savings', () => {
    expect(component.filters).toEqual(['all', 'expenses', 'income', 'savings']);
    expect(component.filterLabel('income')).toBe('Income');
  });

  it('filters to income only', () => {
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
    expect(rowElement).not.toBeNull();
    expect(rowElement.querySelector('strong')?.textContent).toContain('+XAF');
  });

  it('keeps the expense and savings row icons', () => {
    const expenseRow = component.transactions.find((transaction) => transaction.type === 'expense')!;
    const savingsRow = component.transactions.find((transaction) => transaction.type === 'savings')!;

    expect(component.transactionIcon(expenseRow)).toBe('arrow-down-circle-outline');
    expect(component.transactionIcon(savingsRow)).toBe('arrow-up-circle-outline');
    expect(component.formatMoney(expenseRow).startsWith('-')).toBeTrue();
  });

  it('opens the income edit page and returns to transactions afterwards', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);
    const incomeRow = component.transactions.find((transaction) => transaction.type === 'income')!;

    component.openTransaction(incomeRow);

    expect(navigateSpy).toHaveBeenCalledWith(['/income', 'income-1', 'edit'], {
      queryParams: { returnTo: '/transactions' },
    });
  });

  it('shows an income empty state with an add action', async () => {
    incomeService.getIncome.and.resolveTo({ data: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } });
    await component.loadTransactions(false);
    component.setFilter('income');
    fixture.detectChanges();

    const emptyState: HTMLElement = fixture.nativeElement.querySelector('.state-card.empty');
    expect(emptyState.textContent).toContain('No income recorded yet');

    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);
    emptyState.querySelector('button')!.click();

    expect(navigateSpy).toHaveBeenCalledWith(['/income/add'], { queryParams: { returnTo: '/transactions' } });
  });

  it('shows a friendly error state when income fails to load', async () => {
    incomeService.getIncome.and.rejectWith(new Error('We could not load your income. Please try again.'));
    await component.loadTransactions(false);
    fixture.detectChanges();

    expect(component.errorMessage).toBe('We could not load your income. Please try again.');
    expect(fixture.nativeElement.querySelector('.state-card.error')).not.toBeNull();
  });

  it('filters by transaction type', () => {
    component.setFilter('expenses');

    expect(component.visibleTransactions.length).toBe(1);
    expect(component.visibleTransactions[0].type).toBe('expense');
  });

  it('opens expense and savings targets', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigateByUrl');

    component.openTransaction(component.transactions.find((transaction) => transaction.type === 'expense')!);
    component.openTransaction(component.transactions.find((transaction) => transaction.type === 'savings')!);

    expect(navigateSpy).toHaveBeenCalledWith('/expenses/expense-1');
    expect(navigateSpy).toHaveBeenCalledWith('/savings/goals/goal-1');
  });
});
