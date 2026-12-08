import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';

import { AppNotification, NotificationsPage, NotificationsService } from '../../../core/services/notifications.service';
import { NotificationsInboxPage, timeAgo } from './notifications-inbox.page';

function item(id: string, overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id,
    type: 'budget_warning',
    title: `Title ${id}`,
    body: `Body ${id}`,
    route: '/budget',
    readAt: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function page(data: AppNotification[], meta: Partial<NotificationsPage['meta']> = {}): NotificationsPage {
  return { data, meta: { page: 1, limit: 30, total: data.length, totalPages: 1, unreadCount: data.filter((n) => !n.readAt).length, ...meta } };
}

describe('NotificationsInboxPage', () => {
  let fixture: ComponentFixture<NotificationsInboxPage>;
  let component: NotificationsInboxPage;
  let service: {
    unreadCount: number;
    getNotifications: jasmine.Spy;
    markRead: jasmine.Spy;
    markAllRead: jasmine.Spy;
  };

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;

  async function enter(): Promise<void> {
    fixture = TestBed.createComponent(NotificationsInboxPage);
    component = fixture.componentInstance;
    await component.ionViewWillEnter();
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = {
      unreadCount: 0,
      getNotifications: jasmine.createSpy('getNotifications').and.resolveTo(page([item('a'), item('b', { readAt: '2026-12-01T00:00:00.000Z' })])),
      markRead: jasmine.createSpy('markRead'),
      markAllRead: jasmine.createSpy('markAllRead').and.resolveTo(undefined),
    };

    TestBed.configureTestingModule({
      imports: [NotificationsInboxPage, RouterTestingModule],
      providers: [provideHttpClient(), { provide: NotificationsService, useValue: service }],
    });
  });

  it('lists notifications and flags the unread ones for screen readers', async () => {
    await enter();

    expect(root().querySelectorAll('.notification-row').length).toBe(2);
    expect(root().querySelectorAll('.notification-row.unread').length).toBe(1);
    expect(root().querySelector('.visually-hidden')?.textContent).toContain('unread');
    expect(root().querySelector('time')?.getAttribute('datetime')).toBeTruthy();
  });

  it('shows an empty state with no notifications', async () => {
    service.getNotifications.and.resolveTo(page([]));

    await enter();

    expect(root().querySelector('.empty')?.textContent).toContain("You're all caught up");
  });

  it('shows an error with a retry, then recovers', async () => {
    service.getNotifications.and.rejectWith(new Error('We could not load your notifications. Please try again.'));
    await enter();

    expect(root().querySelector('.error')?.textContent).toContain('could not load');

    service.getNotifications.and.resolveTo(page([item('a')]));
    (root().querySelector('.error button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(root().querySelector('.error')).toBeNull();
    expect(root().querySelectorAll('.notification-row').length).toBe(1);
  });

  it('marks a notification read and opens its screen when tapped', async () => {
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    service.markRead.and.callFake(async (n: AppNotification) => ({ ...n, readAt: '2026-12-02T00:00:00.000Z' }));
    service.unreadCount = 0;
    await enter();

    await component.open(component.notifications[0]);

    expect(service.markRead).toHaveBeenCalled();
    expect(component.notifications[0].readAt).toBeTruthy();
    expect(component.unreadCount).toBe(0);
    expect(navigate).toHaveBeenCalledWith('/budget');
  });

  it('still opens the screen when marking it read fails', async () => {
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    service.markRead.and.rejectWith(new Error('nope'));
    await enter();

    await component.open(component.notifications[0]);

    expect(component.notifications[0].readAt).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/budget');
  });

  it('does not mark an already read notification again and stays put without a route', async () => {
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    service.getNotifications.and.resolveTo(page([item('a', { readAt: '2026-12-01T00:00:00.000Z', route: null })]));
    await enter();

    await component.open(component.notifications[0]);

    expect(service.markRead).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('marks everything read', async () => {
    await enter();
    expect(root().querySelector('.mark-all')).not.toBeNull();

    (root().querySelector('.mark-all') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(service.markAllRead).toHaveBeenCalled();
    expect(component.unreadCount).toBe(0);
    expect(component.notifications.every((n) => !!n.readAt)).toBeTrue();
    expect(root().querySelector('.mark-all')).toBeNull();
  });

  it('shows an error if marking all read fails and keeps them unread', async () => {
    service.markAllRead.and.rejectWith(new Error('We could not mark your notifications as read. Please try again.'));
    await enter();

    await component.markAllRead();

    expect(component.errorMessage).toContain('could not mark');
    expect(component.unreadCount).toBe(1);
  });

  it('loads older notifications on request', async () => {
    service.getNotifications.and.resolveTo(page([item('a')], { page: 1, totalPages: 2 }));
    await enter();
    expect(component.hasMore).toBeTrue();

    service.getNotifications.and.resolveTo(page([item('c')], { page: 2, totalPages: 2 }));
    await component.loadMore();

    expect(service.getNotifications).toHaveBeenCalledWith(2, 30);
    expect(component.notifications.map((n) => n.id)).toEqual(['a', 'c']);
    expect(component.hasMore).toBeFalse();
  });
});

describe('timeAgo', () => {
  const now = new Date('2026-12-08T12:00:00.000Z');

  it('describes recent times', () => {
    expect(timeAgo('2026-12-08T11:59:40.000Z', now)).toBe('Just now');
    expect(timeAgo('2026-12-08T11:55:00.000Z', now)).toBe('5 min ago');
    expect(timeAgo('2026-12-08T09:00:00.000Z', now)).toBe('3 h ago');
  });

  it('describes days', () => {
    expect(timeAgo('2026-12-07T10:00:00.000Z', now)).toBe('Yesterday');
    expect(timeAgo('2026-12-05T12:00:00.000Z', now)).toBe('3 days ago');
  });

  it('falls back to a date for older ones and for bad input', () => {
    expect(timeAgo('2026-11-01T12:00:00.000Z', now)).toMatch(/1/);
    expect(timeAgo('not a date', now)).toBe('Just now');
  });
});
