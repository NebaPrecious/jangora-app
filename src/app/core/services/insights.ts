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

const CATEGORY_TIPS: Record<string, string> = {
  'Food & Drinks': 'Cooking at home a few more times this week will help.',
  Shopping: 'Try waiting 24 hours before non-essential buys.',
  Housing: 'Switch off lights and appliances you are not using.',
  Vehicle: 'Combine trips to use less fuel.',
  Transportation: 'Grouping trips or sharing rides can bring it down.',
  'Life & Entertainment': 'Look for free activities this weekend.',
  Communication: 'Check if a bundle or plan would cost you less.',
  Investments: 'Investing is good - just keep enough for daily needs.',
  'Financial expenses': 'Check for fees and charges you could avoid.',
  Health: 'Health comes first - plan a little more for it next month.',
  Other: "Give those 'Other' expenses a proper category to see where they go.",
};

function isToday(iso: string): boolean {
  const date = new Date(iso);
  const now = new Date();
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
}

/**
 * Picks the single most useful tip for the home screen from the user's data,
 * in priority order: overspending > approaching a limit > nothing logged today
 * > goal almost done > spending less than last month > general tip.
 */
export function buildDailyNudge(input: {
  evaluation: BudgetEvaluation | null;
  summary: ExpenseSummary | null;
  recent: Expense[];
  closestGoal: SavingsGoal | null;
}): DailyNudge {
  const { evaluation, summary, recent, closestGoal } = input;

  const over = evaluation?.categories.find((item) => item.status === 'over');
  if (over) {
    return {
      title: `Over budget on ${over.category}`,
      message: `You're ${Math.round(over.percentUsed - 100)}% over your ${over.category} budget. ${CATEGORY_TIPS[over.category] ?? ''}`.trim(),
      route: '/budget',
      actionLabel: 'See budget',
    };
  }

  const warning = evaluation?.categories.find((item) => item.status === 'warning');
  if (warning && evaluation) {
    return {
      title: `${warning.category} is at ${Math.round(warning.percentUsed)}%`,
      message: `${evaluation.daysLeft} ${evaluation.daysLeft === 1 ? 'day' : 'days'} left this ${evaluation.period === 'week' ? 'week' : 'month'}. Slowing down on ${warning.category.toLowerCase()} now keeps you on track.`,
      route: '/budget',
      actionLabel: 'See budget',
    };
  }

  if (!recent.some((expense) => isToday(expense.date))) {
    return {
      title: 'Log today in seconds',
      message: "You haven't added anything today. Tap + to record today's spending - it takes 3 taps.",
    };
  }

  if (closestGoal) {
    const progress = Math.round((Number(closestGoal.currentAmount) / Number(closestGoal.targetAmount || 1)) * 100);
    if (progress >= 75 && progress < 100) {
      return {
        title: 'Almost there!',
        message: `You're ${progress}% of the way to "${closestGoal.name}". One more push and it's done.`,
        route: `/savings/goals/${closestGoal.id}`,
        actionLabel: 'View goal',
      };
    }
  }

  if (summary && summary.previousMonthTotal > 0 && summary.totalSpentThisMonth < summary.previousMonthTotal) {
    const less = Math.round((1 - summary.totalSpentThisMonth / summary.previousMonthTotal) * 100);
    return {
      title: 'Spending is down',
      message: `You've spent ${less}% less than last month so far. Nice work - consider moving the difference to savings.`,
      route: '/expenses/analytics',
      actionLabel: 'See analytics',
    };
  }

  return {
    title: 'Daily tip',
    message: 'Pay yourself first: move a small amount to savings as soon as money comes in.',
    route: '/chat',
    actionLabel: 'Ask Jangora',
  };
}

export function greetingForHour(hour = new Date().getHours()): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}
