import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { bugOutline, bulbOutline, ellipsisHorizontalOutline, heartOutline, star, starOutline } from 'ionicons/icons';

import { I18nService } from '../../../core/i18n/i18n.service';
import { tr } from '../../../core/i18n/marker';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { FeedbackService } from '../../../core/services/feedback.service';
import { FeedbackTopic, SupportService } from '../../../core/services/support.service';

/** Send feedback: topic, optional star rating and a message. */
@Component({
  selector: 'app-feedback',
  standalone: true,
  imports: [CommonModule, FormsModule, IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonSpinner, IonTitle, IonToolbar, TranslatePipe],
  template: `
    <ion-header class="ion-no-border app-toolbar">
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/home"></ion-back-button></ion-buttons>
        <ion-title>{{ 'Send feedback' | t }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="app-page">
      <main class="app-page-container no-tabs">
        <p class="intro">{{ "We read every message. Tell us what you love, what's broken, or what you'd like next." | t }}</p>

        <form (ngSubmit)="send()">
          <div class="app-section-title"><h2>{{ "What's it about?" | t }}</h2></div>
          <div class="topics" role="radiogroup" [attr.aria-label]="'Topic' | t">
            <button
              type="button"
              role="radio"
              *ngFor="let item of topics"
              class="topic"
              [class.selected]="topic === item.id"
              [attr.aria-checked]="topic === item.id"
              (click)="topic = item.id">
              <ion-icon [name]="item.icon" aria-hidden="true"></ion-icon>
              {{ item.label | t }}
            </button>
          </div>

          <div class="app-section-title"><h2>{{ 'How do you like Jangora?' | t }}</h2></div>
          <div class="stars" role="radiogroup" [attr.aria-label]="'Rating' | t">
            <button
              type="button"
              role="radio"
              *ngFor="let value of [1, 2, 3, 4, 5]"
              [attr.aria-label]="(value > 1 ? '{n} stars' : '{n} star') | t: { n: value }"
              [attr.aria-checked]="rating === value"
              (click)="rating = value">
              <ion-icon [name]="rating && value <= rating ? 'star' : 'star-outline'" aria-hidden="true"></ion-icon>
            </button>
          </div>

          <div class="app-section-title"><h2>{{ 'Your message' | t }}</h2></div>
          <textarea
            name="message"
            rows="6"
            maxlength="2000"
            [placeholder]="'Describe your idea or the problem. For problems, say what you tapped and what happened.' | t"
            [attr.aria-label]="'Your message' | t"
            [(ngModel)]="message"></textarea>
          <p class="count">{{ message.length }}/2000</p>

          <p *ngIf="errorMessage" class="app-form-error" role="alert">{{ errorMessage | t }}</p>

          <ion-button type="submit" class="app-cta" expand="block" [disabled]="sending || message.trim().length < 5">
            <ion-spinner *ngIf="sending" name="crescent"></ion-spinner>
            <span *ngIf="!sending">{{ 'Send feedback' | t }}</span>
          </ion-button>
        </form>
      </main>
    </ion-content>
  `,
  styles: [
    `
      .intro {
        margin: 4px 2px 0;
        color: var(--app-text-body);
        line-height: 1.5;
      }
      .topics {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }
      .topic {
        min-height: 52px;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 14px;
        border-radius: 16px;
        border: 1.5px solid var(--app-glass-border);
        background: var(--app-glass-bg-strong);
        color: var(--app-text-heading);
        font: inherit;
        font-weight: 800;
        cursor: pointer;
      }
      .topic ion-icon {
        font-size: 20px;
        color: var(--ion-color-secondary);
      }
      .topic.selected {
        border-color: var(--ion-color-primary);
        background: rgba(var(--ion-color-primary-rgb), 0.1);
      }
      .stars {
        display: flex;
        gap: 6px;
      }
      .stars button {
        width: 48px;
        height: 48px;
        border: 0;
        background: transparent;
        color: #e0a91b;
        font-size: 32px;
        cursor: pointer;
      }
      textarea {
        width: 100%;
        padding: 14px;
        border-radius: 16px;
        border: 1.5px solid var(--app-glass-border);
        background: var(--app-glass-bg-strong);
        color: var(--app-text-heading);
        font: inherit;
        font-size: 15px;
        resize: vertical;
        outline: 0;
      }
      textarea:focus {
        border-color: var(--ion-color-primary);
      }
      .count {
        margin: 4px 2px 14px;
        text-align: right;
        color: var(--app-text-caption);
        font-size: 12px;
      }
    `,
  ],
})
export class FeedbackPage {
  private readonly supportService = inject(SupportService);
  private readonly feedbackService = inject(FeedbackService);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18nService);

  readonly topics: Array<{ id: FeedbackTopic; label: string; icon: string }> = [
    { id: 'idea', label: tr('Idea'), icon: 'bulb-outline' },
    { id: 'problem', label: tr('Problem'), icon: 'bug-outline' },
    { id: 'praise', label: tr('Praise'), icon: 'heart-outline' },
    { id: 'other', label: tr('Other'), icon: 'ellipsis-horizontal-outline' },
  ];
  topic: FeedbackTopic = 'idea';
  rating: number | null = null;
  message = '';
  sending = false;
  errorMessage = '';

  constructor() {
    addIcons({ bugOutline, bulbOutline, ellipsisHorizontalOutline, heartOutline, star, starOutline });
  }

  async send(): Promise<void> {
    if (this.message.trim().length < 5) {
      this.errorMessage = 'Please write a little more so we can help.';
      return;
    }
    this.sending = true;
    this.errorMessage = '';
    try {
      await this.supportService.sendFeedback({
        topic: this.topic,
        rating: this.rating,
        message: this.message.trim(),
        appVersion: '0.2',
        platform: Capacitor.getPlatform(),
      });
      await this.feedbackService.success(this.i18n.t('Thanks! Your feedback was sent.'));
      await this.router.navigateByUrl('/home');
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : "We couldn't send your feedback.";
    } finally {
      this.sending = false;
    }
  }
}
