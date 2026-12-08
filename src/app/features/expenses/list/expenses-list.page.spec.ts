import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { BehaviorSubject } from 'rxjs';

import { ExpensesService } from '../../../core/services/expenses.service';
import { ExpensesListPage } from './expenses-list.page';

describe('ExpensesListPage', () => {
  let component: ExpensesListPage;
  let fixture: ComponentFixture<ExpensesListPage>;
  const refreshSubject = new BehaviorSubject<number>(0);
  const expensesService = {
    refresh$: refreshSubject.asObservable(),
    getExpenses: jasmine.createSpy('getExpenses').and.resolveTo({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    }),
    getExpenseSummary: jasmine.createSpy('getExpenseSummary').and.resolveTo({
      totalSpentThisMonth: 0,
      transactionCountThisMonth: 0,
      spendingByCategory: [],
      previousMonthTotal: 0,
      monthOverMonthChange: 0,
    }),
  };
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExpensesListPage, RouterTestingModule],
      providers: [{ provide: ExpensesService, useValue: expensesService }],
    }).compileComponents();

    expensesService.getExpenses.calls.reset();
    fixture = TestBed.createComponent(ExpensesListPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('loads expenses and shows the empty state model', () => {
    expect(component.isLoading).toBeFalse();
    expect(component.expenses).toEqual([]);
    expect(component.summary?.totalSpentThisMonth).toBe(0);
    expect(component.filters.view).toBe('');
  });

  it('sends search and filter values when filters change', async () => {
    component.filters.search = 'food';
    component.filters.category = 'Food';
    component.applyFilters();
    await fixture.whenStable();

    expect(expensesService.getExpenses).toHaveBeenCalledWith(jasmine.objectContaining({ search: 'food', category: 'Food' }));
  });

  describe('amount filter', () => {
    const lastFilters = () => expensesService.getExpenses.calls.mostRecent().args[0];

    it('is closed to start with and opens from the Amount chip', () => {
      expect(fixture.nativeElement.querySelector('.amount-filter')).toBeNull();

      (fixture.nativeElement.querySelector('.amount-chip') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelectorAll('.amount-filter input').length).toBe(2);
    });

    it('sends the minimum and maximum and marks the chip as active', async () => {
      component.minAmountInput = 5000;
      component.maxAmountInput = '20000.50';
      component.applyAmountFilter();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(lastFilters()).toEqual(jasmine.objectContaining({ minAmount: '5000', maxAmount: '20000.5', page: 1 }));
      expect(component.hasAmountFilter).toBeTrue();
      expect(fixture.nativeElement.querySelector('.amount-chip').classList).toContain('active');
    });

    it('allows only a minimum or only a maximum', async () => {
      component.minAmountInput = 100;
      component.maxAmountInput = null;
      component.applyAmountFilter();
      await fixture.whenStable();

      expect(lastFilters()).toEqual(jasmine.objectContaining({ minAmount: '100', maxAmount: '' }));
    });

    it('does not ask the server when an amount is wrong, and says why', () => {
      expensesService.getExpenses.calls.reset();

      for (const bad of [0, -5, 'abc', '1.234']) {
        component.minAmountInput = bad;
        component.maxAmountInput = null;
        component.applyAmountFilter();
        expect(component.amountError).withContext(String(bad)).toBe('Enter an amount above 0, with at most two decimals.');
      }

      component.minAmountInput = 500;
      component.maxAmountInput = 100;
      component.applyAmountFilter();
      expect(component.amountError).toBe('The minimum amount must not be higher than the maximum.');
      expect(expensesService.getExpenses).not.toHaveBeenCalled();
    });

    it('clears the filter and reloads the whole list', async () => {
      component.minAmountInput = 100;
      component.applyAmountFilter();
      await fixture.whenStable();

      component.clearAmountFilter();
      await fixture.whenStable();

      expect(lastFilters()).toEqual(jasmine.objectContaining({ minAmount: '', maxAmount: '' }));
      expect(component.hasAmountFilter).toBeFalse();
      expect(component.amountError).toBe('');
    });
  });

  it('navigates add expense and add savings actions', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigateByUrl');

    component.addExpense();
    component.addSavings();

    expect(navigateSpy).toHaveBeenCalledWith('/expenses/add');
    expect(navigateSpy).toHaveBeenCalledWith('/savings/add');
  });

  it('opens the analytics screen from the Analytics button', () => {
    const navigateSpy = spyOn(TestBed.inject(Router), 'navigateByUrl');

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.analytics-link')?.click();

    expect(navigateSpy).toHaveBeenCalledWith('/expenses/analytics');
  });
});
