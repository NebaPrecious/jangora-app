import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';

import { BudgetStatus } from '../../../core/services/budget.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { tr } from '../../../core/i18n/marker';

/**
 * Circular "budget health" indicator. The ring fills with the share of budget
 * used and turns amber at 70% and red at 100%.
 */
@Component({
  selector: 'app-budget-ring',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ring" [ngClass]="'status-' + status" [style.width.px]="size" [style.height.px]="size">
      <svg [attr.viewBox]="'0 0 ' + box + ' ' + box" role="img" [attr.aria-label]="ariaLabel">
        <circle class="track" [attr.cx]="box / 2" [attr.cy]="box / 2" [attr.r]="radius" [attr.stroke-width]="stroke"></circle>
        <circle
          class="value"
          [attr.cx]="box / 2"
          [attr.cy]="box / 2"
          [attr.r]="radius"
          [attr.stroke-width]="stroke"
          [attr.stroke-dasharray]="circumference"
          [attr.stroke-dashoffset]="dashOffset"></circle>
      </svg>
      <div class="center">
        <strong>{{ displayPercent }}%</strong>
        <span>{{ caption | t }}</span>
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: inline-block;
      }
      .ring {
        position: relative;
      }
      svg {
        width: 100%;
        height: 100%;
        transform: rotate(-90deg);
      }
      circle {
        fill: none;
      }
      .track {
        stroke: rgba(var(--ion-color-primary-rgb), 0.13);
      }
      .value {
        stroke: var(--status-color, var(--ion-color-primary));
        stroke-linecap: round;
        transition: stroke-dashoffset 0.9s cubic-bezier(0.3, 0.9, 0.3, 1);
      }
      .status-on-track .value {
        stroke: var(--ion-color-primary);
      }
      .status-warning .track {
        stroke: rgba(var(--ion-color-warning-rgb), 0.2);
      }
      .status-warning .value {
        stroke: var(--ion-color-warning);
      }
      .status-over .track {
        stroke: rgba(var(--ion-color-danger-rgb), 0.2);
      }
      .status-over .value {
        stroke: #e5534b;
      }
      .center {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
      }
      strong {
        color: var(--app-text-heading);
        font-size: calc(var(--ring-size, 120px) * 0.2);
        font-weight: 900;
        line-height: 1.1;
      }
      span {
        color: var(--app-text-caption);
        font-size: 12px;
        font-weight: 700;
      }
    `,
  ],
  host: {
    '[style.--ring-size.px]': 'size',
  },
})
export class BudgetRingComponent {
  /** Share of budget used, 0-100+ */
  @Input() percent = 0;
  @Input() status: BudgetStatus = 'on-track';
  @Input() size = 120;
  @Input() caption = tr('used');

  private readonly i18n = inject(I18nService);

  readonly box = 100;

  get stroke(): number {
    return this.size < 100 ? 11 : 9;
  }

  get radius(): number {
    return (this.box - this.stroke) / 2;
  }

  get circumference(): number {
    return 2 * Math.PI * this.radius;
  }

  get dashOffset(): number {
    const clamped = Math.max(0, Math.min(this.percent, 100));
    return this.circumference * (1 - clamped / 100);
  }

  get displayPercent(): number {
    return Math.max(0, Math.round(this.percent));
  }

  get ariaLabel(): string {
    return this.i18n.t('{percent}% of budget {caption}', { percent: this.displayPercent, caption: this.i18n.t(this.caption) });
  }
}
