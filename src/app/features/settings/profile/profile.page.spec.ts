import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastController } from '@ionic/angular/standalone';
import { ProfilePage } from './profile.page';
import { AuthService } from '../../../core/auth/auth.service';
import { ApiAuthService } from '../../../core/services/api-auth.service';
import { UserStateService } from '../../../core/services/user-state.service';
import { UserPreferencesService } from '../../../core/services/user-preferences.service';

describe('ProfilePage', () => {
  let component: ProfilePage;
  let fixture: ComponentFixture<ProfilePage>;
  let authService: jasmine.SpyObj<AuthService>;
  let toast: { present: jasmine.Spy };
  let toastController: { create: jasmine.Spy };

  async function setup(hasPasswordSignIn: boolean): Promise<void> {
    authService = jasmine.createSpyObj<AuthService>('AuthService', [
      'getCurrentUser',
      'hasPasswordSignIn',
      'changePassword',
      'logout',
    ]);
    authService.getCurrentUser.and.returnValue({
      displayName: 'Ada Lovelace',
      email: 'ada@example.com',
      emailVerified: true,
    } as never);
    authService.hasPasswordSignIn.and.returnValue(hasPasswordSignIn);
    authService.changePassword.and.resolveTo();

    toast = { present: jasmine.createSpy('present').and.resolveTo() };
    toastController = { create: jasmine.createSpy('create').and.resolveTo(toast) };

    await TestBed.configureTestingModule({
      imports: [ProfilePage, RouterTestingModule],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: ApiAuthService, useValue: {} },
        { provide: UserStateService, useValue: { getUser: () => null, setUser: () => undefined, clearUser: () => undefined } },
        {
          provide: UserPreferencesService,
          useValue: {
            getPreferences: () => null,
            getMyPreferences: () => Promise.resolve(null),
            clearPreferences: () => undefined,
          },
        },
        { provide: ToastController, useValue: toastController },
      ],
    }).compileComponents();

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

  it('does not show unfinished notification and app settings rows', async () => {
    await setup(true);
    expect(pageText()).not.toContain('Notification preferences');
    expect(pageText()).not.toContain('App settings');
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
