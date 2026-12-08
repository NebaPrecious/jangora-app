import { getPaymentMethod, withPaymentMethod } from './payment-method';

describe('payment methods', () => {
  it('looks up Mobile Money labels', () => {
    expect(getPaymentMethod('mtn_momo')?.shortLabel).toBe('MTN MoMo');
    expect(getPaymentMethod('orange_money')?.label).toBe('Orange Money');
    expect(getPaymentMethod(null)).toBeNull();
  });

  it('does not send paymentMethod to the real backend yet', () => {
    // Unit tests use environment.ts, where backendAcceptsPaymentMethod is false.
    const payload = withPaymentMethod({ amount: '10', paymentMethod: 'cash' as const });
    expect('paymentMethod' in payload).toBeFalse();
    expect(payload.amount).toBe('10');
  });
});
