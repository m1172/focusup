import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, TextInput, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Animated, { Easing, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { Text } from '../../components/Typography';
import { ActionButton, Note, Screen } from '../../components/ui';
import { OnboardingHeader } from '../../features/onboarding/components';
import { CHILD_STEPS, CODE_LENGTH, CodeInput, FlowIntro, PointList, showCode } from '../../features/family/flow';
import type { IconName } from '../../components/Icon';
import { BackendError } from '../../services/backend/client';
import { shutDownProductAnalytics } from '../../services/analytics/productAnalytics';
import { cancelPendingPairing, claimFamilyCode, syncFamilyDevice } from '../../services/family/deviceSync';
import { useFamilyStore } from '../../store/familyStore';
import { useAppTheme } from '../../theme';

const POINT_STYLE: { icon: IconName; tone: 'accent' | 'blue' | 'mint' | 'amber' }[] = [
  { icon: 'lock', tone: 'accent' }, { icon: 'eye', tone: 'blue' }, { icon: 'eyeOff', tone: 'mint' }, { icon: 'users', tone: 'amber' },
];

type Step = 'hello' | 'code' | 'name';

/**
 * Child's phone, no account and no onboarding. One thing per screen: 1) what changes on this phone,
 * 2) the code from the parent's phone, 3) the child's name. The phone is supervised right after step 3.
 */
export default function FamilyConnectScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  const short = useWindowDimensions().height < 740;
  const role = useFamilyStore((state) => state.role);
  const [step, setStep] = useState<Step>('hello');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // No analytics from the moment this phone starts down the child path.
  useEffect(() => { useFamilyStore.getState().chooseChildPath(); void shutDownProductAnalytics(); }, []);
  useEffect(() => { if (role === 'child') router.replace('/family/supervised'); }, [role]);
  // The code worked but the first check-in did not finish (offline): try again every few seconds.
  useEffect(() => {
    if (role !== 'pending') return undefined;
    const timer = setInterval(() => { void syncFamilyDevice(); }, 3000);
    return () => clearInterval(timer);
  }, [role]);

  const connect = () => {
    setBusy(true); setError(null);
    void claimFamilyCode(showCode(code), name).catch((failure) => {
      const closed = failure instanceof BackendError && (failure.code === 'FAMILY_ENROLLMENT_CLOSED' || failure.code === 'FAMILY_UNAVAILABLE');
      const offline = failure instanceof BackendError && failure.code === 'NETWORK_ERROR';
      setError(t(closed ? 'family.child.closed' : offline ? 'family.parent.loadFailed' : 'family.child.invalidCode'));
      // A wrong or expired code is fixed on the code step.
      if (!closed && !offline) setStep('code');
    }).finally(() => setBusy(false));
  };
  const cancel = () => { void cancelPendingPairing().finally(() => { if (router.canGoBack()) router.back(); else router.replace('/start'); }); };
  const enter = (delay: number) => (reducedMotion ? undefined : FadeInDown.delay(delay).duration(420).easing(Easing.out(Easing.cubic)));

  if (role === 'pending') return <Screen contentStyle={{ gap: 0 }} footer={<ActionButton variant="outline" title={t('family.child.cancel')} onPress={cancel} />}>
    <OnboardingHeader step={3} total={CHILD_STEPS} back={false} />
    <FlowIntro icon="link" tone="blue" title={t('family.child.waitingTitle')} body={t('family.child.waitingBody')} />
    <ActivityIndicator style={{ marginTop: 32 }} />
  </Screen>;

  if (step === 'hello') return <Screen contentStyle={{ gap: 0 }} footer={<ActionButton title={t('family.child.noticeAgree')} arrow onPress={() => setStep('code')} />}>
    <OnboardingHeader step={1} from={0} total={CHILD_STEPS} />
    <FlowIntro icon="users" title={t('family.child.helloTitle')} body={t('family.child.helloBody')} />
    <View style={{ marginTop: 24 }}>
      <PointList points={(t('family.child.noticePoints', { returnObjects: true }) as string[]).map((text, index) => ({ text, ...(POINT_STYLE[index] ?? { icon: 'info' as const, tone: 'accent' as const }) }))} />
    </View>
    <Animated.View entering={enter(600)} style={{ marginTop: 14 }}><Note tone="mint" icon="eyeOff">{t('family.child.privacyNoAnalytics')}</Note></Animated.View>
  </Screen>;

  // The keyboard covers the bottom of the screen, so on typing steps the button sits right under the field.
  if (step === 'code') return <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}><Screen contentStyle={{ gap: 0 }}>
    <OnboardingHeader step={2} total={CHILD_STEPS} onBack={() => setStep('hello')} />
    <FlowIntro typing icon="key" tone="blue" title={t('family.child.connectTitle')} body={t('family.child.connectBody')} />
    <Animated.View entering={enter(240)} style={{ marginTop: short ? 12 : 22, gap: 12 }}>
      <CodeInput value={code} onChange={(value) => { setError(null); setCode(value); if (value.length === CODE_LENGTH && value !== code) setStep('name'); }} label={t('family.child.codeLabel')} invalid={Boolean(error)} />
      {error ? <Text accessibilityLiveRegion="polite" style={{ color: c.red, fontSize: 14, lineHeight: 20, fontWeight: '600', textAlign: 'center' }}>{error}</Text> : null}
      <ActionButton title={t('continue')} arrow disabled={code.length !== CODE_LENGTH} onPress={() => { setError(null); setStep('name'); }} />
    </Animated.View>
  </Screen></KeyboardAvoidingView>;

  const ready = name.trim().length > 0;
  return <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}><Screen contentStyle={{ gap: 0 }}>
    <OnboardingHeader step={3} total={CHILD_STEPS} onBack={() => setStep('code')} />
    <FlowIntro typing icon="sparkles" title={t('family.child.nameTitle')} body={t('family.child.nameBody')} />
    <Animated.View entering={enter(240)} style={{ marginTop: short ? 12 : 22, gap: 10 }}>
      <TextInput autoFocus value={name} onChangeText={(value) => setName(value.slice(0, 40))} placeholder={t('family.child.namePlaceholder')} placeholderTextColor={c.text3}
        accessibilityLabel={t('family.child.nameLabel')} autoCapitalize="words" autoCorrect={false} autoComplete="off" textContentType="none" returnKeyType="done" onSubmitEditing={() => { if (ready && !busy) connect(); }}
        style={{ minHeight: 64, borderRadius: 20, paddingHorizontal: 20, backgroundColor: c.card, boxShadow: c.sh, color: c.text, fontSize: 22, fontFamily: 'Manrope-700', textAlign: 'center' }} />
      {error ? <Text accessibilityLiveRegion="polite" style={{ color: c.red, fontSize: 14, lineHeight: 20, fontWeight: '600', textAlign: 'center' }}>{error}</Text> : null}
      <ActionButton title={busy ? t('cloudAuth.loading') : t('family.child.connect')} disabled={!ready || busy} onPress={connect} />
    </Animated.View>
  </Screen></KeyboardAvoidingView>;
}
