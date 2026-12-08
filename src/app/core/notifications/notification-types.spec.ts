import {
  NOTIFICATION_TYPES,
  allNotificationsOn,
  countEnabled,
  notificationIcon,
  toNotificationSettings,
} from './notification-types';

describe('notification types', () => {
  it('lists all eight types', () => {
    expect(NOTIFICATION_TYPES.length).toBe(8);
  });

  it('turns every type on by default', () => {
    const settings = allNotificationsOn();

    expect(NOTIFICATION_TYPES.every((type) => settings[type] === true)).toBeTrue();
  });

  it('keeps saved true/false values and fills the rest from the fallback', () => {
    const settings = toNotificationSettings({ weekly_digest: false, budget_warning: 'no', unknown: true });

    expect(settings.weekly_digest).toBeFalse();
    expect(settings.budget_warning).toBeTrue();
    expect(Object.keys(settings).sort()).toEqual([...NOTIFICATION_TYPES].sort());
  });

  it('uses the given fallback for missing values', () => {
    const off = { ...allNotificationsOn(), weekly_digest: false };

    expect(toNotificationSettings(undefined, off).weekly_digest).toBeFalse();
    expect(toNotificationSettings(null).weekly_digest).toBeTrue();
  });

  it('counts the enabled types', () => {
    expect(countEnabled(allNotificationsOn())).toBe(8);
    expect(countEnabled({ ...allNotificationsOn(), weekly_digest: false, monthly_report: false })).toBe(6);
  });

  it('finds an icon for a type and falls back for unknown ones', () => {
    expect(notificationIcon('savings_streak')).toBe('flame-outline');
    expect(notificationIcon('something_else')).toBe('notifications-outline');
  });
});
