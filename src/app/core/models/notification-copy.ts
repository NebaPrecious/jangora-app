/**
 * Wording for every Jangora notification - push, on-device reminders and the
 * in-app alerts list - in one place so the tone stays consistent.
 * The backend should send the same titles/bodies for push (FCM).
 *
 * Style: short title that says what happened (max ~40 chars), body with the
 * key number and what to do next (max ~110 chars), no shouting, no emojis.
 */
import { appLocale } from '../i18n/locale';
import { Translator } from '../services/insights';
import { StreakFrequency } from '../services/streak.service';

export interface NotificationCopy {
  title: string;
  body: string;
}

const money = (amount: number, currency: string) => `${currency} ${Math.round(amount).toLocaleString(appLocale())}`;

/**
 * Builds the copy book in the app's language. Texts are written when they are asked for, so reminders
 * scheduled on the phone must be scheduled again after a language change (LocalRemindersService does it).
 */
export function createNotificationCopy(i18n: Translator) {
  return {
    welcome(): NotificationCopy {
      return { title: i18n.t('Welcome to Jangora'), body: i18n.t('Sample data is ready so you can explore. Add your own expenses any time.') };
    },

    dailySpendingReminder(): NotificationCopy {
      return { title: i18n.t("Log today's spending"), body: i18n.t('It takes 10 seconds and keeps your budget accurate.') };
    },

    dailySavingsReminder(): NotificationCopy {
      return { title: i18n.t('Time to save'), body: i18n.t('Put a little aside today - every amount moves you closer to your goals.') };
    },

    budgetWarning(category: string, percent: number, spent: number, budget: number, currency: string, daysLeft: number): NotificationCopy {
      const amount = money(Math.max(0, budget - spent), currency);
      return {
        title: i18n.t('{category} budget at {percent}%', { category: i18n.t(category), percent }),
        body:
          daysLeft === 1
            ? i18n.t('{amount} left for the next day. Spend carefully to stay on track.', { amount })
            : i18n.t('{amount} left for the next {n} days. Spend carefully to stay on track.', { amount, n: daysLeft }),
      };
    },

    budgetExceeded(category: string, spent: number, budget: number, currency: string): NotificationCopy {
      return {
        title: i18n.t('{category} budget exceeded', { category: i18n.t(category) }),
        body: i18n.t("You're {over} over your {budget} budget. Tap to review.", { over: money(spent - budget, currency), budget: money(budget, currency) }),
      };
    },

    goalAchieved(goalName: string, amount: number, currency: string): NotificationCopy {
      return {
        title: i18n.t('Goal reached: {goal}', { goal: goalName }),
        body: i18n.t('You saved {amount}. Well done - time to set your next goal.', { amount: money(amount, currency) }),
      };
    },

    streakAtRisk(count: number, frequency: StreakFrequency): NotificationCopy {
      return { title: i18n.t('Your streak ends tonight'), body: streakAtRiskBody(i18n, count, frequency) };
    },

    streakMilestone(count: number, frequency: StreakFrequency): NotificationCopy {
      return { title: streakUnlockedTitle(i18n, count, frequency), body: i18n.t('Great consistency. Keep saving to reach your next milestone.') };
    },

    badgeUnlocked(title: string, description: string): NotificationCopy {
      return {
        title: i18n.t('New badge: {title}', { title }),
        body: i18n.t('{description}. See all your badges in Streaks.', { description }),
      };
    },

    /** Used when several badges unlock at once, so the user gets one notification instead of many. */
    badgesUnlocked(titles: string[]): NotificationCopy {
      const shown = titles.slice(0, 2).join(', ');
      const more = titles.length - 2;
      return {
        title: i18n.t('{n} new badges unlocked', { n: titles.length }),
        body:
          more > 0
            ? i18n.t('{badges} and {n} more. See all your badges in Streaks.', { badges: shown, n: more })
            : i18n.t('{description}. See all your badges in Streaks.', { description: shown }),
      };
    },

    weeklyDigest(spent: number, saved: number, currency: string, changePercent: number): NotificationCopy {
      const params = { spent: money(spent, currency), saved: money(saved, currency), percent: Math.abs(changePercent) };
      const body =
        changePercent === 0
          ? i18n.t('Spent {spent} (the same as last week) and saved {saved}.', params)
          : changePercent > 0
            ? i18n.t('Spent {spent} ({percent}% more than last week) and saved {saved}.', params)
            : i18n.t('Spent {spent} ({percent}% less than last week) and saved {saved}.', params);
      return { title: i18n.t('Your week in review'), body };
    },

    monthlyReport(monthName: string): NotificationCopy {
      return { title: i18n.t('{month} report is ready', { month: monthName }), body: i18n.t('See where your money went and how your budget did.') };
    },
  };
}

export type NotificationCopyBook = ReturnType<typeof createNotificationCopy>;

function streakAtRiskBody(i18n: Translator, n: number, frequency: StreakFrequency): string {
  if (frequency === 'weekly') {
    return n === 1
      ? i18n.t('Save any amount this week to keep your 1-week streak going.')
      : i18n.t('Save any amount this week to keep your {n}-week streak going.', { n });
  }
  if (frequency === 'monthly') {
    return n === 1
      ? i18n.t('Save any amount this month to keep your 1-month streak going.')
      : i18n.t('Save any amount this month to keep your {n}-month streak going.', { n });
  }
  return n === 1
    ? i18n.t('Save any amount today to keep your 1-day streak going.')
    : i18n.t('Save any amount today to keep your {n}-day streak going.', { n });
}

function streakUnlockedTitle(i18n: Translator, n: number, frequency: StreakFrequency): string {
  if (frequency === 'weekly') return i18n.t('{n}-week streak unlocked', { n });
  if (frequency === 'monthly') return i18n.t('{n}-month streak unlocked', { n });
  return i18n.t('{n}-day streak unlocked', { n });
}
