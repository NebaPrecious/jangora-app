import { tr } from '../i18n/marker';

/** `name` is English; show it through `| t` (the code never changes). */
export const SUPPORTED_CURRENCIES = [
  { code: 'XAF', name: tr('Central African CFA Franc') },
  { code: 'XOF', name: tr('West African CFA Franc') },
  { code: 'NGN', name: tr('Nigerian Naira') },
  { code: 'GHS', name: tr('Ghanaian Cedi') },
  { code: 'KES', name: tr('Kenyan Shilling') },
  { code: 'ZAR', name: tr('South African Rand') },
  { code: 'USD', name: tr('US Dollar') },
  { code: 'EUR', name: tr('Euro') },
  { code: 'GBP', name: tr('British Pound') },
  { code: 'CAD', name: tr('Canadian Dollar') },
];
