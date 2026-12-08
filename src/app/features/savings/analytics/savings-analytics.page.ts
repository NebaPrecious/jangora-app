import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonSpinner, IonToolbar } from '@ionic/angular/standalone';
import {
  CategoryScale,
  ChartConfiguration,
  Filler,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';
import { BaseChartDirective, provideCharts } from 'ng2-charts';
import { addIcons } from 'ionicons';
import { analyticsOutline, trophyOutline, walletOutline } from 'ionicons/icons';
import { Subscription } from 'rxjs';

import { AnalyticsService, SavingsAnalytics } from '../../../core/services/analytics.service';
import { ThemeService } from '../../../core/services/theme.service';
import {
  baseCartesianOptions,
  formatCompact,
  formatMoney,
  parseDateKey,
  readChartPalette,
} from '../../../shared/charts/chart-theme';
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';
import { appLocale } from '../../../core/i18n/locale';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { I18nService } from '../../../core/i18n/i18n.service';

/** "Dec" for the month starting on this date key. */
export function monthLabel(key: string): string {
  return parseDateKey(key).toLocaleDateString(appLocale(), { month: 'short' });
}

@Component({
  selector: 'app-savings-analytics',
  standalone: true,
  imports: [
    TranslatePipe,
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
      registerables: [LineController, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Filler],
    }),
  ],
  templateUrl: './savings-analytics.page.html',
  styleUrls: ['./savings-analytics.page.scss'],
})
export class SavingsAnalyticsPage implements OnInit, OnDestroy {
  private readonly analyticsService = inject(AnalyticsService);
  private readonly themeService = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  private themeSubscription?: Subscription;

  analytics: SavingsAnalytics | null = null;
  isLoading = true;
  errorMessage = '';

  lineData: ChartConfiguration<'line'>['data'] = { labels: [], datasets: [] };
  lineOptions: ChartConfiguration<'line'>['options'] = {};

  constructor() {
    addIcons({ analyticsOutline, trophyOutline, walletOutline });
  }

  ngOnInit(): void {
    // Canvas colors are fixed when drawn, so redraw when light/dark changes.
    this.themeSubscription = this.themeService.isDark$.subscribe(() => this.buildChart());
  }

  ionViewWillEnter(): void {
    void this.load(!this.analytics);
  }

  ngOnDestroy(): void {
    this.themeSubscription?.unsubscribe();
  }

  get hasSavings(): boolean {
    const analytics = this.analytics;
    return !!analytics && (analytics.totalSaved > 0 || analytics.goals.total > 0 || analytics.series.some((point) => point.saved > 0));
  }

  get chartSummary(): string {
    const analytics = this.analytics;
    if (!analytics) return '';
    const points = analytics.series.map((point) => `${monthLabel(point.key)}: ${formatMoney(point.cumulative, analytics.currency)}`);
    return this.i18n.t('Line chart of total saved over the last 6 months. {0}.', [points.join('; ')]);
  }

  get goalSummary(): string {
    const goals = this.analytics?.goals;
    if (!goals?.total) return this.i18n.t('No goals yet');
    return goals.total === 1
      ? this.i18n.t('{0} of {1} goal completed', [goals.completed, goals.total])
      : this.i18n.t('{0} of {1} goals completed', [goals.completed, goals.total]);
  }

  async load(showSpinner = true): Promise<void> {
    this.isLoading = showSpinner;
    this.errorMessage = '';

    try {
      this.analytics = await this.analyticsService.getSavingsAnalytics();
      this.buildChart();
    } catch (error) {
      this.errorMessage = (error as Error).message;
    } finally {
      this.isLoading = false;
    }
  }

  private buildChart(): void {
    const analytics = this.analytics;
    if (!analytics) return;

    const palette = readChartPalette();
    const money = (value: number) => formatMoney(value, analytics.currency);

    this.lineData = {
      labels: analytics.series.map((point) => monthLabel(point.key)),
      datasets: [
        {
          data: analytics.series.map((point) => point.cumulative),
          borderColor: palette.primary,
          backgroundColor: `rgba(${palette.primaryRgb}, 0.18)`,
          pointBackgroundColor: palette.primary,
          pointBorderColor: palette.surface,
          pointRadius: 4,
          tension: 0.35,
          fill: true,
        },
      ],
    };

    const cartesian = baseCartesianOptions(palette) as ChartConfiguration<'line'>['options'];
    this.lineOptions = {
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
        tooltip: {
          callbacks: {
            label: (context) => ` ${this.i18n.t('Total saved')}: ${money(Number(context.raw))}`,
            afterLabel: (context) => ` ${this.i18n.t('Added this month')}: ${money(analytics.series[context.dataIndex]?.saved ?? 0)}`,
          },
        },
      },
    };
  }

  money(amount: number): string {
    return formatMoney(amount, this.analytics?.currency ?? 'XAF');
  }

  label(key: string): string {
    return monthLabel(key);
  }

  addSavings(): void {
    void this.router.navigateByUrl('/savings/add');
  }
}
