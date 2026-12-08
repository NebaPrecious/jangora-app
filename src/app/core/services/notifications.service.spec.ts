import { defaultNotificationSettings, isWithinQuietHours } from './notifications.service';

describe('isWithinQuietHours', () => {
  it('handles quiet hours that cross midnight', () => {
    const settings = { ...defaultNotificationSettings(), quietHoursStart: '22:00', quietHoursEnd: '07:00' };
    expect(isWithinQuietHours('23:30', settings)).toBeTrue();
    expect(isWithinQuietHours('06:59', settings)).toBeTrue();
    expect(isWithinQuietHours('07:00', settings)).toBeFalse();
    expect(isWithinQuietHours('20:00', settings)).toBeFalse();
  });

  it('is never quiet when the setting is off', () => {
    const settings = { ...defaultNotificationSettings(), quietHoursEnabled: false };
    expect(isWithinQuietHours('23:30', settings)).toBeFalse();
  });
});
