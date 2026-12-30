import type { PurchasesPackage } from 'react-native-purchases';

export type FirstMonthPrice = { price: number; priceString: string };

/**
 * The lower price of the first month, or null when this person will not get it.
 *
 * Google only returns offers the person can use, and buys `defaultOption`. Apple returns the offer to everyone, so
 * `appleEligible` must come from `isIntroEligible()`. Any other kind of offer (free trial, several months) gives null:
 * the paywall text says "first month", and showing the full price is the safe mistake.
 */
export function firstMonthPrice(pkg: PurchasesPackage | null | undefined, appleEligible: boolean): FirstMonthPrice | null {
  const product = pkg?.product;
  if (!product) return null;
  let offer: FirstMonthPrice | null = null;
  if (product.defaultOption) {
    const { freePhase, introPhase } = product.defaultOption;
    const oneMonth = introPhase && String(introPhase.billingPeriod.unit) === 'MONTH' && introPhase.billingPeriod.value === 1
      && (String(introPhase.offerPaymentMode) === 'SINGLE_PAYMENT' || introPhase.billingCycleCount === 1);
    if (oneMonth && !freePhase) offer = { price: introPhase.price.amountMicros / 1_000_000, priceString: introPhase.price.formatted };
  } else if (appleEligible && product.introPrice?.period === 'P1M' && product.introPrice.cycles === 1) {
    offer = { price: product.introPrice.price, priceString: product.introPrice.priceString };
  }
  return offer && offer.price > 0 && offer.price < product.price ? offer : null;
}
