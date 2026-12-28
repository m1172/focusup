import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FAMILY_ENABLED } from '../../config/release';
import { HintRow } from './HintRow';

/** Whether Home shows the plan reminder: only to a signed-in person we know has no plan, and never again once closed. */
export function showPlanHint(input: { paidOn: boolean; signedIn: boolean; role: string; tier: string | undefined; closed: boolean; startCardShowing: boolean }) {
  return input.paidOn && input.signedIn && input.role === 'none' && input.tier === 'free' && !input.closed && !input.startCardShowing;
}

/** One quiet row under the apps. Tap opens the plans; the cross closes it for good. */
export function PlanHintCard({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return <HintRow icon="sparkle" title={t('billing.pro')} body={t(FAMILY_ENABLED ? 'paywall.hint.family' : 'paywall.hint.pro')}
    onPress={() => router.push({ pathname: '/pro', params: { source: 'home' } })} onClose={onClose} />;
}
