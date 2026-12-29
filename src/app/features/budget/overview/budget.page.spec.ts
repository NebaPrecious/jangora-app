import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Subject } from 'rxjs';

import { LanguageService } from '../../../core/i18n/language.service';
import { AppLanguage } from '../../../core/i18n/locale';
import { BudgetEvaluation, BudgetService } from '../../../core/services/budget.service';
import { CategoriesService } from '../../../core/services/categories.service';
import { ExpensesService } from '../../../core/services/expenses.service';
import { FeedbackService } from '../../../core/services/feedback.service';
import { SavingsService } from '../../../core/services/savings.service';
import { categoriesServiceFake, previewServiceProviders } from '../../../testing/test-doubles';
import { BudgetPage } from './budget.page';

describe('BudgetPage', () => {
  const evaluation: BudgetEvaluation = {
    period: 'month',
    periodStart: '2026-12-01',
    periodEnd: '2026-12-31',
    currency: 'XAF',
    totalBudget: 100000,
    totalSpent: 40000,
    remaining: 60000,
    percentUsed: 40,
    status: 'on-track',
    daysLeft: 7,
    dailyAllowance: 8571,
    categories: [],
    suggestions: [],
  };

  let budgetService: Record<string, jasmine.Spy | unknown>;
  let savingsService: { requestRefresh: jasmine.Spy };
  let feedbackService: jasmine.SpyObj<FeedbackService>;
  let accountLanguage: Subject<AppLanguage>;

  async function createPage(): Promise<BudgetPage> {
    const fixture = TestBed.createComponent(BudgetPage);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  beforeEach(() => {
    budgetService = {
      viewedCurrency: null,
      refresh$: new Subject<number>().asObservable(),
      getEvaluation: jasmine.createSpy('getEvaluation').and.resolveTo(evaluation),
      getCurrencies: jasmine.createSpy('getCurrencies').and.resolveTo({ preferredCurrency: 'XAF', currencies: ['XAF', 'USD'] }),
      getCarryOver: jasmine
        .createSpy('getCarryOver')
        .and.resolveTo({ available: true, currency: 'XAF', month: 11, year: 2026, totalBudget: 100000, spent: 80000, amount: 20000 }),
      moveCarryOverToSavings: jasmine.createSpy('moveCarryOverToSavings').and.resolveTo({ amount: 20000, currency: 'XAF' }),
      dismissCarryOver: jasmine.createSpy('dismissCarryOver').and.resolveTo(),
      getReport: jasmine.createSpy('getReport').and.resolveTo({
        period: 'month',
        currency: 'XAF',
        from: '2026-12-01',
        to: '2026-12-31',
        hasBudget: true,
        totalBudget: 100000,
        totalSpent: 40000,
        remaining: 60000,
        percentUsed: 40,
        status: 'on-track',
        categories: [],
        suggestions: [],
        availablePeriods: ['2026-12', '2026-11', '2026-10'],
      }),
    };
    savingsService = { requestRefresh: jasmine.createSpy('requestRefresh') };
    feedbackService = jasmine.createSpyObj<FeedbackService>('FeedbackService', ['success', 'error']);
    feedbackService.success.and.resolveTo();
    feedbackService.error.and.resolveTo();
    accountLanguage = new Subject<AppLanguage>();

    TestBed.configureTestingModule({
      imports: [BudgetPage, RouterTestingModule],
      providers: [
        ...previewServiceProviders,
        { provide: BudgetService, useValue: budgetService },
        { provide: ExpensesService, useValue: { refresh$: new Subject<number>().asObservable() } },
        { provide: CategoriesService, useValue: categoriesServiceFake },
        { provide: SavingsService, useValue: savingsService },
        { provide: FeedbackService, useValue: feedbackService },
        { provide: LanguageService, useValue: { accountLanguage$: accountLanguage.asObservable() } },
      ],
    });
  });

  it('shows the evaluation, the currency switcher, the unused-budget offer and past months', async () => {
    const page = await createPage();

    expect(page.evaluation).toEqual(evaluation);
    expect(page.currencies).toEqual(['XAF', 'USD']);
    expect(page.carryOver?.amount).toBe(20000);
    expect(page.history).toEqual(['2026-11', '2026-10']);
  });

  it('moves the unused budget to savings', async () => {
    const page = await createPage();

    await page.moveCarryOver();

    expect(budgetService['moveCarryOverToSavings']).toHaveBeenCalledWith('XAF');
    expect(savingsService.requestRefresh).toHaveBeenCalled();
    expect(page.carryOver).toBeNull();
  });

  it('loads another currency when it is picked', async () => {
    const page = await createPage();

    page.setCurrency('USD');

    expect(budgetService['viewedCurrency']).toBe('USD');
    expect(budgetService['getEvaluation']).toHaveBeenCalledWith('month', 'USD');
  });

  it('keeps working when the extras fail', async () => {
    (budgetService['getCurrencies'] as jasmine.Spy).and.rejectWith(new Error('x'));
    (budgetService['getCarryOver'] as jasmine.Spy).and.rejectWith(new Error('x'));
    (budgetService['getReport'] as jasmine.Spy).and.rejectWith(new Error('x'));

    const page = await createPage();

    expect(page.evaluation).toEqual(evaluation);
    expect(page.carryOver).toBeNull();
    expect(page.history).toEqual([]);
    expect(page.errorMessage).toBe('');
  });

  it('reloads the evaluation (server-written suggestions) once a new language is saved to the account', async () => {
    await createPage();
    const getEvaluation = budgetService['getEvaluation'] as jasmine.Spy;
    getEvaluation.calls.reset();

    accountLanguage.next('fr');

    expect(getEvaluation).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state when no budget is set yet', async () => {
    (budgetService['getEvaluation'] as jasmine.Spy).and.resolveTo(null);

    const page = await createPage();

    expect(page.hasBudget).toBeFalse();
  });
});
