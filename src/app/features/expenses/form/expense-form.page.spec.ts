import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Params, Router, convertToParamMap } from '@angular/router';
import { NavController, ToastController } from '@ionic/angular/standalone';

import { ChatService } from '../../../core/services/chat.service';
import { ExpensesService } from '../../../core/services/expenses.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { ExpenseFormPage } from './expense-form.page';

describe('ExpenseFormPage', () => {
  let component: ExpenseFormPage;
  let fixture: ComponentFixture<ExpenseFormPage>;
  const router = { navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true) };
  const expensesService = {
    createExpense: jasmine.createSpy('createExpense').and.resolveTo({ id: 'expense-id' }),
    updateExpense: jasmine.createSpy('updateExpense').and.resolveTo({ id: 'expense-id' }),
    getExpenseById: jasmine.createSpy('getExpenseById'),
  };
  const preferencesService = {
    getPreferences: jasmine.createSpy('getPreferences').and.returnValue({ preferredCurrency: 'XAF' }),
    getMyPreferences: jasmine.createSpy('getMyPreferences'),
  };
  const chatService = {
    saveReceipt: jasmine.createSpy('saveReceipt').and.resolveTo({ id: 'expense-1' }),
  };
  let queryParams: Params = {};
  const activatedRoute = {
    snapshot: {
      paramMap: { get: () => null },
      get queryParamMap() {
        return convertToParamMap(queryParams);
      },
    },
  };
  const toastController = {
    create: jasmine.createSpy('create').and.resolveTo({ present: jasmine.createSpy('present').and.resolveTo(undefined) }),
  };

  async function createComponent(): Promise<void> {
    fixture = TestBed.createComponent(ExpenseFormPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    queryParams = {};
    await TestBed.configureTestingModule({
      imports: [ExpenseFormPage],
      providers: [
        { provide: ActivatedRoute, useValue: activatedRoute },
        { provide: ChatService, useValue: chatService },
        { provide: Router, useValue: router },
        { provide: ExpensesService, useValue: expensesService },
        { provide: UserPreferencesService, useValue: preferencesService },
        { provide: ToastController, useValue: toastController },
        { provide: NavController, useValue: { navigateBack: jasmine.createSpy('navigateBack') } },
      ],
    }).compileComponents();

    router.navigateByUrl.calls.reset();
    expensesService.createExpense.and.resolveTo({ id: 'expense-id' });
    expensesService.updateExpense.and.resolveTo({ id: 'expense-id' });
    expensesService.createExpense.calls.reset();
    expensesService.updateExpense.calls.reset();
    chatService.saveReceipt.calls.reset();
    chatService.saveReceipt.and.resolveTo({ id: 'expense-1' });
    await createComponent();
  });

  it('is not in receipt mode without receipt query params', () => {
    expect(component.isReceiptMode).toBeFalse();
    expect(component.form.currency).toBe('XAF');
    expect(component.form.amount).toBe('');
  });

  describe('receipt mode', () => {
    const receiptParams: Params = {
      amount: '4500.00',
      currency: 'usd',
      category: 'Transport',
      date: '2026-12-01',
      note: 'Taxi to Bonapriso',
      receiptSessionId: 'session-1',
      receiptMessageId: 'message-1',
    };

    beforeEach(async () => {
      queryParams = receiptParams;
      await createComponent();
    });

    it('prefills the form from the receipt, keeping the receipt date as a local calendar day', () => {
      expect(component.isReceiptMode).toBeTrue();
      expect(component.form.amount).toBe('4500');
      expect(component.form.currency).toBe('USD');
      expect(component.form.category).toBe('Transport');
      expect(component.form.date).toBe('2026-12-01');
      expect(component.form.note).toBe('Taxi to Bonapriso');
      expect(component.form.time).toMatch(/^\d{2}:\d{2}$/);
    });

    it('hides the recurring option, which a receipt cannot set', () => {
      expect(fixture.nativeElement.querySelector('.toggle-row')).toBeNull();
    });

    it('saves through the chat receipt instead of creating the expense directly, then returns to the chat', async () => {
      component.form.amount = '5000';
      component.form.category = 'Food';
      component.form.time = '14:30';

      await component.save();

      expect(expensesService.createExpense).not.toHaveBeenCalled();
      expect(chatService.saveReceipt).toHaveBeenCalledWith('session-1', 'message-1', {
        amount: '5000',
        currency: 'USD',
        category: 'Food',
        date: new Date('2026-12-01T14:30').toISOString(),
        note: 'Taxi to Bonapriso',
      });
      expect(router.navigateByUrl).toHaveBeenCalledWith('/chat');
    });

    it('still validates the amount before saving', async () => {
      component.form.amount = '0';

      await component.save();

      expect(chatService.saveReceipt).not.toHaveBeenCalled();
      expect(component.errorMessage).toBe('Please enter a positive amount.');
    });

    it('shows the friendly error and stays on the form if saving fails', async () => {
      chatService.saveReceipt.and.rejectWith(new Error('This receipt is already saved as an expense.'));

      await component.save();

      expect(component.errorMessage).toBe('This receipt is already saved as an expense.');
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });

    it('ignores receipt values that look invalid and keeps the normal defaults', async () => {
      queryParams = { ...receiptParams, amount: 'abc', currency: 'dollars', category: 'Groceries', date: '2026-02-30', note: '' };
      await createComponent();

      expect(component.form.amount).toBe('');
      expect(component.form.currency).toBe('XAF');
      expect(component.form.category).toBe('Food');
      expect(component.form.date).not.toBe('2026-02-30');
      expect(component.form.note).toBe('');
    });
  });

  it('validates positive amounts', async () => {
    component.form.amount = '0';
    await component.save();

    expect(component.errorMessage).toBe('Please enter a positive amount.');
    expect(expensesService.createExpense).not.toHaveBeenCalled();
  });

  it('clears recurrence type when recurring is disabled', async () => {
    component.form.amount = '1000';
    component.form.isRecurring = false;
    component.form.recurrenceType = 'Weekly';

    await component.save();

    expect(expensesService.createExpense).toHaveBeenCalledWith(jasmine.objectContaining({ recurrenceType: null }));
  });

  it('creates an expense and returns to the list', async () => {
    component.form.amount = '1500';
    component.form.note = 'Lunch';

    await component.save();

    expect(expensesService.createExpense).toHaveBeenCalledWith(jasmine.objectContaining({ amount: '1500', note: 'Lunch' }));
    expect(router.navigateByUrl).toHaveBeenCalledWith('/expenses');
  });

  it('handles numeric amount values from number inputs without crashing', async () => {
    component.form.amount = 1500;

    await component.save();

    expect(component.errorMessage).toBe('');
    expect(expensesService.createExpense).toHaveBeenCalledWith(jasmine.objectContaining({ amount: '1500' }));
  });

  it('prevents duplicate submissions while saving', async () => {
    let resolveCreate: (value: unknown) => void = () => undefined;
    expensesService.createExpense.and.returnValue(new Promise((resolve) => {
      resolveCreate = resolve;
    }));
    component.form.amount = '1500';

    const firstSave = component.save();
    const secondSave = component.save();
    resolveCreate({ id: 'expense-id' });
    await firstSave;
    await secondSave;

    expect(expensesService.createExpense).toHaveBeenCalledTimes(1);
  });

  it('preserves form values after creation failure', async () => {
    expensesService.createExpense.and.rejectWith(new Error('We could not save this expense. Please try again.'));
    component.form.amount = '2200';
    component.form.note = 'Dinner';

    await component.save();

    expect(component.form.amount).toBe('2200');
    expect(component.form.note).toBe('Dinner');
    expect(component.errorMessage).toContain('could not save');
  });
});
