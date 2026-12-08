/**
 * How a transaction was paid. Mobile Money is how most people in Cameroon move
 * money, so MTN MoMo and Orange Money are first-class options.
 *
 * NOTE for backend: `paymentMethod` is not part of the API yet. It is only sent when
 * `backendAcceptsPaymentMethod` is true in the environment files (see `withPaymentMethod`).
 */
import { environment } from '../../../environments/environment';

export type PaymentMethod = 'cash' | 'mtn_momo' | 'orange_money' | 'card' | 'bank';

export interface PaymentMethodOption {
  id: PaymentMethod;
  label: string;
  shortLabel: string;
  icon: string;
  /** CSS class that applies the brand tint. */
  tone: string;
}

export const PAYMENT_METHODS: PaymentMethodOption[] = [
  { id: 'cash', label: 'Cash', shortLabel: 'Cash', icon: 'cash-outline', tone: 'pm-cash' },
  { id: 'mtn_momo', label: 'MTN Mobile Money', shortLabel: 'MTN MoMo', icon: 'phone-portrait-outline', tone: 'pm-mtn' },
  { id: 'orange_money', label: 'Orange Money', shortLabel: 'Orange Money', icon: 'phone-portrait-outline', tone: 'pm-orange' },
  { id: 'card', label: 'Card', shortLabel: 'Card', icon: 'card-outline', tone: 'pm-card' },
  { id: 'bank', label: 'Bank transfer', shortLabel: 'Bank', icon: 'business-outline', tone: 'pm-bank' },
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
