import { Component, ElementRef, ViewChild, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { markWelcomeSeen } from '../../../core/onboarding/welcome-seen';
import { NavigationFocusService } from '../../../core/services/navigation-focus.service';

import {
  IonContent,
  IonButton,
  IonIcon
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { languageOutline, receiptOutline, sparklesOutline, walletOutline } from 'ionicons/icons';
import { I18nService, LANGUAGE_OPTIONS } from '../../../core/i18n/i18n.service';
import { AppLanguage } from '../../../core/i18n/locale';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

export interface WelcomeSlide {
  icon: string;
  title: string;
  text: string;
}

@Component({
  selector: 'app-welcome',
  templateUrl: './welcome.page.html',
  styleUrls: ['./welcome.page.scss'],
  standalone: true,
  imports: [
    TranslatePipe,
    CommonModule,
    IonContent,
    IonButton,
    IonIcon
  ]
})
export class WelcomePage {
  private readonly i18n = inject(I18nService);

  @ViewChild('track') private track?: ElementRef<HTMLElement>;

  isNavigating = false;

  /** The three intro slides; the language step comes after them as the last panel. */
  readonly slides: WelcomeSlide[] = [
    {
      icon: 'receipt-outline',
      title: tr('Track every expense'),
      text: tr('Log spending in seconds, scan receipts and see where your money goes.'),
    },
    {
      icon: 'wallet-outline',
      title: tr('Save and budget'),
      text: tr('Set a budget, build savings goals and keep a daily saving streak.'),
    },
    {
      icon: 'sparkles-outline',
      title: tr('AI guidance'),
      text: tr('Ask Jangora AI anything about your money and get a fresh tip every day.'),
    },
  ];

  readonly languageOptions = LANGUAGE_OPTIONS;
  /** 0-2 are the intro slides, 3 is the language step. */
  index = 0;

  constructor(
    private router: Router,
    private readonly navigationFocusService: NavigationFocusService,
  ) {
    addIcons({ languageOutline, receiptOutline, sparklesOutline, walletOutline });
  }

  get panelCount(): number {
    return this.slides.length + 1;
  }

  /** One entry per panel, for the progress dots. */
  get dots(): number[] {
    return Array.from({ length: this.panelCount }, (_, i) => i);
  }

  get isLastPanel(): boolean {
    return this.index >= this.panelCount - 1;
  }

  get language(): AppLanguage {
    return this.i18n.language;
  }

  /** The other language, so a French speaker can switch before the language step. */
  get otherLanguage(): { code: AppLanguage; label: string } {
    return this.languageOptions.find((option) => option.code !== this.i18n.language) ?? this.languageOptions[0];
  }

  setLanguage(code: AppLanguage): void {
    this.i18n.setLanguage(code);
  }

  /** Keeps `index` in step with the swipe. */
  onScroll(): void {
    const track = this.track?.nativeElement;
    if (!track?.clientWidth) return;

    this.index = Math.min(this.panelCount - 1, Math.max(0, Math.round(track.scrollLeft / track.clientWidth)));
  }

  next(): void {
    this.scrollToPanel(this.index + 1);
  }

  skip(): void {
    this.scrollToPanel(this.panelCount - 1);
  }

  private scrollToPanel(panel: number): void {
    const track = this.track?.nativeElement;
    const target = Math.min(this.panelCount - 1, Math.max(0, panel));
    this.index = target;

    if (!track) return;

    const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({ left: target * track.clientWidth, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  async goToGoal() {
    if (this.isNavigating) return;
    this.isNavigating = true;
    this.markSeen();
    this.navigationFocusService.blurActiveElement();
    await this.router.navigateByUrl('/goal');
  }

  async goToLogin(event?: Event) {
    event?.preventDefault();
    if (this.isNavigating) return;
    this.isNavigating = true;
    this.markSeen();
    this.navigationFocusService.blurActiveElement();
    try {
      await this.router.navigateByUrl('/login');
    } finally {
      this.isNavigating = false;
    }
  }

  /** Remembers that the tour was seen and keeps the chosen language, even if it is the default one. */
  private markSeen(): void {
    markWelcomeSeen();
    this.i18n.setLanguage(this.i18n.language);
  }
}
