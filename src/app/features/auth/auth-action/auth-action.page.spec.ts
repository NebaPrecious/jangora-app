import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { AuthActionPage } from './auth-action.page';

describe('AuthActionPage', () => {
  let fixture: ComponentFixture<AuthActionPage>;
  let component: AuthActionPage;
  let authService: jasmine.SpyObj<AuthService>;

  async function setup(params: Record<string, string>) {
    authService = jasmine.createSpyObj<AuthService>('AuthService', [
      'applyEmailVerificationCode',
      'verifyPasswordResetLink',
      'completePasswordReset',
      'getCurrentUser',
      'reloadUser',
    ]);
    authService.getCurrentUser.and.returnValue(null);
    authService.reloadUser.and.resolveTo(null);

    await TestBed.configureTestingModule({
      imports: [AuthActionPage],
      providers: [
        { provide: AuthService, useValue: authService },
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(params) } } },
      ],
    }).compileComponents();

    spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    fixture = TestBed.createComponent(AuthActionPage);
    component = fixture.componentInstance;
  }

  it('verifies an email link', async () => {
    await setup({ mode: 'verifyEmail', oobCode: 'abc' });
    authService.applyEmailVerificationCode.and.resolveTo();
    await component.ngOnInit();
    expect(authService.applyEmailVerificationCode).toHaveBeenCalledWith('abc');
    expect(component.state).toBe('verified');
  });

  it('shows an error for an expired verification link', async () => {
    await setup({ mode: 'verifyEmail', oobCode: 'old' });
    authService.applyEmailVerificationCode.and.rejectWith({ code: 'auth/invalid-action-code' });
    await component.ngOnInit();
    expect(component.state).toBe('error');
    expect(component.errorTitle).toBe('Verification link expired');
  });

  it('validates and saves a new password from a reset link', async () => {
    await setup({ mode: 'resetPassword', oobCode: 'reset' });
    authService.verifyPasswordResetLink.and.resolveTo('me@jangora.app');
    authService.completePasswordReset.and.resolveTo();
    await component.ngOnInit();
    expect(component.state).toBe('reset-form');
    expect(component.accountEmail).toBe('me@jangora.app');

    component.newPassword = 'short';
    component.confirmPassword = 'short';
    await component.savePassword();
    expect(component.formError).toContain('at least 8');

    component.newPassword = 'Better-pass1';
    component.confirmPassword = 'different';
    await component.savePassword();
    expect(component.formError).toContain("don't match");

    component.confirmPassword = 'Better-pass1';
    await component.savePassword();
    expect(authService.completePasswordReset).toHaveBeenCalledWith('reset', 'Better-pass1');
    expect(component.state).toBe('reset-done');
    expect(component.passwordStrength).toBe(4);
  });

  it('rejects links without a code', async () => {
    await setup({ mode: 'verifyEmail' });
    await component.ngOnInit();
    expect(component.state).toBe('error');
  });
});
