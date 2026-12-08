import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastController } from '@ionic/angular/standalone';
import { ProfilePage } from './profile.page';
import { AuthService } from '../../../core/auth/auth.service';
import { ApiAuthService } from '../../../core/services/api-auth.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ThemePreference } from '../../../core/theme/theme';
import { allNotificationsOn } from '../../../core/notifications/notification-types';
import { I18nService } from '../../../core/i18n/i18n.service';

describe('ProfilePage', () => {
  let component: ProfilePage;
  let fixture: ComponentFixture<ProfilePage>;
  let authService: jasmine.SpyObj<AuthService>;
  let toast: { present: jasmine.Spy };
  let toastController: { create: jasmine.Spy };
  let saveNotificationSettings: jasmine.Spy;
  let saveLanguage: jasmine.Spy;
  let saveCurrency: jasmine.Spy;
  let syncFirebaseUser: jasmine.Spy;
  let setUser: jasmine.Spy;
  let backendUser: unknown = null;
  let i18n: I18nService;
  let notificationsService: { reset: jasmine.Spy };
  let themeService: { preference: ThemePreference; setPreference: jasmine.Spy };

  async function setup(hasPasswordSignIn: boolean, preferences: unknown = null): Promise<void> {
    saveNotificationSettings = jasmine.createSpy('saveNotificationSettings');
    saveLanguage = jasmine.createSpy('saveLanguage').and.resolveTo({});
    saveCurrency = jasmine.createSpy('saveCurrency').and.resolveTo({});
    syncFirebaseUser = jasmine.createSpy('syncFirebaseUser');
    setUser = jasmine.createSpy('setUser');
    notificationsService = { reset: jasmine.createSpy('reset') };
    themeService = {
      preference: 'system',
      setPreference: jasmine.createSpy('setPreference').and.callFake((preference: ThemePreference) => {
        themeService.preference = preference;
      }),
    };
    authService = jasmine.createSpyObj<AuthService>('AuthService', [
      'getCurrentUser',
      'hasPasswordSignIn',
      'changePassword',
      'changeEmail',
      'reloadUser',
      'refreshIdToken',
      'logout',
    ]);
    authService.getCurrentUser.and.returnValue({
      displayName: 'Ada Lovelace',
      email: 'ada@example.com',
      emailVerified: true,
    } as never);
    authService.hasPasswordSignIn.and.returnValue(hasPasswordSignIn);
    authService.changePassword.and.resolveTo();
    authService.changeEmail.and.resolveTo();
    authService.reloadUser.and.resolveTo(null);
    authService.refreshIdToken.and.resolveTo();

    toast = { present: jasmine.createSpy('present').and.resolveTo() };
    toastController = { create: jasmine.createSpy('create').and.resolveTo(toast) };

    await TestBed.configureTestingModule({
      imports: [ProfilePage, RouterTestingModule],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: ApiAuthService, useValue: { syncFirebaseUser } },
        { provide: UserStateService, useValue: { getUser: () => backendUser, setUser, clearUser: () => undefined } },
        {
          provide: UserPreferencesService,
          useValue: {
            getPreferences: () => preferences,
            getMyPreferences: () => Promise.resolve(preferences),
            clearPreferences: () => undefined,
            saveNotificationSettings,
            saveLanguage,
            saveCurrency,
          },
        },
        { provide: NotificationsService, useValue: notificationsService },
        { provide: ThemeService, useValue: themeService },
        { provide: ToastController, useValue: toastController },
      ],
    }).compileComponents();

    i18n = TestBed.inject(I18nService);
    i18n.setLanguage('en');
    fixture = TestBed.createComponent(ProfilePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function fillPasswords(current: string, next: string, confirm: string): void {
    component.currentPassword = current;
    component.newPassword = next;
    component.confirmNewPassword = confirm;
  }

  function pageText(): string {
    return (fixture.nativeElement as HTMLElement).textContent || '';
  }

  it('should create', async () => {
    await setup(true);
    expect(component).toBeTruthy();
  });

  it('does not show the unfinished app settings row', async () => {
    await setup(true);
    expect(pageText()).not.toContain('App settings');
  });

  describe('notification settings', () => {
    const switches = () =>
      Array.from(fixture.nativeElement.querySelectorAll('input[role="switch"]')) as HTMLInputElement[];
    const switchFor = (type: string) => fixture.nativeElement.querySelector(`#notification-${type}`) as HTMLInputElement;

    it('shows a switch for each of the eight types, all on when nothing was saved', async () => {
      await setup(true);

      expect(switches().length).toBe(8);
      expect(switches().every((input) => input.checked)).toBeTrue();
      expect(component.notificationsSummary).toBe('8 of 8 on');
    });

    it('shows the switches the user saved', async () => {
      await setup(true, { notificationSettings: { ...allNotificationsOn(), weekly_digest: false, budget_warning: false } });

      expect(switchFor('weekly_digest').checked).toBeFalse();
      expect(switchFor('budget_warning').checked).toBeFalse();
      expect(switchFor('goal_achieved').checked).toBeTrue();
      expect(component.notificationsSummary).toBe('6 of 8 on');
    });

    it('saves only the switch that was changed and confirms it', async () => {
      await setup(true);
      saveNotificationSettings.and.callFake(async (change: object) => ({
        notificationSettings: { ...allNotificationsOn(), ...change },
      }));

      switchFor('monthly_report').click();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(saveNotificationSettings).toHaveBeenCalledOnceWith({ monthly_report: false });
      expect(switchFor('monthly_report').checked).toBeFalse();
      expect(pageText()).toContain('Notification settings saved.');
      expect(component.notificationsSummary).toBe('7 of 8 on');
    });

    it('puts the switch back and says so when saving fails', async () => {
      await setup(true);
      let failSave: (error: Error) => void = () => undefined;
      saveNotificationSettings.and.returnValue(new Promise((_resolve, reject) => (failSave = reject)));

      switchFor('monthly_report').click();
      fixture.detectChanges();
      expect(switchFor('monthly_report').checked).toBeFalse();

      failSave(new Error('offline'));
      await fixture.whenStable();
      fixture.detectChanges();

      expect(switchFor('monthly_report').checked).toBeTrue();
      expect(pageText()).toContain('We could not save that change. Please try again.');
      expect(component.notificationsSummary).toBe('8 of 8 on');
    });
  });

  describe('appearance', () => {
    const radios = (): HTMLInputElement[] =>
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[name="theme-preference"]'));

    it('offers System, Light and Dark as one labelled group, with the saved choice selected', async () => {
      await setup(true);

      expect(radios().map((radio) => radio.value)).toEqual(['system', 'light', 'dark']);
      expect(radios().filter((radio) => radio.checked).map((radio) => radio.value)).toEqual(['system']);
      expect(pageText()).toContain('Appearance');
      expect(pageText()).toContain('Jangora follows your phone');
    });

    it('switches the theme when a choice is picked', async () => {
      await setup(true);

      const dark = radios().find((radio) => radio.value === 'dark') as HTMLInputElement;
      dark.click();
      fixture.detectChanges();

      expect(themeService.setPreference).toHaveBeenCalledOnceWith('dark');
      expect(radios().find((radio) => radio.checked)?.value).toBe('dark');
      expect(pageText()).toContain('Jangora stays dark');
    });
  });

  afterEach(() => {
    backendUser = null;
    i18n?.setLanguage('en');
    localStorage.removeItem('language');
  });

  describe('language', () => {
    const radios = (): HTMLInputElement[] =>
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[name="language-preference"]'));

    it('offers English and French, with the current language selected', async () => {
      await setup(true);

      expect(radios().map((radio) => radio.value)).toEqual(['en', 'fr']);
      expect(radios().filter((radio) => radio.checked).map((radio) => radio.value)).toEqual(['en']);
    });

    it('switches the app to French straight away and saves it to the account', async () => {
      await setup(true);

      radios().find((radio) => radio.value === 'fr')!.click();
      fixture.detectChanges();

      expect(i18n.language).toBe('fr');
      expect(saveLanguage).toHaveBeenCalledOnceWith('fr');
      expect(pageText()).toContain('Apparence');
      expect(pageText()).toContain('Langue');
    });

    it('keeps the new language on this device when saving it fails, and says so', async () => {
      await setup(true);
      saveLanguage.and.rejectWith(new Error('offline'));

      radios().find((radio) => radio.value === 'fr')!.click();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(i18n.language).toBe('fr');
      expect(component.languageError).toBe('We could not save your language. Please try again.');
      expect(pageText()).toContain("Nous n'avons pas pu enregistrer votre langue");
    });
  });

  describe('preferred currency', () => {
    const select = (): HTMLSelectElement => fixture.nativeElement.querySelector('select.currency-select') as HTMLSelectElement;

    it('lists the currencies with the saved one selected', async () => {
      await setup(true, { preferredCurrency: 'EUR', primaryGoals: [], notificationPreferences: [], incomeRange: null });

      expect(select().value).toBe('EUR');
      expect(select().options.length).toBeGreaterThan(10);
    });

    it('saves a new currency and warns that existing amounts are not converted', async () => {
      await setup(true, { preferredCurrency: 'XAF', primaryGoals: [], notificationPreferences: [], incomeRange: null });

      select().value = 'USD';
      select().dispatchEvent(new Event('change'));
      await fixture.whenStable();
      fixture.detectChanges();

      expect(saveCurrency).toHaveBeenCalledOnceWith('USD');
      expect(component.preferredCurrency).toBe('USD');
      expect(pageText()).toContain('not converted');
    });

    it('goes back to the previous currency when saving fails', async () => {
      await setup(true, { preferredCurrency: 'XAF', primaryGoals: [], notificationPreferences: [], incomeRange: null });
      saveCurrency.and.rejectWith(new Error('offline'));

      await component.onCurrencyChange('USD');

      expect(component.preferredCurrency).toBe('XAF');
      expect(component.currencyError).toBe('We could not save your currency. Please try again.');
    });

    it('does nothing when the same currency is picked again', async () => {
      await setup(true, { preferredCurrency: 'XAF', primaryGoals: [], notificationPreferences: [], incomeRange: null });

      await component.onCurrencyChange('XAF');

      expect(saveCurrency).not.toHaveBeenCalled();
    });
  });

  describe('change email', () => {
    beforeEach(async () => {
      backendUser = { id: 'u1', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', profileImageUrl: null };
      await setup(true);
    });

    it('is hidden for Google-only users', async () => {
      TestBed.resetTestingModule();
      await setup(false);

      expect(fixture.nativeElement.querySelector('.change-email-row')).toBeNull();
    });

    it('opens from the account security card', () => {
      (fixture.nativeElement.querySelector('.change-email-row') as HTMLButtonElement).click();
      expect(component.isChangeEmailOpen).toBeTrue();
    });

    it('needs the password and a new address', async () => {
      component.emailPassword = '';
      component.newEmail = 'new@example.com';
      await component.submitChangeEmail();
      expect(component.changeEmailError).toBe('Please complete all fields.');

      component.emailPassword = 'secret-1';
      component.newEmail = 'not-an-email';
      await component.submitChangeEmail();
      expect(component.changeEmailError).toBe('Please enter a valid email address.');

      component.newEmail = 'ADA@example.com';
      await component.submitChangeEmail();
      expect(component.changeEmailError).toBe('That is already your email address.');

      expect(authService.changeEmail).not.toHaveBeenCalled();
    });

    it('sends the verification link, closes the form and says the email changes once the link is tapped', async () => {
      component.openChangeEmail();
      component.emailPassword = 'secret-1';
      component.newEmail = ' new@example.com ';

      await component.submitChangeEmail();

      expect(authService.changeEmail).toHaveBeenCalledOnceWith('secret-1', 'new@example.com');
      expect(component.isChangeEmailOpen).toBeFalse();
      expect(component.message).toBe('We sent a link to new@example.com. Your email changes once you tap it.');
      expect(component.userEmail).toBe('ada@example.com');
    });

    it('maps Firebase errors to friendly messages and keeps the form open', async () => {
      const cases: Array<[string, string]> = [
        ['auth/invalid-credential', 'Your current password is incorrect.'],
        ['auth/email-already-in-use', 'An account already exists with this email.'],
        ['auth/too-many-requests', 'Too many attempts. Please wait a few minutes and try again.'],
        ['auth/internal-error', 'We could not change your email. Please try again.'],
      ];

      component.openChangeEmail();
      for (const [code, expected] of cases) {
        authService.changeEmail.and.rejectWith({ code });
        component.emailPassword = 'secret-1';
        component.newEmail = 'new@example.com';
        await component.submitChangeEmail();
        expect(component.changeEmailError).withContext(code).toBe(expected);
      }
      expect(component.isChangeEmailOpen).toBeTrue();
      expect(component.isChangingEmail).toBeFalse();
    });

    it('tells the server about the new address once Firebase has it', async () => {
      TestBed.resetTestingModule();
      authService = undefined as never;
      backendUser = { id: 'u1', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', profileImageUrl: null };
      await setup(true);
      const synced = { id: 'u1', firstName: 'Ada', lastName: 'Lovelace', email: 'new@example.com', profileImageUrl: null };
      authService.reloadUser.and.resolveTo({ email: 'new@example.com' } as never);
      syncFirebaseUser.and.resolveTo(synced);

      fixture.destroy();
      fixture = TestBed.createComponent(ProfilePage);
      component = fixture.componentInstance;
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(authService.refreshIdToken).toHaveBeenCalled();
      expect(syncFirebaseUser).toHaveBeenCalled();
      expect(setUser).toHaveBeenCalledWith(synced);
      expect(component.userEmail).toBe('new@example.com');
    });

    it('leaves things alone when the address has not changed', async () => {
      authService.reloadUser.and.resolveTo({ email: 'ADA@example.com' } as never);

      fixture.destroy();
      fixture = TestBed.createComponent(ProfilePage);
      component = fixture.componentInstance;
      fixture.detectChanges();
      await fixture.whenStable();

      expect(syncFirebaseUser).not.toHaveBeenCalled();
    });
  });

  it('hides the change password row for Google-only users', async () => {
    await setup(false);
    expect(component.canChangePassword).toBeFalse();
    expect(fixture.nativeElement.querySelector('.change-password-row')).toBeNull();
  });

  it('shows the change password row for email/password users and opens the form', async () => {
    await setup(true);
    const row = fixture.nativeElement.querySelector('.change-password-row') as HTMLButtonElement | null;
    expect(row).not.toBeNull();

    row!.click();
    expect(component.isChangePasswordOpen).toBeTrue();
  });

  describe('password validation', () => {
    beforeEach(async () => {
      await setup(true);
    });

    it('requires all fields', async () => {
      fillPasswords('old-secret', '', 'new-secret');
      await component.submitChangePassword();
      expect(component.changePasswordError).toBe('Please complete all fields.');
      expect(authService.changePassword).not.toHaveBeenCalled();
    });

    it('requires the new password and confirmation to match', async () => {
      fillPasswords('old-secret', 'new-secret-1', 'new-secret-2');
      await component.submitChangePassword();
      expect(component.changePasswordError).toBe('New passwords do not match.');
      expect(authService.changePassword).not.toHaveBeenCalled();
    });

    it('requires the new password to differ from the current one', async () => {
      fillPasswords('same-secret', 'same-secret', 'same-secret');
      await component.submitChangePassword();
      expect(component.changePasswordError).toBe('Your new password must be different from your current password.');
      expect(authService.changePassword).not.toHaveBeenCalled();
    });
  });

  it('shows a friendly message when the current password is wrong', async () => {
    await setup(true);
    authService.changePassword.and.rejectWith({ code: 'auth/wrong-password', message: 'Firebase: Error (auth/wrong-password).' });
    component.openChangePassword();
    fillPasswords('bad-secret', 'new-secret', 'new-secret');

    await component.submitChangePassword();

    expect(component.changePasswordError).toBe('Your current password is incorrect.');
    expect(component.isChangePasswordOpen).toBeTrue();
    expect(component.isChangingPassword).toBeFalse();
  });

  it('treats auth/invalid-credential as a wrong current password', async () => {
    await setup(true);
    authService.changePassword.and.rejectWith({ code: 'auth/invalid-credential' });
    fillPasswords('bad-secret', 'new-secret', 'new-secret');

    await component.submitChangePassword();

    expect(component.changePasswordError).toBe('Your current password is incorrect.');
  });

  it('maps other Firebase errors to friendly messages', async () => {
    await setup(true);
    const cases: Array<[string, string]> = [
      ['auth/weak-password', 'That new password is too weak. Please choose a longer, stronger password.'],
      ['auth/too-many-requests', 'Too many attempts. Please wait a few minutes and try again.'],
      ['auth/network-request-failed', 'Please check your internet connection.'],
      ['auth/internal-error', 'We could not change your password. Please try again.'],
    ];

    for (const [code, expected] of cases) {
      authService.changePassword.and.rejectWith({ code });
      fillPasswords('old-secret', 'new-secret', 'new-secret');
      await component.submitChangePassword();
      expect(component.changePasswordError).withContext(code).toBe(expected);
    }
  });

  it('changes the password, shows a toast and closes the form on success', async () => {
    await setup(true);
    component.openChangePassword();
    fillPasswords('old-secret', 'new-secret', 'new-secret');

    await component.submitChangePassword();

    expect(authService.changePassword).toHaveBeenCalledWith('old-secret', 'new-secret');
    expect(toastController.create).toHaveBeenCalledWith(jasmine.objectContaining({ message: 'Password changed.' }));
    expect(toast.present).toHaveBeenCalled();
    expect(component.isChangePasswordOpen).toBeFalse();
    expect(component.currentPassword).toBe('');
    expect(component.newPassword).toBe('');
  });
});
