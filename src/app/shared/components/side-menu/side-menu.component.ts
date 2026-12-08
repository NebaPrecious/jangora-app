import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AlertController, IonContent, IonIcon, IonMenu, MenuController } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  cameraOutline,
  chatbubbleEllipsesOutline,
  chevronForwardOutline,
  documentTextOutline,
  flameOutline,
  helpCircleOutline,
  logOutOutline,
  notificationsOutline,
  personOutline,
  pricetagsOutline,
  settingsOutline,
  shieldCheckmarkOutline,
} from 'ionicons/icons';
import { map } from 'rxjs';

import { AccountService } from '../../../core/services/account.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { ProfilePhotoService } from '../../../core/services/profile-photo.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { AvatarComponent } from '../../ui/avatar/avatar.component';
import { displayName, fullName } from '../../../core/models/user-name';

interface MenuItem {
  label: string;
  icon: string;
  route: string;
  hint?: string;
}

/** Slide-out menu opened from the ☰ button on Home. */
@Component({
  selector: 'app-side-menu',
  standalone: true,
  imports: [CommonModule, IonContent, IonIcon, IonMenu, AvatarComponent],
  templateUrl: './side-menu.component.html',
  styleUrls: ['./side-menu.component.scss'],
})
export class SideMenuComponent {
  private readonly router = inject(Router);
  private readonly menuController = inject(MenuController);
  private readonly alertController = inject(AlertController);
  private readonly accountService = inject(AccountService);
  private readonly profilePhotoService = inject(ProfilePhotoService);
  private readonly userStateService = inject(UserStateService);
  readonly unread$ = inject(NotificationsService).unreadCount$;

  readonly user$ = this.userStateService.user$.pipe(
    map((user) => ({
      name: displayName(fullName(user?.firstName, user?.lastName)),
      email: user?.email ?? '',
      photo: user?.profileImageUrl ?? null,
    })),
  );

  readonly accountItems: MenuItem[] = [
    { label: 'Profile', icon: 'person-outline', route: '/profile' },
    { label: 'Streaks & badges', icon: 'flame-outline', route: '/savings/streak' },
    { label: 'Notifications', icon: 'notifications-outline', route: '/settings/notifications' },
    { label: 'Privacy & security', icon: 'shield-checkmark-outline', route: '/settings/privacy', hint: 'App lock, biometrics' },
    { label: 'Categories', icon: 'pricetags-outline', route: '/settings/categories' },
    { label: 'App settings', icon: 'settings-outline', route: '/settings', hint: 'Theme, currency' },
  ];

  readonly supportItems: MenuItem[] = [
    { label: 'Help & FAQ', icon: 'help-circle-outline', route: '/help' },
    { label: 'Send feedback', icon: 'chatbubble-ellipses-outline', route: '/feedback' },
    { label: 'Terms & privacy policy', icon: 'document-text-outline', route: '/legal' },
  ];

  constructor() {
    addIcons({
      cameraOutline,
      chatbubbleEllipsesOutline,
      chevronForwardOutline,
      documentTextOutline,
      flameOutline,
      helpCircleOutline,
      logOutOutline,
      notificationsOutline,
      personOutline,
      pricetagsOutline,
      settingsOutline,
      shieldCheckmarkOutline,
    });
  }

  async go(route: string): Promise<void> {
    await this.menuController.close('main');
    await this.router.navigateByUrl(route);
  }

  async changePhoto(): Promise<void> {
    await this.profilePhotoService.changePhoto();
  }

  async logout(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Log out?',
      message: "You'll need your email and password to sign back in.",
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Log out', role: 'destructive', handler: () => void this.accountService.signOut() },
      ],
    });
    await alert.present();
  }
}
