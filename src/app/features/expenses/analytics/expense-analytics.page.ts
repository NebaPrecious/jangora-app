import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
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

import { categoryInfo } from '../../../core/models/categories';
import { CategoriesService } from '../../../core/services/categories.service';
import { PAYMENT_METHODS } from '../../../core/models/payment-method';
import { Expense, ExpenseSummary, ExpensesService } from '../../../core/services/expenses.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';

type TrendView = 'daily' | 'weekly' | 'monthly';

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
  ],
  providers: [provideCharts(withDefaultRegisterables())],
})
export class ExpenseAnalyticsPage implements OnInit {
  private readonly expensesService = inject(ExpensesService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly categoriesService = inject(CategoriesService);

  loading = true;
  errorMessage = '';
  currency = 'XAF';
  trendView: TrendView = 'daily';
  summary: ExpenseSummary | null = null;
  expenses: Expense[] = [];
  categoryShares: CategoryShare[] = [];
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
    await this.load();
  }

  async refresh(event?: CustomEvent): Promise<void> {
    await this.load(false);
    (event?.target as HTMLIonRefresherElement | undefined)?.complete();
  }

  setTrendView(view: TrendView): void {
    this.trendView = view;
    this.buildTrend();
  }

  get change(): number {
    return this.summary?.monthOverMonthChange ?? 0;
  }

  get hasPreviousMonth(): boolean {
    return (this.summary?.previousMonthTotal ?? 0) > 0;
  }

  get hasData(): boolean {
    return this.expenses.length > 0;
  }

  money(amount: number): string {
    return `${this.currency} ${Math.round(amount).toLocaleString()}`;
  }

  private async load(showSkeleton = true): Promise<void> {
    this.loading = showSkeleton;
    this.errorMessage = '';
    try {
      const from = new Date();
      from.setMonth(from.getMonth() - 5, 1);
      from.setHours(0, 0, 0, 0);
      await this.categoriesService.load();
      const [summary, list] = await Promise.all([
        this.expensesService.getExpenseSummary(),
        this.expensesService.getExpenses({ dateFrom: this.dayKey(from), page: 1, limit: 500 }),
      ]);
      this.summary = summary;
      this.expenses = list.data;
      if (this.expenses[0]?.currency) {
        this.currency = this.expenses[0].currency;
      }
      this.buildCategoryBreakdown();
      this.buildPaymentMethods();
      this.buildTrend();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load your analytics.';
    } finally {
      this.loading = false;
    }
  }

  private thisMonthExpenses(): Expense[] {
    const now = new Date();
    return this.expenses.filter((item) => {
      const date = new Date(item.date);
      return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    });
  }

  private buildCategoryBreakdown(): void {
    const monthly = this.thisMonthExpenses();
    const total = monthly.reduce((sum, item) => sum + Number(item.amount), 0);
    // Built-in and custom categories, plus any older names not in the list.
    const known = this.categoriesService.all;
    const extra = [...new Set(monthly.map((item) => item.category))].filter((name) => !known.some((info) => info.id === name));
    this.categoryShares = [...known, ...extra.map((name) => categoryInfo(name))].map((info) => {
      const categoryTotal = monthly.filter((item) => item.category === info.id).reduce((sum, item) => sum + Number(item.amount), 0);
      return { category: info.id, total: categoryTotal, share: total ? Math.round((categoryTotal / total) * 100) : 0, icon: info.icon, color: info.color };
    })
      .filter((item) => item.total > 0)
      .sort((a, b) => b.total - a.total);

    this.doughnutData = {
      labels: this.categoryShares.map((item) => item.category),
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

  private buildPaymentMethods(): void {
    const monthly = this.thisMonthExpenses();
    const total = monthly.reduce((sum, item) => sum + Number(item.amount), 0);
    const rows = PAYMENT_METHODS.map((method) => {
      const methodTotal = monthly.filter((item) => item.paymentMethod === method.id).reduce((sum, item) => sum + Number(item.amount), 0);
      return { label: method.shortLabel, total: methodTotal, share: total ? Math.round((methodTotal / total) * 100) : 0, tone: method.tone };
    });
    const unknown = monthly.filter((item) => !item.paymentMethod).reduce((sum, item) => sum + Number(item.amount), 0);
    if (unknown > 0) {
      rows.push({ label: 'Not set', total: unknown, share: total ? Math.round((unknown / total) * 100) : 0, tone: '' });
    }
    this.methodShares = rows.filter((row) => row.total > 0).sort((a, b) => b.total - a.total);
  }

  private buildTrend(): void {
    const buckets: Array<{ label: string; start: Date; end: Date }> = [];
    const now = new Date();

    if (this.trendView === 'daily') {
      for (let i = 13; i >= 0; i--) {
        const start = new Date(now);
        start.setDate(now.getDate() - i);
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setHours(23, 59, 59, 999);
        buckets.push({ label: new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(start), start, end });
      }
    } else if (this.trendView === 'weekly') {
      const monday = new Date(now);
      monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      monday.setHours(0, 0, 0, 0);
      for (let i = 7; i >= 0; i--) {
        const start = new Date(monday);
        start.setDate(monday.getDate() - i * 7);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        end.setHours(23, 59, 59, 999);
        buckets.push({ label: new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(start), start, end });
      }
    } else {
      for (let i = 5; i >= 0; i--) {
        const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
        buckets.push({ label: new Intl.DateTimeFormat(undefined, { month: 'short' }).format(start), start, end });
      }
    }

    const totals = buckets.map((bucket) =>
      this.expenses
        .filter((item) => {
          const time = new Date(item.date).getTime();
          return time >= bucket.start.getTime() && time <= bucket.end.getTime();
        })
        .reduce((sum, item) => sum + Number(item.amount), 0),
    );

    const primary = this.cssVar('--ion-color-primary', '#52B788');
    this.barData = {
      labels: buckets.map((bucket) => bucket.label),
      datasets: [
        {
          data: totals,
          backgroundColor: totals.map((_, index) => (index === totals.length - 1 ? primary : `${primary}80`)),
          borderRadius: 8,
          maxBarThickness: 28,
          label: 'Spent',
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

  private dayKey(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  readonly categoryInfo = categoryInfo;
}
