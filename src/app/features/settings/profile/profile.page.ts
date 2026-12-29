import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DashboardTabsComponent } from '../../../shared/components/dashboard-tabs/dashboard-tabs.component';
import { AlertController, IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { AuthService } from '../../../core/auth/auth.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { ApiAuthService, BackendUser } from '../../../core/services/api-auth.service';
import { BackendUserPreferences, UserPreferencesService } from '../../../core/services/user-preferences.service';
import { addIcons } from 'ionicons';
import { AvatarComponent } from '../../../shared/ui/avatar/avatar.component';
import { ProfilePhotoService } from '../../../core/services/profile-photo.service';
import { AccountService } from '../../../core/services/account.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import {
  cashOutline,
  chevronForwardOutline,
  lockClosedOutline,
  mailOutline,
  notificationsOutline,
  personOutline,
  settingsOutline,
  logOutOutline,
  trashOutline,
  cameraOutline,
} from 'ionicons/icons';
import { DEFAULT_USER_NAME, displayName, fullName } from '../../../core/models/user-name';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, IonButtons, IonBackButton, IonIcon, CommonModule, FormsModule, IonButton, IonInput, IonSpinner, AvatarComponent, DashboardTabsComponent, TranslatePipe]
})
export class ProfilePage implements OnInit {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly apiAuthService = inject(ApiAuthService);
  private readonly userStateService = inject(UserStateService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly alertController = inject(AlertController);
  private readonly profilePhotoService = inject(ProfilePhotoService);
  private readonly accountService = inject(AccountService);
  private readonly i18n = inject(I18nService);
  photoUrl: string | null = null;

  userName = DEFAULT_USER_NAME;
  userEmail = '';
  // English texts and saved (English) values; the template shows them through `| t`.
  verificationStatus = tr('Unknown');
  preferredCurrency = localStorage.getItem('currency') || 'XAF';
  incomeRange = tr('Not set');
  goals: string[] = [];
  /** Undefined until the preferences are read. */
  notificationChoices?: string[];

  isLoading = true;
  isEditing = false;
  isSaving = false;
  isDeletingAccount = false;
  message = '';
  errorMessage = '';

  editFirstName = '';
  editLastName = '';
  editProfileImageUrl = '';

  openSettings(route: string): void {
    void this.router.navigateByUrl(route);
  }

  constructor() {
    addIcons({
      cameraOutline,
      cashOutline,
      chevronForwardOutline,
      lockClosedOutline,
      mailOutline,
      notificationsOutline,
      personOutline,
      settingsOutline,
      logOutOutline,
      trashOutline,
    });
  }

  async changePhoto(): Promise<void> {
    await this.profilePhotoService.changePhoto();
    this.photoUrl = this.userStateService.getUser()?.profileImageUrl ?? null;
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
  }

  private applyUser(backendUser: BackendUser | null): void {
    if (backendUser) {
      this.userName = displayName(fullName(backendUser.firstName, backendUser.lastName));
      this.userEmail = backendUser.email;
      this.editFirstName = backendUser.firstName;
      this.editLastName = backendUser.lastName;
      this.editProfileImageUrl = backendUser.profileImageUrl || '';
      this.photoUrl = backendUser.profileImageUrl;
    } else {
      const currentUser = this.authService.getCurrentUser();
      this.userName = displayName(currentUser?.displayName);
      this.userEmail = currentUser?.email || tr('Not available');
      this.editFirstName = currentUser?.displayName?.split(' ')[0] || '';
      this.editLastName = currentUser?.displayName?.split(' ').slice(1).join(' ') || '';
    }

    this.verificationStatus = this.authService.getCurrentUser()?.emailVerified ? tr('Verified') : tr('Not verified');
  }

  private applyPreferences(preferences: BackendUserPreferences | null): void {
    this.preferredCurrency = preferences?.preferredCurrency || localStorage.getItem('currency') || 'XAF';
    this.incomeRange = preferences?.incomeRange || localStorage.getItem('incomeRange') || tr('Not set');
    // Older accounts stored goals with an emoji prefix ("💰 Save More") - show the label only.
    this.goals = (preferences?.primaryGoals ?? []).map((goal) => goal.replace(/^[^\p{L}\p{N}]+/u, '').trim());
    this.notificationChoices = preferences?.notificationPreferences ?? [];
  }

  /** Saved goals in the app's language. */
  goalsSummary(): string {
    return this.goals.length ? this.goals.map((goal) => this.i18n.t(goal)).join(', ') : this.i18n.t('Not set');
  }

  /** Saved notification choices in the app's language. */
  notificationsSummary(): string {
    if (!this.notificationChoices) return this.i18n.t('Not set');
    return this.notificationChoices.length
      ? this.notificationChoices.map((choice) => this.i18n.t(choice)).join(', ')
      : this.i18n.t('None selected');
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

  async handleLogout(): Promise<void> {
    await this.accountService.signOut();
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
      // Signs out, clears local account state and the app lock, then opens login.
      await this.accountService.signOut();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not delete your account. Please try again.';
    } finally {
      this.isDeletingAccount = false;
    }
  }


}
