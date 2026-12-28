import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Animated, { Easing, FadeInDown, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Text } from '../../../components/Typography';
import { ActionButton, Card, HeroCard, Note, Screen } from '../../../components/ui';
import { OnboardingHeader } from '../../../features/onboarding/components';
import { FlowIntro, LockedApps, PARENT_STEPS, PointList } from '../../../features/family/flow';
import { familyErrorMessage, runSensitive, useFamilyChild, useFamilyParentStore } from '../../../features/family/parentData';
import { accountApi } from '../../../services/backend/accountSession';
import { useAppTheme } from '../../../theme';

const PAIRING_MS = 10 * 60_000;

/** A softly pulsing dot: "still waiting". */
function WaitingDot() {
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (!reducedMotion) pulse.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(pulse);
  }, [pulse, reducedMotion]);
  const style = useAnimatedStyle(() => ({ opacity: 0.35 + pulse.value * 0.65, transform: [{ scale: 0.8 + pulse.value * 0.3 }] }));
  return <Animated.View style={[{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.mint }, style]} />;
}

/** Parent, step 2 of 2: a single-use code to type on the child's phone. The phone is supervised as soon as it is entered. */
export default function FamilyPairScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  const { childId } = useLocalSearchParams<{ childId: string }>();
  const child = useFamilyChild(childId);
  const load = useFamilyParentStore((state) => state.load);
  const [code, setCode] = useState<{ code: string; expiresAt: number } | null>(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const started = useRef(false);
  // The phone connected before the code was made (if any) does not count as "connected now".
  const [firstDevice, setFirstDevice] = useState<string | null | undefined>(undefined);
  const connected = Boolean(child?.device && firstDevice !== undefined && child.device.enrolledAt !== firstDevice);

  const requestCode = () => {
    if (!childId) return;
    setBusy(true); setMessage(null);
    void runSensitive(() => accountApi().startFamilyPairing(childId))
      .then((result) => {
        if (!result) return;
        setFirstDevice(useFamilyParentStore.getState().overview?.children.find((item) => item.id === childId)?.device?.enrolledAt ?? null);
        // The clock only ticks every 3 seconds; without this a new code would show one minute too many.
        setNow(Date.now());
        setCode({ code: result.code, expiresAt: Date.parse(result.expiresAt) });
      })
      .then(() => load()).catch((error) => setMessage(familyErrorMessage(error))).finally(() => setBusy(false));
  };
  useEffect(() => {
    if (started.current || !childId) return;
    started.current = true;
    requestCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [childId]);
  // Watch for the child's phone entering the code; stop once it is connected.
  useEffect(() => {
    if (connected) return undefined;
    const timer = setInterval(() => { setNow(Date.now()); void load(); }, 3000);
    return () => clearInterval(timer);
  }, [connected, load]);

  const expired = code ? code.expiresAt <= now : false;
  const cancel = () => {
    if (childId && !connected) void accountApi().cancelFamilyPairing(childId).catch(() => undefined).finally(() => { void load(); });
    if (router.canGoBack()) router.back(); else router.replace('/family');
  };
  const rules = () => router.replace({ pathname: '/family/child/[childId]', params: { childId } });
  const enter = (delay: number) => (reducedMotion ? undefined : FadeInDown.delay(delay).duration(420).easing(Easing.out(Easing.cubic)));

  if (connected && child) return <Screen contentStyle={{ gap: 0 }} footer={<ActionButton title={t('family.pair.done')} arrow onPress={rules} />}>
    <OnboardingHeader step={PARENT_STEPS} total={PARENT_STEPS} back={false} />
    <FlowIntro icon="circleCheck" tone="mint" title={t('family.pair.connected', { name: child.nickname })} body={t('family.pair.connectedBody', { name: child.nickname })} />
    {child.policy.policy.protectedApps.length ? <Animated.View entering={enter(260)} style={{ marginTop: 28 }}>
      <Card style={{ gap: 18, alignItems: 'center', paddingVertical: 22 }}>
        <Text style={{ color: c.text2, fontSize: 13, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' }}>{t('family.pair.alreadyBlocked')}</Text>
        <LockedApps apps={child.policy.policy.protectedApps} />
      </Card>
    </Animated.View> : null}
  </Screen>;

  const minutesLeft = code ? Math.min(PAIRING_MS / 60_000, Math.max(1, Math.ceil((code.expiresAt - now) / 60_000))) : 0;
  const share = code ? Math.min(1, Math.max(0, (code.expiresAt - now) / PAIRING_MS)) : 0;
  return <Screen contentStyle={{ gap: 0 }} footer={<ActionButton ghost title={t('family.pair.cancel')} onPress={cancel} />}>
    <OnboardingHeader step={2} total={PARENT_STEPS} onBack={cancel} />
    <Text accessibilityRole="header" style={{ marginTop: 22, color: c.text, fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.9 }}>{t('family.pair.title')}</Text>
    <Text style={{ marginTop: 10, color: c.text2, fontSize: 16, lineHeight: 23, fontWeight: '500' }}>{t('family.pair.subtitle')}</Text>

    <Animated.View entering={enter(120)} style={{ marginTop: 24 }}>
      {code && !expired ? <HeroCard style={{ alignItems: 'center', gap: 14, paddingVertical: 26 }}>
        <Text style={{ color: c.onHero, fontSize: 13, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' }}>{t('family.pair.codeLabel')}</Text>
        <Text selectable accessibilityLabel={code.code.split('').join(' ')} adjustsFontSizeToFit numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 44, lineHeight: 52, fontWeight: '800', letterSpacing: 5, fontVariant: ['tabular-nums'] }}>{code.code}</Text>
        <View style={{ alignSelf: 'stretch', gap: 8 }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}><View style={{ width: `${Math.round(share * 100)}%`, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' }} /></View>
          <Text style={{ color: c.onHero, fontSize: 13, fontWeight: '700', textAlign: 'center' }}>{t('family.pair.expiresIn', { minutes: minutesLeft })}</Text>
        </View>
      </HeroCard> : <Card style={{ alignItems: 'center', gap: 14, paddingVertical: 26 }}>
        {busy ? <ActivityIndicator /> : <>
          {expired ? <Text style={{ color: c.text2, fontSize: 15, fontWeight: '600', textAlign: 'center' }}>{t('family.pair.expired')}</Text> : null}
          <ActionButton compact title={t('family.pair.newCode')} onPress={requestCode} />
        </>}
      </Card>}
    </Animated.View>

    {code && !expired ? <Animated.View entering={enter(220)} style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      <WaitingDot />
      <Text style={{ color: c.text2, fontSize: 15, fontWeight: '700' }}>{t('family.pair.waiting')}</Text>
    </Animated.View> : null}
    {message ? <View style={{ marginTop: 14 }}><Note tone="amber" icon="info">{message}</Note></View> : null}

    <Text style={{ marginTop: 26, marginBottom: 12, color: c.text, fontSize: 18, fontWeight: '800' }}>{t('family.pair.stepsTitle')}</Text>
    <PointList delay={300} points={(t('family.pair.steps', { returnObjects: true }) as string[]).map((text, index) => ({ text, icon: (['apps', 'circleCheck', 'key'] as const)[index] ?? 'info', tone: (['blue', 'mint', 'accent'] as const)[index] ?? 'accent' }))} />
    {child?.device ? <Text style={{ marginTop: 14, color: c.text2, fontSize: 13, lineHeight: 18, textAlign: 'center' }}>{t('family.rules.replaceBody')}</Text> : null}
  </Screen>;
}
