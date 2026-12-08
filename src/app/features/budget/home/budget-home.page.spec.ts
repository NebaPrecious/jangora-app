import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { Subject } from 'rxjs';

import { BudgetService } from '../../../core/services/budget.service';
import { ExpensesService } from '../../../core/services/expenses.service';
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
  };

  const budgetService = {
    refresh$: budgetRefresh$.asObservable(),
    getEvaluation: jasmine.createSpy('getEvaluation').and.resolveTo(evaluation),
  };
  const expensesService = {
    refresh$: expenseRefresh$.asObservable(),
  };
  beforeEach(async () => {
    budgetService.getEvaluation.calls.reset();
    budgetService.getEvaluation.and.resolveTo(evaluation);

    await TestBed.configureTestingModule({
      imports: [BudgetHomePage, RouterTestingModule],
      providers: [
        { provide: BudgetService, useValue: budgetService },
        { provide: ExpensesService, useValue: expensesService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BudgetHomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('loads the real-time budget evaluation on init', () => {
    expect(budgetService.getEvaluation).toHaveBeenCalled();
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
    });

    await component.loadEvaluation();

    expect(component.hasBudget).toBe(false);
  });
});
