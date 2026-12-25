import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_BASE_URL } from '../api/api.config';
import {
  NotificationsService,
  defaultNotificationSettings,
  isWithinQuietHours,
  mapNotificationType,
} from './notifications.service';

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

describe('mapNotificationType', () => {
  it('maps the server snake_case types to the app kinds', () => {
    expect(mapNotificationType('daily_spending_reminder')).toBe('daily-spending');
    expect(mapNotificationType('daily_savings_nudge')).toBe('daily-savings');
    expect(mapNotificationType('budget_warning')).toBe('budget-warning');
    expect(mapNotificationType('budget_exceeded')).toBe('budget-exceeded');
    expect(mapNotificationType('weekly_digest')).toBe('weekly-digest');
    expect(mapNotificationType('monthly_report')).toBe('monthly-report');
    expect(mapNotificationType('savings_streak')).toBe('savings-streak');
    expect(mapNotificationType('goal_achieved')).toBe('goal-achieved');
    expect(mapNotificationType('something_new')).toBe('system');
  });
});

describe('NotificationsService', () => {
  let service: NotificationsService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.removeItem('jangora.notificationSettings');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(NotificationsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem('jangora.notificationSettings');
  });

  it('reads the paged list and maps readAt and types', async () => {
    const result = service.getNotificationPage(2, 10);
    const request = http.expectOne((req) => req.url === `${API_BASE_URL}/notifications`);
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('limit')).toBe('10');
    request.flush({
      data: [
        { id: 'n1', type: 'budget_warning', title: 'Careful', body: '90% used', route: '/budget', readAt: null, createdAt: '2026-12-25T08:00:00Z' },
        { id: 'n2', type: 'goal_achieved', title: 'Done', body: 'Goal reached', route: null, readAt: '2026-12-24T08:00:00Z', createdAt: '2026-12-24T07:00:00Z' },
      ],
      meta: { page: 2, limit: 10, total: 12, totalPages: 2, unreadCount: 5 },
    });

    const page = await result;
    expect(page.items.map((item) => [item.type, item.read])).toEqual([
      ['budget-warning', false],
      ['goal-achieved', true],
    ]);
    expect(page.totalPages).toBe(2);
    expect(page.unreadCount).toBe(5);
    expect(service.unreadCount).toBe(5);
  });

  it('refreshes the badge from GET /notifications/unread-count and keeps it on failure', async () => {
    const first = service.refreshUnreadCount();
    http.expectOne(`${API_BASE_URL}/notifications/unread-count`).flush({ unreadCount: 3 });
    await first;
    expect(service.unreadCount).toBe(3);

    const second = service.refreshUnreadCount();
    http.expectOne(`${API_BASE_URL}/notifications/unread-count`).flush({}, { status: 500, statusText: 'Server Error' });
    await second;
    expect(service.unreadCount).toBe(3);
  });

  it('marks one alert read with POST and all alerts with POST read-all', async () => {
    const refreshed = service.refreshUnreadCount();
    http.expectOne(`${API_BASE_URL}/notifications/unread-count`).flush({ unreadCount: 2 });
    await refreshed;

    const one = service.markAsRead('n1');
    const markOne = http.expectOne(`${API_BASE_URL}/notifications/n1/read`);
    expect(markOne.request.method).toBe('POST');
    markOne.flush({});
    await one;
    expect(service.unreadCount).toBe(1);

    const all = service.markAllAsRead();
    const markAll = http.expectOne(`${API_BASE_URL}/notifications/read-all`);
    expect(markAll.request.method).toBe('POST');
    markAll.flush({ updated: 1 });
    await all;
    expect(service.unreadCount).toBe(0);
  });

  it('keeps the settings on this device even when saving to the server fails', async () => {
    const settings = { ...defaultNotificationSettings(), dailySpendingTime: '21:00' };
    const saved = service.saveSettings(settings);
    const request = http.expectOne(`${API_BASE_URL}/notifications/settings`);
    expect(request.request.method).toBe('PUT');
    request.flush({ message: 'boom' }, { status: 500, statusText: 'Server Error' });

    await expectAsync(saved).toBeRejectedWithError('We could not save your notification settings. Please try again.');
    expect(service.getCachedSettings()?.dailySpendingTime).toBe('21:00');
  });
});
