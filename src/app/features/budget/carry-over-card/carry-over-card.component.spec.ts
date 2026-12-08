import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CarryOverCardComponent } from './carry-over-card.component';

describe('CarryOverCardComponent', () => {
  let fixture: ComponentFixture<CarryOverCardComponent>;
  let component: CarryOverCardComponent;
  const offer = { available: true, currency: 'XAF', month: 11, year: 2026, totalBudget: 100000, spent: 35000, amount: 65000 };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CarryOverCardComponent] }).compileComponents();
    fixture = TestBed.createComponent(CarryOverCardComponent);
    component = fixture.componentInstance;
    component.offer = offer;
    fixture.detectChanges();
  });

  const button = (selector: string): HTMLButtonElement => fixture.nativeElement.querySelector(selector);

  it('names the amount and the month it is left over from', () => {
    const heading = fixture.nativeElement.querySelector('h2').textContent;

    expect(heading).toContain('XAF');
    expect(heading).toContain('65,000');
    expect(heading).toContain('November');
  });

  it('asks before moving: the buttons emit, nothing moves by itself', () => {
    const moves = jasmine.createSpy('move');
    const dismissals = jasmine.createSpy('dismiss');
    component.move.subscribe(moves);
    component.dismiss.subscribe(dismissals);

    expect(moves).not.toHaveBeenCalled();
    button('.carry-move').click();
    button('.carry-dismiss').click();

    expect(moves).toHaveBeenCalledTimes(1);
    expect(dismissals).toHaveBeenCalledTimes(1);
  });

  it('disables both buttons while moving, and shows an error when there is one', () => {
    component.busy = true;
    component.errorMessage = 'We could not move your unused budget to savings. Please try again.';
    fixture.detectChanges();

    expect(button('.carry-move').disabled).toBeTrue();
    expect(button('.carry-dismiss').disabled).toBeTrue();
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('could not move');
  });
});
