import type { PurchasesPackage } from 'react-native-purchases';
import { firstMonthPrice } from '../firstMonth';

const pkg = (product: object) => ({ product: { price: 1.99, priceString: '$1.99', introPrice: null, defaultOption: null, ...product } }) as unknown as PurchasesPackage;
const apple = (intro: object = {}) => pkg({ introPrice: { price: 0.99, priceString: '$0.99', period: 'P1M', cycles: 1, ...intro } });
const google = (phase: object | null, freePhase: object | null = null) => pkg({
  introPrice: phase && { price: 0.99, priceString: '$0.99', period: 'P1M', cycles: 1 },
  defaultOption: { freePhase, introPhase: phase && { billingPeriod: { unit: 'MONTH', value: 1 }, billingCycleCount: 1, offerPaymentMode: 'DISCOUNTED_RECURRING_PAYMENT', price: { amountMicros: 990_000, formatted: '$0.99' }, ...phase } },
});
const offer = { price: 0.99, priceString: '$0.99' };

test('Apple: the first-month price is shown only to someone who can still get it', () => {
  expect(firstMonthPrice(apple(), true)).toEqual(offer);
  expect(firstMonthPrice(apple(), false)).toBeNull();
  expect(firstMonthPrice(pkg({}), true)).toBeNull();
});

test('Google: the offer in the option that will be bought is shown', () => {
  expect(firstMonthPrice(google({}), false)).toEqual(offer);
  expect(firstMonthPrice(google({ billingCycleCount: null, offerPaymentMode: 'SINGLE_PAYMENT' }), false)).toEqual(offer);
  expect(firstMonthPrice(google(null), true)).toBeNull();
});

test('an offer the "first month" text would describe wrongly is not shown', () => {
  expect(firstMonthPrice(apple({ cycles: 3 }), true)).toBeNull();
  expect(firstMonthPrice(apple({ period: 'P1W' }), true)).toBeNull();
  expect(firstMonthPrice(apple({ price: 0 }), true)).toBeNull();
  expect(firstMonthPrice(apple({ price: 1.99 }), true)).toBeNull();
  expect(firstMonthPrice(google({ billingCycleCount: 3 }), false)).toBeNull();
  expect(firstMonthPrice(google({}, { billingPeriod: { unit: 'WEEK', value: 1 } }), false)).toBeNull();
  expect(firstMonthPrice(null, true)).toBeNull();
});
