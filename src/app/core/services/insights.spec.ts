import { BudgetEvaluation } from './budget.service';
import { buildDailyNudge, greetingForHour, initialsFor } from './insights';

describe('insights', () => {
  const evaluation = (status: 'on-track' | 'warning' | 'over', percentUsed: number): BudgetEvaluation => ({
    period: 'month',
    periodStart: '',
    periodEnd: '',
    currency: 'XAF',
    totalBudget: 100,
    totalSpent: 50,
    remaining: 50,
    percentUsed: 50,
    status: 'on-track',
    daysLeft: 9,
    dailyAllowance: 5,
    categories: [{ category: 'Food & Drinks', budget: 100, spent: percentUsed, remaining: 100 - percentUsed, percentUsed, status }],
    suggestions: [],
  });

  it('puts overspending first', () => {
    const nudge = buildDailyNudge({ evaluation: evaluation('over', 130), summary: null, recent: [], closestGoal: null });
    expect(nudge.title).toBe('Over budget on Food & Drinks');
    expect(nudge.message).toContain('30% over');
    expect(nudge.route).toBe('/budget');
  });

  it('warns when a category is near its limit', () => {
    const nudge = buildDailyNudge({ evaluation: evaluation('warning', 85), summary: null, recent: [], closestGoal: null });
    expect(nudge.title).toBe('Food & Drinks is at 85%');
    expect(nudge.message).toContain('9 days left this month');
  });

  it('rounds the one-decimal percentages the server sends', () => {
    const over = buildDailyNudge({ evaluation: evaluation('over', 123.4), summary: null, recent: [], closestGoal: null });
    expect(over.message).toContain('23% over');

    const warning = buildDailyNudge({ evaluation: evaluation('warning', 72.6), summary: null, recent: [], closestGoal: null });
    expect(warning.title).toBe('Food & Drinks is at 73%');
  });

  it('talks about the week for a weekly evaluation', () => {
    const weekly = { ...evaluation('warning', 80), period: 'week' as const, daysLeft: 1 };
    const nudge = buildDailyNudge({ evaluation: weekly, summary: null, recent: [], closestGoal: null });
    expect(nudge.message).toContain('1 day left this week');
  });

  it('asks to log today when nothing was added today', () => {
    const nudge = buildDailyNudge({ evaluation: evaluation('on-track', 10), summary: null, recent: [], closestGoal: null });
    expect(nudge.title).toBe('Log today in seconds');
  });

  it('builds greetings and initials', () => {
    expect(greetingForHour(8)).toBe('Good morning');
    expect(greetingForHour(14)).toBe('Good afternoon');
    expect(greetingForHour(20)).toBe('Good evening');
    expect(initialsFor('Ama Tabi')).toBe('AT');
    expect(initialsFor('ama')).toBe('A');
    expect(initialsFor('  ')).toBe('?');
  });
});
