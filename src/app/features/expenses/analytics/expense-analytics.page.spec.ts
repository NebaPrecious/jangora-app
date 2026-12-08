import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { BehaviorSubject } from 'rxjs';

import { AnalyticsPeriod, AnalyticsService, ExpenseAnalytics } from '../../../core/services/analytics.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ExpenseAnalyticsPage, trendLabel } from './expense-analytics.page';

function analytics(overrides: Partial<ExpenseAnalytics> = {}): ExpenseAnalytics {
  return {
    currency: 'XAF',
    period: 'month',
    range: { from: '2026-11-30T23:00:00.000Z', to: '2026-12-31T23:00:00.000Z' },
    total: 30000,
    transactionCount: 4,
    previousTotal: 20000,
    change: 10000,
    changePercent: 50,
    categories: [
      { category: 'Food', total: 18000, percent: 60 },
      { category: 'Transport', total: 12000, percent: 40 },
    ],
    topCategory: { category: 'Food', total: 18000, percent: 60 },
    trend: [
      { key: '2026-07-01', total: 0 },
      { key: '2026-11-01', total: 20000 },
      { key: '2026-12-01', total: 30000 },
    ],
    otherCurrencies: [],
    ...overrides,
  };
}

describe('ExpenseAnalyticsPage', () => {
  let fixture: ComponentFixture<ExpenseAnalyticsPage>;
  let component: ExpenseAnalyticsPage;
  let service: { getExpenseAnalytics: jasmine.Spy };
  let darkSubject: BehaviorSubject<boolean>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const text = (selector: string): string => (root().querySelector(selector)?.textContent || '').replace(/\s+/g, ' ').trim();

  async function open(): Promise<void> {
    fixture = TestBed.createComponent(ExpenseAnalyticsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    component.ionViewWillEnter();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    darkSubject = new BehaviorSubject<boolean>(false);
    service = { getExpenseAnalytics: jasmine.createSpy('getExpenseAnalytics').and.resolveTo(analytics()) };

    TestBed.configureTestingModule({
      imports: [ExpenseAnalyticsPage, RouterTestingModule],
      providers: [
        { provide: AnalyticsService, useValue: service },
        { provide: ThemeService, useValue: { isDark$: darkSubject.asObservable() } },
      ],
    });
  });

  it('loads this month by default and shows the total, comparison and top category', async () => {
    await open();

    expect(service.getExpenseAnalytics).toHaveBeenCalledWith('month');
    expect(text('.summary .amount')).toBe(`XAF ${(30000).toLocaleString()}`);
    expect(text('.summary .compare')).toContain('50% more than last month');
    expect(text('.top-category')).toContain('Food');
    expect(text('.top-category')).toContain('60% of your spending');
    expect(root().querySelectorAll('canvas').length).toBe(2);
  });

  it('describes less spending, the same spending and nothing to compare', async () => {
    service.getExpenseAnalytics.and.resolveTo(analytics({ total: 10000, change: -10000, changePercent: -50 }));
    await open();
    expect(component.comparison).toEqual({
      text: `50% less than last month (XAF ${(10000).toLocaleString()} less)`,
      direction: 'down',
    });

    component.analytics = analytics({ change: 0, changePercent: 0, total: 20000 });
    expect(component.comparison).toEqual({ text: 'Same as last month', direction: 'same' });

    component.analytics = analytics({ previousTotal: 0, change: 30000, changePercent: null });
    expect(component.comparison.text).toBe('Nothing spent last month to compare with');
    expect(component.comparison.direction).toBe('none');
  });

  it('switches period and asks for it', async () => {
    await open();
    service.getExpenseAnalytics.and.resolveTo(analytics({ period: 'week' }));

    (root().querySelector('#period-week') as HTMLInputElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(service.getExpenseAnalytics).toHaveBeenCalledWith('week');
    expect(text('.summary .label')).toBe('Spent this week');
    expect(text('.summary .compare')).toContain('last week');
    expect((root().querySelector('#period-week') as HTMLInputElement).checked).toBeTrue();
  });

  it('ignores an old answer that arrives after a newer choice', async () => {
    await open();
    const resolvers: Record<string, (value: ExpenseAnalytics) => void> = {};
    service.getExpenseAnalytics.and.callFake(
      (period: AnalyticsPeriod) => new Promise<ExpenseAnalytics>((resolve) => (resolvers[period] = resolve)),
    );

    const first = component.selectPeriod('day');
    const second = component.selectPeriod('week');
    resolvers['week'](analytics({ period: 'week', total: 222 }));
    await second;
    resolvers['day'](analytics({ period: 'day', total: 111 }));
    await first;

    expect(component.analytics?.total).toBe(222);
    expect(component.isLoading).toBeFalse();
  });

  it('shows an empty state with a way to add an expense when there is nothing to chart', async () => {
    service.getExpenseAnalytics.and.resolveTo(
      analytics({ total: 0, previousTotal: 0, change: 0, changePercent: null, categories: [], topCategory: null, trend: [{ key: '2026-12-01', total: 0 }] }),
    );
    await open();
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);

    expect(text('.empty')).toContain('No spending to chart yet');
    expect(root().querySelectorAll('canvas').length).toBe(0);

    (root().querySelector('.empty button') as HTMLButtonElement).click();
    expect(navigate).toHaveBeenCalledWith('/expenses/add');
  });

  it('still shows the trend when this period is empty but earlier ones are not', async () => {
    service.getExpenseAnalytics.and.resolveTo(
      analytics({ total: 0, previousTotal: 0, change: 0, changePercent: null, categories: [], topCategory: null }),
    );
    await open();

    expect(root().querySelector('.empty')).toBeNull();
    expect(text('.summary .compare')).toContain('No spending');
    expect(root().querySelectorAll('canvas').length).toBe(1); // trend only, no category chart
  });

  it('shows an error with a retry, then recovers', async () => {
    service.getExpenseAnalytics.and.rejectWith(new Error('We could not load your spending analytics. Please try again.'));
    await open();

    expect(text('.error')).toContain('could not load');

    service.getExpenseAnalytics.and.resolveTo(analytics());
    (root().querySelector('.error button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(root().querySelector('.error')).toBeNull();
    expect(text('.summary .amount')).toContain((30000).toLocaleString());
  });

  it('gives screen readers the figures behind each chart', async () => {
    await open();

    const canvases = Array.from(root().querySelectorAll('canvas'));
    expect(canvases[0].getAttribute('aria-label')).toContain('Food 60%');
    expect(canvases[1].getAttribute('aria-label')).toContain('Bar chart of spending');
    expect(root().querySelectorAll('table.visually-hidden tbody tr').length).toBe(3);
    expect(root().querySelector('fieldset legend')?.textContent).toContain('Time period');
  });

  it('notes other currencies that are not in the charts', async () => {
    service.getExpenseAnalytics.and.resolveTo(analytics({ otherCurrencies: ['USD', 'EUR'] }));
    await open();

    expect(text('.note')).toContain('XAF only');
    expect(text('.note')).toContain('USD, EUR');
  });

  it('redraws the charts when light or dark mode changes', async () => {
    await open();
    const before = component.barData;

    darkSubject.next(true);

    expect(component.barData).not.toBe(before);
  });

  it('labels bars by day, week start or month', () => {
    expect(trendLabel('2026-12-08', 'day')).toMatch(/8/);
    expect(trendLabel('2026-12-01', 'month')).not.toMatch(/\d/);
  });
});
