import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonSpinner, IonToolbar } from '@ionic/angular/standalone';
import { ArcElement, BarController, BarElement, CategoryScale, ChartConfiguration, DoughnutController, LinearScale, Tooltip } from 'chart.js';
import { BaseChartDirective, provideCharts } from 'ng2-charts';
import { addIcons } from 'ionicons';
import {
  addOutline,
  analyticsOutline,
  bagHandleOutline,
  carOutline,
  ellipsisHorizontalOutline,
  fastFoodOutline,
  filmOutline,
  heartOutline,
  receiptOutline,
  trendingDownOutline,
  trendingUpOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';

import { AnalyticsPeriod, AnalyticsService, ExpenseAnalytics } from '../../../core/services/analytics.service';
import { ThemeService } from '../../../core/services/theme.service';
import { categoryBackground, categoryColor, categoryIcon } from '../../../shared/category-meta';
import {
  baseCartesianOptions,
  formatCompact,
  formatMoney,
  parseDateKey,
  readChartPalette,
  resolveCssColor,
} from '../../../shared/charts/chart-theme';
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';

interface PeriodCopy {
  value: AnalyticsPeriod;
  /** Segmented control label */
  label: string;
  spent: string;
  previous: string;
  trendTitle: string;
}

export const PERIODS: PeriodCopy[] = [
  { value: 'day', label: 'Today', spent: 'Spent today', previous: 'yesterday', trendTitle: 'Last 14 days' },
  { value: 'week', label: 'This week', spent: 'Spent this week', previous: 'last week', trendTitle: 'Last 8 weeks' },
  { value: 'month', label: 'This month', spent: 'Spent this month', previous: 'last month', trendTitle: 'Last 6 months' },
];

/** One bar label, e.g. "8 Dec" for a day or week, "Dec" for a month. */
export function trendLabel(key: string, period: AnalyticsPeriod): string {
  const date = parseDateKey(key);
  return period === 'month'
    ? date.toLocaleDateString(undefined, { month: 'short' })
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

@Component({
  selector: 'app-expense-analytics',
  standalone: true,
  imports: [
    CommonModule,
    BaseChartDirective,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSpinner,
    IonToolbar,
    DashboardTabsComponent,
  ],
  providers: [
    provideCharts({
      registerables: [DoughnutController, ArcElement, BarController, BarElement, CategoryScale, LinearScale, Tooltip],
    }),
  ],
  templateUrl: './expense-analytics.page.html',
  styleUrls: ['./expense-analytics.page.scss'],
})
export class ExpenseAnalyticsPage implements OnInit, OnDestroy {
  private readonly analyticsService = inject(AnalyticsService);
  private readonly themeService = inject(ThemeService);
  private readonly router = inject(Router);
  private themeSubscription?: Subscription;
  private requestId = 0;

  readonly periods = PERIODS;
  period: AnalyticsPeriod = 'month';
  analytics: ExpenseAnalytics | null = null;
  isLoading = true;
  errorMessage = '';

  doughnutData: ChartConfiguration<'doughnut'>['data'] = { labels: [], datasets: [] };
  doughnutOptions: ChartConfiguration<'doughnut'>['options'] = {};
  barData: ChartConfiguration<'bar'>['data'] = { labels: [], datasets: [] };
  barOptions: ChartConfiguration<'bar'>['options'] = {};

  constructor() {
    addIcons({
      addOutline,
      analyticsOutline,
      bagHandleOutline,
      carOutline,
      ellipsisHorizontalOutline,
      fastFoodOutline,
      filmOutline,
      heartOutline,
      receiptOutline,
      trendingDownOutline,
      trendingUpOutline,
    });
  }

  ngOnInit(): void {
    // Canvas colors are fixed when drawn, so redraw when light/dark changes.
    this.themeSubscription = this.themeService.isDark$.subscribe(() => this.buildCharts());
  }

  ionViewWillEnter(): void {
    void this.load(!this.analytics);
  }

  ngOnDestroy(): void {
    this.themeSubscription?.unsubscribe();
  }

  get copy(): PeriodCopy {
    return this.periods.find((item) => item.value === this.period) ?? this.periods[2];
  }

  get hasSpending(): boolean {
    return !!this.analytics && (this.analytics.total > 0 || this.analytics.trend.some((point) => point.total > 0));
  }

  get comparison(): { text: string; direction: 'up' | 'down' | 'same' | 'none' } {
    const analytics = this.analytics;
    if (!analytics) return { text: '', direction: 'none' };

    const previous = this.copy.previous;
    if (analytics.previousTotal === 0) {
      return {
        text: analytics.total === 0 ? `No spending ${this.copy.label.toLowerCase()} or ${previous}` : `Nothing spent ${previous} to compare with`,
        direction: 'none',
      };
    }

    if (analytics.change === 0) return { text: `Same as ${previous}`, direction: 'same' };

    const percent = Math.abs(analytics.changePercent ?? 0);
    const amount = formatMoney(Math.abs(analytics.change), analytics.currency);
    return analytics.change > 0
      ? { text: `${percent}% more than ${previous} (${amount} more)`, direction: 'up' }
      : { text: `${percent}% less than ${previous} (${amount} less)`, direction: 'down' };
  }

  get trendSummary(): string {
    const analytics = this.analytics;
    if (!analytics) return '';
    const points = analytics.trend.map((point) => `${trendLabel(point.key, analytics.period)}: ${formatMoney(point.total, analytics.currency)}`);
    return `Bar chart of spending, ${this.copy.trendTitle.toLowerCase()}. ${points.join('; ')}.`;
  }

  get categorySummary(): string {
    const analytics = this.analytics;
    if (!analytics?.categories.length) return '';
    const parts = analytics.categories.map((item) => `${item.category} ${item.percent}%`);
    return `Doughnut chart of spending by category. ${parts.join(', ')}.`;
  }

  async selectPeriod(period: AnalyticsPeriod): Promise<void> {
    if (period === this.period && this.analytics) return;
    this.period = period;
    await this.load(true);
  }

  async load(showSpinner = true): Promise<void> {
    const requestId = ++this.requestId;
    this.isLoading = showSpinner;
    this.errorMessage = '';

    try {
      const result = await this.analyticsService.getExpenseAnalytics(this.period);
      if (requestId !== this.requestId) return; // a newer choice replaced this request
      this.analytics = result;
      this.buildCharts();
    } catch (error) {
      if (requestId !== this.requestId) return;
      this.errorMessage = (error as Error).message;
    } finally {
      if (requestId === this.requestId) this.isLoading = false;
    }
  }

  private buildCharts(): void {
    const analytics = this.analytics;
    if (!analytics) return;

    const palette = readChartPalette();
    const money = (value: number) => formatMoney(value, analytics.currency);

    this.doughnutData = {
      labels: analytics.categories.map((item) => item.category),
      datasets: [
        {
          data: analytics.categories.map((item) => item.total),
          backgroundColor: analytics.categories.map((item) => resolveCssColor(categoryColor(item.category))),
          borderColor: palette.surface,
          borderWidth: 2,
        },
      ],
    };
    this.doughnutOptions = {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (context) => ` ${context.label}: ${money(Number(context.raw))}` } },
      },
    };

    const lastIndex = analytics.trend.length - 1;
    this.barData = {
      labels: analytics.trend.map((point) => trendLabel(point.key, analytics.period)),
      datasets: [
        {
          data: analytics.trend.map((point) => point.total),
          backgroundColor: analytics.trend.map((_, index) =>
            index === lastIndex ? palette.primary : `rgba(${palette.primaryRgb}, 0.38)`,
          ),
          borderRadius: 6,
          maxBarThickness: 28,
        },
      ],
    };
    const cartesian = baseCartesianOptions(palette) as ChartConfiguration<'bar'>['options'];
    this.barOptions = {
      ...cartesian,
      scales: {
        ...cartesian?.scales,
        y: {
          ...cartesian?.scales?.['y'],
          ticks: { ...cartesian?.scales?.['y']?.ticks, callback: (value) => formatCompact(Number(value)) },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (context) => ` ${money(Number(context.raw))}` } },
      },
    };
  }

  icon(category: string): string {
    return categoryIcon(category);
  }

  color(category: string): string {
    return categoryColor(category);
  }

  background(category: string): string {
    return categoryBackground(category);
  }

  money(amount: number): string {
    return formatMoney(amount, this.analytics?.currency ?? 'XAF');
  }

  label(key: string): string {
    return trendLabel(key, this.analytics?.period ?? this.period);
  }

  addExpense(): void {
    void this.router.navigateByUrl('/expenses/add');
  }
}
