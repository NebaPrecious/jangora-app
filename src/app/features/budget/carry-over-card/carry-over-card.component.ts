import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { walletOutline } from 'ionicons/icons';

import { CarryOverOffer } from '../../../core/services/budget.service';
import { appLocale } from '../../../core/i18n/locale';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

/** Offers to move last month's unused budget to savings. Nothing moves until the user taps "Move". */
@Component({
  selector: 'app-carry-over-card',
  standalone: true,
  imports: [TranslatePipe, CommonModule, IonIcon, IonSpinner],
  templateUrl: './carry-over-card.component.html',
  styleUrls: ['./carry-over-card.component.scss'],
})
export class CarryOverCardComponent {
  @Input({ required: true }) offer!: CarryOverOffer;
  @Input() busy = false;
  @Input() errorMessage = '';
  @Output() move = new EventEmitter<void>();
  @Output() dismiss = new EventEmitter<void>();

  constructor() {
    addIcons({ walletOutline });
  }

  get monthName(): string {
    return new Date(this.offer.year, this.offer.month - 1, 1).toLocaleDateString(appLocale(), { month: 'long' });
  }

  get amountText(): string {
    return `${this.offer.currency} ${Number(this.offer.amount).toLocaleString(appLocale())}`;
  }
}
