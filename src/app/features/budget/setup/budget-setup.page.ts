import { CommonModule, Location } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';

import { Budget, BudgetService, BudgetSettingsPayload, CategoryBudgets } from '../../../core/services/budget.service';
import { ExpenseCategory } from '../../../core/services/expenses.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { I18nService } from '../../../core/i18n/i18n.service';

@Component({
  selector: 'app-budget-setup',
  standalone: true,
  imports: [
    TranslatePipe,
    CommonModule,
    FormsModule,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
  templateUrl: './budget-setup.page.html',
  styleUrls: ['./budget-setup.page.scss'],
})
export class BudgetSetupPage implements OnInit {
  private readonly location = inject(Location);
  private readonly budgetService = inject(BudgetService);
  private readonly toastController = inject(ToastController);
  private readonly i18n = inject(I18nService);

  private readonly commonCurrencies = ['XAF', 'USD', 'EUR', 'GBP', 'NGN', 'KES', 'GHS', 'ZAR'];
  readonly categories: ExpenseCategory[] = ['Food', 'Transport', 'Bills', 'Health', 'Entertainment', 'Shopping', 'Other'];

  isLoading = false;
  isSaving = false;
  isCurrencyOpen = false;
  errorMessage = '';

  totalBudget: string | number = '';
  currency = this.budgetService.viewedCurrency || localStorage.getItem('currency') || 'XAF';
  carryOverEnabled = false;
  categoryAmounts: Record<string, string | number> = {};

  /** The usual currencies, plus the one being edited if it is not among them. */
  get currencies(): string[] {
    return this.commonCurrencies.includes(this.currency) ? this.commonCurrencies : [this.currency, ...this.commonCurrencies];
  }

  async ngOnInit(): Promise<void> {
    await this.loadBudget();
  }

  toggleCurrency(): void {
    this.isCurrencyOpen = !this.isCurrencyOpen;
  }

  /** Every currency has its own budget, so choosing another one loads that currency's budget. */
  async selectCurrency(currency: string): Promise<void> {
    this.isCurrencyOpen = false;
    if (currency === this.currency) return;

    this.currency = currency;
    await this.loadBudget(currency);
  }

  async save(): Promise<void> {
    if (this.isSaving) return;

    const payload = this.buildPayload();
    if (!payload) return;

    this.isSaving = true;
    this.errorMessage = '';

    try {
      await this.budgetService.saveBudget(payload);
      this.budgetService.viewedCurrency = payload.currency ?? null;
      await this.showToast(this.i18n.t('Budget saved.'));
      this.location.back();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not save your budget. Please try again.';
    } finally {
      this.isSaving = false;
    }
  }

  cancel(): void {
    this.location.back();
  }

  private async loadBudget(currency = this.budgetService.viewedCurrency ?? undefined): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      const budget = await this.budgetService.getBudget(currency);
      this.applyBudget(budget);
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load your budget.';
    } finally {
      this.isLoading = false;
    }
  }

  private applyBudget(budget: Budget): void {
    this.totalBudget = Number(budget.totalBudget) ? String(Number(budget.totalBudget)) : '';
    this.currency = budget.currency;
    this.carryOverEnabled = budget.carryOverEnabled;

    this.categoryAmounts = {};
    this.categories.forEach((category) => {
      const amount = budget.categoryBudgets[category];
      this.categoryAmounts[category] = amount && Number(amount) ? String(Number(amount)) : '';
    });
  }

  private buildPayload(): BudgetSettingsPayload | null {
    const totalBudget = this.normalizeAmount(this.totalBudget);
    const currency = this.currency.trim().toUpperCase();

    if (totalBudget === null) {
      this.errorMessage = 'Please enter a valid monthly budget (0 or more).';
      return null;
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
      this.errorMessage = 'Please choose a valid currency.';
      return null;
    }

    const categoryBudgets: CategoryBudgets = {};

    for (const category of this.categories) {
      const rawAmount = this.categoryAmounts[category];
      if (rawAmount === undefined || rawAmount === '') {
        categoryBudgets[category] = '0.00';
        continue;
      }

      const normalized = this.normalizeAmount(rawAmount);
      if (normalized === null) {
        this.errorMessage = this.i18n.t('Please enter a valid budget for {0} (0 or more).', [this.i18n.t(category)]);
        return null;
      }

      categoryBudgets[category] = normalized;
    }

    return { totalBudget, currency, categoryBudgets, carryOverEnabled: this.carryOverEnabled };
  }

  private normalizeAmount(value: string | number): string | null {
    const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
    if (text === '') return '0.00';
    return /^\d+(\.\d{1,2})?$/.test(text) && Number(text) >= 0 ? Number(text).toFixed(2) : null;
  }

  private async showToast(message: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 1800,
      position: 'bottom',
      color: 'success',
    });
    await toast.present();
  }
}
