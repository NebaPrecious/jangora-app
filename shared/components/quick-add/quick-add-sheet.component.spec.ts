import { CategoriesService } from '../../../core/services/categories.service';
import { categoriesServiceFake } from '../../../testing/test-doubles';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModalController } from '@ionic/angular/standalone';

import { ExpensesService } from '../../../core/services/expenses.service';
import { SavingsService } from '../../../core/services/savings.service';
import { QuickAddSheetComponent } from './quick-add-sheet.component';

describe('QuickAddSheetComponent', () => {
  let fixture: ComponentFixture<QuickAddSheetComponent>;
  let component: QuickAddSheetComponent;
  const modalController = { dismiss: jasmine.createSpy('dismiss').and.resolveTo(true) };
  const expensesService = { createExpense: jasmine.createSpy('createExpense').and.resolveTo({}) };
  const savingsService = {
    getGoals: jasmine.createSpy('getGoals').and.resolveTo([
      { id: 'g1', name: 'Laptop', targetAmount: '1000', currentAmount: '900', currency: 'XAF', isCompleted: false },
    ]),
    addGoalDeposit: jasmine.createSpy('addGoalDeposit').and.resolveTo({
      goal: { id: 'g1', name: 'Laptop', targetAmount: '1000', currentAmount: '1000', currency: 'XAF', isCompleted: true },
      entry: {},
    }),
    addDailySavings: jasmine.createSpy('addDailySavings').and.resolveTo({}),
  };

  beforeEach(async () => {
    modalController.dismiss.calls.reset();
    expensesService.createExpense.calls.reset();
    await TestBed.configureTestingModule({
      imports: [QuickAddSheetComponent],
      providers: [
        { provide: ModalController, useValue: modalController },
        { provide: ExpensesService, useValue: expensesService },
        { provide: SavingsService, useValue: savingsService },
        { provide: CategoriesService, useValue: categoriesServiceFake },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(QuickAddSheetComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('builds the amount from the keypad', () => {
    ['0', '2', '5', '000'].forEach((key) => component.press(key));
    expect(component.amount).toBe(25000);
    component.press('back');
    expect(component.amount).toBe(2500);
  });

  it('needs an amount and a category before saving an expense', async () => {
    await component.save();
    expect(component.errorMessage).toBe('Enter an amount first.');
    component.press('5');
    await component.save();
    expect(component.errorMessage).toBe('Pick a category.');
    expect(expensesService.createExpense).not.toHaveBeenCalled();
  });

  it('saves an expense paid with MTN MoMo', async () => {
    component.press('1');
    component.press('500');
    component.category = 'Transportation';
    component.paymentMethod = 'mtn_momo';
    await component.save();
    expect(expensesService.createExpense).toHaveBeenCalledWith(
      jasmine.objectContaining({ amount: '1500.00', category: 'Transportation', paymentMethod: 'mtn_momo' }),
    );
    expect(modalController.dismiss).toHaveBeenCalledWith(jasmine.objectContaining({ kind: 'expense', amount: 1500 }), 'saved');
  });

  it('reports a goal that a deposit just completed', async () => {
    component.setMode('savings');
    component.goalId = 'g1';
    component.press('100');
    await component.save();
    const [result, role] = modalController.dismiss.calls.mostRecent().args;
    expect(role).toBe('saved');
    expect(result.completedGoal.name).toBe('Laptop');
  });
});
