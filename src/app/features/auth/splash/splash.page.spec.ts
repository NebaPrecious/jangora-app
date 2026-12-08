import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { Router } from '@angular/router';
import { WELCOME_SEEN_KEY } from '../../../core/onboarding/welcome-seen';
import { SplashPage } from './splash.page';

describe('SplashPage', () => {
  let router: { navigateByUrl: jasmine.Spy };

  beforeEach(() => {
    router = { navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true) };
    TestBed.configureTestingModule({ providers: [{ provide: Router, useValue: router }] });
  });

  afterEach(() => localStorage.removeItem(WELCOME_SEEN_KEY));

  function open(): void {
    const fixture = TestBed.createComponent(SplashPage);
    fixture.detectChanges();
    tick(3000);
  }

  it('should create', () => {
    const fixture = TestBed.createComponent(SplashPage);
    expect(fixture.componentInstance).toBeTruthy();
    fixture.destroy();
  });

  it('shows the welcome tour on the first launch', fakeAsync(() => {
    localStorage.removeItem(WELCOME_SEEN_KEY);
    open();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/welcome');
  }));

  it('goes straight to sign in once the tour has been seen', fakeAsync(() => {
    localStorage.setItem(WELCOME_SEEN_KEY, 'true');
    open();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  }));
});
