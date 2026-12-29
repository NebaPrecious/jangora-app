import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavigationFocusService } from '../../../core/services/navigation-focus.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { tr } from '../../../core/i18n/marker';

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
  briefcaseOutline,
  checkmark,
  lockOpenOutline,
  pieChartOutline,
  shieldCheckmarkOutline,
  trendingUpOutline,
  walletOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-goal',
  templateUrl: './goal.page.html',
  styleUrls: ['./goal.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TranslatePipe,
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

  selectedGoals: string[] = [];
  isNavigating = false;

  // Labels are the values saved to the account (English); only the display is translated.
  readonly goals = [
    { label: tr('Save More'), icon: 'wallet-outline' },
    { label: tr('Budget Better'), icon: 'pie-chart-outline' },
    { label: tr('Build Emergency Fund'), icon: 'shield-checkmark-outline' },
    { label: tr('Grow Wealth'), icon: 'trending-up-outline' },
    { label: tr('Become Debt Free'), icon: 'lock-open-outline' },
    { label: tr('Increase My Income'), icon: 'briefcase-outline' },
  ];

  constructor(
    private router: Router,
    private readonly navigationFocusService: NavigationFocusService,
  ) {
    addIcons({
      briefcaseOutline,
      checkmark,
      lockOpenOutline,
      pieChartOutline,
      shieldCheckmarkOutline,
      trendingUpOutline,
      walletOutline,
    });
  }

  toggleGoal(goal: string) {
    const index = this.selectedGoals.indexOf(goal);

    if (index > -1) {
      this.selectedGoals.splice(index, 1);
    } else {
      this.selectedGoals.push(goal);
    }
  }

  isSelected(goal: string): boolean {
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
