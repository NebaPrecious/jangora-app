import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';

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
  ) {
    addIcons({ alertCircleOutline, keyOutline, mailUnreadOutline, refreshOutline });
  }

  async resend(): Promise<void> {
    await this.sendResetLink();
  }

  async sendResetLink() {
    if (!this.email) {
      this.message = 'Please enter your email.';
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
        return 'Please check your internet connection.';
      case 'auth/too-many-requests':
        return 'Too many requests were made. Please wait a few minutes before trying again.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/missing-email':
        return 'Please enter your email.';
      default:
        return 'We could not send a reset link. Please try again.';
    }
  }
}
