import { ComponentFixture, TestBed } from '@angular/core/testing';

import { allNotificationsOn } from '../../../core/notifications/notification-types';
import { NotificationSwitchChange, NotificationSwitchesComponent } from './notification-switches.component';

describe('NotificationSwitchesComponent', () => {
  let fixture: ComponentFixture<NotificationSwitchesComponent>;
  let component: NotificationSwitchesComponent;

  const switches = (): HTMLInputElement[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[role="switch"]'));

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotificationSwitchesComponent] });
    fixture = TestBed.createComponent(NotificationSwitchesComponent);
    component = fixture.componentInstance;
    component.settings = { ...allNotificationsOn(), weekly_digest: false };
    fixture.detectChanges();
  });

  it('shows one labelled switch per type, reflecting the settings', () => {
    expect(switches().length).toBe(8);
    expect(switches().filter((input) => input.checked).length).toBe(7);
    expect(fixture.nativeElement.querySelector('label[for="notification-weekly_digest"]')?.textContent).toContain('Weekly digest');
    expect(switches().find((input) => input.id === 'notification-weekly_digest')?.checked).toBeFalse();
  });

  it('emits the type and new value when a switch is flipped', () => {
    const changes: NotificationSwitchChange[] = [];
    component.settingChange.subscribe((change) => changes.push(change));

    const digest = switches().find((input) => input.id === 'notification-weekly_digest')!;
    digest.checked = true;
    digest.dispatchEvent(new Event('change'));

    expect(changes).toEqual([{ type: 'weekly_digest', enabled: true }]);
  });

  it('disables every switch when disabled', () => {
    component.disabled = true;
    fixture.detectChanges();

    expect(switches().every((input) => input.disabled)).toBeTrue();
  });
});
