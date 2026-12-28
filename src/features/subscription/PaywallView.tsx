import { ActivityIndicator, Platform, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { FocusLogo } from '../../components/FocusLogo';
import { Icon } from '../../components/Icon';
import { ActionButton, Card, CircleButton, HeroCard, IconTile, Note, RadioDot, Screen } from '../../components/ui';
import { useAppTheme } from '../../theme';
import type { PaidTier, PlanId } from '../../services/subscription/types';
import { RestorePurchasesButton } from './RestorePurchasesButton';
import { paywallBenefits, type PaywallHeadline } from './paywall';

/** One price row. The price is the store's own text for the full period. */
export type PaywallPlan = { id: PlanId; price: string };

export type PaywallViewProps = {
  tiers: PaidTier[];
  tier: PaidTier;
  onTier: (tier: PaidTier) => void;
  headline: PaywallHeadline;
  /** "365 hours": the person's own goal from onboarding, or null when they gave no answers. */
  personalHours: string | null;
  plans: PaywallPlan[];
  period: PlanId;
  onPeriod: (plan: PlanId) => void;
  savings: number | null;
  /** The plan the account already has. */
  currentTier: PaidTier | null;
  /** The chosen price is the one the account already pays for. */
  isCurrent: boolean;
  /** Null when this phone's store did not sell the subscription. */
  onManage: (() => void) | null;
  /** The subscription was bought on the other platform. */
  otherStore: boolean;
  loading: boolean;
  pending: boolean;
  unavailable: boolean;
  canRetry: boolean;
  onRetry: () => void;
  canBuy: boolean;
  onBuy: () => void;
  canRestore: boolean;
  onRestore: () => void;
  onClose: () => void;
  terms: string | null;
  privacy: string | null;
  onLink: (url: string) => void;
};

function TierChoice({ tier, selected, disabled, onPress }: { tier: PaidTier; selected: boolean; disabled: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  return <Pressable accessibilityRole="radio" accessibilityLabel={`${t(`paywall.tier.${tier}`)}. ${t(`paywall.forWhom.${tier}`)}`} accessibilityState={{ checked: selected, disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => ({ flex: 1, gap: 10, padding: 14, borderRadius: 22, backgroundColor: selected ? c.soft : c.card, borderWidth: 2, borderColor: selected ? c.accent : 'transparent', boxShadow: selected ? undefined : c.sh, opacity: pressed ? 0.85 : 1 })}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? undefined : c.card2, backgroundImage: selected ? c.grad : undefined }}>
        <Icon name={tier === 'family' ? 'users' : 'sparkle'} size={19} color={selected ? '#FFFFFF' : c.text2} strokeWidth={2.2} />
      </View>
      <RadioDot selected={selected} />
    </View>
    <View style={{ gap: 1 }}>
      <Text style={{ color: c.text, fontSize: 19, lineHeight: 24, fontWeight: '800', letterSpacing: -0.4 }}>{t(`paywall.tier.${tier}`)}</Text>
      <Text style={{ color: selected ? c.ink : c.text2, fontSize: 13, lineHeight: 18, fontWeight: '600' }}>{t(`paywall.forWhom.${tier}`)}</Text>
    </View>
  </Pressable>;
}

function PlanRow({ plan, selected, savings, disabled, onPress }: { plan: PaywallPlan; selected: boolean; savings: number | null; disabled: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const annual = plan.id === 'annual';
  const label = t(annual ? 'paywall.annual' : 'paywall.monthly');
  const price = t(annual ? 'paywall.perYear' : 'paywall.perMonth', { price: plan.price });
  return <Pressable accessibilityRole="radio" accessibilityLabel={`${label}. ${price}`} accessibilityState={{ checked: selected, disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => ({ minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 22, backgroundColor: c.card, borderWidth: 2, borderColor: selected ? c.accent : 'transparent', boxShadow: selected ? c.planSh : c.sh, opacity: pressed ? 0.85 : 1 })}>
    <RadioDot selected={selected} />
    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <Text style={{ color: c.text, fontSize: 17, lineHeight: 22, fontWeight: '800', letterSpacing: -0.2 }}>{label}</Text>
        {annual && savings ? <View style={{ height: 22, paddingHorizontal: 8, borderRadius: 11, justifyContent: 'center', backgroundColor: c.mintSoft }}>
          <Text style={{ color: c.mintInk, fontSize: 12, fontWeight: '800' }}>{t('subscription.savePercent', { percent: savings })}</Text>
        </View> : null}
      </View>
    </View>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flexShrink: 1, maxWidth: '46%', color: c.text, fontSize: 16, lineHeight: 22, fontWeight: '800', textAlign: 'right' }}>{price}</Text>
  </Pressable>;
}

/** What a plan gives: one icon and two short lines per feature. Also used on the Family page. */
export function PaywallBenefits({ tier }: { tier: PaidTier }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  return <View style={{ gap: 10 }}>
    <Text accessibilityRole="header" style={{ color: c.text, fontSize: 18, lineHeight: 23, fontWeight: '800', letterSpacing: -0.3 }}>{t(`paywall.benefitsTitle.${tier}`)}</Text>
    <Card style={{ gap: 16, padding: 16 }}>
      {paywallBenefits(tier).map((benefit) => <View key={benefit.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <IconTile name={benefit.icon} tone={tier === 'family' ? 'mint' : 'accent'} size={36} />
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <Text style={{ color: c.text, fontSize: 16, lineHeight: 21, fontWeight: '800', letterSpacing: -0.2 }}>{t(`paywall.benefits.${benefit.id}.title`)}</Text>
          <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t(`paywall.benefits.${benefit.id}.body`)}</Text>
        </View>
      </View>)}
    </Card>
  </View>;
}

/**
 * The purchase screen's look. It takes plain values and does no billing itself, so `src/app/pro.tsx`
 * keeps every purchase rule and this can be shown with any prices.
 */
export function PaywallView(props: PaywallViewProps) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const { tier, plans, period, loading } = props;
  const chosen = plans.find((plan) => plan.id === period) ?? null;
  const buyTitle = loading ? t('subscription.working') : props.isCurrent ? t('billing.active')
    : chosen ? t(`paywall.cta.${chosen.id}`, { price: chosen.price }) : t('billing.subscribe');

  return <Screen contentStyle={{ gap: 18 }} footer={<View style={{ gap: 8 }}>
    <ActionButton title={buyTitle} disabled={!props.canBuy} onPress={props.onBuy} />
    <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '600', textAlign: 'center' }}>{t(Platform.OS === 'ios' ? 'paywall.cancel.ios' : 'paywall.cancel.android')}</Text>
  </View>}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <FocusLogo size={44} />
      <CircleButton label={t('ui.close')} icon="close" iconSize={20} onPress={props.onClose} />
    </View>

    {props.tiers.length > 1 ? <View accessibilityRole="radiogroup" accessibilityLabel={t('subscription.choosePlan')} style={{ flexDirection: 'row', gap: 10 }}>
      {props.tiers.map((item) => <TierChoice key={item} tier={item} selected={item === tier} disabled={loading} onPress={() => props.onTier(item)} />)}
    </View> : null}

    <HeroCard>
      <Text style={{ color: c.onHero, fontSize: 13, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' }}>{t(`billing.${tier}`)}</Text>
      <Text accessibilityRole="header" style={{ marginTop: 6, color: '#FFFFFF', fontSize: 27, lineHeight: 33, fontWeight: '800', letterSpacing: -0.8 }}>{t(`paywall.headline.${props.headline}`)}</Text>
      <Text style={{ marginTop: 8, color: c.onHero, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{t(`paywall.body.${tier}`)}</Text>
      {tier === 'pro' && props.personalHours ? <View style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 18, backgroundColor: c.heroChip }}>
        <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.heroIconBg }}><Icon name="target" size={17} color="#FFFFFF" strokeWidth={2.2} /></View>
        <Text style={{ flex: 1, color: '#FFFFFF', fontSize: 14, lineHeight: 19, fontWeight: '700' }}>{t('paywall.personal', { hours: props.personalHours })}</Text>
      </View> : null}
    </HeroCard>

    <PaywallBenefits tier={tier} />

    {props.currentTier ? <>
      <Note tone="accent" icon="info">{t('billing.current', { tier: t(`billing.${props.currentTier}`) })}</Note>
      {props.onManage ? <ActionButton secondary title={t('subscription.manage')} onPress={props.onManage} />
        : props.otherStore ? <Note tone="amber" icon="info">{t('billing.otherStore')}</Note> : null}
    </> : null}

    {loading && !plans.length ? <ActivityIndicator color={c.accent} accessibilityLabel={t('subscription.loading')} /> : null}
    {plans.length ? <View accessibilityRole="radiogroup" accessibilityLabel={t('subscription.choosePlan')} style={{ gap: 10 }}>
      {plans.map((plan) => <PlanRow key={plan.id} plan={plan} selected={plan.id === period} savings={props.savings} disabled={loading} onPress={() => props.onPeriod(plan.id)} />)}
    </View> : null}
    {props.pending ? <Note tone="accent" icon="info">{t('billing.activating')}</Note> : null}
    {props.unavailable ? <Note tone="amber" icon="info">{`${t('subscription.unavailableTitle')}. ${t('paywall.unavailable')}`}</Note> : null}
    {props.canRetry ? <ActionButton compact secondary title={t('retry')} disabled={loading} onPress={props.onRetry} /> : null}

    <Note icon="shieldCheck">{t('billing.freeNote')}</Note>

    <View style={{ gap: 6 }}>
      {/* Name, full price and period of the chosen plan, then how renewal and cancelling work in this phone's store. */}
      <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18 }}>
        {chosen ? `${t(chosen.id === 'annual' ? 'billing.billedAnnual' : 'billing.billedMonthly', { name: t(`billing.${tier}`), price: chosen.price })}. ` : ''}
        {t(Platform.OS === 'ios' ? 'billing.renewIos' : 'billing.renewAndroid')}
      </Text>
      <RestorePurchasesButton onPress={props.onRestore} disabled={!props.canRestore} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 20 }}>
        {props.terms ? <Text accessibilityRole="link" onPress={() => props.onLink(props.terms!)} style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>{t('subscription.terms')}</Text> : null}
        {props.privacy ? <Text accessibilityRole="link" onPress={() => props.onLink(props.privacy!)} style={{ color: c.accent, fontSize: 13, fontWeight: '600' }}>{t('subscription.privacy')}</Text> : null}
      </View>
    </View>
  </Screen>;
}

/** After a purchase: one clear next step. */
export function PaywallSuccess({ tier, onNext, onLater }: { tier: PaidTier; onNext: () => void; onLater: () => void }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  return <Screen scroll={false} footer={<View style={{ gap: 8 }}>
    <ActionButton title={t(`paywall.success.action.${tier}`)} arrow onPress={onNext} />
    <ActionButton ghost title={t('paywall.success.later')} onPress={onLater} />
  </View>}>
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 24 }}>
      <View style={{ width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundImage: c.grad, boxShadow: c.glow }}>
        <Icon name="check" size={44} color="#FFFFFF" strokeWidth={3} />
      </View>
      <Text accessibilityRole="header" style={{ marginTop: 8, color: c.text, fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.9, textAlign: 'center' }}>{t(`paywall.success.title.${tier}`)}</Text>
      <Text style={{ color: c.text2, fontSize: 16, lineHeight: 23, fontWeight: '500', textAlign: 'center' }}>{t(`paywall.success.body.${tier}`)}</Text>
    </View>
  </Screen>;
}
