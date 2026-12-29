/**
 * How a transaction was paid. Mobile Money is how most people in Cameroon move
 * money, so MTN MoMo and Orange Money are first-class options.
 *
 * NOTE for backend: `paymentMethod` is not part of the API yet. It is only sent when
 * `backendAcceptsPaymentMethod` is true in the environment files (see `withPaymentMethod`).
 */
import { environment } from '../../../environments/environment';
import { tr } from '../i18n/marker';

export type PaymentMethod = 'cash' | 'mtn_momo' | 'orange_money' | 'card' | 'bank';

export interface PaymentMethodOption {
  id: PaymentMethod;
  /** English labels; show them through `| t`. */
  label: string;
  shortLabel: string;
  icon: string;
  /** CSS class that applies the brand tint. */
  tone: string;
}

export const PAYMENT_METHODS: PaymentMethodOption[] = [
  { id: 'cash', label: tr('Cash'), shortLabel: tr('Cash'), icon: 'cash-outline', tone: 'pm-cash' },
  { id: 'mtn_momo', label: tr('MTN Mobile Money'), shortLabel: tr('MTN MoMo'), icon: 'phone-portrait-outline', tone: 'pm-mtn' },
  { id: 'orange_money', label: tr('Orange Money'), shortLabel: tr('Orange Money'), icon: 'phone-portrait-outline', tone: 'pm-orange' },
  { id: 'card', label: tr('Card'), shortLabel: tr('Card'), icon: 'card-outline', tone: 'pm-card' },
  { id: 'bank', label: tr('Bank transfer'), shortLabel: tr('Bank'), icon: 'business-outline', tone: 'pm-bank' },
];

export function getPaymentMethod(id: PaymentMethod | null | undefined): PaymentMethodOption | null {
  return PAYMENT_METHODS.find((method) => method.id === id) ?? null;
}

/** Drops `paymentMethod` from a payload unless the backend is known to accept it. */
export function withPaymentMethod<T extends { paymentMethod?: PaymentMethod | null }>(payload: T): T {
  if (environment.backendAcceptsPaymentMethod) {
    return payload;
  }

  const { paymentMethod: _ignored, ...rest } = payload;
  return rest as T;
}
