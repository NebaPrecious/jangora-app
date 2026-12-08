import { DEFAULT_USER_NAME, displayName, fullName } from './user-name';

describe('user name', () => {
  it('uses the name the user entered', () => {
    expect(displayName(fullName('Ama', 'Tabi'))).toBe('Ama Tabi');
    expect(displayName('', 'Ama')).toBe('Ama');
  });

  it('falls back to Zano when no name was entered', () => {
    expect(DEFAULT_USER_NAME).toBe('Zano');
    expect(displayName(fullName('', null), undefined, '  ')).toBe('Zano');
  });
});
