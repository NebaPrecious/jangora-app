import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';

import { NotificationsPage } from './notifications.page';

describe('NotificationsPage', () => {
  let component: NotificationsPage;
  let fixture: ComponentFixture<NotificationsPage>;

  const switches = (): HTMLInputElement[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[role="switch"]'));

  function create(): void {
    TestBed.configureTestingModule({ imports: [NotificationsPage, RouterTestingModule] });
    fixture = TestBed.createComponent(NotificationsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => localStorage.removeItem('notificationSettings'));
  afterEach(() => localStorage.removeItem('notificationSettings'));

  it('should create', () => {
    create();
    expect(component).toBeTruthy();
  });

  it('starts with every notification type switched on', () => {
    create();

    expect(switches().length).toBe(8);
    expect(switches().every((input) => input.checked)).toBeTrue();
  });

  it('remembers earlier choices when coming back to the page', () => {
    localStorage.setItem('notificationSettings', JSON.stringify({ weekly_digest: false }));

    create();

    expect(component.settings.weekly_digest).toBeFalse();
    expect(component.settings.budget_warning).toBeTrue();
  });

  it('ignores unreadable saved choices', () => {
    localStorage.setItem('notificationSettings', '{not json');

    create();

    expect(switches().every((input) => input.checked)).toBeTrue();
  });

  it('saves the switches locally and moves on', async () => {
    create();
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);

    component.onSettingChange({ type: 'monthly_report', enabled: false });
    await component.continue();

    const saved = JSON.parse(localStorage.getItem('notificationSettings') || '{}');
    expect(saved.monthly_report).toBeFalse();
    expect(saved.goal_achieved).toBeTrue();
    expect(navigate).toHaveBeenCalledWith('/ai-introduction');
  });
});
