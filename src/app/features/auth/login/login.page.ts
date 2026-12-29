import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService, SocialProvider } from '../../../core/auth/auth.service';
import { ApiAuthService } from '../../../core/services/api-auth.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { tr } from '../../../core/i18n/marker';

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

import {
  mailOutline,
  lockClosedOutline,
  eyeOutline,
  eyeOffOutline,
  logoGoogle,
  keyOutline,
  alertCircleOutline
} from 'ionicons/icons';

import { BrandLogoComponent } from '../../../shared/components/brand-logo/brand-logo.component';
import { SocialLoginComponent } from '../../../shared/components/social-login/social-login.component';

@Component({
  selector: 'app-login',
  standalone: true,
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  imports: [
    BrandLogoComponent,
    SocialLoginComponent,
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
export class LoginPage {

  email = '';
  password = '';

  loading = false;
  socialLoading: SocialProvider | null = null;
  showPassword = false;
  errorMessage = '';

  constructor(
    private readonly router: Router,
    private readonly authService: AuthService,
    private readonly apiAuthService: ApiAuthService,
    private readonly userStateService: UserStateService,
    private readonly userPreferencesService: UserPreferencesService,
    private readonly i18n: I18nService,
  ) {
    addIcons({
      mailOutline,
      lockClosedOutline,
      eyeOutline,
      eyeOffOutline,
      logoGoogle,
      keyOutline,
      alertCircleOutline
    });
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  async login() {
    if (!this.email || !this.password) {
      this.errorMessage = this.i18n.t('Please enter your email and password.');
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    try {
      const credentials = await this.authService.login(this.email.trim(), this.password);
      localStorage.setItem('registeredEmail', credentials.user.email || this.email.trim());

      if (await this.authService.checkEmailVerified()) {
        const backendUser = await this.apiAuthService.syncFirebaseUser();
        this.userStateService.setUser(backendUser);
        const preferences = await this.userPreferencesService.ensurePreferencesForAuthenticatedUser();
        this.router.navigateByUrl(
          preferences.onboardingCompleted ? '/dashboard' : this.userPreferencesService.getNextOnboardingRoute(preferences),
        );
      } else {
        this.router.navigateByUrl('/verify-email');
      }
    } catch (error: unknown) {
      this.errorMessage = this.getFriendlyAuthError(error, tr('We could not sign you in. Please check your details and try again.'));
    } finally {
      this.loading = false;
    }
  }

  /** Google button kept as a shortcut for existing callers. */
  async loginWithGoogle() {
    return this.continueWithProvider('google');
  }

  async continueWithProvider(provider: SocialProvider) {
    this.socialLoading = provider;
    this.errorMessage = '';

    try {
      const credentials = await this.authService.loginWithProvider(provider);
      localStorage.setItem('registeredEmail', credentials.user.email || '');
      const backendUser = await this.apiAuthService.syncFirebaseUser();
      this.userStateService.setUser(backendUser);

      if (!credentials.user.emailVerified) {
        this.router.navigateByUrl('/verify-email');
        return;
      }

      const preferences = await this.userPreferencesService.ensurePreferencesForAuthenticatedUser();
      this.router.navigateByUrl(
        preferences.onboardingCompleted ? '/dashboard' : this.userPreferencesService.getNextOnboardingRoute(preferences),
      );
    } catch (error: unknown) {
      this.errorMessage = this.getFriendlyGoogleError(error, provider);
    } finally {
      this.socialLoading = null;
    }
  }

  forgotPassword() {
    this.router.navigateByUrl('/forgot-password');
  }

  register() {
    this.router.navigateByUrl('/register');
  }

  private getFriendlyAuthError(error: unknown, fallback: string): string {
    const code = this.getErrorCode(error);

    switch (code) {
      case 'auth/network-request-failed':
        return this.i18n.t('Please check your internet connection.');
      case 'auth/user-disabled':
        return this.i18n.t('This account has been disabled.');
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return this.i18n.t('Incorrect email or password. Please try again.');
      case 'auth/too-many-requests':
        return this.i18n.t('Too many attempts. Please wait a few minutes and try again.');
      default:
        return this.messageFromError(error) || this.i18n.t(fallback);
    }
  }

  /** Friendly messages thrown by our own services (e.g. "We couldn't connect right now"). */
  private messageFromError(error: unknown): string {
    return error instanceof Error && !this.getErrorCode(error) && !error.message.startsWith('auth/') ? this.i18n.t(error.message) : '';
  }

  private getFriendlyGoogleError(error: unknown, provider: SocialProvider = 'google'): string {
    const code = this.getErrorCode(error);
    const name = provider === 'apple' ? 'Apple' : provider === 'facebook' ? 'Facebook' : 'Google';

    switch (code) {
      case 'auth/popup-closed-by-user':
        return this.i18n.t('{provider} sign-in was closed before it finished.', { provider: name });
      case 'auth/popup-blocked':
        return this.i18n.t('Your browser blocked the {provider} sign-in window. Please allow popups and try again.', { provider: name });
      case 'auth/cancelled-popup-request':
        return this.i18n.t('{provider} sign-in was already in progress. Please try again.', { provider: name });
      case 'auth/network-request-failed':
        return this.i18n.t('Please check your internet connection.');
      case 'auth/operation-not-allowed':
        return this.i18n.t('{provider} sign-in isn\'t switched on for Jangora yet.', { provider: name });
      case 'auth/account-exists-with-different-credential':
        return this.i18n.t('An account already exists with this email. Please sign in with your original method.');
      default:
        return this.messageFromError(error) || this.i18n.t('{provider} sign-in could not be completed. Please try again.', { provider: name });
    }
  }

  private getErrorCode(error: unknown): string {
    return typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  }
}
