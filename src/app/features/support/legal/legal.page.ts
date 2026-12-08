import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular/standalone';

/**
 * Terms & privacy policy.
 * DRAFT PLACEHOLDER: the final legal text must come from the Jangora team / a lawyer.
 */
@Component({
  selector: 'app-legal',
  standalone: true,
  imports: [CommonModule, IonBackButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar],
  template: `
    <ion-header class="ion-no-border app-toolbar">
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/home"></ion-back-button></ion-buttons>
        <ion-title>Terms & privacy</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="app-page">
      <main class="app-page-container no-tabs">
        <div class="app-segment" role="tablist">
          <button type="button" role="tab" [class.active]="tab === 'privacy'" (click)="tab = 'privacy'">Privacy policy</button>
          <button type="button" role="tab" [class.active]="tab === 'terms'" (click)="tab = 'terms'">Terms of use</button>
        </div>

        <article class="app-card" *ngIf="tab === 'privacy'">
          <h2>Privacy policy</h2>
          <p class="updated">Last updated: October 2026</p>
          <h3>What we collect</h3>
          <p>Your name, email, profile photo, preferred currency and the expenses, savings and budgets you enter.</p>
          <h3>How we use it</h3>
          <p>To show your finances, send the reminders and alerts you choose, and give personal tips. We do not sell your data.</p>
          <h3>Security</h3>
          <p>Data is sent over encrypted connections and each account can only see its own data. An optional app lock protects the app on your phone.</p>
          <h3>Your choices</h3>
          <p>You can change notification settings, edit your profile, export your data (coming soon) or delete your account at any time.</p>
        </article>

        <article class="app-card" *ngIf="tab === 'terms'">
          <h2>Terms of use</h2>
          <p class="updated">Last updated: October 2026</p>
          <h3>Using Jangora</h3>
          <p>Jangora helps you track spending, savings and budgets. The information you enter is your responsibility.</p>
          <h3>Not financial advice</h3>
          <p>Tips and chat answers are general guidance, not professional financial advice.</p>
          <h3>Your account</h3>
          <p>Keep your password and PIN private. Tell us straight away if you think someone else used your account.</p>
        </article>
      </main>
    </ion-content>
  `,
  styles: [
    `
      h2 {
        margin: 0;
        font-size: 20px;
        font-weight: 900;
      }
      .updated {
        margin: 2px 0 10px;
        color: var(--app-text-caption);
        font-size: 13px;
      }
      h3 {
        margin: 16px 0 4px;
        font-size: 15px;
        font-weight: 800;
      }
      p {
        margin: 0;
        color: var(--app-text-body);
        line-height: 1.55;
      }
    `,
  ],
})
export class LegalPage {
  tab: 'privacy' | 'terms' = 'privacy';
}
