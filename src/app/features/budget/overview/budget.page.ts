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
} from 'ionicons/icons';
import { Subscription } from 'rxjs';

import { categoryInfo } from '../../../core/models/categories';
import { BudgetEvaluation, BudgetPeriod, BudgetService, budgetStatusLabel } from '../../../core/services/budget.service';
import { ExpensesService } from '../../../core/services/expenses.service';
import { CategoriesService } from '../../../core/services/categories.service';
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
  ],
})
export class BudgetPage implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly budgetService = inject(BudgetService);
  private readonly expensesService = inject(ExpensesService);
  private readonly categoriesService = inject(CategoriesService);

  period: BudgetPeriod = 'month';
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
    });
  }

  ngOnInit(): void {
    void this.load();
    this.subscriptions.add(this.budgetService.refresh$.subscribe(() => !this.loading && void this.load(false)));
    this.subscriptions.add(this.expensesService.refresh$.subscribe(() => !this.loading && void this.load(false)));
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

  async refresh(event?: CustomEvent): Promise<void> {
    await this.load(false);
    (event?.target as HTMLIonRefresherElement | undefined)?.complete();
  }

  editBudget(): void {
    void this.router.navigateByUrl('/budget/setup');
  }

  money(amount: number): string {
    return `${this.evaluation?.currency ?? 'XAF'} ${Math.round(amount).toLocaleString()}`;
  }

  barWidth(percent: number): number {
    return Math.max(2, Math.min(percent, 100));
  }

  private async load(showSkeleton = true): Promise<void> {
    this.loading = showSkeleton || !this.evaluation;
    this.errorMessage = '';
    try {
      const [evaluation] = await Promise.all([this.budgetService.getEvaluation(this.period), this.categoriesService.load()]);
      this.evaluation = evaluation;
      this.hasBudget = !!this.evaluation;
      this.evaluatedAt = new Date();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not evaluate your budget.';
    } finally {
      this.loading = false;
    }
  }
}
