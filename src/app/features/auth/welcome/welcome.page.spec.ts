import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { I18nService } from '../../../core/i18n/i18n.service';
import { WELCOME_SEEN_KEY } from '../../../core/onboarding/welcome-seen';
import { WelcomePage } from './welcome.page';

describe('WelcomePage', () => {
  let component: WelcomePage;
  let fixture: ComponentFixture<WelcomePage>;
  let router: { navigateByUrl: jasmine.Spy };
  let i18n: I18nService;

  beforeEach(async () => {
    localStorage.removeItem(WELCOME_SEEN_KEY);
    localStorage.setItem('language', 'en');
    router = { navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true) };

    await TestBed.configureTestingModule({
      imports: [WelcomePage],
      providers: [{ provide: Router, useValue: router }],
    }).compileComponents();

    i18n = TestBed.inject(I18nService);
    i18n.setLanguage('en');
    fixture = TestBed.createComponent(WelcomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem(WELCOME_SEEN_KEY);
    localStorage.removeItem('language');
    i18n.setLanguage('en');
  });

  const query = <T extends Element>(selector: string) => fixture.nativeElement.querySelector(selector) as T | null;

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows three intro slides with icons and a language step after them', () => {
    const panels = fixture.nativeElement.querySelectorAll('.panel') as NodeListOf<HTMLElement>;
    expect(panels.length).toBe(4);

    const titles = Array.from(panels).slice(0, 3).map((panel) => panel.querySelector('.slide-title')?.textContent?.trim());
    expect(titles).toEqual(['Track every expense', 'Save and budget', 'AI guidance']);

    Array.from(panels).slice(0, 3).forEach((panel) => {
      expect(panel.querySelector('ion-icon')).not.toBeNull();
      expect(/\p{Extended_Pictographic}/u.test(panel.textContent || '')).toBeFalse();
    });

    expect(panels[3].querySelectorAll('input[type="radio"]').length).toBe(2);
  });

  it('starts with Next and Skip, and no sign-in links until the last step', () => {
    expect(query('.skip-btn')).not.toBeNull();
    expect(query('.get-started-btn')?.textContent?.trim()).toBe('Next');
    expect(query('a.sign-in-link')).toBeNull();
  });

  it('Skip jumps to the language step, which offers Get Started and sign in', () => {
    component.skip();
    fixture.detectChanges();

    expect(component.isLastPanel).toBeTrue();
    expect(query('.skip-btn')).toBeNull();
    expect(query('.get-started-btn')?.textContent?.trim()).toBe('Get Started');

    const link = query<HTMLAnchorElement>('a.sign-in-link');
    expect(link?.textContent?.trim()).toBe('I already have an account');
    expect(link?.getAttribute('href')).toBe('/login');
  });

  it('Next moves one slide at a time', () => {
    component.next();
    expect(component.index).toBe(1);
    component.next();
    component.next();
    expect(component.index).toBe(3);
    component.next();
    expect(component.index).toBe(3);
  });

  it('switches the whole screen to French when French is picked', () => {
    component.skip();
    fixture.detectChanges();

    (query('#welcome-language-fr') as HTMLInputElement).click();
    fixture.detectChanges();

    expect(i18n.language).toBe('fr');
    expect(query('.get-started-btn')?.textContent?.trim()).toBe('Commencer');
    expect(query('a.sign-in-link')?.textContent?.trim()).toBe("J'ai déjà un compte");
  });

  it('offers the other language on the slides so French speakers can switch straight away', () => {
    const toggle = query<HTMLButtonElement>('.language-toggle');
    expect(toggle?.textContent?.trim()).toBe('Français');

    toggle!.click();
    fixture.detectChanges();

    expect(i18n.language).toBe('fr');
    expect(query('.skip-btn')?.textContent?.trim()).toBe('Passer');
  });

  it('Get Started remembers the tour was seen and goes to the first onboarding step', async () => {
    component.skip();
    fixture.detectChanges();

    (query('.get-started-btn') as HTMLElement).click();
    await fixture.whenStable();

    expect(localStorage.getItem(WELCOME_SEEN_KEY)).toBe('true');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/goal');
  });

  it('keeps the language on this device when leaving, even if it was never changed', async () => {
    localStorage.removeItem('language');
    component.skip();
    fixture.detectChanges();

    query<HTMLAnchorElement>('a.sign-in-link')!.click();
    await fixture.whenStable();

    expect(localStorage.getItem('language')).toBe('en');
    expect(localStorage.getItem(WELCOME_SEEN_KEY)).toBe('true');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });
});
