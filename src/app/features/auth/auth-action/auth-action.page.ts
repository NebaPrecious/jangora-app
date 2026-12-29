import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonSpinner,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  checkmarkCircle,
  closeCircle,
  eyeOffOutline,
  eyeOutline,
  lockClosedOutline,
  mailOpenOutline,
} from 'ionicons/icons';

import { AuthService } from '../../../core/auth/auth.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { tr } from '../../../core/i18n/marker';

type ActionState = 'loading' | 'verified' | 'reset-form' | 'reset-done' | 'error';

/**
 * Branded handler for the links inside Firebase emails (verify email, reset password).
 *
 * To use it with real emails, set the action URL in Firebase Console:
 *   Authentication > Templates > (each template) > Edit > Customize action URL
 *   -> https://<app-domain>/auth/action
 * Until then Firebase shows its own plain hosted page.
 */
@Component({
  selector: 'app-auth-action',
  standalone: true,
  templateUrl: './auth-action.page.html',
  styleUrls: ['./auth-action.page.scss'],
  imports: [
    CommonModule,
    FormsModule,
    TranslatePipe,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonSpinner,
    IonToolbar,
  ],
})
export class AuthActionPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  state: ActionState = 'loading';
  mode = '';
  accountEmail = '';
  errorTitle = '';
  errorMessage = '';

  newPassword = '';
  confirmPassword = '';
  showPassword = false;
  saving = false;
  /** English; the template shows it through the translate pipe. */
  formError = '';

  private code = '';

  constructor() {
    addIcons({ alertCircleOutline, checkmarkCircle, closeCircle, eyeOffOutline, eyeOutline, lockClosedOutline, mailOpenOutline });
  }

  async ngOnInit(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    this.mode = params.get('mode') ?? '';
    this.code = params.get('oobCode') ?? '';

    if (!this.code) {
      this.fail(tr('Link not valid'), tr('This link is missing information. Please open it again from your email.'));
      return;
    }

    if (this.mode === 'verifyEmail') {
      await this.verifyEmail();
    } else if (this.mode === 'resetPassword') {
      await this.checkResetLink();
    } else {
      this.fail(tr('Unsupported link'), tr('This kind of link isn\'t handled by the app yet.'));
    }
  }

  get isSignedInHere(): boolean {
    return !!this.authService.getCurrentUser();
  }

  /** 0-4 score: length, mixed case, number, symbol. */
  get passwordStrength(): number {
    const value = this.newPassword;
    if (!value) return 0;
    let score = value.length >= 8 ? 1 : 0;
    if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
    if (/\d/.test(value)) score++;
    if (/[^A-Za-z0-9]/.test(value)) score++;
    return Math.max(1, score);
  }

  get strengthLabel(): string {
    return ['', tr('Weak'), tr('Fair'), tr('Good'), tr('Strong')][this.passwordStrength];
  }

  get strengthClass(): string {
    return this.passwordStrength <= 1 ? 'weak' : this.passwordStrength === 2 ? 'fair' : '';
  }

  async savePassword(): Promise<void> {
    this.formError = '';
    if (this.newPassword.length < 8) {
      this.formError = 'Use at least 8 characters.';
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.formError = 'The passwords don\'t match.';
      return;
    }

    this.saving = true;
    try {
      await this.authService.completePasswordReset(this.code, this.newPassword);
      this.state = 'reset-done';
    } catch (error) {
      const code = this.errorCode(error);
      if (code === 'auth/weak-password') {
        this.formError = 'Please choose a stronger password.';
      } else if (code === 'auth/expired-action-code' || code === 'auth/invalid-action-code') {
        this.fail(tr('Link expired'), tr('This reset link has expired or was already used. Request a new one.'));
      } else {
        this.formError = 'We could not update your password. Please try again.';
      }
    } finally {
      this.saving = false;
    }
  }

  continueAfterVerify(): void {
    void this.router.navigateByUrl(this.isSignedInHere ? '/verify-email' : '/login');
  }

  goToLogin(): void {
    void this.router.navigateByUrl('/login');
  }

  requestNewLink(): void {
    void this.router.navigateByUrl(this.mode === 'resetPassword' ? '/forgot-password' : '/verify-email');
  }

  private async verifyEmail(): Promise<void> {
    try {
      await this.authService.applyEmailVerificationCode(this.code);
      this.state = 'verified';
      if (this.isSignedInHere) {
        await this.authService.reloadUser().catch(() => null);
      }
    } catch (error) {
      const code = this.errorCode(error);
      this.fail(
        tr('Verification link expired'),
        code === 'auth/network-request-failed'
          ? tr('Please check your internet connection and open the link again.')
          : tr('This link has expired or was already used. If you already verified, just sign in.'),
      );
    }
  }

  private async checkResetLink(): Promise<void> {
    try {
      this.accountEmail = await this.authService.verifyPasswordResetLink(this.code);
      this.state = 'reset-form';
    } catch {
      this.fail(tr('Reset link expired'), tr('This reset link has expired or was already used. Request a new one.'));
    }
  }

  private fail(title: string, message: string): void {
    this.errorTitle = title;
    this.errorMessage = message;
    this.state = 'error';
  }

  private errorCode(error: unknown): string {
    return typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: unknown }).code) : '';
  }
}
