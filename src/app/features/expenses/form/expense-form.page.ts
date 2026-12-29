import { CommonModule, Location } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { calendarOutline, cashOutline, checkmarkOutline, repeatOutline } from 'ionicons/icons';

import {
  CreateExpensePayload,
  Expense,
  ExpenseCategory,
  ExpenseRecurrenceType,
  ExpensesService,
} from '../../../core/services/expenses.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { ChatService } from '../../../core/services/chat.service';

/** The chat receipt this form is confirming, when opened from a receipt card's "Edit" button. */
interface ReceiptContext {
  sessionId: string;
  messageId: string;
}

interface ExpenseFormState {
  amount: string | number;
  currency: string;
  category: ExpenseCategory;
  date: string;
  time: string;
  note: string;
  isRecurring: boolean;
  recurrenceType: ExpenseRecurrenceType;
  paymentMethod: PaymentMethod | null;
}

import { PAYMENT_METHODS, PaymentMethod } from '../../../core/models/payment-method';
import { CategoriesService } from '../../../core/services/categories.service';
import { EXPENSE_CATEGORIES } from '../../../core/models/categories';
import { openAddCategory } from '../../../shared/components/add-category/add-category.component';
import { ModalController } from '@ionic/angular/standalone';
import { I18nService } from '../../../core/i18n/i18n.service';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-expense-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSpinner,
    IonTitle,
    IonToolbar,
    TranslatePipe,
  ],
  templateUrl: './expense-form.page.html',
  styleUrls: ['./expense-form.page.scss'],
})
export class ExpenseFormPage implements OnInit {
  readonly paymentMethods = PAYMENT_METHODS;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly expensesService = inject(ExpensesService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly toastController = inject(ToastController);
  private readonly modalController = inject(ModalController);
  private readonly categoriesService = inject(CategoriesService);
  private readonly chatService = inject(ChatService);
  private readonly i18n = inject(I18nService);

  categories: ExpenseCategory[] = EXPENSE_CATEGORIES.map((item) => item.id);
  readonly currencies = ['XAF', 'USD', 'EUR', 'GBP', 'NGN', 'KES', 'GHS', 'ZAR'];
  readonly recurrenceTypes: ExpenseRecurrenceType[] = ['Daily', 'Weekly', 'Monthly'];

  expenseId: string | null = null;
  isEditMode = false;
  /** Set when confirming a receipt scanned in the chat (saved through the receipt endpoint). */
  receiptContext: ReceiptContext | null = null;
  isLoading = false;
  isSaving = false;
  errorMessage = '';
  expandedOptions: 'currency' | 'category' | 'recurrence' | null = null;

  form: ExpenseFormState = {
    amount: '',
    currency: 'XAF',
    category: 'Food & Drinks' as ExpenseCategory,
    date: '',
    time: '',
    note: '',
    isRecurring: false,
    recurrenceType: 'Monthly' as ExpenseRecurrenceType,
    paymentMethod: 'cash' as PaymentMethod | null,
  };

  constructor() {
    addIcons({ calendarOutline, cashOutline, checkmarkOutline, repeatOutline });
  }

  async ngOnInit(): Promise<void> {
    void this.categoriesService.load().then((list) => (this.categories = list.map((item) => item.id)));
    this.expenseId = this.route.snapshot.paramMap.get('id');
    this.isEditMode = !!this.expenseId;
    const queryParams = this.route.snapshot.queryParamMap;
    this.receiptContext = this.isEditMode || !queryParams ? null : this.readReceiptContext(queryParams);
    this.setDefaultDateTime();
    await this.setDefaultCurrency();

    if (this.expenseId) {
      await this.loadExpense(this.expenseId);
    } else if (this.receiptContext && queryParams) {
      this.applyReceiptPrefill(queryParams);
    }
  }

  get isReceiptMode(): boolean {
    return !!this.receiptContext;
  }

  async save(): Promise<void> {
    if (this.isSaving) {
      return;
    }

    const payload = this.buildPayload();

    if (!payload) {
      return;
    }

    this.isSaving = true;
    this.errorMessage = '';

    try {
      if (this.receiptContext) {
        // The receipt endpoint takes only these fields (no recurrence or payment method).
        await this.chatService.saveReceipt(this.receiptContext.sessionId, this.receiptContext.messageId, {
          amount: payload.amount,
          currency: payload.currency,
          category: payload.category,
          date: payload.date,
          note: payload.note,
        });
        await this.showToast(tr('Expense saved successfully.'));
        await this.router.navigateByUrl('/chat');
      } else if (this.isEditMode && this.expenseId) {
        await this.expensesService.updateExpense(this.expenseId, payload);
        await this.showToast(tr('Expense updated successfully.'));
        this.location.back();
      } else {
        await this.expensesService.createExpense(payload);
        await this.showToast(tr('Expense saved successfully.'));
        await this.router.navigateByUrl('/expenses');
      }
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not save this expense. Please try again.';
    } finally {
      this.isSaving = false;
    }
  }

  cancel(): void {
    this.location.back();
  }

  handleRecurringChange(): void {
    if (!this.form.isRecurring) {
      this.form.recurrenceType = 'Monthly';
      this.expandedOptions = null;
    }
  }

  toggleOptions(field: 'currency' | 'category' | 'recurrence'): void {
    this.expandedOptions = this.expandedOptions === field ? null : field;
  }

  selectCurrency(currency: string): void {
    this.form.currency = currency;
    this.expandedOptions = null;
  }

  selectCategory(category: ExpenseCategory): void {
    this.form.category = category;
    this.expandedOptions = null;
  }

  /** "+ Add category": create a custom category and select it. */
  async addCategory(): Promise<void> {
    this.expandedOptions = null;
    const created = await openAddCategory(this.modalController);
    if (created) {
      this.categories = this.categoriesService.all.map((item) => item.id);
      this.form.category = created;
    }
  }

  selectRecurrenceType(recurrenceType: ExpenseRecurrenceType): void {
    this.form.recurrenceType = recurrenceType;
    this.expandedOptions = null;
  }

  private async loadExpense(id: string): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      const expense = await this.expensesService.getExpenseById(id);
      this.applyExpense(expense);
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load this expense.';
    } finally {
      this.isLoading = false;
    }
  }

  private applyExpense(expense: Expense): void {
    const date = new Date(expense.date);
    this.form = {
      amount: String(Number(expense.amount)),
      currency: expense.currency,
      category: expense.category,
      date: this.toDateInputValue(date),
      time: this.toTimeInputValue(date),
      note: expense.note || '',
      isRecurring: expense.isRecurring,
      recurrenceType: expense.recurrenceType || 'Monthly',
      paymentMethod: expense.paymentMethod ?? null,
    };
  }

  private readReceiptContext(params: ParamMap): ReceiptContext | null {
    const sessionId = params.get('receiptSessionId');
    const messageId = params.get('receiptMessageId');

    return sessionId && messageId ? { sessionId, messageId } : null;
  }

  /** Prefills the form from a chat receipt. Values that look invalid are skipped so the normal defaults stay. */
  private applyReceiptPrefill(params: ParamMap): void {
    const amount = params.get('amount')?.trim() ?? '';
    if (/^\d+(\.\d+)?$/.test(amount) && Number(amount) > 0) {
      this.form.amount = String(Number(amount));
    }

    const currency = params.get('currency')?.trim().toUpperCase() ?? '';
    if (/^[A-Z]{3}$/.test(currency)) {
      this.form.currency = currency;
    }

    const category = params.get('category')?.trim() ?? '';
    if (category) {
      if (!this.categories.includes(category as ExpenseCategory)) {
        this.categories = [...this.categories, category as ExpenseCategory];
      }
      this.form.category = category as ExpenseCategory;
    }

    // The receipt date is a plain calendar day (YYYY-MM-DD) in the user's time zone. It goes straight into the
    // date input, never through Date/UTC conversion, so it cannot shift to the previous or next day.
    const date = params.get('date')?.trim() ?? '';
    if (this.isValidLocalDate(date)) {
      this.form.date = date;
    }

    const note = params.get('note');
    if (note) {
      this.form.note = note.slice(0, 240);
    }

    // The receipt endpoint does not take these, so they are hidden in receipt mode.
    this.form.isRecurring = false;
    this.form.paymentMethod = null;
  }

  private isValidLocalDate(value: string): boolean {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) {
      return false;
    }

    const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  }

  private async setDefaultCurrency(): Promise<void> {
    let preferences = this.userPreferencesService.getPreferences();

    if (!preferences) {
      try {
        preferences = await this.userPreferencesService.getMyPreferences();
      } catch {
        preferences = null;
      }
    }

    this.form.currency = preferences?.preferredCurrency || localStorage.getItem('currency') || 'XAF';
  }

  private setDefaultDateTime(): void {
    const now = new Date();
    this.form.date = this.toDateInputValue(now);
    this.form.time = this.toTimeInputValue(now);
  }

  private buildPayload(): CreateExpensePayload | null {
    const amount = this.normalizeAmount(this.form.amount);
    const currency = this.form.currency.trim().toUpperCase();
    const note = this.form.note.trim();

    if (!amount) {
      this.errorMessage = 'Please enter a positive amount.';
      return null;
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
      this.errorMessage = 'Please enter a valid currency code.';
      return null;
    }

    if (!this.form.date || !this.form.time) {
      this.errorMessage = 'Please choose a date and time.';
      return null;
    }

    if (note.length > 240) {
      this.errorMessage = 'Notes must be 240 characters or fewer.';
      return null;
    }

    const date = new Date(`${this.form.date}T${this.form.time}`);

    if (Number.isNaN(date.getTime())) {
      this.errorMessage = 'Please choose a valid date and time.';
      return null;
    }

    return {
      amount,
      currency,
      category: this.form.category,
      date: date.toISOString(),
      note: note || null,
      isRecurring: this.form.isRecurring,
      recurrenceType: this.form.isRecurring ? this.form.recurrenceType : null,
      paymentMethod: this.form.paymentMethod,
    };
  }

  private normalizeAmount(value: string | number): string | null {
    const isValidMoneyText = (amount: string) => /^\d+(\.\d{1,2})?$/.test(amount) && Number(amount) > 0;

    if (typeof value === 'number') {
      if (!Number.isFinite(value) || value <= 0) {
        return null;
      }

      const amount = String(value);
      return isValidMoneyText(amount) ? amount : null;
    }

    if (typeof value !== 'string') {
      return null;
    }

    const amount = value.trim();

    if (!isValidMoneyText(amount)) {
      return null;
    }

    return amount;
  }

  private toDateInputValue(date: Date): string {
    return date.toISOString().slice(0, 10);
  }

  private toTimeInputValue(date: Date): string {
    return date.toTimeString().slice(0, 5);
  }

  /** `message` is the English text; it is shown in the current language. */
  private async showToast(message: string): Promise<void> {
    const toast = await this.toastController.create({
      message: this.i18n.t(message),
      duration: 1800,
      position: 'bottom',
      color: 'success',
    });
    await toast.present();
  }
}
