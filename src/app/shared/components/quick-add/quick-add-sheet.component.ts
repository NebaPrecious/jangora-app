import { CommonModule } from '@angular/common';
import { Component, HostListener, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonSpinner, ModalController } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addCircleOutline,
  backspaceOutline,
  bagHandleOutline,
  briefcaseOutline,
  businessOutline,
  carOutline,
  cardOutline,
  cashOutline,
  checkmarkCircle,
  chevronForwardOutline,
  closeOutline,
  ellipsisHorizontalCircleOutline,
  ellipsisHorizontalOutline,
  filmOutline,
  flagOutline,
  flashOutline,
  giftOutline,
  laptopOutline,
  medkitOutline,
  phonePortraitOutline,
  restaurantOutline,
  storefrontOutline,
  walletOutline,
} from 'ionicons/icons';

import { I18nService } from '../../../core/i18n/i18n.service';
import { appLocale } from '../../../core/i18n/locale';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { CategoryInfo } from '../../../core/models/categories';
import { toLocalDateKey } from '../../../core/models/local-date';
import { CategoriesService } from '../../../core/services/categories.service';
import { openAddCategory } from '../add-category/add-category.component';
import { PAYMENT_METHODS, PaymentMethod } from '../../../core/models/payment-method';
import { ExpenseCategory, ExpensesService } from '../../../core/services/expenses.service';
import { INCOME_SOURCE_ICONS, INCOME_SOURCES, IncomeService, IncomeSource } from '../../../core/services/income.service';
import { SavingsGoal, SavingsService } from '../../../core/services/savings.service';

export type QuickAddMode = 'expense' | 'income' | 'savings';

export interface QuickAddResult {
  kind: QuickAddMode;
  amount: number;
  /** Set when a savings deposit just completed a goal. */
  completedGoal?: SavingsGoal;
  /** Name of a goal created from the sheet. */
  newGoal?: string;
}

/**
 * Bottom sheet for logging an expense, an income or a saving in about 3 taps:
 * type the amount, pick a category (or source, or goal), save.
 */
@Component({
  selector: 'app-quick-add-sheet',
  standalone: true,
  imports: [CommonModule, FormsModule, IonButton, IonContent, IonIcon, IonSpinner, TranslatePipe],
  templateUrl: './quick-add-sheet.component.html',
  styleUrls: ['./quick-add-sheet.component.scss'],
})
export class QuickAddSheetComponent implements OnInit {
  private readonly modalController = inject(ModalController);
  private readonly expensesService = inject(ExpensesService);
  private readonly savingsService = inject(SavingsService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly incomeService = inject(IncomeService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);

  @Input() mode: QuickAddMode = 'expense';
  @Input() currency = 'XAF';

  categories: CategoryInfo[] = [];
  readonly paymentMethods = PAYMENT_METHODS;
  readonly keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'back'];

  amountText = '';
  category: ExpenseCategory | null = null;
  readonly incomeSources = INCOME_SOURCES;
  readonly incomeSourceIcons = INCOME_SOURCE_ICONS;
  incomeSource: IncomeSource = 'Salary';
  goalId: string | null = null;
  /** "+ New goal": save towards a new reason typed right here. */
  creatingGoal = false;
  newGoalName = '';
  newGoalTarget: number | null = null;
  paymentMethod: PaymentMethod = 'cash';
  note = '';
  goals: SavingsGoal[] = [];
  goalsLoading = false;
  saving = false;
  errorMessage = '';

  constructor() {
    addIcons({
      addCircleOutline,
      backspaceOutline,
      bagHandleOutline,
      briefcaseOutline,
      businessOutline,
      carOutline,
      cardOutline,
      cashOutline,
      checkmarkCircle,
      chevronForwardOutline,
      closeOutline,
      ellipsisHorizontalCircleOutline,
      ellipsisHorizontalOutline,
      filmOutline,
      flagOutline,
      flashOutline,
      giftOutline,
      laptopOutline,
      medkitOutline,
      phonePortraitOutline,
      restaurantOutline,
      storefrontOutline,
      walletOutline,
    });
  }

  ngOnInit(): void {
    this.categories = this.categoriesService.all;
    void this.categoriesService.load().then((list) => (this.categories = list));
    void this.loadGoals();
  }

  async addCategory(): Promise<void> {
    const created = await openAddCategory(this.modalController);
    if (created) {
      this.categories = this.categoriesService.all;
      this.category = created;
    }
  }

  chooseGoal(goalId: string | null): void {
    this.goalId = goalId;
    this.creatingGoal = false;
  }

  startNewGoal(): void {
    this.creatingGoal = true;
    this.goalId = null;
  }

  get amount(): number {
    return Number(this.amountText || 0);
  }

  get formattedAmount(): string {
    return this.amount.toLocaleString(appLocale());
  }

  get canSave(): boolean {
    return this.amount > 0 && (this.mode !== 'expense' || !!this.category) && !this.saving;
  }

  private validateNewGoal(): string {
    if (!this.creatingGoal) return '';
    if (this.newGoalName.trim().length < 2) return 'Tell us what you are saving for.';
    if (!this.newGoalTarget || this.newGoalTarget <= 0) return 'Enter a target amount for this goal.';
    if (this.newGoalTarget < this.amount) return 'The target must be at least the amount you are saving now.';
    return '';
  }

  get saveLabel(): string {
    const what =
      this.mode === 'expense' ? this.i18n.t('Save expense') : this.mode === 'income' ? this.i18n.t('Save income') : this.i18n.t('Save to savings');
    return this.amount > 0 ? `${what} · ${this.currency} ${this.formattedAmount}` : what;
  }

  setMode(mode: QuickAddMode): void {
    this.mode = mode;
    this.errorMessage = '';
  }

  press(key: string): void {
    this.errorMessage = '';
    if (key === 'back') {
      this.amountText = this.amountText.slice(0, -1);
      return;
    }
    const next = `${this.amountText}${key}`.replace(/^0+/, '');
    if (next.length <= 10) {
      this.amountText = next;
    }
  }

  /** Lets desktop users type the amount with the keyboard too. */
  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
    if (/^\d$/.test(event.key)) {
      this.press(event.key);
    } else if (event.key === 'Backspace') {
      this.press('back');
    }
  }

  close(): void {
    void this.modalController.dismiss(null, 'cancel');
  }

  /** Income needs more than the sheet offers (date, currency, repeat label): hand over to the full form. */
  async openFullIncomeForm(): Promise<void> {
    const returnTo = this.router.url.split('?')[0] || '/home';
    await this.modalController.dismiss(null, 'cancel');
    await this.router.navigate(['/income/add'], { queryParams: { returnTo } });
  }

  async save(): Promise<void> {
    if (!this.canSave) {
      this.errorMessage = this.amount <= 0 ? 'Enter an amount first.' : 'Pick a category.';
      return;
    }
    const goalError = this.mode === 'savings' ? this.validateNewGoal() : '';
    if (goalError) {
      this.errorMessage = goalError;
      return;
    }

    this.saving = true;
    this.errorMessage = '';
    const note = this.note.trim() || null;
    const now = new Date();
    // Expenses and income store a full timestamp; savings only accept the user's LOCAL calendar day.
    const date = now.toISOString();
    const savingsDate = toLocalDateKey(now);

    try {
      if (this.mode === 'expense') {
        await this.expensesService.createExpense({
          amount: this.amount.toFixed(2),
          currency: this.currency,
          category: this.category!,
          date,
          note,
          isRecurring: false,
          recurrenceType: null,
          paymentMethod: this.paymentMethod,
        });
        await this.modalController.dismiss({ kind: 'expense', amount: this.amount } satisfies QuickAddResult, 'saved');
        return;
      }

      if (this.mode === 'income') {
        await this.incomeService.createIncome({
          amount: this.amount.toFixed(2),
          currency: this.currency,
          source: this.incomeSource,
          date,
          note,
          isRecurring: false,
          recurrenceType: null,
        });
        await this.modalController.dismiss({ kind: 'income', amount: this.amount } satisfies QuickAddResult, 'saved');
        return;
      }

      const payload = { amount: this.amount.toFixed(2), currency: this.currency, date: savingsDate, note, paymentMethod: this.paymentMethod };
      if (this.creatingGoal) {
        const goal = await this.savingsService.createGoal({
          name: this.newGoalName.trim(),
          targetAmount: Number(this.newGoalTarget).toFixed(2),
          currency: this.currency,
          targetDate: null,
        });
        const response = await this.savingsService.addGoalDeposit(goal.id, payload);
        const completedGoal = response.goal.isCompleted ? response.goal : undefined;
        await this.modalController.dismiss({ kind: 'savings', amount: this.amount, completedGoal, newGoal: goal.name } satisfies QuickAddResult, 'saved');
        return;
      }
      if (this.goalId) {
        const before = this.goals.find((goal) => goal.id === this.goalId);
        const response = await this.savingsService.addGoalDeposit(this.goalId, payload);
        const completedGoal = response.goal.isCompleted && before && !before.isCompleted ? response.goal : undefined;
        await this.modalController.dismiss({ kind: 'savings', amount: this.amount, completedGoal } satisfies QuickAddResult, 'saved');
      } else {
        await this.savingsService.addDailySavings({ ...payload, goalId: null });
        await this.modalController.dismiss({ kind: 'savings', amount: this.amount } satisfies QuickAddResult, 'saved');
      }
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'Could not save. Please try again.';
    } finally {
      this.saving = false;
    }
  }

  private async loadGoals(): Promise<void> {
    this.goalsLoading = true;
    try {
      this.goals = (await this.savingsService.getGoals()).filter((goal) => !goal.isCompleted);
    } catch {
      this.goals = [];
    } finally {
      this.goalsLoading = false;
    }
  }
}
