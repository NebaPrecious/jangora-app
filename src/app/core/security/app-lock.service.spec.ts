import { TestBed } from '@angular/core/testing';

import { AuthService } from '../auth/auth.service';
import { AppLockService } from './app-lock.service';
import { sha256Hex } from './sha256';

describe('sha256Hex', () => {
  it('matches the standard test vectors', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('AppLockService', () => {
  let service: AppLockService;

  beforeEach(() => {
    localStorage.removeItem('jangora-app-lock');
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { waitForAuthReady: () => Promise.resolve({ uid: 'u1' }), getCurrentUser: () => ({ uid: 'u1' }) },
        },
      ],
    });
    service = TestBed.inject(AppLockService);
  });

  afterEach(() => localStorage.removeItem('jangora-app-lock'));

  it('never stores the PIN in plain text', () => {
    service.enable('2580');
    const stored = localStorage.getItem('jangora-app-lock') ?? '';
    expect(stored).not.toContain('2580');
    expect(service.verifyPin('2580')).toBeTrue();
    expect(service.verifyPin('1111')).toBeFalse();
  });

  it('rejects PINs that are not 4 digits', () => {
    expect(() => service.enable('12')).toThrowError(/4 digits/);
    expect(() => service.enable('abcd')).toThrowError(/4 digits/);
  });

  it('locks on start when enabled and unlocks with the right PIN', async () => {
    service.enable('2580');
    await service.init();
    expect(service.isLocked).toBeTrue();
    expect(service.tryUnlock('0000')).toBe('wrong');
    expect(service.attemptsLeft).toBe(4);
    expect(service.tryUnlock('2580')).toBe('ok');
    expect(service.isLocked).toBeFalse();
  });

  it('blocks attempts for a while after 5 wrong PINs', () => {
    service.enable('2580');
    service.lockNow();
    for (let i = 0; i < 4; i++) expect(service.tryUnlock('0000')).toBe('wrong');
    expect(service.tryUnlock('0000')).toBe('locked-out');
    expect(service.lockoutSecondsLeft).toBeGreaterThan(0);
    expect(service.tryUnlock('2580')).toBe('locked-out');
  });

  it('respects the auto-lock delay', () => {
    service.enable('2580');
    service.setAutoLock(60);
    expect(service.shouldLockAfter(30_000)).toBeFalse();
    expect(service.shouldLockAfter(61_000)).toBeTrue();
    service.setAutoLock(0);
    expect(service.shouldLockAfter(1)).toBeTrue();
  });

  it('removes the lock when cleared (sign out / forgot PIN)', () => {
    service.enable('2580');
    service.setBiometrics(true);
    service.clear();
    expect(service.isEnabled).toBeFalse();
    expect(service.biometricsEnabled).toBeFalse();
  });
});
