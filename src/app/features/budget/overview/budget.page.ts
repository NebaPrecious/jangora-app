import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonRefresher, IonRefresherContent, IonSkeletonText } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  bagHandleOutline,
  bulbOutline,
  carOutline,
  createOutline,
  ellipsisHorizontalCircleOutline,
  filmOutline,
  flashOutline,
  medkitOutline,
  pieChartOutline,
  refreshOutline,
  restaurantOutline,
  timeOutline,
  walletOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';

import { I18nService } from '../../../core/i18n/i18n.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { appLocale } from '../../../core/i18n/locale';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { categoryInfo } from '../../../core/models/categories';
import {
  BudgetEvaluation,
  BudgetPeriod,
  BudgetReport,
  BudgetService,
  CarryOverOffer,
  budgetStatusLabel,
  localPeriodRange,
} from '../../../core/services/budget.service';
import { ExpensesService } from '../../../core/services/expenses.service';
import { CategoriesService } from '../../../core/services/categories.service';
import { FeedbackService } from '../../../core/services/feedback.service';
import { SavingsService } from '../../../core/services/savings.service';

/** How many past months / weeks the history list offers. */
const HISTORY_LIMIT = 6;
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';
import { BudgetRingComponent } from '../../../shared/ui/budget-ring/budget-ring.component';

/** Budget tab: Budget Evaluation mode (doc 2.5.2) - actual vs budget per category. */
@Component({
  selector: 'app-budget',
  standalone: true,
  templateUrl: './budget.page.html',
  styleUrls: ['./budget.page.scss'],
  imports: [
    CommonModule,
    IonButton,
    IonContent,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonSkeletonText,
    BudgetRingComponent,
    DashboardTabsComponent,
    TranslatePipe,
  ],
})
export class BudgetPage implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly budgetService = inject(BudgetService);
  private readonly expensesService = inject(ExpensesService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly feedbackService = inject(FeedbackService);
  private readonly savingsService = inject(SavingsService);
  private readonly i18n = inject(I18nService);
  private readonly languageService = inject(LanguageService);

  period: BudgetPeriod = 'month';
  /** Currencies the user budgets in; the switcher shows when there is more than one. */
  currencies: string[] = [];
  currency: string | null = null;
  carryOver: CarryOverOffer | null = null;
  carryOverBusy = false;
  /** Past months or weeks (keys from the reports endpoint), newest first. */
  history: string[] = [];
  selectedHistory: string | null = null;
  report: BudgetReport | null = null;
  reportLoading = false;
  reportError = '';
  evaluation: BudgetEvaluation | null = null;
  hasBudget = true;
  loading = true;
  errorMessage = '';
  evaluatedAt: Date | null = null;

  readonly statusLabel = budgetStatusLabel;
  readonly categoryInfo = categoryInfo;
  private subscriptions = new Subscription();

  constructor() {
    addIcons({
      alertCircleOutline,
      bagHandleOutline,
      bulbOutline,
      carOutline,
      createOutline,
      ellipsisHorizontalCircleOutline,
      filmOutline,
      flashOutline,
      medkitOutline,
      pieChartOutline,
      refreshOutline,
      restaurantOutline,
      timeOutline,
      walletOutline,
    });
  }

  ngOnInit(): void {
    void this.load();
    this.subscriptions.add(this.budgetService.refresh$.subscribe(() => !this.loading && void this.load(false)));
    this.subscriptions.add(this.expensesService.refresh$.subscribe(() => !this.loading && void this.load(false)));
    // The server writes the suggestions in the account's language: reload once a new language is saved to the account.
    this.subscriptions.add(this.languageService.accountLanguage$.subscribe(() => void this.load(false)));
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  ionViewWillEnter(): void {
    if (!this.loading) {
      void this.load(false);
    }
  }

  setPeriod(period: BudgetPeriod): void {
    if (this.period !== period) {
      this.period = period;
      void this.load();
    }
  }

  setCurrency(currency: string): void {
    if (this.currency !== currency) {
      this.currency = currency;
      this.budgetService.viewedCurrency = currency;
      void this.load();
    }
  }

  async moveCarryOver(): Promise<void> {
    if (!this.carryOver || this.carryOverBusy) return;
    this.carryOverBusy = true;
    try {
      const moved = await this.budgetService.moveCarryOverToSavings(this.carryOver.currency);
      this.carryOver = null;
      this.savingsService.requestRefresh();
      await this.feedbackService.success(this.i18n.t('{amount} moved to your savings', { amount: this.money(moved.amount, moved.currency) }));
    } catch (error) {
      await this.feedbackService.error(this.i18n.t(error instanceof Error ? error.message : 'We could not move your unused budget.'));
    } finally {
      this.carryOverBusy = false;
    }
  }

  async dismissCarryOver(): Promise<void> {
    if (!this.carryOver || this.carryOverBusy) return;
    const offer = this.carryOver;
    this.carryOver = null;
    try {
      await this.budgetService.dismissCarryOver(offer.currency);
    } catch {
      // Nothing was moved; the offer simply shows again next time.
    }
  }

  async openReport(key: string): Promise<void> {
    if (this.selectedHistory === key) {
      this.selectedHistory = null;
      this.report = null;
      return;
    }
    this.selectedHistory = key;
    this.report = null;
    this.reportError = '';
    this.reportLoading = true;
    try {
      const report = await this.budgetService.getReport(this.period, key, this.currency ?? undefined);
      if (this.selectedHistory === key) this.report = report;
    } catch (error) {
      if (this.selectedHistory === key) {
        this.reportError = error instanceof Error ? error.message : 'We could not load this report.';
      }
    } finally {
      this.reportLoading = false;
    }
  }

  historyLabel(key: string): string {
    const [year, month, day] = key.split('-').map(Number);
    if (!day) {
      return new Intl.DateTimeFormat(appLocale(), { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
    }
    return this.i18n.t('Week of {date}', {
      date: new Intl.DateTimeFormat(appLocale(), { day: 'numeric', month: 'short' }).format(new Date(year, month - 1, day)),
    });
  }

  get carryOverMonth(): string {
    if (!this.carryOver) return '';
    return new Intl.DateTimeFormat(appLocale(), { month: 'long' }).format(new Date(this.carryOver.year, this.carryOver.month - 1, 1));
  }

  get evaluatedTime(): string {
    return this.evaluatedAt ? new Intl.DateTimeFormat(appLocale(), { hour: 'numeric', minute: '2-digit' }).format(this.evaluatedAt) : '';
  }

  async refresh(event?: CustomEvent): Promise<void> {
    await this.load(false);
    (event?.target as HTMLIonRefresherElement | undefined)?.complete();
  }

  editBudget(): void {
    void this.router.navigateByUrl('/budget/setup');
  }

  money(amount: number, currency?: string): string {
    return `${currency ?? this.evaluation?.currency ?? this.currency ?? 'XAF'} ${Math.round(amount).toLocaleString(appLocale())}`;
  }

  barWidth(percent: number): number {
    return Math.max(2, Math.min(percent, 100));
  }

  private async load(showSkeleton = true): Promise<void> {
    this.loading = showSkeleton || !this.evaluation;
    this.errorMessage = '';
    this.currency = this.budgetService.viewedCurrency;
    const currency = this.currency ?? undefined;
    // Extras (switcher, unused-budget offer, history) never block the main evaluation.
    void this.loadExtras(currency);
    try {
      const [evaluation] = await Promise.all([this.budgetService.getEvaluation(this.period, currency), this.categoriesService.load()]);
      this.evaluation = evaluation;
      this.hasBudget = !!this.evaluation;
      this.evaluatedAt = new Date();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not evaluate your budget.';
    } finally {
      this.loading = false;
    }
  }

  private async loadExtras(currency: string | undefined): Promise<void> {
    const period = this.period;
    const [currencies, carryOver, report] = await Promise.all([
      this.budgetService.getCurrencies().catch(() => null),
      this.budgetService.getCarryOver(currency).catch(() => null),
      this.budgetService.getReport(period, undefined, currency).catch(() => null),
    ]);
    if (period !== this.period || currency !== (this.currency ?? undefined)) {
      return; // The user switched while this was loading.
    }

    this.currencies = currencies?.currencies ?? [];
    if (!this.currency && currencies?.preferredCurrency) {
      this.currency = currencies.preferredCurrency;
    }
    this.carryOver = carryOver?.available && carryOver.amount > 0 ? carryOver : null;

    const range = localPeriodRange(period);
    const current = `${range.start.getFullYear()}-${String(range.start.getMonth() + 1).padStart(2, '0')}`;
    const currentKey = period === 'month' ? current : `${current}-${String(range.start.getDate()).padStart(2, '0')}`;
    this.history = (report?.availablePeriods ?? []).filter((key) => key !== currentKey).slice(0, HISTORY_LIMIT);
    if (this.selectedHistory && !this.history.includes(this.selectedHistory)) {
      this.selectedHistory = null;
      this.report = null;
    }
  }
}
