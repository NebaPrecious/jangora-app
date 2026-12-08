/**
 * Wording for every Jangora notification - push, on-device reminders and the
 * in-app alerts list - in one place so the tone stays consistent.
 * The backend should send the same titles/bodies for push (FCM).
 *
 * Style: short title that says what happened (max ~40 chars), body with the
 * key number and what to do next (max ~110 chars), no shouting, no emojis.
 */
import { StreakFrequency, streakLabel } from '../services/streak.service';

export interface NotificationCopy {
  title: string;
  body: string;
}

const money = (amount: number, currency: string) => `${currency} ${Math.round(amount).toLocaleString('en-US')}`;
const periodWord = (frequency: StreakFrequency) => (frequency === 'daily' ? 'today' : frequency === 'weekly' ? 'this week' : 'this month');

export const NotificationCopyBook = {
  welcome(): NotificationCopy {
    return { title: 'Welcome to Jangora', body: 'Sample data is ready so you can explore. Add your own expenses any time.' };
  },

  dailySpendingReminder(): NotificationCopy {
    return { title: "Log today's spending", body: 'It takes 10 seconds and keeps your budget accurate.' };
  },

  dailySavingsReminder(): NotificationCopy {
    return { title: 'Time to save', body: 'Put a little aside today - every amount moves you closer to your goals.' };
  },

  budgetWarning(category: string, percent: number, spent: number, budget: number, currency: string, daysLeft: number): NotificationCopy {
    const left = Math.max(0, budget - spent);
    return {
      title: `${category} budget at ${percent}%`,
      body: `${money(left, currency)} left for the next ${daysLeft} day${daysLeft === 1 ? '' : 's'}. Spend carefully to stay on track.`,
    };
  },

  budgetExceeded(category: string, spent: number, budget: number, currency: string): NotificationCopy {
    return {
      title: `${category} budget exceeded`,
      body: `You're ${money(spent - budget, currency)} over your ${money(budget, currency)} budget. Tap to review.`,
    };
  },

  goalAchieved(goalName: string, amount: number, currency: string): NotificationCopy {
    return { title: `Goal reached: ${goalName}`, body: `You saved ${money(amount, currency)}. Well done - time to set your next goal.` };
  },

  streakAtRisk(count: number, frequency: StreakFrequency): NotificationCopy {
    return {
      title: 'Your streak ends tonight',
      body: `Save any amount ${periodWord(frequency)} to keep your ${streakLabel(count, frequency)} going.`,
    };
  },

  streakMilestone(count: number, frequency: StreakFrequency): NotificationCopy {
    return { title: `${streakLabel(count, frequency)} unlocked`, body: 'Great consistency. Keep saving to reach your next milestone.' };
  },

  badgeUnlocked(title: string, description: string): NotificationCopy {
    return { title: `New badge: ${title}`, body: `${description}. See all your badges in Streaks.` };
  },

  /** Used when several badges unlock at once, so the user gets one notification instead of many. */
  badgesUnlocked(titles: string[]): NotificationCopy {
    const shown = titles.slice(0, 2).join(', ');
    const more = titles.length > 2 ? ` and ${titles.length - 2} more` : '';
    return { title: `${titles.length} new badges unlocked`, body: `${shown}${more}. See all your badges in Streaks.` };
  },

  weeklyDigest(spent: number, saved: number, currency: string, changePercent: number): NotificationCopy {
    const trend = changePercent === 0 ? 'the same as' : `${Math.abs(changePercent)}% ${changePercent > 0 ? 'more than' : 'less than'}`;
    return { title: 'Your week in review', body: `Spent ${money(spent, currency)} (${trend} last week) and saved ${money(saved, currency)}.` };
  },

  monthlyReport(monthName: string): NotificationCopy {
    return { title: `${monthName} report is ready`, body: 'See where your money went and how your budget did.' };
  },
};
