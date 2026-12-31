import { usePersonalReason } from '../features/reason/usePersonalReason';
import { useRef } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActionButton, TopBar } from '../components/ui';
import { StepTitle } from '../features/onboarding/components';
import { ReasonEditor, useReasonDraft } from '../features/reason/ReasonForm';
import type { Reason } from '../features/reason/reason';
import { captureProductEvent } from '../services/analytics/productAnalytics';
import { useOnboardingStore } from '../store/onboardingStore';

export default function MyReasonScreen() {
  const { t } = useTranslation();
  const saved = usePersonalReason();
  const { draft, submit } = useReasonDraft(saved);
  const leaving = useRef(false);
  const finish = (reason: Reason | null) => {
    if (leaving.current) return;
    leaving.current = true;
    useOnboardingStore.getState().setReason(reason);
    if (reason) captureProductEvent('reason_saved', { kind: reason.kind, source: 'settings' });
    if (router.canGoBack()) router.back(); else router.replace('/(tabs)/settings');
  };
  const save = () => {
    const reason = submit();
    if (reason) finish(reason);
  };
  const footer = <View style={{ gap: 6 }}>
    <ActionButton title={t('save')} onPress={save} />
    {saved ? <ActionButton compact variant="destructive" title={t('reason.delete')} onPress={() => finish(null)} /> : null}
  </View>;
  return <ReasonEditor draft={draft} footer={footer}>
    <TopBar title={t('reason.row')} />
    <StepTitle title={t('onboarding.goalsTitle')} body={t('reason.body')} />
  </ReasonEditor>;
}
