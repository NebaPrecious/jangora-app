import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonTitle,
  IonToggle,
  IonToolbar,
  ModalController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  chevronForwardOutline,
  eyeOffOutline,
  fingerPrint,
  informationCircleOutline,
  keypadOutline,
  lockClosedOutline,
  scanOutline,
  timerOutline,
} from 'ionicons/icons';

import { I18nService } from '../../../core/i18n/i18n.service';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { AppLockService, AutoLockSeconds } from '../../../core/security/app-lock.service';
import { BiometricKind, BiometricService } from '../../../core/security/biometric.service';
import { BalancePrivacyService } from '../../../core/services/balance-privacy.service';
import { FeedbackService } from '../../../core/services/feedback.service';
import { PinSetupComponent } from '../../../shared/components/pin-pad/pin-setup.component';

/** Privacy & security: app lock (PIN + biometrics), auto-lock timer, hide balances. */
@Component({
  selector: 'app-privacy',
  standalone: true,
  templateUrl: './privacy.page.html',
  styleUrls: ['./privacy.page.scss'],
  imports: [CommonModule, FormsModule, IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonTitle, IonToggle, IonToolbar, TranslatePipe],
})
export class PrivacyPage implements OnInit {
  private readonly appLock = inject(AppLockService);
  private readonly biometricService = inject(BiometricService);
  private readonly balancePrivacy = inject(BalancePrivacyService);
  private readonly modalController = inject(ModalController);
  private readonly feedbackService = inject(FeedbackService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);

  lockEnabled = false;
  biometricsEnabled = false;
  biometricsAvailable = false;
  biometricKind: BiometricKind = 'biometrics';
  autoLock: AutoLockSeconds = 0;
  hideBalances = false;

  readonly autoLockOptions: Array<{ value: AutoLockSeconds; label: string }> = [
    { value: 0, label: tr('Immediately') },
    { value: 60, label: tr('After 1 min') },
    { value: 300, label: tr('After 5 min') },
  ];

  constructor() {
    addIcons({
      chevronForwardOutline,
      eyeOffOutline,
      fingerPrint,
      informationCircleOutline,
      keypadOutline,
      lockClosedOutline,
      scanOutline,
      timerOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.refresh();
    const { available, kind } = await this.biometricService.check();
    this.biometricsAvailable = available;
    this.biometricKind = kind;
  }

  /** English text, shown through `| t`; one text per kind so the French can read naturally. */
  get unlockWithLabel(): string {
    return this.biometricKind === 'face'
      ? tr('Unlock with Face ID')
      : this.biometricKind === 'fingerprint'
        ? tr('Unlock with fingerprint')
        : tr('Unlock with biometrics');
  }

  private get biometricPrompt(): string {
    return this.biometricKind === 'face'
      ? this.i18n.t('Use Face ID to unlock Jangora')
      : this.biometricKind === 'fingerprint'
        ? this.i18n.t('Use your fingerprint to unlock Jangora')
        : this.i18n.t('Use biometrics to unlock Jangora');
  }

  async toggleLock(event: CustomEvent<{ checked: boolean }>): Promise<void> {
    const wantOn = event.detail.checked;
    if (wantOn === this.appLock.isEnabled) return;

    const pin = await this.askPin(wantOn ? 'set' : 'verify');
    if (!pin) {
      this.refresh(); // cancelled - put the toggle back
      return;
    }
    if (wantOn) {
      this.appLock.enable(pin);
      await this.feedbackService.success(this.i18n.t('App lock is on'));
    } else {
      this.appLock.disable();
      await this.feedbackService.success(this.i18n.t('App lock is off'));
    }
    this.refresh();
  }

  async changePin(): Promise<void> {
    const pin = await this.askPin('change');
    if (pin) {
      this.appLock.changePin(pin);
      await this.feedbackService.success(this.i18n.t('PIN changed'));
    }
  }

  async toggleBiometrics(event: CustomEvent<{ checked: boolean }>): Promise<void> {
    const wantOn = event.detail.checked;
    if (wantOn && !(await this.biometricService.verify(this.biometricPrompt))) {
      this.refresh();
      return;
    }
    this.appLock.setBiometrics(wantOn);
    this.refresh();
  }

  setAutoLock(value: AutoLockSeconds): void {
    this.appLock.setAutoLock(value);
    this.autoLock = value;
  }

  toggleHideBalances(event: CustomEvent<{ checked: boolean }>): void {
    this.balancePrivacy.set(event.detail.checked);
    this.hideBalances = event.detail.checked;
  }

  openChangePassword(): void {
    void this.router.navigateByUrl('/settings/password');
  }

  private async askPin(mode: 'set' | 'change' | 'verify'): Promise<string | null> {
    const modal = await this.modalController.create({ component: PinSetupComponent, componentProps: { mode } });
    await modal.present();
    const { data, role } = await modal.onWillDismiss<string>();
    return role === 'done' ? data ?? null : null;
  }

  private refresh(): void {
    this.lockEnabled = this.appLock.isEnabled;
    this.biometricsEnabled = this.appLock.biometricsEnabled;
    this.autoLock = this.appLock.autoLockSeconds;
    this.hideBalances = this.balancePrivacy.hidden;
  }
}
