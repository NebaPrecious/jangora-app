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
  personOutline,
  mailOutline,
  lockClosedOutline,
  eyeOutline,
  eyeOffOutline,
  logoGoogle,
  checkmarkCircle,
  closeCircle
} from 'ionicons/icons';

import { BrandLogoComponent } from '../../../shared/components/brand-logo/brand-logo.component';
import { SocialLoginComponent } from '../../../shared/components/social-login/social-login.component';

@Component({
  selector: 'app-register',
  standalone: true,
  templateUrl: './register.page.html',
  styleUrls: ['./register.page.scss'],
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
export class RegisterPage {

  firstName = '';
  lastName = '';
  email = '';
  password = '';
  confirmPassword = '';

  loading = false;
  socialLoading: SocialProvider | null = null;
  errorMessage = '';

  showPassword = false;
  showConfirmPassword = false;

  constructor(
    private readonly router: Router,
    private readonly authService: AuthService,
    private readonly apiAuthService: ApiAuthService,
    private readonly userStateService: UserStateService,
    private readonly userPreferencesService: UserPreferencesService,
    private readonly i18n: I18nService,
  ) {
    addIcons({
      personOutline,
      mailOutline,
      lockClosedOutline,
      eyeOutline,
      eyeOffOutline,
      logoGoogle,
      checkmarkCircle,
      closeCircle
    });
  }

  /** Shown under "Confirm Password" as soon as the user starts typing in it. */
  get passwordMatch(): 'empty' | 'match' | 'mismatch' {
    if (!this.confirmPassword) {
      return 'empty';
    }
    return this.password === this.confirmPassword ? 'match' : 'mismatch';
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  toggleConfirmPassword() {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  async register() {
    if (!this.firstName || !this.lastName || !this.email || !this.password || !this.confirmPassword) {
      this.errorMessage = this.i18n.t('Please complete all fields to create your account.');
      return;
    }

    if (this.password !== this.confirmPassword) {
      this.errorMessage = this.i18n.t('Passwords do not match.');
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    try {
      const credentials = await this.authService.register(this.email.trim(), this.password);
      localStorage.setItem('registeredEmail', credentials.user.email || this.email.trim());
      await this.authService.updateCurrentUserProfile(`${this.firstName.trim()} ${this.lastName.trim()}`);
      await this.authService.sendVerificationEmail();

      try {
        const backendUser = await this.apiAuthService.syncFirebaseUser();
        this.userStateService.setUser(backendUser);
      } catch (syncError: unknown) {
        const message = syncError instanceof Error ? syncError.message : 'Backend sync warning';
        console.warn('User sync warning (continuing to verification):', message);
      }

      this.router.navigateByUrl('/verify-email');
    } catch (error: unknown) {
      this.errorMessage = this.getFriendlyAuthError(error, tr('We could not create your account. Please try again.'));
    } finally {
      this.loading = false;
    }
  }

  /** Google button kept as a shortcut for existing callers. */
  async registerWithGoogle() {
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

      const preferences = this.userPreferencesService.hasLocalOnboardingValues()
        ? await this.userPreferencesService.saveCompletedOnboardingFromLocalStorage()
        : await this.userPreferencesService.ensurePreferencesForAuthenticatedUser();

      this.router.navigateByUrl(
        preferences.onboardingCompleted ? '/dashboard' : this.userPreferencesService.getNextOnboardingRoute(preferences),
      );
    } catch (error: unknown) {
      this.errorMessage = this.getFriendlyGoogleError(error, provider);
    } finally {
      this.socialLoading = null;
    }
  }

  login() {
    this.router.navigateByUrl('/login');
  }

  private getFriendlyAuthError(error: unknown, fallback: string): string {
    const code = this.getErrorCode(error);

    switch (code) {
      case 'auth/network-request-failed':
        return this.i18n.t('Please check your internet connection.');
      case 'auth/email-already-in-use':
        return this.i18n.t('An account already exists with this email. Please sign in instead.');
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
