import { HttpClient } from '@angular/common/http';
import { toFriendlyApiError } from '../errors/network-error.util';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { I18nService } from '../i18n/i18n.service';

/**
 * Savings streaks, Duolingo style.
 *
 * Streak endpoints (the server works out the streak, so it is the same on every device):
 *   GET /savings/streak                                   -> StreakSummary
 *   PUT /savings/streak/plan { frequency, targetAmount }  -> StreakSummary
 * A period counts as "saved" when the user records any saving in it. One missed
 * period is covered automatically by a streak freeze if one is available.
 * Freezes: +1 for every 7 periods in a row (max 2).
 */
export type StreakFrequency = 'daily' | 'weekly' | 'monthly';
export type PeriodStatus = 'saved' | 'frozen' | 'missed' | 'current' | 'pending';

export interface StreakPeriod {
  key: string;
  label: string;
  status: PeriodStatus;
}

export interface Badge {
  id: string;
  title: string;
  description: string;
  icon: string;
  tier: 'bronze' | 'silver' | 'gold';
  unlockedAt: string | null;
  /** 0-1 progress towards unlocking. */
  progress: number;
}

export interface StreakSummary {
  frequency: StreakFrequency;
  targetAmount: number;
  currency: string;
  currentStreak: number;
  longestStreak: number;
  freezesAvailable: number;
  savedThisPeriod: boolean;
  /** True when the current period is not saved and ends within ~24h. */
  atRisk: boolean;
  periodEndsAt: string;
  nextMilestone: number | null;
  history: StreakPeriod[];
  badges: Badge[];
}

export const FREQUENCY_UNIT: Record<StreakFrequency, { singular: string; plural: string; adjective: string }> = {
  daily: { singular: 'day', plural: 'days', adjective: 'Daily' },
  weekly: { singular: 'week', plural: 'weeks', adjective: 'Weekly' },
  monthly: { singular: 'month', plural: 'months', adjective: 'Monthly' },
};

export const STREAK_MILESTONES: Record<StreakFrequency, number[]> = {
  daily: [3, 7, 14, 30, 60, 100, 365],
  weekly: [2, 4, 8, 12, 26, 52],
  monthly: [2, 3, 6, 12, 24],
};

export function streakLabel(count: number, frequency: StreakFrequency): string {
  const unit = FREQUENCY_UNIT[frequency];
  return `${count}-${unit.singular} streak`;
}

@Injectable({
  providedIn: 'root',
})
export class StreakService {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  private readonly summarySubject = new BehaviorSubject<StreakSummary | null>(null);
  /** Last loaded summary (Home chip, menu). */
  readonly summary$ = this.summarySubject.asObservable();

  get latest(): StreakSummary | null {
    return this.summarySubject.getValue();
  }

  async getSummary(): Promise<StreakSummary> {
    try {
      const summary = await firstValueFrom(this.http.get<StreakSummary>(`${API_BASE_URL}/savings/streak`));
      this.summarySubject.next(summary);
      return summary;
    } catch (error) {
      throw this.friendly(error, this.i18n.t('We could not load your streak.'));
    }
  }

  async savePlan(frequency: StreakFrequency, targetAmount: number): Promise<StreakSummary> {
    try {
      const summary = await firstValueFrom(
        this.http.put<StreakSummary>(`${API_BASE_URL}/savings/streak/plan`, { frequency, targetAmount }),
      );
      this.summarySubject.next(summary);
      return summary;
    } catch (error) {
      throw this.friendly(error, this.i18n.t('We could not save your plan.'));
    }
  }

  private friendly(error: unknown, fallback: string): Error {
    return toFriendlyApiError(error, fallback);
  }
}
