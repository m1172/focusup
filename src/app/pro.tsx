import { useEffect, useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { FAMILY_ENABLED, PRO_ENABLED } from '../config/release';
import { formatInteger, unitFor } from '../features/onboarding/dayBudget';
import { buildPlan } from '../features/onboarding/plan';
import { canSellTier, paywallHeadline, paywallTiers, startingTier } from '../features/subscription/paywall';
import { PaywallSuccess, PaywallView, type PaywallPlan } from '../features/subscription/PaywallView';
import { useSubscription } from '../hooks/useSubscription';
import { manageSubscriptionUrl } from '../services/subscription/manage';
import { firstMonthPrice } from '../services/subscription/firstMonth';
import { getPlanPackages } from '../services/subscription/revenueCat';
import { calculateAnnualSavings } from '../services/subscription/subscriptionService';
import { getConfiguredLegalUrl, SUBSCRIPTION_PRIVACY_URL, SUBSCRIPTION_TERMS_URL } from '../services/subscription/subscriptionConfig';
import { normalizeSubscriptionError, type PaidTier, type PlanId } from '../services/subscription/types';
import { useAppStore } from '../store/appStore';
import { totalMinutes, useOnboardingStore } from '../store/onboardingStore';

/** The purchase screen. Every billing rule lives here; the look is `PaywallView`. */
export default function ProScreen() {
  const { t } = useTranslation();
  const { tier: initialTier, source } = useLocalSearchParams<{ tier?: string; source?: string }>();
  const { status, offerings, introEligible, isLoading, error, pending, purchase, restore, refresh } = useSubscription();
  const [chosenTier, setTier] = useState<PaidTier | null>(null);
  const [chosenPlan, setPlan] = useState<PlanId | null>(null);
  const tier = chosenTier ?? startingTier(initialTier, status?.tier);
  const [bought, setBought] = useState<PaidTier | null>(null);
  const locale = useAppStore((state) => state.selectedLanguage);
  // The person's own goal from onboarding. Someone who signed in to an old account gave no answers and sees no number.
  const hoursBack = useOnboardingStore((state) => (state.committedAt ? buildPlan(totalMinutes(state), state.cut, state.age).hoursBack : 0));
  const selectedTier = FAMILY_ENABLED ? tier : 'pro';
  const packages = getPlanPackages(offerings[selectedTier]);
  // Someone who already pays sees the plan they have, not an offer for another one.
  const plan = chosenPlan ?? (status?.productId && packages.monthly?.product.identifier === status.productId ? 'monthly' : 'annual');
  const period = packages[plan] ? plan : plan === 'annual' ? 'monthly' : 'annual';
  const selected = packages[period];
  // Only for someone with no plan: a subscriber who changes to monthly pays the full price.
  const firstMonth = status?.tier === 'free' ? firstMonthPrice(packages.monthly, introEligible) : null;
  const savings = calculateAnnualSavings(packages.monthly, packages.annual, firstMonth?.price);
  const terms = getConfiguredLegalUrl(SUBSCRIPTION_TERMS_URL, locale);
  const privacy = getConfiguredLegalUrl(SUBSCRIPTION_PRIVACY_URL, locale);
  const otherStore = Boolean(status?.store && status.store !== Platform.OS);
  const sameProduct = Boolean(selected && status?.productId === selected.product.identifier);
  // Yearly first: it is the better price and the default choice. The full price is the store's own text; a monthly
  // figure for the yearly plan is left out on purpose (docs/subscriptions-setup.md).
  const plans: PaywallPlan[] = (['annual', 'monthly'] as const).flatMap((id) => {
    const product = packages[id]?.product;
    return product ? [{ id, price: product.priceString, firstMonth: id === 'monthly' ? firstMonth?.priceString : undefined }] : [];
  });
  const manageUrl = manageSubscriptionUrl(status, Platform.OS);
  const hours = formatInteger(hoursBack, locale);

  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => { void refresh(); }, 15_000);
    return () => clearInterval(timer);
  }, [pending, refresh]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/settings'));
  const open = (url: string) => { void Linking.openURL(url).catch(() => Alert.alert(t('subscription.tryAgain'))); };
  const run = async (restorePurchase: boolean) => {
    try {
      const result = restorePurchase ? await restore() : await purchase(selectedTier, period);
      if (result === 'active' && restorePurchase) Alert.alert(t('subscription.restoreSuccess'));
      if (result === 'active' && !restorePurchase) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setBought(selectedTier);
      }
      if (result === 'scheduled') Alert.alert(t('billing.changeSubmitted'));
      if (result === 'unavailable') Alert.alert(t(restorePurchase ? 'subscription.noPurchases' : 'subscription.productUnavailable'));
    } catch (failure) {
      Alert.alert(t(normalizeSubscriptionError(failure) === 'ownership' ? 'billing.ownership' : 'subscription.purchaseFailed'));
    }
  };

  if (bought) return <PaywallSuccess tier={bought} onLater={close} onNext={() => router.replace(bought === 'family' ? '/family' : '/strict-mode')} />;

  return <PaywallView
    tiers={paywallTiers(FAMILY_ENABLED)} tier={selectedTier} onTier={setTier}
    headline={paywallHeadline(selectedTier, source)}
    personalHours={hoursBack > 0 ? `${hours} ${unitFor(locale, hours, t('onboarding.hourWords', { returnObjects: true }) as string[])}` : null}
    plans={plans} period={period} onPeriod={setPlan} savings={savings}
    currentTier={status && status.tier !== 'free' ? status.tier : null} isCurrent={sameProduct}
    onManage={manageUrl ? () => open(manageUrl) : null} otherStore={otherStore}
    loading={isLoading} pending={Boolean(pending)}
    unavailable={!isLoading && !pending && Boolean(error || !status || !terms || !privacy || !selected)}
    canRetry={Boolean(pending || error || !status || !selected)} onRetry={() => void refresh()}
    canBuy={PRO_ENABLED && canSellTier(selectedTier, status?.tier, FAMILY_ENABLED) && Boolean(selected && status && terms && privacy) && !isLoading && !error && !pending && !otherStore && !sameProduct}
    onBuy={() => void run(false)}
    canRestore={!isLoading && Boolean(status)} onRestore={() => void run(true)}
    onClose={close} terms={terms} privacy={privacy} onLink={open}
  />;
}
