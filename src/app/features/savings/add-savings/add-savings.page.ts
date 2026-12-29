import { CommonModule, Location } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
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

import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { DailySavingsPayload, SavingsGoal, SavingsService } from '../../../core/services/savings.service';

interface AddSavingsFormState {
  goalId: string;
  amount: string | number;
  currency: string;
  date: string;
  note: string;
}

import { CelebrationService } from '../../../core/services/celebration.service';

@Component({
  selector: 'app-add-savings',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonSpinner,
    IonTitle,
    IonToolbar,
    TranslatePipe,
  ],
  templateUrl: './add-savings.page.html',
  styleUrls: ['./add-savings.page.scss'],
})
export class AddSavingsPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly savingsService = inject(SavingsService);
  private readonly toastController = inject(ToastController);
  private readonly celebrationService = inject(CelebrationService);
  private readonly i18n = inject(I18nService);

  readonly currencies = ['XAF', 'USD', 'EUR', 'GBP', 'NGN', 'KES', 'GHS', 'ZAR'];

  goals: SavingsGoal[] = [];
  isLoading = true;
  isSaving = false;
  errorMessage = '';
  expandedOptions: 'goal' | 'currency' | null = null;

  form: AddSavingsFormState = {
    goalId: '',
    amount: '',
    currency: localStorage.getItem('currency') || 'XAF',
    date: new Date().toISOString().slice(0, 10),
    note: '',
  };

  constructor() {}

  async ngOnInit(): Promise<void> {
    await this.loadGoals();
  }

  async save(): Promise<void> {
    if (this.isSaving) return;

    const payload = this.buildPayload();
    if (!payload) return;

    if (this.creatingGoal) {
      if (this.newGoalName.trim().length < 2) {
        this.errorMessage = this.i18n.t('Tell us what you are saving for.');
        return;
      }
      if (!this.newGoalTarget || Number(this.newGoalTarget) < Number(payload.amount)) {
        this.errorMessage = this.i18n.t('Enter a goal target at least as big as this deposit.');
        return;
      }
    }

    this.isSaving = true;
    this.errorMessage = '';

    try {
      if (this.creatingGoal) {
        const goal = await this.savingsService.createGoal({
          name: this.newGoalName.trim(),
          targetAmount: Number(this.newGoalTarget).toFixed(2),
          currency: payload.currency,
          targetDate: null,
        });
        const response = await this.savingsService.addGoalDeposit(goal.id, {
          amount: payload.amount,
          currency: payload.currency,
          date: payload.date,
          note: payload.note,
        });
        await this.router.navigateByUrl('/savings');
        if (response.goal.isCompleted) {
          await this.celebrationService.goalAchieved(response.goal);
        } else {
          await this.showToast(this.i18n.t('Goal "{name}" created and savings added.', { name: goal.name }));
        }
        return;
      }

      if (payload.goalId) {
        const wasCompleted = this.goals.find((goal) => goal.id === payload.goalId)?.isCompleted ?? false;
        const response = await this.savingsService.addGoalDeposit(payload.goalId, {
          amount: payload.amount,
          currency: payload.currency,
          date: payload.date,
          note: payload.note,
        });
        await this.router.navigateByUrl('/savings');
        if (response.goal.isCompleted && !wasCompleted) {
          await this.celebrationService.goalAchieved(response.goal);
          return;
        }
      } else {
        await this.savingsService.addDailySavings(payload);
        await this.router.navigateByUrl('/savings');
      }

      await this.showToast(this.i18n.t('Savings added successfully.'));
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : this.i18n.t('We could not add these savings. Please try again.');
    } finally {
      this.isSaving = false;
    }
  }

  cancel(): void {
    this.location.back();
  }

  toggleOptions(field: 'goal' | 'currency'): void {
    this.expandedOptions = this.expandedOptions === field ? null : field;
  }

  /** "+ New goal": the user types the reason they are saving for. */
  creatingGoal = false;
  newGoalName = '';
  newGoalTarget: number | null = null;

  startNewGoal(): void {
    this.creatingGoal = true;
    this.form.goalId = '';
    this.expandedOptions = null;
  }

  selectGoal(goalId: string): void {
    this.creatingGoal = false;
    this.form.goalId = goalId;
    const goal = this.goals.find((item) => item.id === goalId);
    if (goal) this.form.currency = goal.currency;
    this.expandedOptions = null;
  }

  selectCurrency(currency: string): void {
    this.form.currency = currency;
    this.expandedOptions = null;
  }

  selectedGoalName(): string {
    if (this.creatingGoal) return this.newGoalName.trim() || this.i18n.t('New goal');
    return this.goals.find((goal) => goal.id === this.form.goalId)?.name || this.i18n.t('General Savings');
  }

  private async loadGoals(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      const goals = await this.savingsService.getGoals();
      this.goals = goals.filter((goal) => !goal.isCompleted);
      const requestedGoalId = this.route.snapshot.queryParamMap.get('goalId');
      if (requestedGoalId && this.goals.some((goal) => goal.id === requestedGoalId)) {
        this.selectGoal(requestedGoalId);
      }
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : this.i18n.t('We could not load your savings goals.');
    } finally {
      this.isLoading = false;
    }
  }

  private buildPayload(): DailySavingsPayload | null {
    const amount = this.normalizeAmount(this.form.amount);
    const currency = this.form.currency.trim().toUpperCase();
    const note = this.form.note.trim();

    if (!amount) {
      this.errorMessage = this.i18n.t('Please enter a positive savings amount.');
      return null;
    }

    if (!/^[A-Z]{3}$/.test(currency)) {
      this.errorMessage = this.i18n.t('Please choose a valid currency.');
      return null;
    }

    if (!this.form.date) {
      this.errorMessage = this.i18n.t('Please choose a savings date.');
      return null;
    }

    if (note.length > 240) {
      this.errorMessage = this.i18n.t('Notes must be 240 characters or fewer.');
      return null;
    }

    return {
      goalId: this.form.goalId || null,
      amount,
      currency,
      date: this.form.date,
      note: note || null,
    };
  }

  private normalizeAmount(value: string | number): string | null {
    const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
    return /^\d+(\.\d{1,2})?$/.test(text) && Number(text) > 0 ? text : null;
  }

  private async showToast(message: string): Promise<void> {
    const toast = await this.toastController.create({ message, duration: 1800, position: 'bottom', color: 'success' });
    await toast.present();
  }
}
