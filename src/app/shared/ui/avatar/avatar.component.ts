import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

import { initialsFor } from '../../../core/services/insights';

/** Round user avatar: the profile photo, or initials on the brand gradient. */
@Component({
  selector: 'app-avatar',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="avatar" [style.width.px]="size" [style.height.px]="size" [style.font-size.px]="size * 0.36">
      <img *ngIf="photoUrl; else initials" [src]="photoUrl" alt="" />
      <ng-template #initials>{{ initialsText }}</ng-template>
    </span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
      }
      .avatar {
        border-radius: 50%;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(145deg, var(--ion-color-primary), var(--app-color-deep));
        color: #ffffff;
        font-weight: 800;
        border: 2px solid var(--app-glass-bg-strong);
        box-shadow: 0 6px 16px rgba(var(--ion-color-primary-rgb), 0.28);
      }
      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    `,
  ],
})
export class AvatarComponent {
  @Input() name = '';
  @Input() photoUrl: string | null | undefined = null;
  @Input() size = 48;

  get initialsText(): string {
    return initialsFor(this.name);
  }
}
