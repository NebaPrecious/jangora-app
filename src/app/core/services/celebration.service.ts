import { Injectable, inject } from '@angular/core';
import { ModalController } from '@ionic/angular/standalone';
import confetti from 'canvas-confetti';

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

  async goalAchieved(goal: Pick<SavingsGoal, 'name' | 'targetAmount' | 'currency'>): Promise<void> {
    const amount = `${goal.currency} ${Number(goal.targetAmount || 0).toLocaleString()}`;
    await this.celebrate('goal', 'Goal achieved!', `You saved ${amount} for "${goal.name}". That's a big win - well done!`);
  }

  async streakMilestone(count: number, unit: 'day' | 'week' | 'month' = 'day'): Promise<void> {
    const plural = count === 1 ? unit : `${unit}s`;
    await this.celebrate('streak', `${count}-${unit} streak!`, `You've saved ${count} ${plural} in a row. Keep the habit going!`, 'Keep going');
  }

  async badgeUnlocked(badge: Pick<Badge, 'title' | 'description'>): Promise<void> {
    await this.celebrate('goal', 'Badge unlocked!', `${badge.title} - ${badge.description}.`, 'Nice!');
  }

  private async celebrate(kind: 'goal' | 'streak', title: string, message: string, actionLabel = 'Awesome!'): Promise<void> {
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
