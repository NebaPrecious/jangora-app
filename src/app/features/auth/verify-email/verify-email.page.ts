import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { ApiAuthService } from '../../../core/services/api-auth.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { NavigationFocusService } from '../../../core/services/navigation-focus.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonButtons,
  IonBackButton,
  IonButton,
  IonIcon,
  IonSpinner
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  checkmarkCircleOutline,
  mailOutline,
  mailUnreadOutline,
  refreshOutline,
  shieldCheckmark,
} from 'ionicons/icons';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  templateUrl: './verify-email.page.html',
  styleUrls: ['./verify-email.page.scss'],
  imports: [
    CommonModule,
    TranslatePipe,
    IonContent,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonSpinner
  ]
})
export class VerifyEmailPage implements OnInit, OnDestroy {

  email = localStorage.getItem('registeredEmail') || '';

  countdown = 45;

  isVerifying = false;
  isResending = false;
  message = '';
  errorMessage = '';

  private timer: any;

  constructor(
    private readonly router: Router,
    private readonly authService: AuthService,
    private readonly apiAuthService: ApiAuthService,
    private readonly userStateService: UserStateService,
    private readonly userPreferencesService: UserPreferencesService,
    private readonly navigationFocusService: NavigationFocusService,
    private readonly i18n: I18nService,
  ) {
    addIcons({ alertCircleOutline, checkmarkCircleOutline, mailOutline, mailUnreadOutline, refreshOutline, shieldCheckmark });
  }

  /** When the user returns from their email app, quietly check if they've verified. */
  @HostListener('window:focus')
  onWindowFocus(): void {
    void this.checkSilently();
  }

  async useDifferentEmail(): Promise<void> {
    await this.authService.logout();
    localStorage.removeItem('registeredEmail');
    await this.router.navigateByUrl('/register');
  }

  private async checkSilently(): Promise<void> {
    if (this.isVerifying) return;
    try {
      if (await this.authService.checkEmailVerified()) {
        await this.verifyEmail();
      }
    } catch {
      // Ignore - the user can still tap the button.
    }
  }

  ngOnInit(): void {
    this.email = localStorage.getItem('registeredEmail') || this.authService.getCurrentUser()?.email || '';
    this.startCountdown();
    // Coming back from the email link on this device: continue automatically.
    void this.checkSilently();
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
  }

  startCountdown() {
    clearInterval(this.timer);

    this.timer = setInterval(() => {
      if (this.countdown > 0) {
        this.countdown--;
      } else {
        clearInterval(this.timer);
      }
    }, 1000);
  }

  async verifyEmail() {
    if (this.isVerifying) return;

    this.isVerifying = true;
    this.errorMessage = '';
    this.message = '';
    this.navigationFocusService.blurActiveElement();

    try {
      const verified = await this.authService.checkEmailVerified();

      if (verified) {
        const backendUser = await this.apiAuthService.syncFirebaseUser();
        this.userStateService.setUser(backendUser);
        await this.userPreferencesService.saveCompletedOnboardingFromLocalStorage();

        await this.router.navigateByUrl('/dashboard');
      } else {
        this.errorMessage = this.i18n.t('Your email is not verified yet. Please open the verification email and try again.');
      }
    } catch (error: unknown) {
      this.errorMessage = this.getFriendlyFirebaseError(error);
    } finally {
      this.isVerifying = false;
    }
  }

  async resendEmail() {
    if (this.countdown > 0) {
      return;
    }

    this.isResending = true;
    this.errorMessage = '';
    this.message = '';

    try {
      await this.authService.sendVerificationEmail();
      this.message = this.i18n.t('A fresh verification email has been sent.');
      this.countdown = 45;
      this.startCountdown();
    } catch (error: unknown) {
      this.errorMessage = this.getFriendlyFirebaseError(error);
    } finally {
      this.isResending = false;
    }
  }

  private getFriendlyFirebaseError(error: unknown): string {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';

    switch (code) {
      case 'auth/too-many-requests':
        return this.i18n.t('Too many requests were made. Please wait a few minutes before trying again.');
      case 'auth/network-request-failed':
        return this.i18n.t('Please check your internet connection.');
      case 'auth/user-disabled':
        return this.i18n.t('This account has been disabled.');
      case 'auth/user-token-expired':
        return this.i18n.t('Your session expired. Please sign in again.');
      default:
        // Errors from our own services already carry a friendly message
        // (e.g. "We couldn't connect right now" when the backend is down).
        if (!code && error instanceof Error && error.message && error.message !== 'No authenticated user found.') {
          return this.i18n.t(error.message);
        }
        return this.i18n.t('Something went wrong. Please try again.');
    }
  }
}
