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

import { I18nService } from '../../../core/i18n/i18n.service';
import { appLocale } from '../../../core/i18n/locale';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { FeedbackService } from '../../../core/services/feedback.service';
import { LocalRemindersService } from '../../../core/services/local-reminders.service';
import { QuickAddService } from '../../../core/services/quick-add.service';
import { Badge, StreakFrequency, StreakPeriod, StreakService, StreakSummary } from '../../../core/services/streak.service';

/** Every text that depends on the savings rhythm, as whole sentences so French can agree in gender and number. */
const RHYTHM_TEXT: Record<
  StreakFrequency,
  {
    label: string;
    history: string;
    unitOne: string;
    unitOther: string;
    saved: string;
    atRisk: string;
    start: string;
    grow: string;
    milestoneOne: string;
    milestoneOther: string;
    hint: string;
    target: string;
    switchWarning: string;
    planSaved: string;
    freezeInfo: string;
  }
> = {
  daily: {
    label: tr('Daily'),
    history: tr('Daily history'),
    unitOne: tr('day streak'),
    unitOther: tr('days streak'),
    saved: tr("You've saved today. Your streak is safe!"),
    atRisk: tr('Save any amount today or your streak ends at midnight.'),
    start: tr('Save today to start a new streak.'),
    grow: tr('Save today to grow your streak - you have until midnight.'),
    milestoneOne: tr('{left} more day to unlock the {n}-day streak'),
    milestoneOther: tr('{left} more days to unlock the {n}-day streak'),
    hint: tr('How often do you want to save? Your streak grows each day you save.'),
    target: tr('Target per day (optional)'),
    switchWarning: tr('Switching to a daily plan starts a new streak. Badges you earned are kept.'),
    planSaved: tr('Daily savings plan saved'),
    freezeInfo: tr('if you miss one day, a freeze keeps your streak alive automatically. You earn one for every 7 in a row (max 2).'),
  },
  weekly: {
    label: tr('Weekly'),
    history: tr('Weekly history'),
    unitOne: tr('week streak'),
    unitOther: tr('weeks streak'),
    saved: tr("You've saved this week. Your streak is safe!"),
    atRisk: tr('Save any amount this week or your streak ends at {date}.'),
    start: tr('Save this week to start a new streak.'),
    grow: tr('Save this week to grow your streak - you have until {date}.'),
    milestoneOne: tr('{left} more week to unlock the {n}-week streak'),
    milestoneOther: tr('{left} more weeks to unlock the {n}-week streak'),
    hint: tr('How often do you want to save? Your streak grows each week you save.'),
    target: tr('Target per week (optional)'),
    switchWarning: tr('Switching to a weekly plan starts a new streak. Badges you earned are kept.'),
    planSaved: tr('Weekly savings plan saved'),
    freezeInfo: tr('if you miss one week, a freeze keeps your streak alive automatically. You earn one for every 7 in a row (max 2).'),
  },
  monthly: {
    label: tr('Monthly'),
    history: tr('Monthly history'),
    unitOne: tr('month streak'),
    unitOther: tr('months streak'),
    saved: tr("You've saved this month. Your streak is safe!"),
    atRisk: tr('Save any amount this month or your streak ends at {date}.'),
    start: tr('Save this month to start a new streak.'),
    grow: tr('Save this month to grow your streak - you have until {date}.'),
    milestoneOne: tr('{left} more month to unlock the {n}-month streak'),
    milestoneOther: tr('{left} more months to unlock the {n}-month streak'),
    hint: tr('How often do you want to save? Your streak grows each month you save.'),
    target: tr('Target per month (optional)'),
    switchWarning: tr('Switching to a monthly plan starts a new streak. Badges you earned are kept.'),
    planSaved: tr('Monthly savings plan saved'),
    freezeInfo: tr('if you miss one month, a freeze keeps your streak alive automatically. You earn one for every 7 in a row (max 2).'),
  },
};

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
    TranslatePipe,
  ],
})
export class StreakPage implements OnInit {
  private readonly streakService = inject(StreakService);
  private readonly quickAddService = inject(QuickAddService);
  private readonly feedbackService = inject(FeedbackService);
  private readonly remindersService = inject(LocalRemindersService);
  private readonly i18n = inject(I18nService);

  summary: StreakSummary | null = null;
  loading = true;
  errorMessage = '';
  savingPlan = false;
  planFrequency: StreakFrequency = 'weekly';
  planTarget: number | null = null;
  readonly frequencies: StreakFrequency[] = ['daily', 'weekly', 'monthly'];
  /** Rhythm-dependent texts (English keys, shown through `| t`). */
  readonly text = RHYTHM_TEXT;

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

  /** The words after the big streak number: "days streak". */
  get streakUnit(): string {
    if (!this.summary) return '';
    const text = RHYTHM_TEXT[this.summary.frequency];
    return this.i18n.t(this.isSingular(this.summary.currentStreak) ? text.unitOne : text.unitOther);
  }

  get statusText(): string {
    const s = this.summary;
    if (!s) return '';
    const text = RHYTHM_TEXT[s.frequency];
    if (s.savedThisPeriod) return this.i18n.t(text.saved);
    if (s.atRisk) return this.i18n.t(text.atRisk, { date: this.endLabel });
    if (!s.currentStreak) return this.i18n.t(text.start);
    return this.i18n.t(text.grow, { date: this.endLabel });
  }

  /** When the current period ends (weekly and monthly; daily texts say "midnight" themselves). */
  get endLabel(): string {
    if (!this.summary) return '';
    const end = new Date(this.summary.periodEndsAt);
    return new Intl.DateTimeFormat(appLocale(), { weekday: 'long', day: 'numeric', month: 'short' }).format(end);
  }

  get milestoneText(): string {
    const s = this.summary;
    if (!s?.nextMilestone) return this.i18n.t('You reached the top milestone - legendary!');
    const left = s.nextMilestone - s.currentStreak;
    const text = RHYTHM_TEXT[s.frequency];
    return this.i18n.t(left === 1 ? text.milestoneOne : text.milestoneOther, { left, n: s.nextMilestone });
  }

  get freezeLabel(): string {
    const count = this.summary?.freezesAvailable ?? 0;
    return this.i18n.t(this.isSingular(count) ? '{n} freeze' : '{n} freezes', { n: count });
  }

  get freezeAriaLabel(): string {
    const count = this.summary?.freezesAvailable ?? 0;
    return this.i18n.t(this.isSingular(count) ? '{n} streak freeze' : '{n} streak freezes', { n: count });
  }

  /** Month dots come from the server as English abbreviations ("Nov"); format them from the key ("2026-11") instead. */
  periodLabel(period: StreakPeriod): string {
    const month = /^(\d{4})-(\d{2})$/.exec(period.key);
    if (!month) return period.label;
    return new Intl.DateTimeFormat(appLocale(), { month: 'short' }).format(new Date(Number(month[1]), Number(month[2]) - 1, 1));
  }

  /** French uses the singular for 0 and 1, English only for 1. */
  private isSingular(count: number): boolean {
    return count === 1 || (count === 0 && this.i18n.language === 'fr');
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
      await this.feedbackService.success(this.i18n.t(RHYTHM_TEXT[this.planFrequency].planSaved));
    } catch (error) {
      await this.feedbackService.error(error instanceof Error ? error.message : this.i18n.t('Could not save your plan.'));
    } finally {
      this.savingPlan = false;
    }
  }

  get planChanged(): boolean {
    return !!this.summary && (this.summary.frequency !== this.planFrequency || (this.summary.targetAmount || 0) !== (Number(this.planTarget) || 0));
  }

  money(amount: number): string {
    return `${this.summary?.currency ?? 'XAF'} ${Math.round(amount).toLocaleString(appLocale())}`;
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
      this.errorMessage = error instanceof Error ? error.message : this.i18n.t('We could not load your streak.');
    } finally {
      this.loading = false;
    }
  }
}
