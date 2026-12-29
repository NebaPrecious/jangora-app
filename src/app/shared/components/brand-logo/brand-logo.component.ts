import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

import { TranslatePipe } from '../../../core/i18n/translate.pipe';

/**
 * Jangora logo: the "J" mark image plus a real-text wordmark. The wordmark used
 * to be baked into the PNG in pale grey/gold, which was hard to read on light
 * backgrounds; as text it stays sharp at any size and follows the theme colours.
 */
@Component({
  selector: 'app-brand-logo',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './brand-logo.component.html',
  styleUrls: ['./brand-logo.component.scss'],
})
export class BrandLogoComponent {
  /** `row`: mark beside the text. `stack`: mark above the text (splash). */
  @Input() layout: 'row' | 'stack' = 'row';
  @Input() size: 'sm' | 'md' | 'lg' = 'md';
  @Input() showTagline = true;
}
