import { useEffect } from 'react';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import type { IconName } from '../../components/Icon';
import type { FirstStepId, FirstSteps } from './firstSteps';
import { HintRow } from './HintRow';
import { openSocialApp } from '../apps/openSocialApp';

const go: Record<FirstStepId, () => void> = {
  open: () => { void openSocialApp('instagram'); },
  block: () => router.navigate('/focus'),
  limit: () => router.push('/daily-limits'),
};
const icons: Record<FirstStepId, IconName> = { open: 'sparkles', block: 'shieldCheck', limit: 'clock' };

/**
 * Home's guide for a new user: only the next of three steps, one tap away.
 * When all three are done it says "all set" once and then goes away for good.
 */
export function FirstStepsCard({ view, onHide }: { view: FirstSteps; onHide: () => void }) {
  const { t } = useTranslation();
  const done = view.show === 'done';
  useEffect(() => { if (done) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }, [done]);

  if (done) return <HintRow tone="mint" icon="circleCheck" title={t('firstSteps.doneTitle')} onClose={onHide} />;
  if (view.show === 'none' || !view.next) return null;
  return <HintRow icon={icons[view.next]} title={t(`firstSteps.steps.${view.next}.title`)} body={t('firstSteps.progress', { done: view.doneCount, total: view.steps.length })} onPress={go[view.next]} onClose={onHide} />;
}
