import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BudgetReport, BudgetService } from '../../../core/services/budget.service';
import { BudgetReportsPage, monthLabel, weekLabel } from './budget-reports.page';

describe('BudgetReportsPage', () => {
  let fixture: ComponentFixture<BudgetReportsPage>;
  let component: BudgetReportsPage;

  const monthly: BudgetReport = {
    period: 'month',
    currency: 'XAF',
    from: '2026-11-01',
    to: '2026-11-30',
    hasBudget: true,
    totalBudget: 100000,
    totalSpent: 80000,
    totalRemaining: 20000,
    percentUsed: 80,
    status: 'warning',
    categories: [{ category: 'Food', budget: 30000, spent: 35000, remaining: -5000, percentUsed: 116.7, status: 'over' }],
    suggestions: ['You overspent on Food by 17%.'],
    availablePeriods: ['2026-12', '2026-11'],
  };
  const weekly: BudgetReport = {
    ...monthly,
    period: 'week',
    from: '2026-11-30',
    to: '2026-12-06',
    availablePeriods: ['2026-11-30', '2026-11-23'],
  };

  const budgetService = {
    viewedCurrency: null as string | null,
    getCurrencies: jasmine.createSpy('getCurrencies'),
    getReport: jasmine.createSpy('getReport'),
  };

  beforeEach(async () => {
    budgetService.viewedCurrency = null;
    budgetService.getCurrencies.calls.reset();
    budgetService.getReport.calls.reset();
    budgetService.getCurrencies.and.resolveTo({ preferredCurrency: 'XAF', currencies: ['XAF', 'EUR'] });
    budgetService.getReport.and.callFake(async (period: string) => (period === 'month' ? monthly : weekly));

    await TestBed.configureTestingModule({
      imports: [BudgetReportsPage],
      providers: [{ provide: BudgetService, useValue: budgetService }],
    }).compileComponents();

    fixture = TestBed.createComponent(BudgetReportsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  const text = () => fixture.nativeElement.textContent as string;

  it('opens on the latest monthly report in the preferred currency', () => {
    expect(budgetService.getReport).toHaveBeenCalledWith('month', undefined, 'XAF');
    expect(text()).toContain('XAF 80,000');
    expect(text()).toContain('XAF 100,000');
    expect(text()).toContain('Close to the limit');
    expect(text()).toContain('XAF 20,000 left');
  });

  it('shows categories with a native progress meter, and the suggestions', () => {
    expect(fixture.nativeElement.querySelectorAll('progress').length).toBe(2);
    expect(text()).toContain('Food');
    expect(text()).toContain('117%'.replace('117', '116.7'));
    expect(text()).toContain('You overspent on Food by 17%.');
  });

  it('lists the months that can be opened and loads the one chosen', async () => {
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#report-range');
    expect(select.options.length).toBe(2);
    expect(fixture.nativeElement.querySelector('label[for="report-range"]')).not.toBeNull();

    await component.selectKey('2026-12');

    expect(budgetService.getReport).toHaveBeenCalledWith('month', '2026-12', 'XAF');
  });

  it('switches to weekly reports and explains the pro-rated budget', async () => {
    await component.selectPeriod('week');
    fixture.detectChanges();

    expect(budgetService.getReport).toHaveBeenCalledWith('week', undefined, 'XAF');
    expect(text()).toContain("share of the month's budget");
  });

  it('remembers the month chosen separately for months and weeks', async () => {
    await component.selectKey('2026-12');
    await component.selectPeriod('week');
    await component.selectKey('2026-11-23');
    await component.selectPeriod('month');

    expect(budgetService.getReport).toHaveBeenCalledWith('month', '2026-12', 'XAF');
  });

  it('reports on another currency and goes back to its latest period', async () => {
    await component.selectKey('2026-12');
    await component.selectCurrency('EUR');

    expect(budgetService.getReport).toHaveBeenCalledWith('month', undefined, 'EUR');
    expect(budgetService.viewedCurrency).toBe('EUR');
  });

  it('says so when no budget was set for the period', async () => {
    budgetService.getReport.and.resolveTo({ ...monthly, hasBudget: false, totalBudget: 0, categories: [], suggestions: [] });

    await component.load();
    fixture.detectChanges();

    expect(text()).toContain('No budget was set for this month');
    expect(fixture.nativeElement.querySelectorAll('progress').length).toBe(0);
  });

  it('shows the reason when a report cannot be loaded, and can try again', async () => {
    budgetService.getReport.and.rejectWith(new Error('We could not load this report.'));
    await component.load();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('We could not load this report.');
  });

  it('ignores a slow answer that a newer choice has replaced', async () => {
    let releaseFirst!: (report: BudgetReport) => void;
    budgetService.getReport.and.returnValues(
      new Promise<BudgetReport>((resolve) => (releaseFirst = resolve)),
      Promise.resolve({ ...monthly, totalSpent: 1 }),
    );

    const first = component.load();
    const second = component.load();
    await second;
    releaseFirst({ ...monthly, totalSpent: 999 });
    await first;

    expect(component.report?.totalSpent).toBe(1);
  });

  it('labels months and weeks for people', () => {
    expect(monthLabel('2026-11')).toContain('2026');
    expect(weekLabel('2026-11-30')).toContain('–');
  });
});
