import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MenuController } from '@ionic/angular/standalone';

import { AuthService } from '../auth/auth.service';
import { AppLockService } from '../security/app-lock.service';
import { UserPreferencesService } from './user-preferences.service';
import { UserStateService } from './user-state.service';

/** Sign-out shared by the side menu, Profile and the lock screen. */
@Injectable({
  providedIn: 'root',
})
export class AccountService {
  private readonly authService = inject(AuthService);
  private readonly userStateService = inject(UserStateService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly appLock = inject(AppLockService);
  private readonly menuController = inject(MenuController);
  private readonly router = inject(Router);

  async signOut(): Promise<void> {
    await this.menuController.close().catch(() => undefined);
    await this.authService.logout().catch(() => undefined);
    this.userStateService.clearUser();
    this.userPreferencesService.clearPreferences();
    localStorage.removeItem('registeredEmail');
    this.appLock.clear();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
