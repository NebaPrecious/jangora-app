import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { backspaceOutline, fingerPrint, scanOutline } from 'ionicons/icons';

import { PIN_LENGTH } from '../../../core/security/app-lock.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

/** Dots + number pad used by the lock screen and PIN setup. */
@Component({
  selector: 'app-pin-pad',
  standalone: true,
  imports: [CommonModule, IonIcon, TranslatePipe],
  template: `
    <div class="dots" [class.shake]="shaking" role="status" [attr.aria-label]="'{count} of {total} digits entered' | t: { count: digits.length, total: length }">
      <span *ngFor="let i of slots" class="dot" [class.filled]="i < digits.length"></span>
    </div>
    <p class="error" [class.visible]="!!error" role="alert">{{ error || ' ' }}</p>
    <div class="pad">
      <button type="button" class="key" *ngFor="let key of keys" (click)="press(key)" [disabled]="disabled" [attr.aria-label]="key">{{ key }}</button>
      <button
        type="button"
        class="key action"
        [class.invisible]="!biometricLabel"
        [disabled]="!biometricLabel || disabled"
        [attr.aria-label]="biometricAriaLabel || ('Unlock with {method}' | t: { method: biometricLabel })"
        (click)="biometric.emit()">
        <ion-icon [name]="biometricIcon" aria-hidden="true"></ion-icon>
      </button>
      <button type="button" class="key" (click)="press('0')" [disabled]="disabled" aria-label="0">0</button>
      <button type="button" class="key action" (click)="back()" [disabled]="disabled || !digits.length" [attr.aria-label]="'Delete digit' | t">
        <ion-icon name="backspace-outline" aria-hidden="true"></ion-icon>
      </button>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .dots {
        display: flex;
        justify-content: center;
        gap: 18px;
        margin: 8px 0 6px;
      }
      .dot {
        width: 16px;
        height: 16px;
        border-radius: 50%;
        border: 2px solid rgba(var(--ion-color-primary-rgb), 0.6);
        transition: background 0.15s ease, transform 0.15s ease;
      }
      .dot.filled {
        background: var(--ion-color-primary);
        border-color: var(--ion-color-primary);
        transform: scale(1.1);
      }
      .shake {
        animation: pin-shake 0.4s ease;
      }
      .error {
        min-height: 20px;
        margin: 6px 0 14px;
        color: #c0392b;
        font-size: 14px;
        font-weight: 700;
        text-align: center;
        opacity: 0;
      }
      .error.visible {
        opacity: 1;
      }
      .pad {
        display: grid;
        grid-template-columns: repeat(3, 72px);
        justify-content: center;
        gap: 14px 26px;
      }
      .key {
        width: 72px;
        height: 72px;
        border-radius: 50%;
        border: 0;
        background: var(--app-surface-muted);
        color: var(--app-text-heading);
        font: inherit;
        font-size: 28px;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: transform 0.08s ease, background 0.15s ease;
      }
      .key:active:not(:disabled) {
        transform: scale(0.94);
        background: rgba(var(--ion-color-primary-rgb), 0.2);
      }
      .key:disabled {
        opacity: 0.45;
        cursor: default;
      }
      .key.action {
        background: transparent;
        font-size: 30px;
        color: var(--ion-color-secondary);
      }
      .key.invisible {
        visibility: hidden;
      }
      @keyframes pin-shake {
        0%, 100% { transform: translateX(0); }
        20%, 60% { transform: translateX(-10px); }
        40%, 80% { transform: translateX(10px); }
      }
    `,
  ],
})
export class PinPadComponent {
  @Input() error = '';
  @Input() disabled = false;
  /** Set to show the fingerprint / face key, e.g. "Fingerprint". */
  @Input() biometricLabel = '';
  @Input() biometricIcon = 'finger-print';
  /** Full spoken label for the biometric key, e.g. "Unlock with fingerprint" (defaults to "Unlock with {label}"). */
  @Input() biometricAriaLabel = '';
  @Output() readonly complete = new EventEmitter<string>();
  @Output() readonly biometric = new EventEmitter<void>();

  readonly length = PIN_LENGTH;
  readonly slots = Array.from({ length: PIN_LENGTH }, (_, index) => index);
  readonly keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  digits = '';
  shaking = false;

  constructor() {
    addIcons({ backspaceOutline, fingerPrint, scanOutline });
  }

  press(key: string): void {
    if (this.disabled || this.digits.length >= this.length) return;
    this.digits += key;
    if (this.digits.length === this.length) {
      const pin = this.digits;
      // Let the last dot fill before handing over.
      setTimeout(() => this.complete.emit(pin), 120);
    }
  }

  back(): void {
    this.digits = this.digits.slice(0, -1);
  }

  /** Clears the dots; `shake` signals a wrong PIN. */
  reset(shake = false): void {
    this.digits = '';
    if (shake) {
      this.shaking = true;
      setTimeout(() => (this.shaking = false), 450);
    }
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (/^\d$/.test(event.key)) {
      this.press(event.key);
    } else if (event.key === 'Backspace') {
      this.back();
    }
  }
}
