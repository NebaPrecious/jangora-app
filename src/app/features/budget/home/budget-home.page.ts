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
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  alertCircleOutline,
  bagHandleOutline,
  carOutline,
  createOutline,
  ellipsisHorizontalOutline,
  fastFoodOutline,
  filmOutline,
  heartOutline,
  pieChartOutline,
  receiptOutline,
  sparklesOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';

import { BudgetEvaluation, BudgetService } from '../../../core/services/budget.service';
import { ExpensesService } from '../../../core/services/expenses.service';
import { categoryBackground, categoryColor, categoryIcon } from '../../../shared/category-meta';
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';

@Component({
  selector: 'app-budget-home',
  standalone: true,
  imports: [
    CommonModule,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSpinner,
    IonToolbar,
    DashboardTabsComponent,
  ],
  templateUrl: './budget-home.page.html',
  styleUrls: ['./budget-home.page.scss'],
})
export class BudgetHomePage implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly budgetService = inject(BudgetService);
  private readonly expensesService = inject(ExpensesService);

  evaluation: BudgetEvaluation | null = null;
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
    void this.router.navigateByUrl('/budget/setup');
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
    return `${currency} ${Number(amount || 0).toLocaleString()}`;
  }

  async loadEvaluation(showLoading = true): Promise<void> {
    this.isLoading = showLoading;
    this.errorMessage = '';

    try {
      this.evaluation = await this.budgetService.getEvaluation();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load your budget.';
    } finally {
      this.isLoading = false;
    }
  }
}
