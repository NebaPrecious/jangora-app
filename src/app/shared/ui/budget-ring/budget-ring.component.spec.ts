import { BudgetRingComponent } from './budget-ring.component';

describe('BudgetRingComponent', () => {
  it('fills the ring in proportion to the budget used and caps at 100%', () => {
    const ring = new BudgetRingComponent();
    ring.percent = 50;
    expect(ring.dashOffset).toBeCloseTo(ring.circumference / 2, 3);
    ring.percent = 140;
    expect(ring.dashOffset).toBe(0);
    expect(ring.displayPercent).toBe(140);
  });
});
