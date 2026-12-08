import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AppNotification, NotificationsService } from './notifications.service';

const BASE = 'http://localhost:3000/notifications';

function notification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 'n1',
    type: 'budget_warning',
    title: 'Budget warning',
    body: 'You used 70%',
    route: '/budget',
    readAt: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('NotificationsService', () => {
  let service: NotificationsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(NotificationsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads a page and updates the unread badge from it', async () => {
    const promise = service.getNotifications(2, 10);
    const request = http.expectOne((req) => req.url === BASE);
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('limit')).toBe('10');
    request.flush({ data: [notification()], meta: { page: 2, limit: 10, total: 11, totalPages: 2, unreadCount: 4 } });

    await promise;

    expect(service.unreadCount).toBe(4);
  });

  it('shows a friendly error when the list cannot be loaded', async () => {
    const promise = service.getNotifications();
    http.expectOne((req) => req.url === BASE).flush('x', { status: 500, statusText: 'Server Error' });

    await expectAsync(promise).toBeRejectedWithError('We could not load your notifications. Please try again.');
  });

  it('refreshes the unread count', async () => {
    const emitted: number[] = [];
    service.unreadCount$.subscribe((count) => emitted.push(count));

    const promise = service.refreshUnreadCount();
    http.expectOne(`${BASE}/unread-count`).flush({ unreadCount: 3 });

    await expectAsync(promise).toBeResolvedTo(3);
    expect(emitted).toEqual([0, 3]);
  });

  it('keeps the last count when the refresh fails', async () => {
    const first = service.refreshUnreadCount();
    http.expectOne(`${BASE}/unread-count`).flush({ unreadCount: 5 });
    await first;

    const second = service.refreshUnreadCount();
    http.expectOne(`${BASE}/unread-count`).flush('x', { status: 500, statusText: 'Server Error' });

    await expectAsync(second).toBeResolvedTo(5);
  });

  it('lowers the badge by one when an unread notification is marked read', async () => {
    const seed = service.refreshUnreadCount();
    http.expectOne(`${BASE}/unread-count`).flush({ unreadCount: 2 });
    await seed;

    const promise = service.markRead(notification());
    const request = http.expectOne(`${BASE}/n1/read`);
    expect(request.request.method).toBe('POST');
    request.flush(notification({ readAt: '2026-12-01T11:00:00.000Z' }));

    expect((await promise).readAt).toBeTruthy();
    expect(service.unreadCount).toBe(1);
  });

  it('does not lower the badge for one that was already read', async () => {
    const seed = service.refreshUnreadCount();
    http.expectOne(`${BASE}/unread-count`).flush({ unreadCount: 2 });
    await seed;

    const promise = service.markRead(notification({ readAt: '2026-12-01T10:30:00.000Z' }));
    http.expectOne(`${BASE}/n1/read`).flush(notification({ readAt: '2026-12-01T10:30:00.000Z' }));
    await promise;

    expect(service.unreadCount).toBe(2);
  });

  it('never lets the badge go below zero', async () => {
    const promise = service.markRead(notification());
    http.expectOne(`${BASE}/n1/read`).flush(notification({ readAt: '2026-12-01T11:00:00.000Z' }));
    await promise;

    expect(service.unreadCount).toBe(0);
  });

  it('leaves the badge alone when marking one read fails', async () => {
    const seed = service.refreshUnreadCount();
    http.expectOne(`${BASE}/unread-count`).flush({ unreadCount: 2 });
    await seed;

    const promise = service.markRead(notification());
    http.expectOne(`${BASE}/n1/read`).flush('x', { status: 500, statusText: 'Server Error' });

    await expectAsync(promise).toBeRejectedWithError('We could not update that notification. Please try again.');
    expect(service.unreadCount).toBe(2);
  });

  it('clears the badge after marking all read', async () => {
    const seed = service.refreshUnreadCount();
    http.expectOne(`${BASE}/unread-count`).flush({ unreadCount: 7 });
    await seed;

    const promise = service.markAllRead();
    const request = http.expectOne(`${BASE}/read-all`);
    expect(request.request.method).toBe('POST');
    request.flush({});
    await promise;

    expect(service.unreadCount).toBe(0);
  });

  it('keeps the badge when marking all read fails', async () => {
    const seed = service.refreshUnreadCount();
    http.expectOne(`${BASE}/unread-count`).flush({ unreadCount: 7 });
    await seed;

    const promise = service.markAllRead();
    http.expectOne(`${BASE}/read-all`).flush('x', { status: 500, statusText: 'Server Error' });

    await expectAsync(promise).toBeRejectedWithError('We could not mark your notifications as read. Please try again.');
    expect(service.unreadCount).toBe(7);
  });

  it('forgets the badge on reset', async () => {
    const seed = service.refreshUnreadCount();
    http.expectOne(`${BASE}/unread-count`).flush({ unreadCount: 7 });
    await seed;

    service.reset();

    expect(service.unreadCount).toBe(0);
  });
});
