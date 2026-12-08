import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular/standalone';
import { RouterTestingModule } from '@angular/router/testing';
import { Subject } from 'rxjs';

import { BudgetService } from '../../../core/services/budget.service';
import { ExpensesService } from '../../../core/services/expenses.service';
import { SavingsService } from '../../../core/services/savings.service';
import { BudgetHomePage } from './budget-home.page';

describe('BudgetHomePage', () => {
  let component: BudgetHomePage;
  let fixture: ComponentFixture<BudgetHomePage>;
  const budgetRefresh$ = new Subject<number>();
  const expenseRefresh$ = new Subject<number>();

  const evaluation = {
    month: 7,
    year: 2026,
    currency: 'XAF',
    totalBudget: 1000,
    totalSpent: 900,
    totalRemaining: 100,
    percentUsed: 90,
    status: 'warning',
    categories: [
      { category: 'Food', budget: 100, spent: 120, remaining: -20, percentUsed: 120, status: 'over' },
    ],
    suggestions: ['You overspent on Food by 20%. Consider reducing spending there.'],
    carryOverEnabled: true,
  };
  const noOffer = { available: false, currency: 'XAF', month: 6, year: 2026, totalBudget: 0, spent: 0, amount: 0 };
  const offer = { available: true, currency: 'XAF', month: 6, year: 2026, totalBudget: 1000, spent: 400, amount: 600 };

  const budgetService = {
    refresh$: budgetRefresh$.asObservable(),
    viewedCurrency: null as string | null,
    getEvaluation: jasmine.createSpy('getEvaluation').and.resolveTo(evaluation),
    getCurrencies: jasmine.createSpy('getCurrencies').and.resolveTo({ preferredCurrency: 'XAF', currencies: ['XAF', 'EUR'] }),
    getCarryOver: jasmine.createSpy('getCarryOver').and.resolveTo(noOffer),
    moveCarryOverToSavings: jasmine.createSpy('moveCarryOverToSavings').and.resolveTo({ amount: 600, currency: 'XAF' }),
    dismissCarryOver: jasmine.createSpy('dismissCarryOver').and.resolveTo(undefined),
  };
  const savingsService = { requestRefresh: jasmine.createSpy('requestRefresh') };
  const toastController = {
    create: jasmine.createSpy('create').and.resolveTo({ present: jasmine.createSpy('present').and.resolveTo(undefined) }),
  };
  const expensesService = {
    refresh$: expenseRefresh$.asObservable(),
  };
  beforeEach(async () => {
    [
      budgetService.getEvaluation,
      budgetService.getCurrencies,
      budgetService.getCarryOver,
      budgetService.moveCarryOverToSavings,
      budgetService.dismissCarryOver,
      savingsService.requestRefresh,
    ].forEach((spy) => spy.calls.reset());
    budgetService.getEvaluation.and.resolveTo(evaluation);
    budgetService.getCurrencies.and.resolveTo({ preferredCurrency: 'XAF', currencies: ['XAF', 'EUR'] });
    budgetService.getCarryOver.and.resolveTo(noOffer);
    budgetService.moveCarryOverToSavings.and.resolveTo({ amount: 600, currency: 'XAF' });
    budgetService.dismissCarryOver.and.resolveTo(undefined);
    budgetService.viewedCurrency = null;

    await TestBed.configureTestingModule({
      imports: [BudgetHomePage, RouterTestingModule],
      providers: [
        { provide: BudgetService, useValue: budgetService },
        { provide: ExpensesService, useValue: expensesService },
        { provide: SavingsService, useValue: savingsService },
        { provide: ToastController, useValue: toastController },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BudgetHomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('loads the real-time budget evaluation on init', () => {
    expect(budgetService.getEvaluation).toHaveBeenCalledWith('XAF');
    expect(component.evaluation).toEqual(evaluation as any);
    expect(component.hasBudget).toBe(true);
  });

  it('flags an over-budget category with the over status', () => {
    expect(component.evaluation?.categories[0].status).toBe('over');
  });

  it('navigates to the setup page to edit the budget', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigateByUrl');

    component.editBudget();

    expect(navigateSpy).toHaveBeenCalledWith('/budget/setup');
  });

  it('opens the reports, remembering the currency being viewed', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigateByUrl');

    component.openReports();

    expect(navigateSpy).toHaveBeenCalledWith('/budget/reports');
    expect(budgetService.viewedCurrency).toBe('XAF');
  });

  it('shows a currency switcher only when the user budgets in more than one currency', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-currency-switch input[type=radio]').length).toBe(2);

    budgetService.getCurrencies.and.resolveTo({ preferredCurrency: 'XAF', currencies: ['XAF'] });
    await component.loadEvaluation(false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-currency-switch')).toBeNull();
  });

  it('loads the budget of the currency that was picked', async () => {
    await component.selectCurrency('EUR');

    expect(component.currency).toBe('EUR');
    expect(budgetService.viewedCurrency).toBe('EUR');
    expect(budgetService.getEvaluation).toHaveBeenCalledWith('EUR');
    expect(budgetService.getCarryOver).toHaveBeenCalledWith('EUR');
  });

  it('opens on the currency Set Budget or Reports last used, if the user still has it', async () => {
    component.currency = '';
    budgetService.viewedCurrency = 'EUR';

    await component.loadEvaluation(false);
    expect(component.currency).toBe('EUR');

    component.currency = '';
    budgetService.viewedCurrency = 'JPY';
    await component.loadEvaluation(false);
    expect(component.currency).toBe('XAF');
  });

  it('shows no unused-budget card when there is nothing to move', () => {
    expect(component.carryOver).toBeNull();
    expect(fixture.nativeElement.querySelector('app-carry-over-card')).toBeNull();
  });

  describe('unused budget from last month', () => {
    beforeEach(async () => {
      budgetService.getCarryOver.and.resolveTo(offer);
      await component.loadEvaluation(false);
      fixture.detectChanges();
    });

    it('offers it in a card', () => {
      expect(component.carryOver).toEqual(offer);
      expect(fixture.nativeElement.querySelector('app-carry-over-card h2').textContent).toContain('600');
    });

    it('moves it to savings only when asked, then refreshes savings and hides the card', async () => {
      expect(budgetService.moveCarryOverToSavings).not.toHaveBeenCalled();

      await component.moveCarryOver();

      expect(budgetService.moveCarryOverToSavings).toHaveBeenCalledWith('XAF');
      expect(savingsService.requestRefresh).toHaveBeenCalled();
      expect(component.carryOver).toBeNull();
    });

    it('keeps the card and shows the reason when moving fails', async () => {
      budgetService.moveCarryOverToSavings.and.rejectWith(new Error('There is no unused budget to move to savings.'));

      await component.moveCarryOver();

      expect(component.carryOver).toEqual(offer);
      expect(component.carryOverError).toBe('There is no unused budget to move to savings.');
      expect(savingsService.requestRefresh).not.toHaveBeenCalled();
    });

    it('dismisses it with "Not now" without touching savings', async () => {
      await component.dismissCarryOver();

      expect(budgetService.dismissCarryOver).toHaveBeenCalledWith('XAF');
      expect(budgetService.moveCarryOverToSavings).not.toHaveBeenCalled();
      expect(component.carryOver).toBeNull();
    });
  });

  it('still shows the budget when the unused-budget check fails', async () => {
    budgetService.getCarryOver.and.rejectWith(new Error('boom'));

    await component.loadEvaluation(false);

    expect(component.errorMessage).toBe('');
    expect(component.evaluation).toEqual(evaluation as any);
    expect(component.carryOver).toBeNull();
  });

  it('treats a budget with no total and no categories as unset', async () => {
    budgetService.getEvaluation.and.resolveTo({
      month: 7,
      year: 2026,
      currency: 'XAF',
      totalBudget: 0,
      totalSpent: 0,
      totalRemaining: 0,
      percentUsed: 0,
      status: 'on-track',
      categories: [],
      suggestions: [],
      carryOverEnabled: false,
    });

    await component.loadEvaluation();

    expect(component.hasBudget).toBe(false);
  });
});
