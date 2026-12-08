import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonSpinner, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  bagHandleOutline,
  carOutline,
  documentTextOutline,
  ellipsisHorizontalOutline,
  fastFoodOutline,
  filmOutline,
  heartOutline,
  receiptOutline,
} from 'ionicons/icons';

import { BudgetReport, BudgetReportPeriod, BudgetService } from '../../../core/services/budget.service';
import { categoryBackground, categoryColor, categoryIcon } from '../../../shared/category-meta';
import { formatMoney, parseDateKey } from '../../../shared/charts/chart-theme';
import { CurrencySwitchComponent } from '../../../shared/components/currency-switch/currency-switch.component';
import { appLocale } from '../../../core/i18n/locale';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { tr } from '../../../core/i18n/marker';

interface PeriodChoice {
  value: BudgetReportPeriod;
  label: string;
}

/** "November 2026" for a month key like "2026-11". */
export function monthLabel(key: string): string {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString(appLocale(), { month: 'long', year: 'numeric' });
}

/** "30 Nov – 6 Dec" for a week starting on the Monday `key` (YYYY-MM-DD). */
export function weekLabel(key: string): string {
  const start = parseDateKey(key);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  const format = (date: Date) => date.toLocaleDateString(appLocale(), { day: 'numeric', month: 'short' });
  return `${format(start)} – ${format(end)}`;
}

@Component({
  selector: 'app-budget-reports',
  standalone: true,
  imports: [
    TranslatePipe,
    CommonModule,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSpinner,
    IonToolbar,
    CurrencySwitchComponent,
  ],
  templateUrl: './budget-reports.page.html',
  styleUrls: ['./budget-reports.page.scss'],
})
export class BudgetReportsPage implements OnInit {
  private readonly budgetService = inject(BudgetService);
  private requestId = 0;

  readonly periods: PeriodChoice[] = [
    { value: 'month', label: 'Monthly' },
    { value: 'week', label: 'Weekly' },
  ];

  period: BudgetReportPeriod = 'month';
  /** The month (YYYY-MM) or week (Monday) being shown; undefined means the latest. */
  selected: Partial<Record<BudgetReportPeriod, string>> = {};
  currencies: string[] = [];
  currency = '';
  report: BudgetReport | null = null;
  isLoading = true;
  errorMessage = '';

  constructor() {
    addIcons({
      alertCircleOutline,
      bagHandleOutline,
      carOutline,
      documentTextOutline,
      ellipsisHorizontalOutline,
      fastFoodOutline,
      filmOutline,
      heartOutline,
      receiptOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  get rangeLabel(): string {
    return this.report ? this.periodLabel(this.period === 'month' ? this.report.from.slice(0, 7) : this.report.from) : '';
  }

  get selectedKey(): string {
    if (!this.report) return '';
    return this.period === 'month' ? this.report.from.slice(0, 7) : this.report.from;
  }

  get periodNoun(): string {
    return this.period === 'month' ? tr('month') : tr('week');
  }

  periodLabel(key: string): string {
    return this.period === 'month' ? monthLabel(key) : weekLabel(key);
  }

  async selectPeriod(period: BudgetReportPeriod): Promise<void> {
    if (period === this.period) return;

    this.period = period;
    await this.load();
  }

  async selectKey(key: string): Promise<void> {
    this.selected[this.period] = key;
    await this.load();
  }

  async selectCurrency(currency: string): Promise<void> {
    if (currency === this.currency) return;

    this.currency = currency;
    this.budgetService.viewedCurrency = currency;
    // A different currency may not have the same months to choose from.
    this.selected = {};
    await this.load();
  }

  async load(): Promise<void> {
    const requestId = ++this.requestId;
    this.isLoading = true;
    this.errorMessage = '';

    try {
      if (!this.currency) {
        await this.pickCurrency();
      }

      const report = await this.budgetService.getReport(this.period, this.selected[this.period], this.currency || undefined);

      // Ignore an answer that a newer tap has already replaced.
      if (requestId !== this.requestId) return;
      this.report = report;
    } catch (error) {
      if (requestId !== this.requestId) return;
      this.errorMessage = error instanceof Error ? error.message : 'We could not load this report.';
    } finally {
      if (requestId === this.requestId) this.isLoading = false;
    }
  }

  money(amount: number): string {
    return formatMoney(amount, this.report?.currency ?? this.currency);
  }

  statusLabel(status: string): string {
    if (status === 'over') return 'Over budget';
    if (status === 'warning') return 'Close to the limit';
    return 'On track';
  }

  categoryIcon(category: string): string {
    return categoryIcon(category);
  }

  categoryColor(category: string): string {
    return categoryColor(category);
  }

  categoryBackground(category: string): string {
    return categoryBackground(category);
  }

  private async pickCurrency(): Promise<void> {
    const { currencies, preferredCurrency } = await this.budgetService.getCurrencies();
    const wanted = this.budgetService.viewedCurrency ?? '';

    this.currencies = currencies;
    this.currency = currencies.includes(wanted) ? wanted : preferredCurrency;
  }
}
