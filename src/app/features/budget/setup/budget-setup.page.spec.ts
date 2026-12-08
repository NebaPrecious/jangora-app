import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastController } from '@ionic/angular/standalone';

import { BudgetService } from '../../../core/services/budget.service';
import { BudgetSetupPage } from './budget-setup.page';

describe('BudgetSetupPage', () => {
  let component: BudgetSetupPage;
  let fixture: ComponentFixture<BudgetSetupPage>;

  const xafBudget = {
    id: 'budget-id',
    userId: 'user-id',
    month: 7,
    year: 2026,
    totalBudget: '1000.00',
    currency: 'XAF',
    categoryBudgets: { Food: '150.00' },
    carryOverEnabled: true,
    createdAt: '2026-07-01T00:00:00.000Z',
    updatedAt: '2026-07-01T00:00:00.000Z',
  };

  const budgetService = {
    getBudget: jasmine.createSpy('getBudget').and.resolveTo(xafBudget),
    saveBudget: jasmine.createSpy('saveBudget').and.resolveTo({ id: 'budget-id' }),
    viewedCurrency: null as string | null,
  };
  const location = { back: jasmine.createSpy('back') };
  const toastController = {
    create: jasmine.createSpy('create').and.resolveTo({ present: jasmine.createSpy('present').and.resolveTo(undefined) }),
  };

  beforeEach(async () => {
    budgetService.getBudget.calls.reset();
    budgetService.saveBudget.calls.reset();
    budgetService.viewedCurrency = null;
    budgetService.getBudget.and.resolveTo(xafBudget);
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
    expect(component.carryOverEnabled).toBeTrue();
  });

  it('shows the carry-over switch as a labelled native switch, and saves what the user chose', async () => {
    fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('#budget-carry-over');
    expect(input.type).toBe('checkbox');
    expect(input.getAttribute('role')).toBe('switch');
    expect(fixture.nativeElement.querySelector('label[for="budget-carry-over"]')).not.toBeNull();

    component.carryOverEnabled = false;
    await component.save();

    expect(budgetService.saveBudget).toHaveBeenCalledWith(jasmine.objectContaining({ carryOverEnabled: false }));
  });

  it("loads that currency's own budget when another currency is chosen", async () => {
    budgetService.getBudget.and.resolveTo({
      id: 'eur-budget', userId: 'user-id', month: 7, year: 2026, totalBudget: '50.00', currency: 'EUR',
      categoryBudgets: {}, carryOverEnabled: false, createdAt: '', updatedAt: '',
    });

    await component.selectCurrency('EUR');

    expect(budgetService.getBudget).toHaveBeenCalledWith('EUR');
    expect(component.currency).toBe('EUR');
    expect(component.totalBudget).toBe('50');
    expect(component.carryOverEnabled).toBeFalse();
  });

  it('opens on the currency that was being viewed, and remembers the one it saved', async () => {
    budgetService.viewedCurrency = 'EUR';
    budgetService.getBudget.calls.reset();
    await (component as any).loadBudget();

    expect(budgetService.getBudget).toHaveBeenCalledWith('EUR');

    await component.save();
    expect(budgetService.viewedCurrency).toBe('XAF');
  });

  it('saves the budget with normalized amounts and goes back', async () => {
    component.totalBudget = '2000';
    component.categoryAmounts['Food'] = '300';

    await component.save();

    expect(budgetService.saveBudget).toHaveBeenCalledWith({
      totalBudget: '2000.00',
      currency: 'XAF',
      categoryBudgets: jasmine.objectContaining({ Food: '300.00', Transport: '0.00' }),
      carryOverEnabled: true,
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
