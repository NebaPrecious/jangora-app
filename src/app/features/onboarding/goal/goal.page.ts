import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavigationFocusService } from '../../../core/services/navigation-focus.service';

import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonButton,
  IonProgressBar,
  IonFooter,
  IonIcon
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  cashOutline,
  flagOutline,
  pieChartOutline,
  shieldCheckmarkOutline,
  trendingUpOutline,
  walletOutline,
} from 'ionicons/icons';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

/** Plain labels: these exact strings are what get saved as primaryGoals. */
export const ONBOARDING_GOALS = [
  'Save More',
  'Budget Better',
  'Build Emergency Fund',
  'Grow Wealth',
  'Become Debt Free',
  'Increase My Income',
] as const;

export type OnboardingGoal = (typeof ONBOARDING_GOALS)[number];

/** Display-only icon for each goal; never stored. */
export const ONBOARDING_GOAL_ICONS: Record<OnboardingGoal, string> = {
  'Save More': 'wallet-outline',
  'Budget Better': 'pie-chart-outline',
  'Build Emergency Fund': 'shield-checkmark-outline',
  'Grow Wealth': 'trending-up-outline',
  'Become Debt Free': 'flag-outline',
  'Increase My Income': 'cash-outline',
};

@Component({
  selector: 'app-goal',
  templateUrl: './goal.page.html',
  styleUrls: ['./goal.page.scss'],
  standalone: true,
  imports: [
    TranslatePipe,
    CommonModule,
    FormsModule,
    IonContent,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonButton,
    IonProgressBar,
    IonFooter,
    IonIcon
  ]
})
export class GoalPage {

  selectedGoals: OnboardingGoal[] = [];
  isNavigating = false;

  readonly goals = ONBOARDING_GOALS;
  readonly goalIcons = ONBOARDING_GOAL_ICONS;

  constructor(
    private router: Router,
    private readonly navigationFocusService: NavigationFocusService,
  ) {
    addIcons({
      cashOutline,
      flagOutline,
      pieChartOutline,
      shieldCheckmarkOutline,
      trendingUpOutline,
      walletOutline,
    });
  }

  toggleGoal(goal: OnboardingGoal) {
    const index = this.selectedGoals.indexOf(goal);

    if (index > -1) {
      this.selectedGoals.splice(index, 1);
    } else {
      this.selectedGoals.push(goal);
    }
  }

  isSelected(goal: OnboardingGoal): boolean {
    return this.selectedGoals.includes(goal);
  }

  async continue() {
    if (this.isNavigating || this.selectedGoals.length === 0) return;
    this.isNavigating = true;
    this.navigationFocusService.blurActiveElement();
    localStorage.setItem('primaryGoals', JSON.stringify(this.selectedGoals));
    await this.router.navigateByUrl('/currency');
  }
}
