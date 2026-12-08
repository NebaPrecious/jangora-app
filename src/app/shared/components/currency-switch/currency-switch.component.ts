import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

let nextId = 0;

/**
 * Chooses between currencies — the budget screens keep one budget per currency. A native radio group,
 * so keyboard and screen-reader behaviour come for free.
 */
@Component({
  selector: 'app-currency-switch',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './currency-switch.component.html',
  styleUrls: ['./currency-switch.component.scss'],
})
export class CurrencySwitchComponent {
  @Input({ required: true }) currencies: string[] = [];
  @Input({ required: true }) value = '';
  /** Read out for screen readers, e.g. "Budget currency". */
  @Input() legend = 'Currency';
  @Output() valueChange = new EventEmitter<string>();

  readonly name = `currency-switch-${nextId++}`;
}
