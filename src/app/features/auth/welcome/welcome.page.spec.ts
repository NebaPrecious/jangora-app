import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';

import { AuthService } from '../../../core/auth/auth.service';
import { I18nService, LANGUAGE_STORAGE_KEY } from '../../../core/i18n/i18n.service';
import { WelcomePage } from './welcome.page';

describe('WelcomePage', () => {
  let component: WelcomePage;
  let fixture: ComponentFixture<WelcomePage>;
  let i18n: I18nService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [WelcomePage, RouterTestingModule],
      providers: [provideHttpClient(), { provide: AuthService, useValue: { getCurrentUser: () => null } }],
    });
    i18n = TestBed.inject(I18nService);
    i18n.setLanguage('en');
    fixture = TestBed.createComponent(WelcomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    i18n.setLanguage('en');
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the headline, the three phones and both actions', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('h1')?.textContent).toContain('Take control');
    expect(el.querySelectorAll('.phone img').length).toBe(3);
    expect(el.querySelector('.stage')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.start-btn')?.textContent).toContain('Get started');
    expect(el.querySelector('.login-link')?.textContent).toContain('I already have an account');
  });

  it('opens the language step from Get started and login from the link', async () => {
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    await component.getStarted();
    expect(navigate).toHaveBeenCalledWith('/language');
    await component.goToLogin();
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('has a labelled EN / FR switch with the current language pressed', () => {
    const el: HTMLElement = fixture.nativeElement;
    const group = el.querySelector('.lang-switch');
    expect(group?.getAttribute('role')).toBe('group');
    expect(group?.getAttribute('aria-label')).toBe('Language');

    const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('.lang-switch button'));
    expect(buttons.map((button) => button.textContent?.trim())).toEqual(['EN', 'FR']);
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    expect(buttons[1].getAttribute('aria-label')).toBe('Français');
  });

  it('switches the welcome texts to French at once when FR is tapped, and back', () => {
    const el: HTMLElement = fixture.nativeElement;
    const [en, fr] = Array.from(el.querySelectorAll<HTMLButtonElement>('.lang-switch button'));

    fr.click();
    fixture.detectChanges();
    expect(i18n.language).toBe('fr');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('fr');
    expect(el.querySelector('h1')?.textContent).toContain('Prenez le contrôle');
    expect(el.querySelector('.start-btn')?.textContent).toContain('Commencer');
    expect(el.querySelector('.lang-switch')?.getAttribute('aria-label')).toBe('Langue');
    expect(fr.getAttribute('aria-pressed')).toBe('true');

    en.click();
    fixture.detectChanges();
    expect(i18n.language).toBe('en');
    expect(el.querySelector('.start-btn')?.textContent).toContain('Get started');
  });
});
