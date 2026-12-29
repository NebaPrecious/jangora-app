import { Component, OnInit, inject } from '@angular/core';
import { AsyncPipe, NgIf } from '@angular/common';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { NavigationEnd, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { BackendUserPreferences, UserPreferencesService } from './core/services/user-preferences.service';
import { isTransientNetworkError } from './core/errors/network-error.util';
import { SessionRestoreService } from './core/services/session-restore.service';
import { registerCategoryIcons } from './core/models/categories';
import { ThemeService } from './core/services/theme.service';
import { I18nService } from './core/i18n/i18n.service';
import { AppLockService } from './core/security/app-lock.service';
import { LocalRemindersService } from './core/services/local-reminders.service';
import { SideMenuComponent } from './shared/components/side-menu/side-menu.component';
import { LockScreenComponent } from './shared/components/lock-screen/lock-screen.component';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  imports: [AsyncPipe, NgIf, IonApp, IonRouterOutlet, SideMenuComponent, LockScreenComponent],
})
export class AppComponent implements OnInit {
  private readonly sessionRestoreService = inject(SessionRestoreService);
  private readonly userPreferencesService = inject(UserPreferencesService);
  private readonly router = inject(Router);
  private readonly themeService = inject(ThemeService);
  private readonly appLock = inject(AppLockService);
  private readonly reminders = inject(LocalRemindersService);
  // Created at start-up so the phone's (or saved) language and locale apply before the first screen.
  private readonly i18n = inject(I18nService);

  constructor() {
    registerCategoryIcons();
    this.themeService.init();
  }

  /** True while the PIN / biometric lock screen should cover the app. */
  get locked$() {
    return this.appLock.locked$;
  }

  ngOnInit(): void {
    void this.appLock.init();
    void this.reminders.listenForTaps((route) => void this.router.navigateByUrl(route));
    void this.restoreUserSession();
  }

  private async restoreUserSession(): Promise<void> {
    try {
      const { firebaseUser, preferences } = await this.sessionRestoreService.restoreAuthenticatedSession();

      if (!firebaseUser || !preferences) {
        return;
      }

      // Wait for the first navigation so `router.url` is the page the user opened
      // (on a refresh or deep link it is still "/" before this, which used to send
      // every refresh back to the dashboard).
      if (!this.router.navigated) {
        await firstValueFrom(this.router.events.pipe(filter((event) => event instanceof NavigationEnd)));
      }

      await this.routeAfterSessionRestore(firebaseUser.emailVerified, preferences);
    } catch (error: unknown) {
      if (isTransientNetworkError(error)) {
        console.warn('Backend session restore temporarily unavailable.');
        return;
      }

      console.warn('Unable to restore backend user session:', error);
    }
  }

  private async routeAfterSessionRestore(
    emailVerified: boolean,
    preferences: BackendUserPreferences,
  ): Promise<void> {
    const currentPath = this.router.url.split('?')[0];
    const authPages = ['/splash', '/onboarding', '/welcome', '/login', '/register', '/forgot-password', '/verify-email'];
    const onboardingPages = ['/language', '/goal', '/currency', '/income', '/notifications', '/ai-introduction'];
    const protectedPages = ['/home', '/dashboard', '/expenses', '/transactions', '/savings', '/budget', '/chat', '/profile'];
    const isProtectedPage = protectedPages.some((path) => currentPath === path || currentPath.startsWith(`${path}/`));

    // Email links must open their own page, whatever the session state.
    if (currentPath === '/auth/action') {
      return;
    }

    if (!emailVerified) {
      if (currentPath !== '/verify-email') {
        await this.router.navigateByUrl('/verify-email');
      }
      return;
    }

    if (preferences.onboardingCompleted) {
      if (authPages.includes(currentPath) || onboardingPages.includes(currentPath) || currentPath === '/') {
        await this.router.navigateByUrl('/dashboard');
      }
      return;
    }

    if (isProtectedPage || authPages.includes(currentPath) || currentPath === '/') {
      await this.router.navigateByUrl(this.userPreferencesService.getNextOnboardingRoute(preferences));
    }
  }
}
