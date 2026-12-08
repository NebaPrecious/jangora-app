import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
  IonSkeletonText,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  bonfireOutline,
  checkmark,
  close,
  diamondOutline,
  flame,
  flameOutline,
  footstepsOutline,
  lockClosed,
  pieChartOutline,
  snow,
  snowOutline,
  trophyOutline,
} from 'ionicons/icons';

import { FeedbackService } from '../../../core/services/feedback.service';
import { LocalRemindersService } from '../../../core/services/local-reminders.service';
import { QuickAddService } from '../../../core/services/quick-add.service';
import {
  Badge,
  FREQUENCY_UNIT,
  StreakFrequency,
  StreakService,
  StreakSummary,
  streakLabel,
} from '../../../core/services/streak.service';

/** Streaks & badges: savings rhythm (daily / weekly / monthly), streak calendar, freezes and badges. */
@Component({
  selector: 'app-streak',
  standalone: true,
  templateUrl: './streak.page.html',
  styleUrls: ['./streak.page.scss'],
  imports: [
    CommonModule,
    FormsModule,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonRefresher,
    IonRefresherContent,
    IonSkeletonText,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class StreakPage implements OnInit {
  private readonly streakService = inject(StreakService);
  private readonly quickAddService = inject(QuickAddService);
  private readonly feedbackService = inject(FeedbackService);
  private readonly remindersService = inject(LocalRemindersService);

  summary: StreakSummary | null = null;
  loading = true;
  errorMessage = '';
  savingPlan = false;
  planFrequency: StreakFrequency = 'weekly';
  planTarget: number | null = null;
  readonly frequencies: StreakFrequency[] = ['daily', 'weekly', 'monthly'];
  readonly unit = FREQUENCY_UNIT;

  constructor() {
    addIcons({
      alertCircleOutline,
      bonfireOutline,
      checkmark,
      close,
      diamondOutline,
      flame,
      flameOutline,
      footstepsOutline,
      lockClosed,
      pieChartOutline,
      snow,
      snowOutline,
      trophyOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async refresh(event?: CustomEvent): Promise<void> {
    await this.load(false);
    (event?.target as HTMLIonRefresherElement | undefined)?.complete();
  }

  get streakUnit(): string {
    if (!this.summary) return '';
    const unit = FREQUENCY_UNIT[this.summary.frequency];
    return this.summary.currentStreak === 1 ? unit.singular : unit.plural;
  }

  get statusText(): string {
    const s = this.summary;
    if (!s) return '';
    const period = s.frequency === 'daily' ? 'today' : s.frequency === 'weekly' ? 'this week' : 'this month';
    if (s.savedThisPeriod) return `You've saved ${period}. Your streak is safe!`;
    if (s.atRisk) return `Save any amount ${period} or your streak ends at ${this.endLabel}.`;
    if (!s.currentStreak) return `Save ${period} to start a new streak.`;
    return `Save ${period} to grow your streak - you have until ${this.endLabel}.`;
  }

  get endLabel(): string {
    if (!this.summary) return '';
    const end = new Date(this.summary.periodEndsAt);
    return this.summary.frequency === 'daily'
      ? 'midnight'
      : new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'short' }).format(end);
  }

  get milestoneText(): string {
    const s = this.summary;
    if (!s?.nextMilestone) return 'You reached the top milestone - legendary!';
    const left = s.nextMilestone - s.currentStreak;
    const unit = FREQUENCY_UNIT[s.frequency];
    return `${left} more ${left === 1 ? unit.singular : unit.plural} to unlock the ${streakLabel(s.nextMilestone, s.frequency)}`;
  }

  get milestoneProgress(): number {
    const s = this.summary;
    if (!s?.nextMilestone) return 100;
    return Math.round((s.currentStreak / s.nextMilestone) * 100);
  }

  get unlockedCount(): number {
    return this.summary?.badges.filter((badge) => badge.unlockedAt).length ?? 0;
  }

  trackBadge(_: number, badge: Badge): string {
    return badge.id;
  }

  async saveNow(): Promise<void> {
    const result = await this.quickAddService.open('savings');
    if (result) {
      await this.load(false);
    }
  }

  async savePlan(): Promise<void> {
    this.savingPlan = true;
    try {
      this.summary = await this.streakService.savePlan(this.planFrequency, Number(this.planTarget) || 0);
      void this.remindersService.syncStreakReminder(this.summary);
      await this.feedbackService.success(`${FREQUENCY_UNIT[this.planFrequency].adjective} savings plan saved`);
    } catch (error) {
      await this.feedbackService.error(error instanceof Error ? error.message : 'Could not save your plan.');
    } finally {
      this.savingPlan = false;
    }
  }

  get planChanged(): boolean {
    return !!this.summary && (this.summary.frequency !== this.planFrequency || (this.summary.targetAmount || 0) !== (Number(this.planTarget) || 0));
  }

  money(amount: number): string {
    return `${this.summary?.currency ?? 'XAF'} ${Math.round(amount).toLocaleString()}`;
  }

  private async load(showSkeleton = true): Promise<void> {
    this.loading = showSkeleton && !this.summary;
    this.errorMessage = '';
    try {
      this.summary = await this.streakService.getSummary();
      this.planFrequency = this.summary.frequency;
      this.planTarget = this.summary.targetAmount || null;
      void this.remindersService.syncStreakReminder(this.summary);
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load your streak.';
    } finally {
      this.loading = false;
    }
  }
}
