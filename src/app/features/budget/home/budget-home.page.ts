import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  alertCircleOutline,
  bagHandleOutline,
  carOutline,
  createOutline,
  documentTextOutline,
  ellipsisHorizontalOutline,
  fastFoodOutline,
  filmOutline,
  heartOutline,
  pieChartOutline,
  receiptOutline,
  sparklesOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';

import { BudgetEvaluation, BudgetService, CarryOverOffer } from '../../../core/services/budget.service';
import { ExpensesService } from '../../../core/services/expenses.service';
import { SavingsService } from '../../../core/services/savings.service';
import { categoryBackground, categoryColor, categoryIcon } from '../../../shared/category-meta';
import { CurrencySwitchComponent } from '../../../shared/components/currency-switch/currency-switch.component';
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';
import { CarryOverCardComponent } from '../carry-over-card/carry-over-card.component';
import { appLocale } from '../../../core/i18n/locale';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { I18nService } from '../../../core/i18n/i18n.service';

@Component({
  selector: 'app-budget-home',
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
    DashboardTabsComponent,
    CurrencySwitchComponent,
    CarryOverCardComponent,
  ],
  templateUrl: './budget-home.page.html',
  styleUrls: ['./budget-home.page.scss'],
})
export class BudgetHomePage implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly budgetService = inject(BudgetService);
  private readonly expensesService = inject(ExpensesService);
  private readonly savingsService = inject(SavingsService);
  private readonly toastController = inject(ToastController);
  private readonly i18n = inject(I18nService);

  evaluation: BudgetEvaluation | null = null;
  carryOver: CarryOverOffer | null = null;
  currencies: string[] = [];
  currency = '';
  isMovingCarryOver = false;
  carryOverError = '';
  isLoading = true;
  errorMessage = '';

  private budgetRefreshSubscription?: Subscription;
  private expenseRefreshSubscription?: Subscription;

  constructor() {
    addIcons({
      addOutline,
      alertCircleOutline,
      bagHandleOutline,
      carOutline,
      createOutline,
      documentTextOutline,
      ellipsisHorizontalOutline,
      fastFoodOutline,
      filmOutline,
      heartOutline,
      pieChartOutline,
      receiptOutline,
      sparklesOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.budgetRefreshSubscription = this.budgetService.refresh$.subscribe(() => {
      if (!this.isLoading) {
        void this.loadEvaluation(false);
      }
    });
    this.expenseRefreshSubscription = this.expensesService.refresh$.subscribe(() => {
      if (!this.isLoading) {
        void this.loadEvaluation(false);
      }
    });
    await this.loadEvaluation();
  }

  ngOnDestroy(): void {
    this.budgetRefreshSubscription?.unsubscribe();
    this.expenseRefreshSubscription?.unsubscribe();
  }

  async ionViewWillEnter(): Promise<void> {
    await this.loadEvaluation(false);
  }

  get hasBudget(): boolean {
    return !!this.evaluation && (this.evaluation.totalBudget > 0 || this.evaluation.categories.length > 0);
  }

  get ringGradient(): string {
    if (!this.evaluation) return 'none';
    const percent = Math.max(0, Math.min(this.evaluation.percentUsed, 100));
    return `conic-gradient(${this.statusColor(this.evaluation.status)} ${percent}%, var(--app-glass-border) ${percent}%)`;
  }

  editBudget(): void {
    this.budgetService.viewedCurrency = this.currency || null;
    void this.router.navigateByUrl('/budget/setup');
  }

  openReports(): void {
    this.budgetService.viewedCurrency = this.currency || null;
    void this.router.navigateByUrl('/budget/reports');
  }

  async selectCurrency(currency: string): Promise<void> {
    if (currency === this.currency) return;

    this.currency = currency;
    this.budgetService.viewedCurrency = currency;
    await this.loadEvaluation();
  }

  async moveCarryOver(): Promise<void> {
    if (!this.carryOver || this.isMovingCarryOver) return;

    this.isMovingCarryOver = true;
    this.carryOverError = '';

    try {
      const moved = await this.budgetService.moveCarryOverToSavings(this.carryOver.currency);
      this.carryOver = null;
      this.savingsService.requestRefresh();
      await this.showToast(
        this.i18n.t('{0} {1} added to your savings.', [moved.currency, Number(moved.amount).toLocaleString(appLocale())]),
      );
    } catch (error) {
      this.carryOverError = error instanceof Error ? error.message : 'We could not move your unused budget.';
    } finally {
      this.isMovingCarryOver = false;
    }
  }

  async dismissCarryOver(): Promise<void> {
    if (!this.carryOver || this.isMovingCarryOver) return;

    this.isMovingCarryOver = true;
    this.carryOverError = '';

    try {
      await this.budgetService.dismissCarryOver(this.carryOver.currency);
      this.carryOver = null;
    } catch (error) {
      this.carryOverError = error instanceof Error ? error.message : 'We could not dismiss this.';
    } finally {
      this.isMovingCarryOver = false;
    }
  }

  statusLabel(status: string): string {
    if (status === 'over') return 'Over Budget';
    if (status === 'warning') return 'Warning';
    return 'On Track';
  }

  statusColor(status: string): string {
    if (status === 'over') return 'var(--ion-color-danger)';
    if (status === 'warning') return 'var(--ion-color-warning)';
    return 'var(--ion-color-primary)';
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

  formatMoney(amount: number): string {
    const currency = this.evaluation?.currency || 'XAF';
    return `${currency} ${Number(amount || 0).toLocaleString(appLocale())}`;
  }

  async loadEvaluation(showLoading = true): Promise<void> {
    this.isLoading = showLoading;
    this.errorMessage = '';

    try {
      await this.pickCurrency();
      const [evaluation, carryOver] = await Promise.all([
        this.budgetService.getEvaluation(this.currency || undefined),
        // The offer is a bonus: if it cannot be loaded the budget itself should still show.
        this.budgetService.getCarryOver(this.currency || undefined).catch(() => null),
      ]);

      this.evaluation = evaluation;
      this.carryOver = carryOver?.available ? carryOver : null;
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load your budget.';
    } finally {
      this.isLoading = false;
    }
  }

  /** Keeps the currency being viewed, or falls back to the one Set Budget / Reports last used, then to the preferred one. */
  private async pickCurrency(): Promise<void> {
    const { currencies, preferredCurrency } = await this.budgetService.getCurrencies();
    const wanted = this.currency || this.budgetService.viewedCurrency || '';

    this.currencies = currencies;
    this.currency = currencies.includes(wanted) ? wanted : preferredCurrency;
    this.budgetService.viewedCurrency = this.currency;
  }

  private async showToast(message: string): Promise<void> {
    const toast = await this.toastController.create({ message, duration: 2200, position: 'bottom', color: 'success' });
    await toast.present();
  }
}
