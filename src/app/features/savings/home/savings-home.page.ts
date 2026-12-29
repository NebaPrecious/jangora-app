import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonProgressBar, IonRefresher, IonRefresherContent, IonSpinner, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  calendarOutline,
  checkmarkCircleOutline,
  refreshOutline,
  flame,
  flameOutline,
  chevronForwardOutline,
  walletOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';

import { I18nService } from '../../../core/i18n/i18n.service';
import { appLocale } from '../../../core/i18n/locale';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { DailySavings, SavingsGoal, SavingsService, SavingsSummary } from '../../../core/services/savings.service';
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';

import { StreakFrequency, StreakService, StreakSummary } from '../../../core/services/streak.service';

/** Notes the app itself writes on daily savings entries (stored in English, shown translated). */
const APP_NOTES = new Set([tr('Daily savings'), tr('Catch up savings')]);

const STREAK_COUNT: Record<StreakFrequency, { one: string; other: string }> = {
  daily: { one: tr('{n} day streak'), other: tr('{n} days streak') },
  weekly: { one: tr('{n} week streak'), other: tr('{n} weeks streak') },
  monthly: { one: tr('{n} month streak'), other: tr('{n} months streak') },
};

const STREAK_TEXT: Record<StreakFrequency, { plan: string; saved: string; keepGoing: string }> = {
  daily: { plan: tr('Daily savings streak'), saved: tr('Saved this day · best {n}'), keepGoing: tr('Save this day to keep it going') },
  weekly: { plan: tr('Weekly savings streak'), saved: tr('Saved this week · best {n}'), keepGoing: tr('Save this week to keep it going') },
  monthly: { plan: tr('Monthly savings streak'), saved: tr('Saved this month · best {n}'), keepGoing: tr('Save this month to keep it going') },
};

@Component({
  selector: 'app-savings-home',
  standalone: true,
  imports: [CommonModule, IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonProgressBar, IonRefresher, IonRefresherContent, IonSpinner, IonToolbar, DashboardTabsComponent, TranslatePipe],
  templateUrl: './savings-home.page.html',
  styleUrls: ['./savings-home.page.scss'],
})
export class SavingsHomePage implements OnInit, OnDestroy {
  private readonly savingsService = inject(SavingsService);
  private readonly router = inject(Router);
  private readonly streakService = inject(StreakService);
  private readonly i18n = inject(I18nService);
  private refreshSubscription?: Subscription;

  goals: SavingsGoal[] = [];
  summary: SavingsSummary | null = null;
  isLoading = true;
  isRetrying = false;
  errorMessage = '';
  hasLoadedSuccessfully = false;

  constructor() {
    addIcons({
      addOutline,
      calendarOutline,
      checkmarkCircleOutline,
      refreshOutline,
      flame,
      flameOutline,
      chevronForwardOutline,
      walletOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.refreshSubscription = this.savingsService.refresh$.subscribe(() => {
      if (!this.isLoading) {
        void this.loadSavings(false);
      }
    });
    await this.loadSavings(true);
  }

  async ionViewWillEnter(): Promise<void> {
    await this.loadSavings(false);
  }

  /** Pull down to refresh. */
  async pullToRefresh(event: CustomEvent): Promise<void> {
    await this.loadSavings(false);
    (event.target as HTMLIonRefresherElement).complete();
  }

  ngOnDestroy(): void {
    this.refreshSubscription?.unsubscribe();
  }

  async loadSavings(showLoading = true): Promise<void> {
    this.isLoading = showLoading;
    this.isRetrying = !showLoading;
    this.errorMessage = '';

    try {
      const [goals, summary] = await Promise.all([this.savingsService.getGoals(), this.savingsService.getSummary()]);
      this.goals = goals;
      this.summary = summary;
      this.hasLoadedSuccessfully = true;
      this.streak = await this.streakService.getSummary().catch(() => this.streak);
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : this.i18n.t('We could not load your savings. Please try again.');
      this.hasLoadedSuccessfully = false;
    } finally {
      this.isLoading = false;
      this.isRetrying = false;
    }
  }

  createGoal(): void {
    void this.router.navigateByUrl('/savings/goals/new');
  }

  addSavings(): void {
    void this.router.navigateByUrl('/savings/add');
  }

  streak: StreakSummary | null = null;

  /** "3 days streak" (or "0 streak" before the streak has loaded). */
  get streakCountLabel(): string {
    const count = this.streak?.currentStreak || 0;
    if (!this.streak) return this.i18n.t('{n} streak', { n: count });
    const keys = STREAK_COUNT[this.streak.frequency];
    return this.i18n.t(this.isSingular(count) ? keys.one : keys.other, { n: count });
  }

  get streakPlanLabel(): string {
    return this.i18n.t(STREAK_TEXT[this.streak?.frequency ?? 'weekly'].plan);
  }

  get streakHint(): string {
    if (!this.streak) return this.i18n.t('Badges, freezes and your streak calendar');
    const text = STREAK_TEXT[this.streak.frequency];
    if (this.streak.savedThisPeriod) return this.i18n.t(text.saved, { n: this.streak.longestStreak });
    return this.i18n.t(this.streak.atRisk ? 'Save today to keep your streak!' : text.keepGoing);
  }

  goalsLoadedLabel(): string {
    return this.i18n.t(this.goals.length === 1 ? '{n} goal loaded' : '{n} goals loaded', { n: this.goals.length });
  }

  /** French uses the singular for 0 and 1, English only for 1. */
  private isSingular(count: number): boolean {
    return count === 1 || (count === 0 && this.i18n.language === 'fr');
  }

  openStreak(): void {
    void this.router.navigateByUrl('/savings/streak');
  }

  openDailySavings(): void {
    void this.router.navigateByUrl('/savings/daily');
  }

  openGoal(goal: SavingsGoal): void {
    void this.router.navigateByUrl(`/savings/goals/${goal.id}`);
  }

  progress(goal: SavingsGoal): number {
    const target = Number(goal.targetAmount || 0);
    if (!target) return 0;
    return Math.max(0, Math.min(Number(goal.currentAmount || 0) / target, 1));
  }

  progressLabel(goal: SavingsGoal): number {
    return Math.round(this.progress(goal) * 100);
  }

  formatMoney(amount: string | number, currency = this.goals[0]?.currency || this.summary?.plan?.currency || 'XAF'): string {
    return `${currency} ${Number(amount || 0).toLocaleString(appLocale())}`;
  }

  formatDate(date: string | null): string {
    if (!date) return this.i18n.t('No target date');
    return new Intl.DateTimeFormat(appLocale(), { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(date));
  }

  formatEntry(entry: DailySavings): string {
    const note = entry.note && APP_NOTES.has(entry.note) ? this.i18n.t(entry.note) : entry.note;
    return `${this.formatDate(entry.date)}${note ? ' · ' + note : ''}`;
  }

  trackByGoalId(_: number, goal: SavingsGoal): string {
    return goal.id;
  }

  trackByEntryId(_: number, entry: DailySavings): string {
    return entry.id;
  }
}
