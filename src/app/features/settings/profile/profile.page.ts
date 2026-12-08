import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonInputPasswordToggle,
  IonModal,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { AuthService } from '../../../core/auth/auth.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ThemePreference } from '../../../core/theme/theme';
import { ApiAuthService, BackendUser } from '../../../core/services/api-auth.service';
import { BackendUserPreferences, UserPreferencesService } from '../../../core/services/user-preferences.service';
import {
  NOTIFICATION_TYPES,
  NotificationSettings,
  allNotificationsOn,
  countEnabled,
  toNotificationSettings,
} from '../../../core/notifications/notification-types';
import {
  NotificationSwitchChange,
  NotificationSwitchesComponent,
} from '../../../shared/components/notification-switches/notification-switches.component';
import { addIcons } from 'ionicons';
import {
  cashOutline,
  chevronForwardOutline,
  closeOutline,
  lockClosedOutline,
  mailOutline,
  personOutline,
  logOutOutline,
  trashOutline,
} from 'ionicons/icons';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { CURRENCY_OPTIONS } from '../../../core/currency/currency-options';
import { I18nService, LANGUAGE_OPTIONS } from '../../../core/i18n/i18n.service';
import { AppLanguage } from '../../../core/i18n/locale';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: true,
  imports: [
    TranslatePipe,
    IonContent,
    IonHeader,
    IonTitle,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonIcon,
    CommonModule,
    FormsModule,
    IonButton,
    IonInput,
    IonInputPasswordToggle,
    IonModal,
    IonSpinner,
    NotificationSwitchesComponent,
  ]
})
export class ProfilePage implements OnInit {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly apiAuthService = inject(ApiAuthService);
  private readonly userStateService = inject(UserStateService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly notificationsService = inject(NotificationsService);
  private readonly themeService = inject(ThemeService);
  private readonly alertController = inject(AlertController);
  private readonly toastController = inject(ToastController);
  private readonly i18n = inject(I18nService);

  userName = 'there';
  userEmail = '';
  verificationStatus = 'Unknown';
  preferredCurrency = localStorage.getItem('currency') || 'XAF';
  incomeRange = 'Not set';
  goalsSummary = 'Not set';
  notificationsSummary = 'Not set';
  notificationSettings: NotificationSettings = allNotificationsOn();
  private goalNames: string[] = [];
  notificationsMessage = '';
  notificationsError = '';
  private isSavingNotifications = false;

  readonly languageOptions = LANGUAGE_OPTIONS;
  language: AppLanguage = this.i18n.language;
  languageError = '';

  readonly currencyOptions = CURRENCY_OPTIONS;
  currencyMessage = '';
  currencyError = '';
  isSavingCurrency = false;

  readonly themeOptions: { value: ThemePreference; label: string }[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];
  themePreference: ThemePreference = this.themeService.preference;

  isLoading = true;
  isEditing = false;
  isSaving = false;
  isDeletingAccount = false;
  message = '';
  errorMessage = '';

  editFirstName = '';
  editLastName = '';
  editProfileImageUrl = '';

  /** Only email/password accounts have a password to change; Google-only users do not. */
  canChangePassword = false;
  isChangePasswordOpen = false;
  isChangingPassword = false;
  currentPassword = '';
  newPassword = '';
  confirmNewPassword = '';
  changePasswordError = '';

  /** Changing the email also needs the password, so it is for email/password accounts only. */
  isChangeEmailOpen = false;
  isChangingEmail = false;
  emailPassword = '';
  newEmail = '';
  changeEmailError = '';

  constructor() {
    addIcons({
      cashOutline,
      chevronForwardOutline,
      closeOutline,
      lockClosedOutline,
      mailOutline,
      personOutline,
      logOutOutline,
      trashOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    try {
      await this.loadProfileState();
    } finally {
      this.isLoading = false;
    }
  }

  private async loadProfileState(): Promise<void> {
    const backendUser = this.userStateService.getUser();
    let preferences = this.userPreferencesService.getPreferences();

    if (!preferences) {
      try {
        preferences = await this.userPreferencesService.getMyPreferences();
      } catch {
        preferences = null;
      }
    }

    this.applyUser(backendUser);
    this.applyPreferences(preferences);
    void this.syncEmailIfChanged(backendUser);
  }

  /**
   * After the user taps the link in the verification email, Firebase has the new address but our
   * account still has the old one. Pick the change up here and tell the server.
   */
  private async syncEmailIfChanged(backendUser: BackendUser | null): Promise<void> {
    if (!backendUser) return;

    try {
      const firebaseUser = await this.authService.reloadUser();
      const firebaseEmail = firebaseUser?.email;

      if (!firebaseEmail || firebaseEmail.toLowerCase() === backendUser.email.toLowerCase()) return;

      await this.authService.refreshIdToken();
      const synced = await this.apiAuthService.syncFirebaseUser();
      this.userStateService.setUser(synced);
      this.applyUser(synced);
    } catch {
      // Offline, or the session needs a fresh sign-in: the new address is picked up at the next sign-in.
    }
  }

  private applyUser(backendUser: BackendUser | null): void {
    if (backendUser) {
      this.userName = `${backendUser.firstName} ${backendUser.lastName}`.trim() || 'User';
      this.userEmail = backendUser.email;
      this.editFirstName = backendUser.firstName;
      this.editLastName = backendUser.lastName;
      this.editProfileImageUrl = backendUser.profileImageUrl || '';
    } else {
      const currentUser = this.authService.getCurrentUser();
      this.userName = currentUser?.displayName || currentUser?.email?.split('@')[0] || 'there';
      this.userEmail = currentUser?.email || 'Not available';
      this.editFirstName = currentUser?.displayName?.split(' ')[0] || '';
      this.editLastName = currentUser?.displayName?.split(' ').slice(1).join(' ') || '';
    }

    this.verificationStatus = this.authService.getCurrentUser()?.emailVerified ? 'Verified' : 'Not verified';
    this.canChangePassword = this.authService.hasPasswordSignIn();
  }

  private applyPreferences(preferences: BackendUserPreferences | null): void {
    this.preferredCurrency = preferences?.preferredCurrency || localStorage.getItem('currency') || 'XAF';
    this.incomeRange = preferences?.incomeRange || localStorage.getItem('incomeRange') || 'Not set';
    this.goalNames = preferences?.primaryGoals ?? [];
    this.goalsSummary = this.goalNames.length ? this.goalNames.join(', ') : 'Not set';
    this.notificationSettings = toNotificationSettings(preferences?.notificationSettings);
    this.updateNotificationsSummary();
  }

  /** Saves one switch straight away; if that fails the switch goes back to how it was. */
  async onNotificationSettingChange(change: NotificationSwitchChange): Promise<void> {
    if (this.isSavingNotifications) {
      this.notificationSettings = { ...this.notificationSettings };
      return;
    }

    const previous = this.notificationSettings;
    this.notificationSettings = { ...previous, [change.type]: change.enabled };
    this.updateNotificationsSummary();
    this.notificationsMessage = '';
    this.notificationsError = '';
    this.isSavingNotifications = true;

    try {
      const saved = await this.userPreferencesService.saveNotificationSettings({ [change.type]: change.enabled });
      this.notificationSettings = toNotificationSettings(saved.notificationSettings, this.notificationSettings);
      this.notificationsMessage = 'Notification settings saved.';
    } catch {
      this.notificationSettings = previous;
      this.notificationsError = 'We could not save that change. Please try again.';
    } finally {
      this.updateNotificationsSummary();
      this.isSavingNotifications = false;
    }
  }

  /** The goals, in the current language. */
  get goalsText(): string {
    return this.goalNames.length ? this.goalNames.map((goal) => this.i18n.t(goal)).join(', ') : this.i18n.t('Not set');
  }

  get notificationsText(): string {
    return this.i18n.t('{0} of {1} on', [countEnabled(this.notificationSettings), NOTIFICATION_TYPES.length]);
  }

  async onLanguageChange(language: AppLanguage): Promise<void> {
    this.languageError = '';
    this.language = language;
    this.i18n.setLanguage(language);

    try {
      await this.userPreferencesService.saveLanguage(language);
    } catch {
      this.languageError = 'We could not save your language. Please try again.';
    }
  }

  async onCurrencyChange(code: string): Promise<void> {
    if (this.isSavingCurrency || code === this.preferredCurrency) return;

    const previous = this.preferredCurrency;
    this.currencyMessage = '';
    this.currencyError = '';
    this.isSavingCurrency = true;
    this.preferredCurrency = code;

    try {
      await this.userPreferencesService.saveCurrency(code);
      this.currencyMessage = 'Currency updated. Amounts you already saved are not converted.';
    } catch {
      this.preferredCurrency = previous;
      this.currencyError = 'We could not save your currency. Please try again.';
    } finally {
      this.isSavingCurrency = false;
    }
  }

  private updateNotificationsSummary(): void {
    this.notificationsSummary = `${countEnabled(this.notificationSettings)} of ${NOTIFICATION_TYPES.length} on`;
  }

  onThemeChange(preference: ThemePreference): void {
    this.themeService.setPreference(preference);
    this.themePreference = this.themeService.preference;
  }

  get themeNote(): string {
    return this.themePreference === 'system'
      ? this.i18n.t('Jangora follows your phone: dark at night if your phone does.')
      : this.themePreference === 'light'
        ? this.i18n.t('Jangora stays light whatever your phone is set to.')
        : this.i18n.t('Jangora stays dark whatever your phone is set to.');
  }

  goBack(): void {
    void this.router.navigateByUrl('/home');
  }

  startEditing(): void {
    this.isEditing = true;
    this.message = '';
    this.errorMessage = '';
  }

  cancelEditing(): void {
    this.isEditing = false;
    this.applyUser(this.userStateService.getUser());
  }

  async saveProfile(): Promise<void> {
    if (!this.editFirstName.trim() || !this.editLastName.trim()) {
      this.errorMessage = 'Please enter your first and last name.';
      return;
    }

    this.isSaving = true;
    this.message = '';
    this.errorMessage = '';

    try {
      const updatedUser = await this.apiAuthService.updateCurrentUser({
        firstName: this.editFirstName.trim(),
        lastName: this.editLastName.trim(),
        profileImageUrl: this.editProfileImageUrl.trim() || null,
      });
      this.userStateService.setUser(updatedUser);
      this.applyUser(updatedUser);
      this.isEditing = false;
      this.message = 'Profile updated successfully.';
    } catch {
      this.errorMessage = 'We could not update your profile. Please try again.';
    } finally {
      this.isSaving = false;
    }
  }

  openChangePassword(): void {
    this.resetChangePasswordForm();
    this.isChangePasswordOpen = true;
  }

  closeChangePassword(): void {
    this.isChangePasswordOpen = false;
    this.resetChangePasswordForm();
  }

  /**
   * Same client-side rules as the register page (all fields filled, entries
   * match); password strength itself is enforced by Firebase (auth/weak-password).
   */
  validateChangePassword(): string {
    if (!this.currentPassword || !this.newPassword || !this.confirmNewPassword) {
      return 'Please complete all fields.';
    }

    if (this.newPassword !== this.confirmNewPassword) {
      return 'New passwords do not match.';
    }

    if (this.newPassword === this.currentPassword) {
      return 'Your new password must be different from your current password.';
    }

    return '';
  }

  async submitChangePassword(): Promise<void> {
    if (this.isChangingPassword) {
      return;
    }

    this.changePasswordError = this.validateChangePassword();
    if (this.changePasswordError) {
      return;
    }

    this.isChangingPassword = true;

    try {
      await this.authService.changePassword(this.currentPassword, this.newPassword);
      this.closeChangePassword();
      const toast = await this.toastController.create({
        message: this.i18n.t('Password changed.'),
        duration: 1800,
        position: 'bottom',
        color: 'success',
      });
      await toast.present();
    } catch (error: unknown) {
      this.changePasswordError = this.getFriendlyPasswordError(error);
    } finally {
      this.isChangingPassword = false;
    }
  }

  openChangeEmail(): void {
    this.resetChangeEmailForm();
    this.isChangeEmailOpen = true;
  }

  closeChangeEmail(): void {
    this.isChangeEmailOpen = false;
    this.resetChangeEmailForm();
  }

  validateChangeEmail(): string {
    const email = this.newEmail.trim();

    if (!this.emailPassword || !email) {
      return 'Please complete all fields.';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Please enter a valid email address.';
    }

    if (email.toLowerCase() === this.userEmail.toLowerCase()) {
      return 'That is already your email address.';
    }

    return '';
  }

  async submitChangeEmail(): Promise<void> {
    if (this.isChangingEmail) {
      return;
    }

    this.changeEmailError = this.validateChangeEmail();
    if (this.changeEmailError) {
      return;
    }

    this.isChangingEmail = true;
    const email = this.newEmail.trim();

    try {
      await this.authService.changeEmail(this.emailPassword, email);
      this.closeChangeEmail();
      this.message = this.i18n.t('We sent a link to {0}. Your email changes once you tap it.', [email]);
    } catch (error: unknown) {
      this.changeEmailError = this.getFriendlyEmailError(error);
    } finally {
      this.isChangingEmail = false;
    }
  }

  private resetChangeEmailForm(): void {
    this.emailPassword = '';
    this.newEmail = '';
    this.changeEmailError = '';
  }

  private getFriendlyEmailError(error: unknown): string {
    const code = typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

    switch (code) {
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
      case 'auth/invalid-login-credentials':
        return 'Your current password is incorrect.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/email-already-in-use':
        return 'An account already exists with this email.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a few minutes and try again.';
      case 'auth/network-request-failed':
        return 'Please check your internet connection.';
      case 'auth/requires-recent-login':
      case 'auth/user-token-expired':
        return 'For your security, please sign out, sign in again, and then retry.';
      default:
        return 'We could not change your email. Please try again.';
    }
  }

  private resetChangePasswordForm(): void {
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmNewPassword = '';
    this.changePasswordError = '';
  }

  private getFriendlyPasswordError(error: unknown): string {
    const code = typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

    switch (code) {
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
      case 'auth/invalid-login-credentials':
        return 'Your current password is incorrect.';
      case 'auth/weak-password':
      case 'auth/password-does-not-meet-requirements':
        return 'That new password is too weak. Please choose a longer, stronger password.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a few minutes and try again.';
      case 'auth/network-request-failed':
        return 'Please check your internet connection.';
      case 'auth/requires-recent-login':
      case 'auth/user-token-expired':
        return 'For your security, please sign out, sign in again, and then retry.';
      default:
        return 'We could not change your password. Please try again.';
    }
  }

  async handleLogout(): Promise<void> {
    await this.authService.logout();
    this.clearLocalAccountState();
    void this.router.navigateByUrl('/login');
  }

  async confirmDeleteAccount(): Promise<void> {
    if (this.isDeletingAccount) {
      return;
    }

    const alert = await this.alertController.create({
      header: this.i18n.t('Delete account?'),
      message: this.i18n.t('This permanently deletes your Jangora account and all synced data. This action cannot be undone.'),
      buttons: [
        { text: this.i18n.t('Cancel'), role: 'cancel' },
        {
          text: this.i18n.t('Delete Account'),
          role: 'destructive',
          handler: () => {
            void this.deleteAccount();
          },
        },
      ],
    });

    await alert.present();
  }

  private async deleteAccount(): Promise<void> {
    this.isDeletingAccount = true;
    this.message = '';
    this.errorMessage = '';

    try {
      await this.apiAuthService.deleteCurrentUser();
      await this.authService.logout().catch(() => undefined);
      this.clearLocalAccountState();
      await this.router.navigateByUrl('/login', { replaceUrl: true });
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not delete your account. Please try again.';
    } finally {
      this.isDeletingAccount = false;
    }
  }

  private clearLocalAccountState(): void {
    this.userStateService.clearUser();
    this.userPreferencesService.clearPreferences();
    this.notificationsService.reset();
    localStorage.removeItem('registeredEmail');
  }

}
