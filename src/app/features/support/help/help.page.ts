import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { chatbubbleEllipsesOutline, chevronDownOutline, searchOutline } from 'ionicons/icons';

import { I18nService } from '../../../core/i18n/i18n.service';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

interface Faq {
  question: string;
  answer: string;
}

/** Help & FAQ: common questions, searchable, with a way to contact the team. */
@Component({
  selector: 'app-help',
  standalone: true,
  imports: [CommonModule, IonBackButton, IonButtons, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar, TranslatePipe],
  template: `
    <ion-header class="ion-no-border app-toolbar">
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/home"></ion-back-button></ion-buttons>
        <ion-title>{{ 'Help & FAQ' | t }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="app-page">
      <main class="app-page-container no-tabs">
        <label class="search">
          <ion-icon name="search-outline" aria-hidden="true"></ion-icon>
          <input type="search" [placeholder]="'Search questions' | t" [attr.aria-label]="'Search questions' | t" (input)="query = $any($event.target).value" />
        </label>

        <ul class="faqs">
          <li class="app-card faq" *ngFor="let item of filtered; let i = index" [class.open]="openIndex === i">
            <button type="button" (click)="openIndex = openIndex === i ? -1 : i" [attr.aria-expanded]="openIndex === i">
              <span>{{ item.question | t }}</span>
              <ion-icon name="chevron-down-outline" aria-hidden="true"></ion-icon>
            </button>
            <p *ngIf="openIndex === i">{{ item.answer | t }}</p>
          </li>
        </ul>
        <p class="empty" *ngIf="!filtered.length">{{ 'No matching questions. Send us your question below.' | t }}</p>

        <section class="app-card contact">
          <h2>{{ 'Still need help?' | t }}</h2>
          <p>{{ "Tell us what's going on and the Jangora team will get back to you." | t }}</p>
          <button type="button" class="contact-btn" (click)="openFeedback()">
            <ion-icon name="chatbubble-ellipses-outline" aria-hidden="true"></ion-icon>
            {{ 'Contact support' | t }}
          </button>
        </section>
      </main>
    </ion-content>
  `,
  styles: [
    `
      .search {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 50px;
        padding: 0 14px;
        margin-bottom: 14px;
        border-radius: 16px;
        border: 1px solid var(--app-glass-border);
        background: var(--app-glass-bg-strong);
        color: var(--app-text-caption);
      }
      .search input {
        flex: 1;
        border: 0;
        outline: 0;
        background: transparent;
        color: var(--app-text-heading);
        font: inherit;
        font-size: 15px;
      }
      .faqs {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .faq {
        padding: 0;
        margin-bottom: 10px;
        overflow: hidden;
      }
      .faq button {
        width: 100%;
        min-height: 56px;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 12px 16px;
        border: 0;
        background: transparent;
        color: var(--app-text-heading);
        font: inherit;
        font-size: 15px;
        font-weight: 800;
        text-align: left;
        cursor: pointer;
      }
      .faq button span {
        flex: 1;
      }
      .faq ion-icon {
        flex-shrink: 0;
        color: var(--app-text-caption);
        transition: transform 0.2s ease;
      }
      .faq.open ion-icon {
        transform: rotate(180deg);
      }
      .faq p {
        margin: 0;
        padding: 0 16px 16px;
        color: var(--app-text-body);
        line-height: 1.55;
      }
      .empty {
        color: var(--app-text-body);
        text-align: center;
      }
      .contact {
        margin-top: 18px;
        text-align: center;
      }
      .contact h2 {
        margin: 0 0 4px;
        font-size: 18px;
        font-weight: 900;
      }
      .contact p {
        margin: 0 0 14px;
        color: var(--app-text-body);
      }
      .contact-btn {
        min-height: 50px;
        padding: 0 20px;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        border: 0;
        border-radius: 16px;
        background: linear-gradient(90deg, var(--app-color-deep), var(--ion-color-primary));
        color: #ffffff;
        font: inherit;
        font-weight: 800;
        cursor: pointer;
      }
    `,
  ],
})
export class HelpPage {
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);
  query = '';
  openIndex = -1;

  // English texts, shown (and searched) in the app's language.
  readonly faqs: Faq[] = [
    { question: tr('How do I add an expense quickly?'), answer: tr('Tap the green + button on Home or Expenses. Type the amount, pick a category and how you paid, then tap Save. It takes about three taps.') },
    { question: tr('Can I record MTN MoMo and Orange Money payments?'), answer: tr('Yes. When you add an expense or savings, choose MTN MoMo or Orange Money under "Paid with". Analytics shows how much you paid with each method.') },
    { question: tr('How do budget alerts work?'), answer: tr('Set a monthly budget in the Budget tab. Jangora alerts you when a category reaches 70% and 90%, and as soon as you go over. You can turn each alert on or off in Notifications.') },
    { question: tr('What is a savings streak?'), answer: tr('Choose a daily, weekly or monthly savings plan. Each period you save keeps your streak alive. Keep it going to unlock badges - a streak freeze protects you if you miss one period.') },
    { question: tr('Can I create my own categories and goals?'), answer: tr('Yes. Tap "+ Add" in the category list to create your own expense category, and "+ New goal" when adding savings to save towards anything you like.') },
    { question: tr('I forgot my app lock PIN. What do I do?'), answer: tr('On the lock screen tap "Forgot PIN?" and sign in again with your email and password. You can then set a new PIN in Privacy & security.') },
    { question: tr('How do I hide my balance in public?'), answer: tr('Tap the eye icon on the balance card on Home, or turn on "Hide balances" in Privacy & security.') },
    { question: tr('Is my financial data safe?'), answer: tr('Your data is sent over encrypted connections and only your account can see it. Turn on app lock for extra protection on your phone.') },
    { question: tr('How do I change my currency?'), answer: tr('Open the menu, then App settings, and choose your preferred currency. New expenses, savings and budgets will use it.') },
    { question: tr('How do I delete my account?'), answer: tr('Go to Profile and tap "Delete Account". This permanently removes your account and data.') },
  ];

  constructor() {
    addIcons({ chatbubbleEllipsesOutline, chevronDownOutline, searchOutline });
  }

  get filtered(): Faq[] {
    const query = this.query.trim().toLowerCase();
    return query
      ? this.faqs.filter((item) => `${this.i18n.t(item.question)} ${this.i18n.t(item.answer)}`.toLowerCase().includes(query))
      : this.faqs;
  }

  openFeedback(): void {
    void this.router.navigateByUrl('/feedback');
  }
}
