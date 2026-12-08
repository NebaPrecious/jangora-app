import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { GoalPage, ONBOARDING_GOALS } from './goal.page';

describe('GoalPage', () => {
  let component: GoalPage;
  let fixture: ComponentFixture<GoalPage>;
  let router: { events: Subject<unknown>; navigateByUrl: jasmine.Spy };

  beforeEach(async () => {
    localStorage.removeItem('primaryGoals');
    router = { events: new Subject(), navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true) };

    await TestBed.configureTestingModule({
      imports: [GoalPage],
      providers: [{ provide: Router, useValue: router }],
    }).compileComponents();

    fixture = TestBed.createComponent(GoalPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem('primaryGoals');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('offers plain goal labels with no emoji', () => {
    expect([...component.goals]).toEqual([
      'Save More',
      'Budget Better',
      'Build Emergency Fund',
      'Grow Wealth',
      'Become Debt Free',
      'Increase My Income',
    ]);
    component.goals.forEach((goal) => {
      expect(/\p{Extended_Pictographic}/u.test(goal)).withContext(goal).toBeFalse();
    });
  });

  it('renders an icon next to every goal', () => {
    const cards = fixture.nativeElement.querySelectorAll('.goal-card') as NodeListOf<HTMLElement>;
    expect(cards.length).toBe(ONBOARDING_GOALS.length);
    cards.forEach((card, index) => {
      expect(card.textContent?.trim()).toBe(ONBOARDING_GOALS[index]);
      expect(card.querySelector('ion-icon')).not.toBeNull();
      expect(component.goalIcons[ONBOARDING_GOALS[index]]).toBeTruthy();
    });
  });

  it('saves the plain labels of the selected goals', async () => {
    const cards = fixture.nativeElement.querySelectorAll('.goal-card') as NodeListOf<HTMLButtonElement>;
    cards[0].click();
    cards[4].click();
    fixture.detectChanges();

    await component.continue();

    expect(JSON.parse(localStorage.getItem('primaryGoals') || '[]')).toEqual(['Save More', 'Become Debt Free']);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/currency');
  });
});
