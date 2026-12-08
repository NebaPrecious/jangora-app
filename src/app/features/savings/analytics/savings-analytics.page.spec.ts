import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { BehaviorSubject } from 'rxjs';

import { AnalyticsService, SavingsAnalytics } from '../../../core/services/analytics.service';
import { ThemeService } from '../../../core/services/theme.service';
import { SavingsAnalyticsPage } from './savings-analytics.page';

const months = ['2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01'];

function analytics(overrides: Partial<SavingsAnalytics> = {}): SavingsAnalytics {
  return {
    currency: 'XAF',
    totalSaved: 85000,
    series: months.map((key, index) => ({ key, saved: [0, 0, 0, 10000, 0, 2500][index], cumulative: [40000, 40000, 40000, 50000, 50000, 52500][index] })),
    goals: { total: 4, completed: 1, active: 3, completionRate: 25 },
    otherCurrencies: [],
    ...overrides,
  };
}

describe('SavingsAnalyticsPage', () => {
  let fixture: ComponentFixture<SavingsAnalyticsPage>;
  let component: SavingsAnalyticsPage;
  let service: { getSavingsAnalytics: jasmine.Spy };
  let darkSubject: BehaviorSubject<boolean>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const text = (selector: string): string => (root().querySelector(selector)?.textContent || '').replace(/\s+/g, ' ').trim();

  async function open(): Promise<void> {
    fixture = TestBed.createComponent(SavingsAnalyticsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    component.ionViewWillEnter();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    darkSubject = new BehaviorSubject<boolean>(false);
    service = { getSavingsAnalytics: jasmine.createSpy('getSavingsAnalytics').and.resolveTo(analytics()) };

    TestBed.configureTestingModule({
      imports: [SavingsAnalyticsPage, RouterTestingModule],
      providers: [
        { provide: AnalyticsService, useValue: service },
        { provide: ThemeService, useValue: { isDark$: darkSubject.asObservable() } },
      ],
    });
  });

  it('shows total saved, the goal completion rate and the savings chart', async () => {
    await open();

    expect(text('.summary .amount')).toBe(`XAF ${(85000).toLocaleString()}`);
    expect(text('.rate')).toContain('25%');
    expect(text('.rate')).toContain('1 of 4 goals completed');
    expect(text('.goal-split')).toBe('3 active · 1 completed');
    expect(root().querySelectorAll('canvas').length).toBe(1);
  });

  it('exposes the completion rate as a labelled progress bar', async () => {
    await open();

    const bar = root().querySelector('progress') as HTMLProgressElement;
    expect(bar.value).toBe(25);
    expect(bar.getAttribute('aria-label')).toBe('Goal completion rate: 25 percent');
  });

  it('gives screen readers the figures behind the chart', async () => {
    await open();

    expect(root().querySelector('canvas')?.getAttribute('aria-label')).toContain('Line chart of total saved');
    expect(root().querySelectorAll('table.visually-hidden tbody tr').length).toBe(6);
  });

  it('says so when there are no goals', async () => {
    service.getSavingsAnalytics.and.resolveTo(analytics({ goals: { total: 0, completed: 0, active: 0, completionRate: 0 } }));
    await open();

    expect(component.goalSummary).toBe('No goals yet');
  });

  it('shows an empty state with a way to add savings', async () => {
    service.getSavingsAnalytics.and.resolveTo(
      analytics({
        totalSaved: 0,
        series: months.map((key) => ({ key, saved: 0, cumulative: 0 })),
        goals: { total: 0, completed: 0, active: 0, completionRate: 0 },
      }),
    );
    await open();
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);

    expect(text('.empty')).toContain('No savings to chart yet');
    expect(root().querySelectorAll('canvas').length).toBe(0);

    (root().querySelector('.empty button') as HTMLButtonElement).click();
    expect(navigate).toHaveBeenCalledWith('/savings/add');
  });

  it('shows an error with a retry, then recovers', async () => {
    service.getSavingsAnalytics.and.rejectWith(new Error('We could not load your savings analytics. Please try again.'));
    await open();
    expect(text('.error')).toContain('could not load');

    service.getSavingsAnalytics.and.resolveTo(analytics());
    (root().querySelector('.error button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(root().querySelector('.error')).toBeNull();
    expect(root().querySelector('.summary')).not.toBeNull();
  });

  it('notes other currencies that are not in the figures', async () => {
    service.getSavingsAnalytics.and.resolveTo(analytics({ otherCurrencies: ['USD'] }));
    await open();

    expect(text('.note')).toContain('XAF only');
    expect(text('.note')).toContain('USD');
  });

  it('redraws the chart when light or dark mode changes', async () => {
    await open();
    const before = component.lineData;

    darkSubject.next(true);

    expect(component.lineData).not.toBe(before);
  });
});
