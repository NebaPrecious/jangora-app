import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController } from '@ionic/angular/standalone';

import { AppLockService } from '../../../core/security/app-lock.service';
import { BiometricService } from '../../../core/security/biometric.service';
import { AccountService } from '../../../core/services/account.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { AvatarComponent } from '../../ui/avatar/avatar.component';
import { PinPadComponent } from '../pin-pad/pin-pad.component';
import { displayName, fullName } from '../../../core/models/user-name';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

/** Full-screen cover shown while the app is locked. */
@Component({
  selector: 'app-lock-screen',
  standalone: true,
  imports: [CommonModule, AvatarComponent, PinPadComponent, TranslatePipe],
  template: `
    <div class="lock" role="dialog" aria-modal="true" [attr.aria-label]="'Jangora is locked' | t">
      <img class="brand" src="assets/images/jangora-mark.png" alt="" aria-hidden="true" />
      <app-avatar [name]="name" [photoUrl]="photoUrl" [size]="76"></app-avatar>
      <h1>{{ 'Welcome back, {name}' | t: { name: firstName } }}</h1>
      <p>{{ 'Enter your PIN to unlock Jangora' | t }}</p>
      <app-pin-pad
        [error]="error"
        [disabled]="lockoutSeconds > 0"
        [biometricLabel]="biometricLabel"
        [biometricIcon]="biometricIcon"
        [biometricAriaLabel]="biometricAriaLabel"
        (complete)="submit($event)"
        (biometric)="useBiometrics()"></app-pin-pad>
      <button type="button" class="forgot" (click)="forgot()">{{ 'Forgot PIN?' | t }}</button>
    </div>
  `,
  styles: [
    `
      .lock {
        position: fixed;
        inset: 0;
        z-index: 50000;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background:
          radial-gradient(circle at 50% 0%, rgba(var(--ion-color-primary-rgb), 0.22), transparent 50%),
          var(--app-background), var(--ion-background-color, #ffffff);
        color: var(--app-text-heading);
        animation: lock-in 0.25s ease;
      }
      .brand {
        position: absolute;
        top: calc(24px + env(safe-area-inset-top));
        width: 40px;
        height: 40px;
        border-radius: 12px;
      }
      h1 {
        margin: 16px 0 4px;
        font-size: 24px;
        font-weight: 900;
      }
      p {
        margin: 0 0 18px;
        color: var(--app-text-body);
      }
      .forgot {
        min-height: 44px;
        margin-top: 18px;
        border: 0;
        background: transparent;
        color: var(--ion-color-secondary);
        font: inherit;
        font-weight: 800;
        cursor: pointer;
      }
      @keyframes lock-in {
        from { opacity: 0; }
        to { opacity: 1; }
      }
    `,
  ],
})
export class LockScreenComponent implements OnInit, OnDestroy {
  @ViewChild(PinPadComponent) pinPad?: PinPadComponent;

  private readonly appLock = inject(AppLockService);
  private readonly biometricService = inject(BiometricService);
  private readonly userState = inject(UserStateService);
  private readonly accountService = inject(AccountService);
  private readonly alertController = inject(AlertController);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);

  error = '';
  lockoutSeconds = 0;
  biometricLabel = '';
  biometricIcon = 'finger-print';
  biometricAriaLabel = '';
  private timer?: ReturnType<typeof setInterval>;

  get name(): string {
    const user = this.userState.getUser();
    return displayName(fullName(user?.firstName, user?.lastName));
  }

  get firstName(): string {
    return displayName(this.userState.getUser()?.firstName);
  }

  get photoUrl(): string | null {
    return this.userState.getUser()?.profileImageUrl ?? null;
  }

  async ngOnInit(): Promise<void> {
    if (this.appLock.biometricsEnabled) {
      const { available, kind } = await this.biometricService.check();
      if (available) {
        this.biometricLabel = this.biometricService.label(kind);
        this.biometricAriaLabel =
          kind === 'face'
            ? this.i18n.t('Unlock with Face ID')
            : kind === 'fingerprint'
              ? this.i18n.t('Unlock with fingerprint')
              : this.i18n.t('Unlock with biometrics');
        this.biometricIcon = kind === 'face' ? 'scan-outline' : 'finger-print';
        void this.useBiometrics();
      }
    }
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }

  submit(pin: string): void {
    const result = this.appLock.tryUnlock(pin);
    if (result === 'ok') return;
    this.pinPad?.reset(true);
    if (result === 'locked-out') {
      this.startLockoutCountdown();
    } else {
      const left = this.appLock.attemptsLeft;
      this.error =
        left === 1 ? this.i18n.t('Wrong PIN. 1 attempt left.') : this.i18n.t('Wrong PIN. {count} attempts left.', { count: left });
    }
  }

  async useBiometrics(): Promise<void> {
    if (await this.biometricService.verify(this.i18n.t('Unlock to view your finances'))) {
      this.appLock.unlockWithBiometrics();
    }
  }

  async forgot(): Promise<void> {
    const alert = await this.alertController.create({
      header: this.i18n.t('Forgot your PIN?'),
      message: this.i18n.t('For your security you\'ll need to sign in again with your email and password. Your data stays safe.'),
      buttons: [
        { text: this.i18n.t('Cancel'), role: 'cancel' },
        { text: this.i18n.t('Sign in again'), handler: () => void this.accountService.signOut() },
      ],
    });
    await alert.present();
  }

  private startLockoutCountdown(): void {
    clearInterval(this.timer);
    const tick = () => {
      this.lockoutSeconds = this.appLock.lockoutSecondsLeft;
      this.error = this.lockoutSeconds > 0 ? this.i18n.t('Too many attempts. Try again in {seconds}s.', { seconds: this.lockoutSeconds }) : '';
      if (!this.lockoutSeconds) clearInterval(this.timer);
    };
    tick();
    this.timer = setInterval(tick, 1000);
  }
}
