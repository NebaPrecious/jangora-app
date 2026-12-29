import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonButton,
  IonInput,
  IonIcon,
  IonSpinner
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { alertCircleOutline, keyOutline, mailUnreadOutline, refreshOutline } from 'ionicons/icons';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  templateUrl: './forgot-password.page.html',
  styleUrls: ['./forgot-password.page.scss'],
  imports: [
    CommonModule,
    FormsModule,
    TranslatePipe,
    IonContent,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonButton,
    IonInput,
    IonIcon,
    IonSpinner
  ]
})
export class ForgotPasswordPage {

  email = '';
  loading = false;
  emailSent = false;
  message = '';

  constructor(
    private readonly router: Router,
    private readonly authService: AuthService,
    private readonly i18n: I18nService,
  ) {
    addIcons({ alertCircleOutline, keyOutline, mailUnreadOutline, refreshOutline });
  }

  async resend(): Promise<void> {
    await this.sendResetLink();
  }

  async sendResetLink() {
    if (!this.email) {
      this.message = this.i18n.t('Please enter your email.');
      return;
    }

    this.loading = true;
    this.message = '';

    try {
      await this.authService.sendPasswordReset(this.email.trim());
      this.emailSent = true;
      this.message = '';
    } catch (error: unknown) {
      this.emailSent = false;
      this.message = this.getFriendlyResetError(error);
    } finally {
      this.loading = false;
    }
  }

  backToLogin() {
    this.router.navigateByUrl('/login');
  }

  private getFriendlyResetError(error: unknown): string {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';

    switch (code) {
      case 'auth/network-request-failed':
        return this.i18n.t('Please check your internet connection.');
      case 'auth/too-many-requests':
        return this.i18n.t('Too many requests were made. Please wait a few minutes before trying again.');
      case 'auth/invalid-email':
        return this.i18n.t('Please enter a valid email address.');
      case 'auth/missing-email':
        return this.i18n.t('Please enter your email.');
      default:
        return this.i18n.t('We could not send a reset link. Please try again.');
    }
  }
}
