import { CategoriesService } from '../../../core/services/categories.service';
import { categoriesServiceFake } from '../../../testing/test-doubles';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ModalController } from '@ionic/angular/standalone';

import { ExpensesService } from '../../../core/services/expenses.service';
import { IncomeService } from '../../../core/services/income.service';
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
  const incomeService = { createIncome: jasmine.createSpy('createIncome').and.resolveTo({}) };
  const localToday = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  };

  beforeEach(async () => {
    modalController.dismiss.calls.reset();
    expensesService.createExpense.calls.reset();
    incomeService.createIncome.calls.reset();
    savingsService.addGoalDeposit.calls.reset();
    savingsService.addDailySavings.calls.reset();
    await TestBed.configureTestingModule({
      imports: [QuickAddSheetComponent],
      providers: [
        { provide: ModalController, useValue: modalController },
        { provide: ExpensesService, useValue: expensesService },
        { provide: SavingsService, useValue: savingsService },
        { provide: IncomeService, useValue: incomeService },
        provideRouter([]),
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

  it('still sends a full ISO timestamp for expenses', async () => {
    component.press('5');
    component.category = 'Food';
    await component.save();
    const payload = expensesService.createExpense.calls.mostRecent().args[0];
    expect(payload.date).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('sends the LOCAL calendar date (YYYY-MM-DD) for a goal deposit', async () => {
    component.setMode('savings');
    component.goalId = 'g1';
    component.press('100');
    await component.save();
    const [, payload] = savingsService.addGoalDeposit.calls.mostRecent().args;
    expect(payload.date).toBe(localToday());
  });

  it('sends the LOCAL calendar date for general (daily) savings', async () => {
    component.setMode('savings');
    component.chooseGoal(null);
    component.press('250');
    await component.save();
    expect(savingsService.addDailySavings).toHaveBeenCalledWith(jasmine.objectContaining({ amount: '250.00', date: localToday(), goalId: null }));
  });

  it('saves an income with the chosen source and only the API fields', async () => {
    component.setMode('income');
    component.press('75000');
    component.incomeSource = 'Business';
    component.note = ' Shop sales ';
    await component.save();

    const payload = incomeService.createIncome.calls.mostRecent().args[0];
    expect(Object.keys(payload).sort()).toEqual(['amount', 'currency', 'date', 'isRecurring', 'note', 'recurrenceType', 'source']);
    expect(payload).toEqual(jasmine.objectContaining({
      amount: '75000.00',
      currency: 'XAF',
      source: 'Business',
      note: 'Shop sales',
      isRecurring: false,
      recurrenceType: null,
    }));
    expect(modalController.dismiss).toHaveBeenCalledWith(jasmine.objectContaining({ kind: 'income', amount: 75000 }), 'saved');
  });

  it('saves income without needing a category and hides the payment method', () => {
    component.setMode('income');
    component.press('10');
    fixture.detectChanges();
    expect(component.canSave).toBeTrue();
    expect(component.saveLabel).toContain('Save income');
    expect(fixture.nativeElement.querySelector('[aria-label="Payment method"]')).toBeNull();
  });

  it('shows a friendly error and stays open when saving income fails', async () => {
    incomeService.createIncome.and.rejectWith(new Error('We could not save this income. Please try again.'));
    component.setMode('income');
    component.press('10');
    await component.save();
    expect(component.errorMessage).toBe('We could not save this income. Please try again.');
    expect(modalController.dismiss).not.toHaveBeenCalled();
    incomeService.createIncome.and.resolveTo({});
  });

  it('hands over to the full income form', async () => {
    const router = TestBed.inject(Router);
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);
    component.setMode('income');
    await component.openFullIncomeForm();
    expect(modalController.dismiss).toHaveBeenCalledWith(null, 'cancel');
    expect(navigateSpy).toHaveBeenCalledWith(['/income/add'], { queryParams: { returnTo: '/' } });
  });
});
