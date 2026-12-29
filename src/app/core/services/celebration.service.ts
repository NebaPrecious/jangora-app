import { Injectable, inject } from '@angular/core';
import { ModalController } from '@ionic/angular/standalone';
import confetti from 'canvas-confetti';

import { I18nService } from '../i18n/i18n.service';
import { appLocale } from '../i18n/locale';
import { CelebrationComponent } from '../../shared/components/celebration/celebration.component';
import { FeedbackService } from './feedback.service';
import { SavingsGoal } from './savings.service';
import { Badge } from './streak.service';

/** "Delight" moments from the design guidelines: confetti + a celebration card. */
@Injectable({
  providedIn: 'root',
})
export class CelebrationService {
  private readonly modalController = inject(ModalController);
  private readonly feedbackService = inject(FeedbackService);
  private readonly i18n = inject(I18nService);

  async goalAchieved(goal: Pick<SavingsGoal, 'name' | 'targetAmount' | 'currency'>): Promise<void> {
    const amount = `${goal.currency} ${Number(goal.targetAmount || 0).toLocaleString(appLocale())}`;
    await this.celebrate(
      'goal',
      this.i18n.t('Goal achieved!'),
      this.i18n.t('You saved {amount} for "{goal}". That\'s a big win - well done!', { amount, goal: goal.name }),
    );
  }

  async streakMilestone(count: number, unit: 'day' | 'week' | 'month' = 'day'): Promise<void> {
    await this.celebrate('streak', this.streakTitle(count, unit), this.streakMessage(count, unit), this.i18n.t('Keep going'));
  }

  async badgeUnlocked(badge: Pick<Badge, 'title' | 'description'>): Promise<void> {
    await this.celebrate(
      'goal',
      this.i18n.t('Badge unlocked!'),
      this.i18n.t('{title} - {description}.', { title: badge.title, description: badge.description }),
      this.i18n.t('Nice!'),
    );
  }

  private streakTitle(n: number, unit: 'day' | 'week' | 'month'): string {
    if (unit === 'week') return this.i18n.t('{n}-week streak!', { n });
    if (unit === 'month') return this.i18n.t('{n}-month streak!', { n });
    return this.i18n.t('{n}-day streak!', { n });
  }

  private streakMessage(n: number, unit: 'day' | 'week' | 'month'): string {
    if (unit === 'week') {
      return n === 1 ? this.i18n.t("You've saved 1 week in a row. Keep the habit going!") : this.i18n.t("You've saved {n} weeks in a row. Keep the habit going!", { n });
    }
    if (unit === 'month') {
      return n === 1 ? this.i18n.t("You've saved 1 month in a row. Keep the habit going!") : this.i18n.t("You've saved {n} months in a row. Keep the habit going!", { n });
    }
    return n === 1 ? this.i18n.t("You've saved 1 day in a row. Keep the habit going!") : this.i18n.t("You've saved {n} days in a row. Keep the habit going!", { n });
  }

  private async celebrate(kind: 'goal' | 'streak', title: string, message: string, actionLabel = this.i18n.t('Awesome!')): Promise<void> {
    void this.feedbackService.vibrate('celebrate');
    this.fireConfetti();

    const modal = await this.modalController.create({
      component: CelebrationComponent,
      componentProps: { kind, title, message, actionLabel },
      cssClass: 'app-celebration-modal',
      backdropDismiss: true,
    });
    await modal.present();
  }

  private fireConfetti(): void {
    const colors = ['#52B788', '#40916C', '#95D5B2', '#E9C46A', '#F4A261'];
    const base = { colors, disableForReducedMotion: true, zIndex: 30000 };
    try {
      void confetti({ ...base, particleCount: 110, spread: 75, origin: { y: 0.65 } });
      setTimeout(() => void confetti({ ...base, particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } }), 250);
      setTimeout(() => void confetti({ ...base, particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } }), 400);
    } catch {
      // Canvas unavailable - the celebration card still shows.
    }
  }
}
