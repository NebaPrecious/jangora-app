import { FR_CORE } from './fr/core';
import { FR_AUTH } from './fr/auth';
import { FR_ONBOARDING } from './fr/onboarding';
import { FR_SHARED } from './fr/shared';
import { FR_HOME } from './fr/home';
import { FR_TRANSACTIONS } from './fr/transactions';
import { FR_ALERTS } from './fr/alerts';
import { FR_EXPENSES } from './fr/expenses';
import { FR_BUDGET } from './fr/budget';
import { FR_CATEGORIES } from './fr/categories';
import { FR_SAVINGS } from './fr/savings';
import { FR_CHAT } from './fr/chat';
import { FR_SETTINGS } from './fr/settings';
import { FR_SUPPORT } from './fr/support';

/**
 * French text for every English text the app shows, split by area in ./fr/. The English text is the key;
 * when a text is missing the app shows the English. `npm run i18n:check` lists what is missing.
 */
export const FR: Record<string, string> = {
  ...FR_CORE,
  ...FR_AUTH,
  ...FR_ONBOARDING,
  ...FR_SHARED,
  ...FR_HOME,
  ...FR_TRANSACTIONS,
  ...FR_ALERTS,
  ...FR_EXPENSES,
  ...FR_BUDGET,
  ...FR_CATEGORIES,
  ...FR_SAVINGS,
  ...FR_CHAT,
  ...FR_SETTINGS,
  ...FR_SUPPORT,
};
