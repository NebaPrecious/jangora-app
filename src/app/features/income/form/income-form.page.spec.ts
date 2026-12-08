import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { AlertController, NavController, ToastController } from '@ionic/angular/standalone';

import { Income, IncomeService } from '../../../core/services/income.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { IncomeFormPage } from './income-form.page';

describe('IncomeFormPage', () => {
  let component: IncomeFormPage;
  let fixture: ComponentFixture<IncomeFormPage>;
  let incomeService: jasmine.SpyObj<IncomeService>;
  let navController: { navigateBack: jasmine.Spy };
  let alertController: { create: jasmine.Spy };
  let alertButtons: Array<{ text: string; role?: string; handler?: () => void }>;

  const storedIncome: Income = {
    id: 'income-1',
    userId: 'user-1',
    amount: '150000.00',
    currency: 'USD',
    source: 'Freelance',
    date: new Date(2026, 6, 20, 14, 30, 0).toISOString(),
    note: 'Website project',
    isRecurring: true,
    recurrenceType: 'Weekly',
    createdAt: '2026-07-20T10:00:00.000Z',
    updatedAt: '2026-07-20T10:00:00.000Z',
  };

  async function createPage(params: { id?: string; returnTo?: string } = {}): Promise<void> {
    const paramMap = convertToParamMap(params.id ? { id: params.id } : {});
    const queryParamMap = convertToParamMap(params.returnTo ? { returnTo: params.returnTo } : {});

    incomeService = jasmine.createSpyObj<IncomeService>('IncomeService', [
      'createIncome',
      'updateIncome',
      'getIncomeById',
      'deleteIncome',
    ]);
    incomeService.createIncome.and.resolveTo({ ...storedIncome, id: 'new-income' });
    incomeService.updateIncome.and.resolveTo(storedIncome);
    incomeService.getIncomeById.and.resolveTo(storedIncome);
    incomeService.deleteIncome.and.resolveTo();

    navController = { navigateBack: jasmine.createSpy('navigateBack').and.resolveTo(true) };
    alertButtons = [];
    alertController = {
      create: jasmine.createSpy('create').and.callFake(async (options: { buttons: typeof alertButtons }) => {
        alertButtons = options.buttons;
        return { present: jasmine.createSpy('present').and.resolveTo(undefined) };
      }),
    };

    await TestBed.configureTestingModule({
      imports: [IncomeFormPage],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap, queryParamMap } } },
        { provide: IncomeService, useValue: incomeService },
        {
          provide: UserPreferencesService,
          useValue: {
            getPreferences: jasmine.createSpy('getPreferences').and.returnValue({ preferredCurrency: 'XAF' }),
            getMyPreferences: jasmine.createSpy('getMyPreferences'),
          },
        },
        {
          provide: ToastController,
          useValue: {
            create: jasmine.createSpy('create').and.resolveTo({ present: jasmine.createSpy('present').and.resolveTo(undefined) }),
          },
        },
        { provide: AlertController, useValue: alertController },
        { provide: NavController, useValue: navController },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(IncomeFormPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  describe('add mode', () => {
    beforeEach(async () => {
      await createPage();
    });

    it('defaults the currency from preferences and the date to the local calendar day', () => {
      const now = new Date();
      const expectedDate = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0'),
      ].join('-');

      expect(component.isEditMode).toBeFalse();
      expect(component.form.currency).toBe('XAF');
      expect(component.form.date).toBe(expectedDate);
    });

    it('shows all five sources as a radio group', () => {
      const radios = fixture.nativeElement.querySelectorAll('input[type="radio"][name="source"]');
      expect(radios.length).toBe(5);
      expect(component.sources).toEqual(['Salary', 'Business', 'Freelance', 'Gift', 'Other']);
    });

    it('does not show a delete button', () => {
      expect(fixture.nativeElement.querySelector('.danger-button')).toBeNull();
    });

    it('validates positive amounts', async () => {
      component.form.amount = '0';
      await component.save();

      expect(component.errorMessage).toBe('Please enter a positive amount.');
      expect(incomeService.createIncome).not.toHaveBeenCalled();
    });

    it('rejects notes longer than 240 characters', async () => {
      component.form.amount = '1000';
      component.form.note = 'a'.repeat(241);
      await component.save();

      expect(component.errorMessage).toBe('Notes must be 240 characters or fewer.');
      expect(incomeService.createIncome).not.toHaveBeenCalled();
    });

    it('rejects an invalid date', async () => {
      component.form.amount = '1000';
      component.form.date = '2026-02-31';
      await component.save();

      expect(component.errorMessage).toBe('Please choose a valid date.');
      expect(incomeService.createIncome).not.toHaveBeenCalled();
    });

    it('creates income with the chosen local date and returns home by default', async () => {
      component.form.amount = 150000;
      component.selectSource('Business');
      component.form.date = '2026-03-05';
      component.form.note = '  Shop sales  ';

      await component.save();

      expect(incomeService.createIncome).toHaveBeenCalledWith(
        jasmine.objectContaining({
          amount: '150000',
          currency: 'XAF',
          source: 'Business',
          note: 'Shop sales',
          isRecurring: false,
          recurrenceType: null,
        }),
      );
      const sentDate = new Date(incomeService.createIncome.calls.mostRecent().args[0].date);
      expect(sentDate.getFullYear()).toBe(2026);
      expect(sentDate.getMonth()).toBe(2);
      expect(sentDate.getDate()).toBe(5);
      expect(navController.navigateBack).toHaveBeenCalledWith('/home');
    });

    it('sends the recurrence type only when recurring is on', async () => {
      component.form.amount = '1000';
      component.form.isRecurring = true;
      component.selectRecurrenceType('Daily');

      await component.save();

      expect(incomeService.createIncome).toHaveBeenCalledWith(
        jasmine.objectContaining({ isRecurring: true, recurrenceType: 'Daily' }),
      );
    });

    it('prevents duplicate submissions while saving', async () => {
      let resolveCreate: (value: Income) => void = () => undefined;
      incomeService.createIncome.and.returnValue(new Promise<Income>((resolve) => (resolveCreate = resolve)));
      component.form.amount = '1500';

      const firstSave = component.save();
      const secondSave = component.save();
      resolveCreate(storedIncome);
      await firstSave;
      await secondSave;

      expect(incomeService.createIncome).toHaveBeenCalledTimes(1);
    });

    it('keeps form values and shows a friendly error when saving fails', async () => {
      incomeService.createIncome.and.rejectWith(new Error('We could not save this income. Please try again.'));
      component.form.amount = '2200';
      component.form.note = 'Gift from family';

      await component.save();

      expect(component.form.amount).toBe('2200');
      expect(component.form.note).toBe('Gift from family');
      expect(component.errorMessage).toBe('We could not save this income. Please try again.');
      expect(component.isSaving).toBeFalse();
      expect(navController.navigateBack).not.toHaveBeenCalled();
    });
  });

  describe('edit mode', () => {
    beforeEach(async () => {
      await createPage({ id: 'income-1', returnTo: '/transactions' });
    });

    it('loads the entry into the form using local date parts', () => {
      expect(component.isEditMode).toBeTrue();
      expect(incomeService.getIncomeById).toHaveBeenCalledWith('income-1');
      expect(component.form).toEqual({
        amount: '150000',
        currency: 'USD',
        source: 'Freelance',
        date: '2026-07-20',
        note: 'Website project',
        isRecurring: true,
        recurrenceType: 'Weekly',
      });
    });

    it('updates the entry, keeps its time of day and returns to the caller', async () => {
      component.form.amount = '175000';

      await component.save();

      expect(incomeService.updateIncome).toHaveBeenCalledWith(
        'income-1',
        jasmine.objectContaining({ amount: '175000', source: 'Freelance', recurrenceType: 'Weekly' }),
      );
      const sentDate = new Date(incomeService.updateIncome.calls.mostRecent().args[1].date as string);
      expect(sentDate.getTime()).toBe(new Date(storedIncome.date).getTime());
      expect(navController.navigateBack).toHaveBeenCalledWith('/transactions');
    });

    it('asks for confirmation before deleting', async () => {
      const deleteSpy = spyOn(component, 'deleteIncome').and.callThrough();
      await component.confirmDelete();

      expect(alertController.create).toHaveBeenCalled();
      expect(incomeService.deleteIncome).not.toHaveBeenCalled();

      const deleteButton = alertButtons.find((button) => button.role === 'destructive');
      expect(alertButtons.find((button) => button.role === 'cancel')).toBeDefined();
      deleteButton?.handler?.();
      expect(deleteSpy).toHaveBeenCalled();
      await deleteSpy.calls.mostRecent().returnValue;

      expect(incomeService.deleteIncome).toHaveBeenCalledWith('income-1');
      expect(navController.navigateBack).toHaveBeenCalledWith('/transactions');
    });

    it('shows a friendly error and stays on the page when delete fails', async () => {
      incomeService.deleteIncome.and.rejectWith(new Error('We could not delete this income. Please try again.'));

      await component.deleteIncome();

      expect(component.errorMessage).toBe('We could not delete this income. Please try again.');
      expect(component.isDeleting).toBeFalse();
      expect(navController.navigateBack).not.toHaveBeenCalled();
    });
  });

  describe('edit mode load failure', () => {
    beforeEach(async () => {
      await createPage({ id: 'missing', returnTo: '//evil.example.com' });
    });

    it('ignores unsafe return URLs', () => {
      expect(component.returnUrl).toBe('/home');
    });

    it('shows an error state with a retry instead of the form', async () => {
      incomeService.getIncomeById.and.rejectWith(new Error('We could not find this income entry. It may have been deleted.'));
      await component.retryLoad();
      fixture.detectChanges();

      expect(component.loadErrorMessage).toBe('We could not find this income entry. It may have been deleted.');
      expect(fixture.nativeElement.querySelector('form')).toBeNull();
      expect(fixture.nativeElement.querySelector('.state-card.error')).not.toBeNull();

      incomeService.getIncomeById.and.resolveTo(storedIncome);
      await component.retryLoad();
      fixture.detectChanges();

      expect(component.loadErrorMessage).toBe('');
      expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    });
  });
});
