import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavigationFocusService } from '../../../core/services/navigation-focus.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { tr } from '../../../core/i18n/marker';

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

@Component({
  selector: 'app-currency',
  templateUrl: './currency.page.html',
  styleUrls: ['./currency.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TranslatePipe,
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

  currencies = [
    { code: 'XAF', name: tr('Central African CFA Franc') },
    { code: 'USD', name: tr('US Dollar') },
    { code: 'EUR', name: tr('Euro') },
    { code: 'GBP', name: tr('British Pound') },
    { code: 'NGN', name: tr('Nigerian Naira') },
    { code: 'KES', name: tr('Kenyan Shilling') },
    { code: 'GHS', name: tr('Ghanaian Cedi') },
    { code: 'ZAR', name: tr('South African Rand') },
    { code: 'UGX', name: tr('Ugandan Shilling') },
    { code: 'TZS', name: tr('Tanzanian Shilling') },
    { code: 'RWF', name: tr('Rwandan Franc') },
    { code: 'INR', name: tr('Indian Rupee') },
    { code: 'CAD', name: tr('Canadian Dollar') },
    { code: 'AUD', name: tr('Australian Dollar') },
    { code: 'JPY', name: tr('Japanese Yen') }
  ];

  filteredCurrencies = [...this.currencies];

  constructor(
    private router: Router,
    private readonly navigationFocusService: NavigationFocusService,
    private readonly i18n: I18nService,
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
