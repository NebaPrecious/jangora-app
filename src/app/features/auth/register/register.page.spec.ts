import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { RegisterPage } from './register.page';

describe('RegisterPage', () => {
  let component: RegisterPage;
  let fixture: ComponentFixture<RegisterPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [provideHttpClient()],
    }).compileComponents();

    fixture = TestBed.createComponent(RegisterPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows a tick when the passwords match and an X when they do not', () => {
    component.password = 'Secret123!';
    component.confirmPassword = '';
    expect(component.passwordMatch).toBe('empty');
    component.confirmPassword = 'Secret';
    expect(component.passwordMatch).toBe('mismatch');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.match-icon.bad')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.match-text').textContent).toContain("Passwords don't match");
    component.confirmPassword = 'Secret123!';
    fixture.detectChanges();
    expect(component.passwordMatch).toBe('match');
    expect(fixture.nativeElement.querySelector('.match-icon.ok')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.match-text').textContent).toContain('Passwords match');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should prevent incomplete registration submissions', async () => {
    await component.register();
    expect(component.errorMessage).toBe('Please complete all fields to create your account.');
  });

  it('should show friendly Google authentication failures', () => {
    expect((component as any).getFriendlyGoogleError({ code: 'auth/popup-closed-by-user' })).toContain(
      'closed',
    );
    expect((component as any).getFriendlyGoogleError({ code: 'auth/network-request-failed' })).toBe(
      'Please check your internet connection.',
    );
  });
});
