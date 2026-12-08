import { EXPENSE_CATEGORIES, categoryInfo, isDefaultCategory, normalizeCategory } from './categories';

describe('expense categories', () => {
  it('has the 11 default categories in order', () => {
    expect(EXPENSE_CATEGORIES.map((item) => item.id)).toEqual([
      'Food & Drinks',
      'Shopping',
      'Housing',
      'Vehicle',
      'Transportation',
      'Life & Entertainment',
      'Communication',
      'Investments',
      'Financial expenses',
      'Health',
      'Other',
    ]);
    EXPENSE_CATEGORIES.forEach((item) => expect(item.hint).toBeTruthy());
  });

  it('shows old category names under the new ones', () => {
    expect(normalizeCategory('Food')).toBe('Food & Drinks');
    expect(normalizeCategory('Transport')).toBe('Transportation');
    expect(normalizeCategory('Bills')).toBe('Housing');
    expect(normalizeCategory('Entertainment')).toBe('Life & Entertainment');
    expect(normalizeCategory('Health')).toBe('Health');
    expect(categoryInfo('Bills').icon).toBe('home-outline');
    expect(isDefaultCategory('Transport')).toBeTrue();
  });
});
