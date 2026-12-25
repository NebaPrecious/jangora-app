import { TestBed } from '@angular/core/testing';

import { FeedbackService } from '../../../core/services/feedback.service';
import { LocalRemindersService } from '../../../core/services/local-reminders.service';
import { NotificationsService, defaultNotificationSettings } from '../../../core/services/notifications.service';
import { NotificationSettingsPage } from './notification-settings.page';

describe('NotificationSettingsPage', () => {
  let notificationsService: jasmine.SpyObj<NotificationsService>;
  let remindersService: { isSupported: boolean; sync: jasmine.Spy };
  let feedbackService: jasmine.SpyObj<FeedbackService>;

  async function createPage(): Promise<NotificationSettingsPage> {
    const fixture = TestBed.createComponent(NotificationSettingsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.componentInstance;
  }

  beforeEach(() => {
    notificationsService = jasmine.createSpyObj<NotificationsService>('NotificationsService', [
      'getSettings',
      'saveSettings',
      'getCachedSettings',
    ]);
    notificationsService.getSettings.and.resolveTo(defaultNotificationSettings());
    notificationsService.getCachedSettings.and.returnValue(null);
    remindersService = { isSupported: true, sync: jasmine.createSpy('sync').and.resolveTo('scheduled') };
    feedbackService = jasmine.createSpyObj<FeedbackService>('FeedbackService', ['success', 'error']);
    feedbackService.success.and.resolveTo();
    feedbackService.error.and.resolveTo();

    TestBed.configureTestingModule({
      imports: [NotificationSettingsPage],
      providers: [
        { provide: NotificationsService, useValue: notificationsService },
        { provide: LocalRemindersService, useValue: remindersService },
        { provide: FeedbackService, useValue: feedbackService },
      ],
    });
  });

  it('saves to the server and then updates the reminders on the phone', async () => {
    const saved = { ...defaultNotificationSettings(), dailySpendingTime: '21:00' };
    notificationsService.saveSettings.and.resolveTo(saved);
    const page = await createPage();

    await page.save();

    expect(remindersService.sync).toHaveBeenCalledWith(saved);
    expect(feedbackService.success).toHaveBeenCalled();
    expect(page.errorMessage).toBe('');
  });

  it('still updates the reminders on the phone when the server save fails', async () => {
    notificationsService.saveSettings.and.rejectWith(new Error('We could not save your notification settings. Please try again.'));
    const page = await createPage();
    page.settings.dailySpendingTime = '18:30';

    await page.save();

    expect(remindersService.sync).toHaveBeenCalledWith(jasmine.objectContaining({ dailySpendingTime: '18:30' }));
    expect(page.errorMessage).toContain('could not save your settings to your account');
    expect(page.saving).toBeFalse();
  });

  it('uses the settings saved on this device when the server cannot be reached', async () => {
    notificationsService.getSettings.and.rejectWith(new Error('We could not load your notification settings.'));
    notificationsService.getCachedSettings.and.returnValue({ ...defaultNotificationSettings(), dailySavingsTime: '06:45' });

    const page = await createPage();

    expect(page.settings.dailySavingsTime).toBe('06:45');
    expect(page.errorMessage).toBe('');
  });
});
