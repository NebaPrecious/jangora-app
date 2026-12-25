import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { AlertController, NavController } from '@ionic/angular/standalone';

import { FeedbackService } from '../../../core/services/feedback.service';
import { Income, IncomeService } from '../../../core/services/income.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { IncomeFormPage } from './income-form.page';

describe('IncomeFormPage', () => {
  let fixture: ComponentFixture<IncomeFormPage>;
  let component: IncomeFormPage;

  const storedIncome: Income = {
    id: 'income-1',
    userId: 'user-1',
    amount: '150000.00',
    currency: 'USD',
    source: 'Freelance',
    date: new Date(2026, 6, 20, 14, 30, 0).toISOString(),
    note: 'Logo design',
    isRecurring: true,
    recurrenceType: 'Weekly',
    createdAt: '2026-07-20T12:00:00.000Z',
    updatedAt: '2026-07-20T12:00:00.000Z',
  };

  let incomeService: jasmine.SpyObj<IncomeService>;
  let navController: { navigateBack: jasmine.Spy };
  let feedbackService: { success: jasmine.Spy };
  let alertController: { create: jasmine.Spy };
  let presentedButtons: Array<{ text: string; role?: string; handler?: () => void }>;

  async function setup(params: Record<string, string> = {}, query: Record<string, string> = {}): Promise<void> {
    incomeService = jasmine.createSpyObj<IncomeService>('IncomeService', ['createIncome', 'updateIncome', 'deleteIncome', 'getIncomeById']);
    incomeService.createIncome.and.resolveTo(storedIncome);
    incomeService.updateIncome.and.resolveTo(storedIncome);
    incomeService.deleteIncome.and.resolveTo();
    incomeService.getIncomeById.and.resolveTo(storedIncome);
    navController = { navigateBack: jasmine.createSpy('navigateBack').and.resolveTo(true) };
    feedbackService = { success: jasmine.createSpy('success').and.resolveTo() };
    presentedButtons = [];
    alertController = {
      create: jasmine.createSpy('create').and.callFake(async (options: { buttons: typeof presentedButtons }) => {
        presentedButtons = options.buttons;
        return { present: () => Promise.resolve() };
      }),
    };

    await TestBed.configureTestingModule({
      imports: [IncomeFormPage],
      providers: [
        { provide: IncomeService, useValue: incomeService },
        { provide: NavController, useValue: navController },
        { provide: FeedbackService, useValue: feedbackService },
        { provide: AlertController, useValue: alertController },
        {
          provide: UserPreferencesService,
          useValue: { getPreferences: () => ({ preferredCurrency: 'XAF' }), getMyPreferences: () => Promise.reject(new Error('offline')) },
        },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap(params), queryParamMap: convertToParamMap(query) } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(IncomeFormPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  describe('add mode', () => {
    beforeEach(async () => setup({}, { returnTo: '/transactions' }));

    it('starts with the preferred currency, Salary and today as the local date', () => {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      expect(component.isEditMode).toBeFalse();
      expect(component.form.currency).toBe('XAF');
      expect(component.form.source).toBe('Salary');
      expect(component.form.date).toBe(today);
    });

    it('creates income with only the keys the API accepts, then goes back to returnTo', async () => {
      component.form.amount = '2500.5';
      component.selectSource('Gift');
      component.form.note = '  Birthday  ';
      component.form.date = '2026-07-04';

      await component.save();

      const payload = incomeService.createIncome.calls.mostRecent().args[0];
      expect(Object.keys(payload).sort()).toEqual(['amount', 'currency', 'date', 'isRecurring', 'note', 'recurrenceType', 'source']);
      expect(payload.amount).toBe('2500.50');
      expect(payload.currency).toBe('XAF');
      expect(payload.source).toBe('Gift');
      expect(payload.note).toBe('Birthday');
      expect(payload.isRecurring).toBeFalse();
      expect(payload.recurrenceType).toBeNull();
      const sent = new Date(payload.date);
      expect([sent.getFullYear(), sent.getMonth(), sent.getDate()]).toEqual([2026, 6, 4]);
      expect(feedbackService.success).toHaveBeenCalledWith('Income saved');
      expect(navController.navigateBack).toHaveBeenCalledWith('/transactions');
    });

    it('sends the recurrence label only when recurring is on', async () => {
      component.form.amount = 100000;
      component.form.isRecurring = true;
      component.selectRecurrenceType('Weekly');

      await component.save();

      expect(incomeService.createIncome).toHaveBeenCalledWith(jasmine.objectContaining({ amount: '100000.00', isRecurring: true, recurrenceType: 'Weekly' }));
    });

    it('rejects an empty, negative or 3-decimal amount without calling the API', async () => {
      for (const amount of ['', '-5', '0', '12.345']) {
        component.form.amount = amount;
        await component.save();
        expect(component.errorMessage).toContain('positive amount');
      }
      expect(incomeService.createIncome).not.toHaveBeenCalled();
    });

    it('rejects a note longer than 240 characters', async () => {
      component.form.amount = '10';
      component.form.note = 'a'.repeat(241);

      await component.save();

      expect(component.errorMessage).toBe('Notes must be 240 characters or fewer.');
      expect(incomeService.createIncome).not.toHaveBeenCalled();
    });

    it('shows the friendly service error when saving fails', async () => {
      incomeService.createIncome.and.rejectWith(new Error('We could not save this income. Please try again.'));
      component.form.amount = '10';

      await component.save();
      fixture.detectChanges();

      expect(component.errorMessage).toBe('We could not save this income. Please try again.');
      expect(fixture.nativeElement.querySelector('.error-message').textContent).toContain('could not save');
      expect(navController.navigateBack).not.toHaveBeenCalled();
    });

    it('does not show a delete button', () => {
      expect(fixture.nativeElement.querySelector('.danger-button')).toBeNull();
    });
  });

  describe('edit mode', () => {
    beforeEach(async () => setup({ id: 'income-1' }));

    it('loads the entry into the form, keeping its currency and local date', () => {
      expect(incomeService.getIncomeById).toHaveBeenCalledWith('income-1');
      expect(component.isEditMode).toBeTrue();
      expect(component.form.amount).toBe('150000');
      expect(component.form.currency).toBe('USD');
      expect(component.form.source).toBe('Freelance');
      expect(component.form.date).toBe('2026-07-20');
      expect(component.form.recurrenceType).toBe('Weekly');
    });

    it('updates the entry and keeps the original time of day', async () => {
      component.form.date = '2026-07-22';

      await component.save();

      const [id, payload] = incomeService.updateIncome.calls.mostRecent().args;
      expect(id).toBe('income-1');
      const sent = new Date(payload.date!);
      expect([sent.getDate(), sent.getHours(), sent.getMinutes()]).toEqual([22, 14, 30]);
      expect(navController.navigateBack).toHaveBeenCalledWith('/home');
    });

    it('deletes only after confirming', async () => {
      await component.confirmDelete();
      expect(incomeService.deleteIncome).not.toHaveBeenCalled();

      presentedButtons.find((button) => button.role === 'destructive')!.handler!();
      await fixture.whenStable();

      expect(incomeService.deleteIncome).toHaveBeenCalledWith('income-1');
      expect(feedbackService.success).toHaveBeenCalledWith('Income deleted');
    });
  });

  describe('load failure', () => {
    it('shows a retryable error state instead of the form', async () => {
      await setup({ id: 'missing' });
      incomeService.getIncomeById.and.rejectWith(new Error('We could not find this income entry. It may have been deleted.'));
      await component.retryLoad();
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('form')).toBeNull();
      expect(fixture.nativeElement.querySelector('.state-card.error').textContent).toContain('may have been deleted');
    });
  });

  it('ignores an off-site returnTo link', async () => {
    await setup({}, { returnTo: '//evil.example.com' });
    expect(component.returnUrl).toBe('/home');
  });
});
