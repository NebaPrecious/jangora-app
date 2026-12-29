import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSkeletonText,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  bagHandleOutline,
  carOutline,
  ellipsisHorizontalCircleOutline,
  filmOutline,
  flashOutline,
  medkitOutline,
  restaurantOutline,
  sparklesOutline,
} from 'ionicons/icons';

import { I18nService } from '../../../core/i18n/i18n.service';
import { appLocale } from '../../../core/i18n/locale';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { CategoryInfo, EXPENSE_CATEGORIES } from '../../../core/models/categories';
import { CategoriesService } from '../../../core/services/categories.service';
import { BudgetService } from '../../../core/services/budget.service';
import { DefaultExpenseCategory, ExpenseCategory } from '../../../core/services/expenses.service';
import { FeedbackService } from '../../../core/services/feedback.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';

/** Typical split used by "Suggest a split" (adds up to 100%). */
const SUGGESTED_SPLIT: Record<DefaultExpenseCategory, number> = {
  'Food & Drinks': 25,
  Shopping: 8,
  Housing: 25,
  Vehicle: 5,
  Transportation: 8,
  'Life & Entertainment': 5,
  Communication: 5,
  Investments: 5,
  'Financial expenses': 4,
  Health: 7,
  Other: 3,
};

/** Set the overall monthly budget and per-category budgets (doc 2.5.1). */
@Component({
  selector: 'app-budget-setup',
  standalone: true,
  templateUrl: './budget-setup.page.html',
  styleUrls: ['./budget-setup.page.scss'],
  imports: [
    CommonModule,
    FormsModule,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSkeletonText,
    IonSpinner,
    IonTitle,
    IonToggle,
    IonToolbar,
    TranslatePipe,
  ],
})
export class BudgetSetupPage implements OnInit {
  private readonly router = inject(Router);
  private readonly budgetService = inject(BudgetService);
  private readonly feedbackService = inject(FeedbackService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly i18n = inject(I18nService);

  categories: CategoryInfo[] = EXPENSE_CATEGORIES;
  currency = 'XAF';
  total: number | null = null;
  categoryAmounts: Partial<Record<ExpenseCategory, number | null>> = {};
  carryOverToSavings = true;
  isEditing = false;
  loading = true;
  saving = false;
  errorMessage = '';

  constructor() {
    addIcons({
      bagHandleOutline,
      carOutline,
      ellipsisHorizontalCircleOutline,
      filmOutline,
      flashOutline,
      medkitOutline,
      restaurantOutline,
      sparklesOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.categories = await this.categoriesService.load();
    const preferred = this.userPreferencesService.getPreferences()?.preferredCurrency || localStorage.getItem('currency') || 'XAF';
    // Edit the currency open on the budget screen (the preferred one by default).
    this.currency = this.budgetService.viewedCurrency || preferred;
    try {
      const budget = await this.budgetService.getCurrentBudget(this.budgetService.viewedCurrency ?? undefined);
      if (budget) {
        this.isEditing = true;
        this.currency = budget.currency || this.currency;
        this.total = Number(budget.totalBudget);
        this.carryOverToSavings = budget.carryOverToSavings;
        this.categories.forEach((item) => {
          const value = budget.categoryBudgets[item.id];
          this.categoryAmounts[item.id] = value ? Number(value) : null;
        });
      }
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load your budget.';
    } finally {
      this.loading = false;
    }
  }

  get monthLabel(): string {
    return new Intl.DateTimeFormat(appLocale(), { month: 'long', year: 'numeric' }).format(new Date());
  }

  get allocated(): number {
    return this.categories.reduce((sum, item) => sum + Number(this.categoryAmounts[item.id] || 0), 0);
  }

  get unallocated(): number {
    return Number(this.total || 0) - this.allocated;
  }

  get allocatedPercent(): number {
    return this.total ? Math.min(100, Math.round((this.allocated / this.total) * 100)) : 0;
  }

  money(amount: number): string {
    return `${this.currency} ${Math.round(amount).toLocaleString(appLocale())}`;
  }

  suggestSplit(): void {
    if (!this.total || this.total <= 0) {
      this.errorMessage = 'Enter your monthly budget first.';
      return;
    }
    this.errorMessage = '';
    const total = this.total;
    this.categories.forEach((item) => {
      // Round to the nearest 500 so the numbers feel natural.
      this.categoryAmounts[item.id] = Math.round((total * (SUGGESTED_SPLIT[item.id as DefaultExpenseCategory] ?? 0)) / 100 / 500) * 500;
    });
    void this.feedbackService.tap();
  }

  async save(): Promise<void> {
    this.errorMessage = '';
    if (!this.total || this.total <= 0) {
      this.errorMessage = 'Enter a monthly budget greater than zero.';
      return;
    }
    if (this.categories.some((item) => Number(this.categoryAmounts[item.id] || 0) < 0)) {
      this.errorMessage = 'Category budgets cannot be negative.';
      return;
    }
    if (this.allocated > this.total) {
      this.errorMessage = this.i18n.t('Your category budgets add up to {amount}, which is more than your monthly budget.', { amount: this.money(this.allocated) });
      return;
    }

    const categoryBudgets: Partial<Record<ExpenseCategory, string>> = {};
    this.categories.forEach((item) => {
      const value = Number(this.categoryAmounts[item.id] || 0);
      if (value > 0) {
        categoryBudgets[item.id] = value.toFixed(2);
      }
    });

    this.saving = true;
    try {
      await this.budgetService.saveCurrentBudget({
        totalBudget: this.total.toFixed(2),
        currency: this.currency,
        categoryBudgets,
        carryOverToSavings: this.carryOverToSavings,
      });
      await this.feedbackService.success(this.i18n.t(this.isEditing ? tr('Budget updated') : tr('Budget saved')));
      await this.router.navigateByUrl('/budget', { replaceUrl: true });
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not save your budget.';
    } finally {
      this.saving = false;
    }
  }
}
