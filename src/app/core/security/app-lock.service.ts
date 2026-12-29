import { Injectable, NgZone, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { I18nService } from '../i18n/i18n.service';
import { sha256Hex } from './sha256';

const STORAGE_KEY = 'jangora-app-lock';
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;
export const PIN_LENGTH = 4;

/** 0 = lock every time the app is left; otherwise seconds away before locking. */
export type AutoLockSeconds = 0 | 60 | 300;

interface LockSettings {
  enabled: boolean;
  salt: string;
  pinHash: string;
  biometrics: boolean;
  autoLockSeconds: AutoLockSeconds;
}

const DEFAULTS: LockSettings = { enabled: false, salt: '', pinHash: '', biometrics: false, autoLockSeconds: 0 };

/**
 * App lock (Privacy & security): a PIN - and optionally fingerprint / Face ID -
 * is needed to open Jangora, so nobody else can see balances on the phone.
 * The PIN is stored only on this device as a salted SHA-256 hash.
 */
@Injectable({
  providedIn: 'root',
})
export class AppLockService {
  private readonly authService = inject(AuthService);
  private readonly zone = inject(NgZone);
  private readonly i18n = inject(I18nService);

  private settings: LockSettings = this.read();
  private hiddenAt: number | null = null;
  private failedAttempts = 0;
  private lockedUntil = 0;
  private readonly lockedSubject = new BehaviorSubject<boolean>(false);
  readonly locked$ = this.lockedSubject.asObservable();

  /** Called once at start-up from AppComponent. */
  async init(): Promise<void> {
    const user = await this.authService.waitForAuthReady();
    if (this.settings.enabled && user) {
      this.lockedSubject.next(true);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.hiddenAt = Date.now();
        return;
      }
      if (this.hiddenAt !== null && this.shouldLockAfter(Date.now() - this.hiddenAt)) {
        this.zone.run(() => this.lockNow());
      }
      this.hiddenAt = null;
    });
  }

  get isEnabled(): boolean {
    return this.settings.enabled;
  }

  get biometricsEnabled(): boolean {
    return this.settings.enabled && this.settings.biometrics;
  }

  get autoLockSeconds(): AutoLockSeconds {
    return this.settings.autoLockSeconds;
  }

  get isLocked(): boolean {
    return this.lockedSubject.getValue();
  }

  /** Seconds left before another PIN attempt is allowed (after too many wrong tries). */
  get lockoutSecondsLeft(): number {
    return Math.max(0, Math.ceil((this.lockedUntil - Date.now()) / 1000));
  }

  enable(pin: string): void {
    this.assertPin(pin);
    const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
    this.settings = { ...this.settings, enabled: true, salt, pinHash: this.hash(pin, salt) };
    this.save();
  }

  changePin(pin: string): void {
    this.enable(pin);
  }

  disable(): void {
    this.settings = { ...DEFAULTS, autoLockSeconds: this.settings.autoLockSeconds };
    this.save();
    this.lockedSubject.next(false);
  }

  setBiometrics(enabled: boolean): void {
    this.settings = { ...this.settings, biometrics: enabled };
    this.save();
  }

  setAutoLock(seconds: AutoLockSeconds): void {
    this.settings = { ...this.settings, autoLockSeconds: seconds };
    this.save();
  }

  verifyPin(pin: string): boolean {
    if (!this.settings.enabled) return true;
    return this.hash(pin, this.settings.salt) === this.settings.pinHash;
  }

  /** Unlock attempt from the lock screen. Returns why it failed, if it did. */
  tryUnlock(pin: string): 'ok' | 'wrong' | 'locked-out' {
    if (this.lockoutSecondsLeft > 0) return 'locked-out';
    if (this.verifyPin(pin)) {
      this.failedAttempts = 0;
      this.lockedSubject.next(false);
      return 'ok';
    }
    this.failedAttempts++;
    if (this.failedAttempts >= MAX_ATTEMPTS) {
      this.failedAttempts = 0;
      this.lockedUntil = Date.now() + LOCKOUT_MS;
      return 'locked-out';
    }
    return 'wrong';
  }

  get attemptsLeft(): number {
    return MAX_ATTEMPTS - this.failedAttempts;
  }

  unlockWithBiometrics(): void {
    this.failedAttempts = 0;
    this.lockedSubject.next(false);
  }

  lockNow(): void {
    if (this.settings.enabled && this.authService.getCurrentUser()) {
      this.lockedSubject.next(true);
    }
  }

  /** "Forgot PIN" and sign-out both remove the lock from this device. */
  clear(): void {
    this.settings = { ...DEFAULTS };
    this.save();
    this.failedAttempts = 0;
    this.lockedUntil = 0;
    this.lockedSubject.next(false);
  }

  shouldLockAfter(awayMs: number): boolean {
    return this.settings.enabled && awayMs >= this.settings.autoLockSeconds * 1000;
  }

  private assertPin(pin: string): void {
    if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) {
      throw new Error(this.i18n.t('Your PIN must be {n} digits.', { n: PIN_LENGTH }));
    }
  }

  private hash(pin: string, salt: string): string {
    return sha256Hex(`jangora:${salt}:${pin}`);
  }

  private read(): LockSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<LockSettings>) } : { ...DEFAULTS };
    } catch {
      return { ...DEFAULTS };
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // storage unavailable
    }
  }
}
