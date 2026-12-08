import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastController } from '@ionic/angular/standalone';

import { BudgetService } from '../../../core/services/budget.service';
import { BudgetSetupPage } from './budget-setup.page';

describe('BudgetSetupPage', () => {
  let component: BudgetSetupPage;
  let fixture: ComponentFixture<BudgetSetupPage>;

  const budgetService = {
    getBudget: jasmine.createSpy('getBudget').and.resolveTo({
      id: 'budget-id',
      userId: 'user-id',
      month: 7,
      year: 2026,
      totalBudget: '1000.00',
      currency: 'XAF',
      categoryBudgets: { Food: '150.00' },
      createdAt: '2026-07-01T00:00:00.000Z',
      updatedAt: '2026-07-01T00:00:00.000Z',
    }),
    saveBudget: jasmine.createSpy('saveBudget').and.resolveTo({ id: 'budget-id' }),
  };
  const location = { back: jasmine.createSpy('back') };
  const toastController = {
    create: jasmine.createSpy('create').and.resolveTo({ present: jasmine.createSpy('present').and.resolveTo(undefined) }),
  };

  beforeEach(async () => {
    budgetService.getBudget.calls.reset();
    budgetService.saveBudget.calls.reset();
    location.back.calls.reset();

    await TestBed.configureTestingModule({
      imports: [BudgetSetupPage],
      providers: [
        { provide: BudgetService, useValue: budgetService },
        { provide: Location, useValue: location },
        { provide: ToastController, useValue: toastController },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BudgetSetupPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('loads the current budget into the form', () => {
    expect(component.totalBudget).toBe('1000');
    expect(component.currency).toBe('XAF');
    expect(component.categoryAmounts['Food']).toBe('150');
    expect(component.categoryAmounts['Transport']).toBe('');
  });

  it('saves the budget with normalized amounts and goes back', async () => {
    component.totalBudget = '2000';
    component.categoryAmounts['Food'] = '300';

    await component.save();

    expect(budgetService.saveBudget).toHaveBeenCalledWith({
      totalBudget: '2000.00',
      currency: 'XAF',
      categoryBudgets: jasmine.objectContaining({ Food: '300.00', Transport: '0.00' }),
    });
    expect(location.back).toHaveBeenCalled();
  });

  it('rejects a negative monthly budget without saving', async () => {
    component.totalBudget = '-5';

    await component.save();

    expect(budgetService.saveBudget).not.toHaveBeenCalled();
    expect(component.errorMessage).toContain('valid monthly budget');
  });
});
