import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GoalPage } from './goal.page';

describe('GoalPage', () => {
  let component: GoalPage;
  let fixture: ComponentFixture<GoalPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(GoalPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('uses plain goal labels with icons instead of emojis', () => {
    expect(component.goals.map((goal) => goal.label)).toContain('Save More');
    expect(component.goals.every((goal) => /^[A-Za-z ]+$/.test(goal.label) && goal.icon.endsWith('-outline'))).toBeTrue();
  });

  it('toggles a goal on and off', () => {
    component.toggleGoal('Grow Wealth');
    expect(component.isSelected('Grow Wealth')).toBeTrue();
    component.toggleGoal('Grow Wealth');
    expect(component.isSelected('Grow Wealth')).toBeFalse();
  });
});
