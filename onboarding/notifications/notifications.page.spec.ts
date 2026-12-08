import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NotificationsPage } from './notifications.page';

describe('NotificationsPage', () => {
  let component: NotificationsPage;
  let fixture: ComponentFixture<NotificationsPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(NotificationsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('selects every option with Select all and clears them on a second tap', () => {
    component.toggleAll();
    expect(component.allSelected).toBeTrue();
    expect(component.selected.length).toBe(component.notifications.length);

    component.toggleAll();
    expect(component.selected).toEqual([]);
  });

  it('switches the button to Clear all once everything is picked one by one', () => {
    component.notifications.forEach((item) => component.toggle(item.title));
    expect(component.allSelected).toBeTrue();
  });
});
