import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { WelcomePage } from './welcome.page';

describe('WelcomePage', () => {
  let component: WelcomePage;
  let fixture: ComponentFixture<WelcomePage>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [WelcomePage, RouterTestingModule] });
    fixture = TestBed.createComponent(WelcomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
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

  it('opens onboarding from Get started and login from the link', async () => {
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigateByUrl').and.resolveTo(true);
    await component.goToGoal();
    expect(navigate).toHaveBeenCalledWith('/goal');
    await component.goToLogin();
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
