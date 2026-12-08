import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonTitle,
  IonToolbar,
  NavController,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  briefcaseOutline,
  cashOutline,
  ellipsisHorizontalOutline,
  giftOutline,
  laptopOutline,
  storefrontOutline,
  trashOutline,
} from 'ionicons/icons';

import {
  CreateIncomePayload,
  INCOME_SOURCE_ICONS,
  INCOME_SOURCES,
  Income,
  IncomeRecurrenceType,
  IncomeService,
  IncomeSource,
} from '../../../core/services/income.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { I18nService } from '../../../core/i18n/i18n.service';

interface IncomeFormState {
  amount: string | number;
  currency: string;
  source: IncomeSource;
  date: string;
  note: string;
  isRecurring: boolean;
  recurrenceType: IncomeRecurrenceType;
}

interface TimeOfDay {
  hours: number;
  minutes: number;
  seconds: number;
}

const DEFAULT_RETURN_URL = '/home';

@Component({
  selector: 'app-income-form',
  standalone: true,
  imports: [
    TranslatePipe,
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
  ],
  templateUrl: './income-form.page.html',
  styleUrls: ['./income-form.page.scss'],
})
export class IncomeFormPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly navController = inject(NavController);
  private readonly incomeService = inject(IncomeService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly toastController = inject(ToastController);
  private readonly i18n = inject(I18nService);
  private readonly alertController = inject(AlertController);

  readonly sources = INCOME_SOURCES;
  readonly sourceIcons = INCOME_SOURCE_ICONS;
  readonly currencies = ['XAF', 'USD', 'EUR', 'GBP', 'NGN', 'KES', 'GHS', 'ZAR'];
  readonly recurrenceTypes: IncomeRecurrenceType[] = ['Daily', 'Weekly', 'Monthly'];

  incomeId: string | null = null;
  isEditMode = false;
  isLoading = false;
  isSaving = false;
  isDeleting = false;
  loadErrorMessage = '';
  errorMessage = '';
  expandedOptions: 'currency' | 'recurrence' | null = null;
  returnUrl = DEFAULT_RETURN_URL;

  form: IncomeFormState = {
    amount: '',
    currency: 'XAF',
    source: 'Salary',
    date: '',
    note: '',
    isRecurring: false,
    recurrenceType: 'Monthly',
  };

  /**
   * The form only asks for a calendar date. The time of day is kept from "now" when
   * adding, or from the original entry when editing, so the timeline order stays natural.
   */
  private timeOfDay: TimeOfDay = { hours: 0, minutes: 0, seconds: 0 };

  constructor() {
    addIcons({
      alertCircleOutline,
      briefcaseOutline,
      cashOutline,
      ellipsisHorizontalOutline,
      giftOutline,
      laptopOutline,
      storefrontOutline,
      trashOutline,
    });
  }

  get isBusy(): boolean {
    return this.isSaving || this.isDeleting;
  }

  async ngOnInit(): Promise<void> {
    this.incomeId = this.route.snapshot.paramMap.get('id');
    this.isEditMode = !!this.incomeId;
    this.returnUrl = this.readReturnUrl();
    this.setDefaultDate();
    await this.setDefaultCurrency();

    if (this.incomeId) {
      await this.loadIncome(this.incomeId);
    }
  }

  async retryLoad(): Promise<void> {
    if (this.incomeId) {
      await this.loadIncome(this.incomeId);
    }
  }

  async save(): Promise<void> {
    if (this.isBusy) {
      return;
    }

    const payload = this.buildPayload();

    if (!payload) {
      return;
    }

    this.isSaving = true;
    this.errorMessage = '';

    try {
      if (this.isEditMode && this.incomeId) {
        await this.incomeService.updateIncome(this.incomeId, payload);
        await this.showToast(this.i18n.t('Income updated successfully.'));
      } else {
        await this.incomeService.createIncome(payload);
        await this.showToast(this.i18n.t('Income saved successfully.'));
      }

      await this.goBack();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not save this income. Please try again.';
    } finally {
      this.isSaving = false;
    }
  }

  async confirmDelete(): Promise<void> {
    if (!this.incomeId || this.isBusy) {
      return;
    }

    const alert = await this.alertController.create({
      header: this.i18n.t('Delete income?'),
      message: this.i18n.t('This income entry will be removed from your records.'),
      buttons: [
        { text: this.i18n.t('Cancel'), role: 'cancel' },
        {
          text: this.i18n.t('Delete'),
          role: 'destructive',
          handler: () => {
            void this.deleteIncome();
          },
        },
      ],
    });

    await alert.present();
  }

  async cancel(): Promise<void> {
    await this.goBack();
  }

  handleRecurringChange(): void {
    if (!this.form.isRecurring) {
      this.form.recurrenceType = 'Monthly';
      this.expandedOptions = null;
    }
  }

  toggleOptions(field: 'currency' | 'recurrence'): void {
    this.expandedOptions = this.expandedOptions === field ? null : field;
  }

  selectCurrency(currency: string): void {
    this.form.currency = currency;
    this.expandedOptions = null;
  }

  selectSource(source: IncomeSource): void {
    this.form.source = source;
    this.expandedOptions = null;
  }

  selectRecurrenceType(recurrenceType: IncomeRecurrenceType): void {
    this.form.recurrenceType = recurrenceType;
    this.expandedOptions = null;
  }

  async deleteIncome(): Promise<void> {
    if (!this.incomeId || this.isBusy) {
      return;
    }

    this.isDeleting = true;
    this.errorMessage = '';

    try {
      await this.incomeService.deleteIncome(this.incomeId);
      await this.showToast(this.i18n.t('Income deleted successfully.'));
      await this.goBack();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not delete this income. Please try again.';
    } finally {
      this.isDeleting = false;
    }
  }

  private async goBack(): Promise<void> {
    await this.navController.navigateBack(this.returnUrl);
  }

  /** Only accepts in-app absolute paths, so a crafted link cannot send the user off-site. */
  private readReturnUrl(): string {
    const returnTo = this.route.snapshot.queryParamMap?.get('returnTo');

    if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') && !returnTo.includes('\\')) {
      return returnTo;
    }

    return DEFAULT_RETURN_URL;
  }

  private async loadIncome(id: string): Promise<void> {
    this.isLoading = true;
    this.loadErrorMessage = '';

    try {
      const income = await this.incomeService.getIncomeById(id);
      this.applyIncome(income);
    } catch (error) {
      this.loadErrorMessage = error instanceof Error ? error.message : 'We could not load this income entry.';
    } finally {
      this.isLoading = false;
    }
  }

  private applyIncome(income: Income): void {
    const date = new Date(income.date);
    this.timeOfDay = this.toTimeOfDay(date);
    this.form = {
      amount: String(Number(income.amount)),
      currency: income.currency,
      source: income.source,
      date: this.toDateInputValue(date),
      note: income.note || '',
      isRecurring: income.isRecurring,
      recurrenceType: income.recurrenceType || 'Monthly',
    };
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

  private setDefaultDate(): void {
    const now = new Date();
    this.form.date = this.toDateInputValue(now);
    this.timeOfDay = this.toTimeOfDay(now);
  }

  private buildPayload(): CreateIncomePayload | null {
    const amount = this.normalizeAmount(this.form.amount);
    const currency = this.form.currency.trim().toUpperCase();
    const note = this.form.note.trim();

    if (!amount) {
      this.errorMessage = 'Please enter a positive amount.';
      return null;
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
      this.errorMessage = 'Please choose a valid currency.';
      return null;
    }

    if (!INCOME_SOURCES.includes(this.form.source)) {
      this.errorMessage = 'Please choose where this income came from.';
      return null;
    }

    if (note.length > 240) {
      this.errorMessage = 'Notes must be 240 characters or fewer.';
      return null;
    }

    const date = this.fromDateInputValue(this.form.date);

    if (!date) {
      this.errorMessage = 'Please choose a valid date.';
      return null;
    }

    this.errorMessage = '';

    return {
      amount,
      currency,
      source: this.form.source,
      date: date.toISOString(),
      note: note || null,
      isRecurring: this.form.isRecurring,
      recurrenceType: this.form.isRecurring ? this.form.recurrenceType : null,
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
    return isValidMoneyText(amount) ? amount : null;
  }

  /** Builds YYYY-MM-DD from LOCAL date parts (toISOString would shift the day across time zones). */
  private toDateInputValue(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /** Parses YYYY-MM-DD as a LOCAL calendar date, keeping the stored time of day. */
  private fromDateInputValue(value: string): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');

    if (!match) {
      return null;
    }

    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    const day = Number(match[3]);
    const date = new Date(year, monthIndex, day, this.timeOfDay.hours, this.timeOfDay.minutes, this.timeOfDay.seconds);

    const isSameCalendarDay = date.getFullYear() === year && date.getMonth() === monthIndex && date.getDate() === day;
    return Number.isNaN(date.getTime()) || !isSameCalendarDay ? null : date;
  }

  private toTimeOfDay(date: Date): TimeOfDay {
    return { hours: date.getHours(), minutes: date.getMinutes(), seconds: date.getSeconds() };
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
