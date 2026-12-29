import { TranslateParams } from '../i18n/i18n.service';
import { tr } from '../i18n/marker';
import { BudgetEvaluation } from './budget.service';
import { Expense, ExpenseSummary } from './expenses.service';
import { SavingsGoal } from './savings.service';

export interface DailyNudge {
  title: string;
  message: string;
  /** Optional page the nudge links to. */
  route?: string;
  actionLabel?: string;
}

/** Anything that can translate an English text, e.g. I18nService. */
export interface Translator {
  t(text: string, params?: TranslateParams): string;
}

const CATEGORY_TIPS: Record<string, string> = {
  'Food & Drinks': tr('Cooking at home a few more times this week will help.'),
  Shopping: tr('Try waiting 24 hours before non-essential buys.'),
  Housing: tr('Switch off lights and appliances you are not using.'),
  Vehicle: tr('Combine trips to use less fuel.'),
  Transportation: tr('Grouping trips or sharing rides can bring it down.'),
  'Life & Entertainment': tr('Look for free activities this weekend.'),
  Communication: tr('Check if a bundle or plan would cost you less.'),
  Investments: tr('Investing is good - just keep enough for daily needs.'),
  'Financial expenses': tr('Check for fees and charges you could avoid.'),
  Health: tr('Health comes first - plan a little more for it next month.'),
  Other: tr("Give those 'Other' expenses a proper category to see where they go."),
};

function isToday(iso: string): boolean {
  const date = new Date(iso);
  const now = new Date();
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
}

function daysLeftText(i18n: Translator, daysLeft: number, period: 'week' | 'month'): string {
  if (period === 'week') {
    return daysLeft === 1 ? i18n.t('1 day left this week.') : i18n.t('{n} days left this week.', { n: daysLeft });
  }
  return daysLeft === 1 ? i18n.t('1 day left this month.') : i18n.t('{n} days left this month.', { n: daysLeft });
}

/**
 * Picks the single most useful tip for the home screen from the user's data,
 * in priority order: overspending > approaching a limit > nothing logged today
 * > goal almost done > spending less than last month > general tip.
 * The texts are written in the app's language through `i18n`, so rebuild the nudge when the language changes.
 */
export function buildDailyNudge(
  input: {
    evaluation: BudgetEvaluation | null;
    summary: ExpenseSummary | null;
    recent: Expense[];
    closestGoal: SavingsGoal | null;
  },
  i18n: Translator,
): DailyNudge {
  const { evaluation, summary, recent, closestGoal } = input;

  const over = evaluation?.categories.find((item) => item.status === 'over');
  if (over) {
    const category = i18n.t(over.category);
    const tip = CATEGORY_TIPS[over.category];
    return {
      title: i18n.t('Over budget on {category}', { category }),
      message: `${i18n.t("You're {percent}% over your {category} budget.", { percent: Math.round(over.percentUsed - 100), category })} ${tip ? i18n.t(tip) : ''}`.trim(),
      route: '/budget',
      actionLabel: i18n.t('See budget'),
    };
  }

  const warning = evaluation?.categories.find((item) => item.status === 'warning');
  if (warning && evaluation) {
    const category = i18n.t(warning.category);
    return {
      title: i18n.t('{category} is at {percent}%', { category, percent: Math.round(warning.percentUsed) }),
      message: `${daysLeftText(i18n, evaluation.daysLeft, evaluation.period === 'week' ? 'week' : 'month')} ${i18n.t(
        'Slowing down on {category} now keeps you on track.',
        { category: category.toLowerCase() },
      )}`,
      route: '/budget',
      actionLabel: i18n.t('See budget'),
    };
  }

  if (!recent.some((expense) => isToday(expense.date))) {
    return {
      title: i18n.t('Log today in seconds'),
      message: i18n.t("You haven't added anything today. Tap + to record today's spending - it takes 3 taps."),
    };
  }

  if (closestGoal) {
    const progress = Math.round((Number(closestGoal.currentAmount) / Number(closestGoal.targetAmount || 1)) * 100);
    if (progress >= 75 && progress < 100) {
      return {
        title: i18n.t('Almost there!'),
        message: i18n.t('You\'re {progress}% of the way to "{goal}". One more push and it\'s done.', { progress, goal: closestGoal.name }),
        route: `/savings/goals/${closestGoal.id}`,
        actionLabel: i18n.t('View goal'),
      };
    }
  }

  if (summary && summary.previousMonthTotal > 0 && summary.totalSpentThisMonth < summary.previousMonthTotal) {
    const less = Math.round((1 - summary.totalSpentThisMonth / summary.previousMonthTotal) * 100);
    return {
      title: i18n.t('Spending is down'),
      message: i18n.t("You've spent {percent}% less than last month so far. Nice work - consider moving the difference to savings.", { percent: less }),
      route: '/expenses/analytics',
      actionLabel: i18n.t('See analytics'),
    };
  }

  return {
    title: i18n.t('Daily tip'),
    message: i18n.t('Pay yourself first: move a small amount to savings as soon as money comes in.'),
    route: '/chat',
    actionLabel: i18n.t('Ask Jangora'),
  };
}

/** Returns the English greeting; show it through `| t`. */
export function greetingForHour(hour = new Date().getHours()): string {
  if (hour < 12) return tr('Good morning');
  if (hour < 17) return tr('Good afternoon');
  return tr('Good evening');
}

export function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}
