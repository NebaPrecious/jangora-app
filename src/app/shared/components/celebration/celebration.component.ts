import { CommonModule } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, Input, inject } from '@angular/core';
import { IonButton, IonIcon, ModalController } from '@ionic/angular/standalone';
import { flame, trophy } from 'ionicons/icons';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { tr } from '../../../core/i18n/marker';

/** Card shown on top of the confetti when a goal is reached or a streak milestone hit. */
@Component({
  selector: 'app-celebration',
  standalone: true,
  imports: [CommonModule, IonButton, IonIcon, TranslatePipe],
  template: `
    <div class="celebration" role="dialog" aria-modal="true" [attr.aria-label]="title | t">
      <div class="medal" [class.streak]="kind === 'streak'" aria-hidden="true">
        <ion-icon [icon]="medalIcon"></ion-icon>
      </div>
      <h2>{{ title | t }}</h2>
      <p>{{ message | t }}</p>
      <ion-button expand="block" class="cta" (click)="close()">{{ actionLabel | t }}</ion-button>
    </div>
  `,
  styles: [
    `
      .celebration {
        padding: 34px 26px 26px;
        text-align: center;
        background: var(--app-glass-bg-strong);
      }
      .medal {
        width: 92px;
        height: 92px;
        margin: 0 auto 18px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 46px;
        color: #ffffff;
        background: linear-gradient(145deg, #f2d27a, #c9971c);
        box-shadow: 0 16px 34px rgba(201, 151, 28, 0.4);
        animation: medal-pop 0.6s cubic-bezier(0.2, 1.5, 0.4, 1);
      }
      .medal.streak {
        background: linear-gradient(145deg, #ffb26b, #e8590c);
        box-shadow: 0 16px 34px rgba(232, 89, 12, 0.35);
      }
      h2 {
        margin: 0 0 8px;
        color: var(--app-text-heading);
        font-size: 26px;
        font-weight: 900;
      }
      p {
        margin: 0 0 22px;
        color: var(--app-text-body);
        font-size: 16px;
        line-height: 1.5;
      }
      .cta {
        text-transform: none;
        letter-spacing: 0;
        height: 54px;
        --border-radius: 18px;
        --background: linear-gradient(90deg, var(--app-color-deep), var(--ion-color-primary));
        font-weight: 800;
      }
      @keyframes medal-pop {
        from {
          transform: scale(0.3) rotate(-20deg);
          opacity: 0;
        }
        to {
          transform: scale(1) rotate(0);
          opacity: 1;
        }
      }
    `,
  ],
})
export class CelebrationComponent implements AfterViewInit {
  private readonly modalController = inject(ModalController);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);

  @Input() kind: 'goal' | 'streak' = 'goal';
  // Texts may come in English (translated here) or already translated by the caller.
  @Input() title = tr('Goal achieved!');
  @Input() message = '';
  @Input() actionLabel = tr('Awesome!');

  /**
   * Set after the view exists: an <ion-icon> created inside a programmatic modal
   * can miss its first load, so we hand it the icon once it is attached.
   */
  medalIcon: string | undefined;

  ngAfterViewInit(): void {
    setTimeout(() => {
      this.medalIcon = this.kind === 'streak' ? flame : trophy;
      this.changeDetectorRef.detectChanges();
    });
  }

  close(): void {
    void this.modalController.dismiss();
  }
}
