import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, ViewChild, inject } from '@angular/core';
import { IonContent, IonIcon, ModalController } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline } from 'ionicons/icons';

import { AppLockService } from '../../../core/security/app-lock.service';
import { PinPadComponent } from './pin-pad.component';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { tr } from '../../../core/i18n/marker';
import { I18nService } from '../../../core/i18n/i18n.service';

type Step = 'current' | 'new' | 'confirm';

/**
 * Modal to set or change the app-lock PIN.
 * mode 'set': new -> confirm. 'change': current -> new -> confirm. 'verify': current only.
 * Dismisses with role 'done' and the new PIN (or 'verified').
 */
@Component({
  selector: 'app-pin-setup',
  standalone: true,
  imports: [CommonModule, IonContent, IonIcon, PinPadComponent, TranslatePipe],
  template: `
    <ion-content class="pin-setup">
      <button type="button" class="close" [attr.aria-label]="'Cancel' | t" (click)="cancel()">
        <ion-icon name="close-outline" aria-hidden="true"></ion-icon>
      </button>
      <div class="body">
        <span class="badge">{{ stepNumber }}</span>
        <h1>{{ title | t }}</h1>
        <p>{{ subtitle | t }}</p>
        <app-pin-pad [error]="error | t" (complete)="onComplete($event)"></app-pin-pad>
      </div>
    </ion-content>
  `,
  styles: [
    `
      .pin-setup {
        --background: var(--app-glass-bg-strong);
      }
      .close {
        position: absolute;
        top: calc(14px + env(safe-area-inset-top));
        right: 14px;
        width: 48px;
        height: 48px;
        border: 0;
        border-radius: 14px;
        background: var(--app-surface-muted);
        color: var(--app-text-heading);
        font-size: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .body {
        min-height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 70px 24px 32px;
        text-align: center;
        color: var(--app-text-heading);
      }
      .badge {
        padding: 4px 12px;
        border-radius: 999px;
        background: rgba(var(--ion-color-primary-rgb), 0.14);
        color: var(--ion-color-secondary);
        font-size: 12px;
        font-weight: 800;
      }
      h1 {
        margin: 14px 0 6px;
        font-size: 24px;
        font-weight: 900;
      }
      p {
        margin: 0 0 22px;
        max-width: 300px;
        color: var(--app-text-body);
        line-height: 1.45;
      }
    `,
  ],
})
export class PinSetupComponent implements OnInit {
  @ViewChild(PinPadComponent) pinPad?: PinPadComponent;
  @Input() mode: 'set' | 'change' | 'verify' = 'set';

  private readonly modalController = inject(ModalController);
  private readonly appLock = inject(AppLockService);
  private readonly i18n = inject(I18nService);

  step: Step = 'new';
  /** English; shown through the translate pipe. */
  error = '';
  private firstPin = '';

  constructor() {
    addIcons({ closeOutline });
  }

  ngOnInit(): void {
    this.step = this.mode === 'set' ? 'new' : 'current';
  }

  /** Title and subtitle are English; the template translates them. */
  get title(): string {
    if (this.step === 'current') return tr('Enter your current PIN');
    return this.step === 'new' ? tr('Create a 4-digit PIN') : tr('Confirm your PIN');
  }

  get subtitle(): string {
    if (this.step === 'current') return this.mode === 'verify' ? tr('Confirm it is you to turn off app lock.') : tr('Confirm it is you before choosing a new PIN.');
    return this.step === 'new' ? tr('You\'ll use it to open Jangora. Avoid easy codes like 1234 or your birth year.') : tr('Enter the same PIN again.');
  }

  get stepNumber(): string {
    const steps: Step[] = this.mode === 'set' ? ['new', 'confirm'] : this.mode === 'change' ? ['current', 'new', 'confirm'] : ['current'];
    return this.i18n.t('Step {step} of {total}', { step: steps.indexOf(this.step) + 1, total: steps.length });
  }

  onComplete(pin: string): void {
    this.error = '';
    if (this.step === 'current') {
      if (!this.appLock.verifyPin(pin)) {
        this.error = 'That PIN is not correct.';
        this.pinPad?.reset(true);
        return;
      }
      if (this.mode === 'verify') {
        void this.modalController.dismiss('verified', 'done');
        return;
      }
      this.step = 'new';
      this.pinPad?.reset();
      return;
    }

    if (this.step === 'new') {
      if (/^(\d)\1+$/.test(pin) || ['1234', '4321', '0123'].includes(pin)) {
        this.error = 'That PIN is too easy to guess. Try another.';
        this.pinPad?.reset(true);
        return;
      }
      this.firstPin = pin;
      this.step = 'confirm';
      this.pinPad?.reset();
      return;
    }

    if (pin !== this.firstPin) {
      this.error = 'PINs didn\'t match. Start again.';
      this.firstPin = '';
      this.step = 'new';
      this.pinPad?.reset(true);
      return;
    }
    void this.modalController.dismiss(pin, 'done');
  }

  cancel(): void {
    void this.modalController.dismiss(null, 'cancel');
  }
}
