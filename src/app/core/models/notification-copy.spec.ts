import { I18nService } from '../i18n/i18n.service';
import { createNotificationCopy } from './notification-copy';

describe('NotificationCopyBook', () => {
  /** English with the {name} slots filled, like I18nService in English. */
  const english = { t: (text: string, params?: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (slot, name: string) => String(params?.[name] ?? slot)) };
  const NotificationCopyBook = createNotificationCopy(english);

  it('writes budget alerts with the key numbers', () => {
    const warning = NotificationCopyBook.budgetWarning('Food', 92, 36800, 40000, 'XAF', 9);
    expect(warning.title).toBe('Food budget at 92%');
    expect(warning.body).toBe('XAF 3,200 left for the next 9 days. Spend carefully to stay on track.');
    const over = NotificationCopyBook.budgetExceeded('Food', 44500, 40000, 'XAF');
    expect(over.body).toContain('XAF 4,500 over');
  });

  it('keeps titles short enough for a lock screen', () => {
    const all = [
      NotificationCopyBook.welcome(),
      NotificationCopyBook.dailySpendingReminder(),
      NotificationCopyBook.dailySavingsReminder(),
      NotificationCopyBook.goalAchieved('Emergency fund', 200000, 'XAF'),
      NotificationCopyBook.streakAtRisk(4, 'weekly'),
      NotificationCopyBook.streakMilestone(7, 'daily'),
      NotificationCopyBook.badgeUnlocked('Goal getter', 'Complete a savings goal'),
      NotificationCopyBook.weeklyDigest(42000, 20000, 'XAF', -12),
      NotificationCopyBook.monthlyReport('October'),
    ];
    all.forEach((copy) => {
      expect(copy.title.length).toBeLessThanOrEqual(40);
      expect(copy.body.length).toBeLessThanOrEqual(110);
      expect(copy.body).not.toMatch(/!!|undefined|NaN/);
    });
    expect(NotificationCopyBook.badgesUnlocked(['First step', 'Planner', 'Ice cool']).title).toBe('3 new badges unlocked');
    expect(NotificationCopyBook.badgesUnlocked(['First step', 'Planner', 'Ice cool']).body).toBe('First step, Planner and 1 more. See all your badges in Streaks.');
    expect(NotificationCopyBook.streakAtRisk(4, 'weekly').body).toBe('Save any amount this week to keep your 4-week streak going.');
  });

  it('writes the reminders in French when the app is in French', () => {
    const french = new I18nService();
    spyOnProperty(french, 'language').and.returnValue('fr');
    const copy = createNotificationCopy(french);

    expect(copy.dailySpendingReminder().title).toBe('Notez vos dépenses du jour');
    expect(copy.streakAtRisk(4, 'weekly').body).toBe('Épargnez un montant cette semaine pour garder votre série de 4 semaines.');
  });
});
