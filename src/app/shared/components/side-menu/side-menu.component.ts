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
import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { tr } from '../../../core/i18n/marker';

interface MenuItem {
  label: string;
  icon: string;
  route: string;
  hint?: string;
}

/** Slide-out menu opened from the ☰ button on Home. Labels are English and translated in the template. */
@Component({
  selector: 'app-side-menu',
  standalone: true,
  imports: [CommonModule, IonContent, IonIcon, IonMenu, AvatarComponent, TranslatePipe],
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
  private readonly i18n = inject(I18nService);
  readonly unread$ = inject(NotificationsService).unreadCount$;

  readonly user$ = this.userStateService.user$.pipe(
    map((user) => ({
      name: displayName(fullName(user?.firstName, user?.lastName)),
      email: user?.email ?? '',
      photo: user?.profileImageUrl ?? null,
    })),
  );

  readonly accountItems: MenuItem[] = [
    { label: tr('Profile'), icon: 'person-outline', route: '/profile' },
    { label: tr('Streaks & badges'), icon: 'flame-outline', route: '/savings/streak' },
    { label: tr('Notifications'), icon: 'notifications-outline', route: '/settings/notifications' },
    { label: tr('Privacy & security'), icon: 'shield-checkmark-outline', route: '/settings/privacy', hint: tr('App lock, biometrics') },
    { label: tr('Categories'), icon: 'pricetags-outline', route: '/settings/categories' },
    { label: tr('App settings'), icon: 'settings-outline', route: '/settings', hint: tr('Theme, currency') },
  ];

  readonly supportItems: MenuItem[] = [
    { label: tr('Help & FAQ'), icon: 'help-circle-outline', route: '/help' },
    { label: tr('Send feedback'), icon: 'chatbubble-ellipses-outline', route: '/feedback' },
    { label: tr('Terms & privacy policy'), icon: 'document-text-outline', route: '/legal' },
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
      header: this.i18n.t('Log out?'),
      message: this.i18n.t('You\'ll need your email and password to sign back in.'),
      buttons: [
        { text: this.i18n.t('Cancel'), role: 'cancel' },
        { text: this.i18n.t('Log out'), role: 'destructive', handler: () => void this.accountService.signOut() },
      ],
    });
    await alert.present();
  }
}
