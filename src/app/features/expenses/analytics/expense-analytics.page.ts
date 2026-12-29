import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { ChartConfiguration, ChartData } from 'chart.js';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  arrowDownOutline,
  arrowUpOutline,
  bagHandleOutline,
  barChartOutline,
  carOutline,
  ellipsisHorizontalCircleOutline,
  filmOutline,
  flashOutline,
  medkitOutline,
  restaurantOutline,
} from 'ionicons/icons';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { Subscription, skip } from 'rxjs';

import { I18nService } from '../../../core/i18n/i18n.service';
import { appLocale } from '../../../core/i18n/locale';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

import { categoryInfo } from '../../../core/models/categories';
import { CategoriesService } from '../../../core/services/categories.service';
import { PAYMENT_METHODS } from '../../../core/models/payment-method';
import { Expense, ExpensesService } from '../../../core/services/expenses.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { AnalyticsPeriod, ExpenseAnalytics, ExpenseAnalyticsService } from './expense-analytics.service';

type TrendView = 'daily' | 'weekly' | 'monthly';

const TREND_PERIOD: Record<TrendView, AnalyticsPeriod> = { daily: 'day', weekly: 'week', monthly: 'month' };

/** The expenses list returns at most 50 per page; payment methods stop after this many pages. */
const PAGE_SIZE = 50;
const MAX_PAGES = 20;

interface CategoryShare {
  category: string;
  total: number;
  share: number;
  icon: string;
  color: string;
}

/** Expense analytics (doc 2.3.3): category pie, spending trend, month comparison, top categories. */
@Component({
  selector: 'app-expense-analytics',
  standalone: true,
  templateUrl: './expense-analytics.page.html',
  styleUrls: ['./expense-analytics.page.scss'],
  imports: [
    BaseChartDirective,
    CommonModule,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonSkeletonText,
    IonTitle,
    IonToolbar,
    TranslatePipe,
  ],
  providers: [provideCharts(withDefaultRegisterables())],
})
export class ExpenseAnalyticsPage implements OnInit, OnDestroy {
  private readonly expensesService = inject(ExpensesService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly analyticsService = inject(ExpenseAnalyticsService);
  private readonly i18n = inject(I18nService);
  private languageSubscription?: Subscription;

  loading = true;
  errorMessage = '';
  currency = 'XAF';
  trendView: TrendView = 'daily';
  /** This month's figures (category split, totals, month-by-month trend). */
  month: ExpenseAnalytics | null = null;
  /** Trend data per view; the monthly view reuses `month`. */
  private trends: Partial<Record<TrendView, ExpenseAnalytics | null>> = {};
  categoryShares: CategoryShare[] = [];
  /** `label` is English; the template shows it through `| t`. */
  methodShares: Array<{ label: string; total: number; share: number; tone: string }> = [];

  doughnutData: ChartData<'doughnut'> = { labels: [], datasets: [] };
  barData: ChartData<'bar'> = { labels: [], datasets: [] };

  readonly doughnutOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: (item) => ` ${item.label}: ${this.money(Number(item.raw))}` } },
    },
  };

  barOptions: ChartConfiguration<'bar'>['options'] = {};

  constructor() {
    addIcons({
      alertCircleOutline,
      arrowDownOutline,
      arrowUpOutline,
      bagHandleOutline,
      barChartOutline,
      carOutline,
      ellipsisHorizontalCircleOutline,
      filmOutline,
      flashOutline,
      medkitOutline,
      restaurantOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.currency = this.userPreferencesService.getPreferences()?.preferredCurrency || localStorage.getItem('currency') || 'XAF';
    this.barOptions = this.buildBarOptions();
    // Chart labels (category names, dates) are built in code, so rebuild them when the language changes.
    this.languageSubscription = this.i18n.language$.pipe(skip(1)).subscribe(() => {
      this.buildCategoryBreakdown();
      this.buildTrend();
    });
    await this.load();
  }

  ngOnDestroy(): void {
    this.languageSubscription?.unsubscribe();
  }

  async refresh(event?: CustomEvent): Promise<void> {
    await this.load(false);
    (event?.target as HTMLIonRefresherElement | undefined)?.complete();
  }

  setTrendView(view: TrendView): void {
    this.trendView = view;
    this.buildTrend();
    if (this.trends[view] === undefined) {
      void this.loadTrend(view);
    }
  }

  get change(): number {
    return this.month?.changePercent ?? 0;
  }

  get hasPreviousMonth(): boolean {
    return (this.month?.previousTotal ?? 0) > 0 && this.month?.changePercent !== null;
  }

  get hasData(): boolean {
    return !!this.month && (this.month.total > 0 || this.month.trend.some((point) => point.total > 0));
  }

  /** Expenses in other currencies are not in these figures; say so instead of hiding it. */
  get otherCurrencies(): string[] {
    return this.month?.otherCurrencies ?? [];
  }

  money(amount: number): string {
    return `${this.currency} ${Math.round(amount).toLocaleString(appLocale())}`;
  }

  private async load(showSkeleton = true): Promise<void> {
    this.loading = showSkeleton;
    this.errorMessage = '';
    try {
      const [month, day] = await Promise.all([
        this.analyticsService.getExpenseAnalytics('month'),
        this.analyticsService.getExpenseAnalytics('day').catch(() => null),
        this.categoriesService.load().catch(() => null),
      ]);
      this.month = month;
      this.currency = month.currency || this.currency;
      this.trends = { monthly: month, daily: day };
      this.buildCategoryBreakdown();
      this.buildTrend();
      if (this.trendView === 'weekly') {
        void this.loadTrend('weekly');
      }
      void this.loadPaymentMethods();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load your analytics.';
    } finally {
      this.loading = false;
    }
  }

  private async loadTrend(view: TrendView): Promise<void> {
    this.trends[view] = await this.analyticsService.getExpenseAnalytics(TREND_PERIOD[view]).catch(() => null);
    if (this.trendView === view) {
      this.buildTrend();
    }
  }

  private buildCategoryBreakdown(): void {
    this.categoryShares = (this.month?.categories ?? []).map((item) => {
      const info = categoryInfo(item.category);
      return { category: item.category, total: item.total, share: item.percent, icon: info.icon, color: info.color };
    });

    this.doughnutData = {
      labels: this.categoryShares.map((item) => this.i18n.t(item.category)),
      datasets: [
        {
          data: this.categoryShares.map((item) => item.total),
          backgroundColor: this.categoryShares.map((item) => item.color),
          borderWidth: 0,
          spacing: this.categoryShares.length > 1 ? 3 : 0,
          borderRadius: this.categoryShares.length > 1 ? 6 : 0,
          hoverOffset: 6,
        },
      ],
    };
  }

  /**
   * Payment methods are not in the analytics endpoint, so this month's expenses are read page by page
   * (the list caps pages at 50). The section is simply left out if that fails.
   */
  private async loadPaymentMethods(): Promise<void> {
    try {
      const now = new Date();
      const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      const expenses: Expense[] = [];
      let page = 1;
      let totalPages = 1;
      do {
        const list = await this.expensesService.getExpenses({ dateFrom: from, page, limit: PAGE_SIZE });
        expenses.push(...list.data);
        totalPages = list.meta?.totalPages ?? 1;
        page += 1;
      } while (page <= totalPages && page <= MAX_PAGES);
      this.buildPaymentMethods(expenses);
    } catch {
      this.methodShares = [];
    }
  }

  private buildPaymentMethods(expenses: Expense[]): void {
    const now = new Date();
    const monthly = expenses.filter((item) => {
      const date = new Date(item.date);
      return (
        (!item.currency || item.currency === this.currency) &&
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth()
      );
    });
    const total = monthly.reduce((sum, item) => sum + Number(item.amount), 0);
    const rows = PAYMENT_METHODS.map((method) => {
      const methodTotal = monthly.filter((item) => item.paymentMethod === method.id).reduce((sum, item) => sum + Number(item.amount), 0);
      return { label: method.shortLabel, total: methodTotal, share: total ? Math.round((methodTotal / total) * 100) : 0, tone: method.tone };
    });
    const unknown = monthly.filter((item) => !item.paymentMethod).reduce((sum, item) => sum + Number(item.amount), 0);
    if (unknown > 0) {
      rows.push({ label: tr('Not set'), total: unknown, share: total ? Math.round((unknown / total) * 100) : 0, tone: '' });
    }
    this.methodShares = rows.filter((row) => row.total > 0).sort((a, b) => b.total - a.total);
  }

  private buildTrend(): void {
    const trend = this.trends[this.trendView]?.trend ?? [];
    const labelFormat: Intl.DateTimeFormatOptions =
      this.trendView === 'monthly' ? { month: 'short' } : { day: 'numeric', month: 'short' };
    const buckets = trend.map((point) => {
      const [year, month, day] = point.key.split('-').map(Number);
      return { label: new Intl.DateTimeFormat(appLocale(), labelFormat).format(new Date(year, month - 1, day || 1)) };
    });
    const totals = trend.map((point) => point.total);

    const primary = this.cssVar('--ion-color-primary', '#52B788');
    this.barData = {
      labels: buckets.map((bucket) => bucket.label),
      datasets: [
        {
          data: totals,
          backgroundColor: totals.map((_, index) => (index === totals.length - 1 ? primary : `${primary}80`)),
          borderRadius: 8,
          maxBarThickness: 28,
          label: this.i18n.t('Spent'),
        },
      ],
    };
  }

  private buildBarOptions(): ChartConfiguration<'bar'>['options'] {
    const text = this.cssVar('--app-text-caption', '#666666');
    const grid = 'rgba(128, 128, 128, 0.15)';
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (item) => ` ${this.money(Number(item.raw))}` } },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: text, maxRotation: 0, autoSkip: true, maxTicksLimit: 7, font: { size: 11 } } },
        y: {
          beginAtZero: true,
          grid: { color: grid },
          border: { display: false },
          ticks: {
            color: text,
            font: { size: 11 },
            maxTicksLimit: 5,
            callback: (value) => this.compact(Number(value)),
          },
        },
      },
    };
  }

  private compact(value: number): string {
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
    return String(value);
  }

  private cssVar(name: string, fallback: string): string {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }

  readonly categoryInfo = categoryInfo;
}
