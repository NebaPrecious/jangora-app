import { Pipe, PipeTransform, inject } from '@angular/core';

import { I18nService, TranslateParams } from './i18n.service';

/**
 * `{{ 'Add Expense' | t }}` shows the text in the current language. Values go in `{name}` slots:
 * `{{ 'Spent {amount}' | t: { amount: total } }}` or, by position, `{{ 'Spent {0} of {1}' | t: [spent, budget] }}`.
 * Impure so the text updates as soon as the language is changed.
 */
@Pipe({ name: 't', standalone: true, pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform(text: string | null | undefined, params?: TranslateParams): string {
    return text ? this.i18n.t(text, params) : '';
  }
}
