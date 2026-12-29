import { Injectable, inject } from '@angular/core';
import { ModalController } from '@ionic/angular/standalone';

import { I18nService } from '../i18n/i18n.service';
import { QuickAddMode, QuickAddResult, QuickAddSheetComponent } from '../../shared/components/quick-add/quick-add-sheet.component';
import { BudgetService } from './budget.service';
import { CelebrationService } from './celebration.service';
import { FeedbackService } from './feedback.service';
import { NotificationsService } from './notifications.service';
import { UserPreferencesService } from './user-preferences.service';
import { FREQUENCY_UNIT, STREAK_MILESTONES, StreakService, StreakSummary } from './streak.service';

/** Opens the quick-add bottom sheet and handles what happens after a save. */
@Injectable({
  providedIn: 'root',
})
export class QuickAddService {
  private readonly modalController = inject(ModalController);
  private readonly feedbackService = inject(FeedbackService);
  private readonly celebrationService = inject(CelebrationService);
  private readonly budgetService = inject(BudgetService);
  private readonly notificationsService = inject(NotificationsService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly streakService = inject(StreakService);
  private readonly i18n = inject(I18nService);

  async open(mode: QuickAddMode = 'expense'): Promise<QuickAddResult | null> {
    void this.feedbackService.tap();
    const currency = this.userPreferencesService.getPreferences()?.preferredCurrency || localStorage.getItem('currency') || 'XAF';

    const modal = await this.modalController.create({
      component: QuickAddSheetComponent,
      componentProps: { mode, currency },
      breakpoints: [0, 1],
      initialBreakpoint: 1,
      handle: true,
      cssClass: 'app-sheet',
    });
    await modal.present();

    // Remember the streak before saving so we can celebrate milestones and new badges.
    const streakBefore: StreakSummary | null = this.streakService.latest ?? (await this.streakService.getSummary().catch(() => null));

    const { data, role } = await modal.onWillDismiss<QuickAddResult>();
    if (role !== 'saved' || !data) {
      return null;
    }

    this.budgetService.requestRefresh();
    void this.notificationsService.refreshUnreadCount();

    if (data.completedGoal) {
      await this.celebrationService.goalAchieved(data.completedGoal);
    } else if (data.kind === 'savings' && (await this.celebrateStreak(streakBefore))) {
      // celebrated
    } else {
      await this.feedbackService.success(this.successMessage(data));
    }
    return data;
  }

  private successMessage(data: QuickAddResult): string {
    if (data.kind === 'expense') return this.i18n.t('Expense saved');
    if (data.kind === 'income') return this.i18n.t('Income saved');
    return data.newGoal ? this.i18n.t('Goal "{goal}" created and savings added', { goal: data.newGoal }) : this.i18n.t('Savings added');
  }

  /** Shows a streak milestone or new-badge celebration. Returns true if one was shown. */
  private async celebrateStreak(before: StreakSummary | null): Promise<boolean> {
    const after = await this.streakService.getSummary().catch(() => null);
    if (!after) return false;
    const grew = !before || after.currentStreak > before.currentStreak;
    if (grew && STREAK_MILESTONES[after.frequency].includes(after.currentStreak)) {
      await this.celebrationService.streakMilestone(after.currentStreak, FREQUENCY_UNIT[after.frequency].singular as 'day' | 'week' | 'month');
      return true;
    }
    const earlier = new Set((before?.badges ?? []).filter((badge) => badge.unlockedAt).map((badge) => badge.id));
    const fresh = after.badges.find((badge) => badge.unlockedAt && !earlier.has(badge.id));
    if (before && fresh) {
      await this.celebrationService.badgeUnlocked(fresh);
      return true;
    }
    return false;
  }
}
