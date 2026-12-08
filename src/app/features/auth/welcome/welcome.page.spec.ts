import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { WelcomePage } from './welcome.page';

describe('WelcomePage', () => {
  let component: WelcomePage;
  let fixture: ComponentFixture<WelcomePage>;
  let router: { navigateByUrl: jasmine.Spy };

  beforeEach(async () => {
    router = { navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true) };

    await TestBed.configureTestingModule({
      imports: [WelcomePage],
      providers: [{ provide: Router, useValue: router }],
    }).compileComponents();

    fixture = TestBed.createComponent(WelcomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('offers returning users a link straight to sign in', async () => {
    const link = fixture.nativeElement.querySelector('a.sign-in-link') as HTMLAnchorElement | null;
    expect(link).not.toBeNull();
    expect(link!.textContent?.trim()).toBe('I already have an account');
    expect(link!.getAttribute('href')).toBe('/login');

    link!.click();
    await fixture.whenStable();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('renders benefits with icons instead of emoji', () => {
    const items = fixture.nativeElement.querySelectorAll('.benefit') as NodeListOf<HTMLElement>;
    expect(items.length).toBe(4);
    items.forEach((item) => {
      expect(item.querySelector('ion-icon')).not.toBeNull();
      expect(/\p{Extended_Pictographic}/u.test(item.textContent || '')).toBeFalse();
    });
  });
});
