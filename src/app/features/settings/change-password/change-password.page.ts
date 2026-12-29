import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { alertCircleOutline, eyeOffOutline, eyeOutline, keyOutline, lockClosedOutline } from 'ionicons/icons';

import { AuthService } from '../../../core/auth/auth.service';
import { FeedbackService } from '../../../core/services/feedback.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

/** Change password (doc 2.8). Re-authenticates with the current password first (doc 6.2). */
@Component({
  selector: 'app-change-password',
  standalone: true,
  templateUrl: './change-password.page.html',
  styleUrls: ['./change-password.page.scss'],
  imports: [
    CommonModule,
    FormsModule,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonSpinner,
    IonTitle,
    IonToolbar,
    TranslatePipe,
  ],
})
export class ChangePasswordPage {
  private readonly authService = inject(AuthService);
  private readonly feedbackService = inject(FeedbackService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);

  currentPassword = '';
  newPassword = '';
  confirmPassword = '';
  showPasswords = false;
  saving = false;
  errorMessage = '';

  constructor() {
    addIcons({ alertCircleOutline, eyeOffOutline, eyeOutline, keyOutline, lockClosedOutline });
  }

  get usesSocialLoginOnly(): boolean {
    return !this.authService.hasPasswordProvider();
  }

  async save(): Promise<void> {
    this.errorMessage = '';
    if (!this.currentPassword || !this.newPassword) {
      this.errorMessage = 'Please fill in all fields.';
      return;
    }
    if (this.newPassword.length < 8) {
      this.errorMessage = 'Your new password needs at least 8 characters.';
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.errorMessage = "The new passwords don't match.";
      return;
    }
    if (this.newPassword === this.currentPassword) {
      this.errorMessage = 'Choose a password different from your current one.';
      return;
    }

    this.saving = true;
    try {
      await this.authService.changePassword(this.currentPassword, this.newPassword);
      await this.feedbackService.success(this.i18n.t('Password updated'));
      await this.router.navigateByUrl('/profile');
    } catch (error) {
      const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : '';
      this.errorMessage =
        code === 'auth/invalid-credential' || code === 'auth/wrong-password'
          ? 'Your current password is incorrect.'
          : code === 'auth/too-many-requests'
            ? 'Too many attempts. Please wait a few minutes.'
            : code === 'auth/weak-password'
              ? 'Please choose a stronger password.'
              : 'We could not change your password. Please try again.';
    } finally {
      this.saving = false;
    }
  }

  forgotPassword(): void {
    void this.router.navigateByUrl('/forgot-password');
  }
}
