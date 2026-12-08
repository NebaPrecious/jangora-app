import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CURRENCY_OPTIONS } from '../../../core/currency/currency-options';
import { I18nService } from '../../../core/i18n/i18n.service';
import { NavigationFocusService } from '../../../core/services/navigation-focus.service';

import {
  IonContent,
  IonButton,
  IonProgressBar,
  IonSearchbar,
  IonBackButton,
  IonButtons,
  IonToolbar,
  IonHeader,
  IonFooter
} from '@ionic/angular/standalone';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

@Component({
  selector: 'app-currency',
  templateUrl: './currency.page.html',
  styleUrls: ['./currency.page.scss'],
  standalone: true,
  imports: [
    TranslatePipe,
    CommonModule,
    FormsModule,
    IonContent,
    IonButton,
    IonProgressBar,
    IonSearchbar,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonFooter
  ]
})
export class CurrencyPage {

  selectedCurrency = '';
  currencySearch = '';
  isNavigating = false;

  private readonly i18n = inject(I18nService);

  currencies = [...CURRENCY_OPTIONS];

  filteredCurrencies = [...this.currencies];

  constructor(
    private router: Router,
    private readonly navigationFocusService: NavigationFocusService,
  ) {}

  filterCurrencies() {
    const search = this.currencySearch.toLowerCase();

    this.filteredCurrencies = this.currencies.filter(currency =>
      currency.code.toLowerCase().includes(search) ||
      currency.name.toLowerCase().includes(search) ||
      this.i18n.t(currency.name).toLowerCase().includes(search)
    );
  }

  selectCurrency(code: string) {
    this.selectedCurrency = code;
  }

  async continue() {
    if (this.isNavigating || !this.selectedCurrency) return;
    this.isNavigating = true;
    this.navigationFocusService.blurActiveElement();
    localStorage.setItem('currency', this.selectedCurrency);
    await this.router.navigateByUrl('/income');
  }
}
