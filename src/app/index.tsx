import { Text } from '../components/Typography';
import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { FocusLogo } from '../components/FocusLogo';
import { Icon } from '../components/Icon';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '../store/appStore';
import { useAccountStore } from '../store/accountStore';
import { entryDestination } from '../services/backend/accessPolicy';
import { isBackendConfigured } from '../services/backend/accountSession';
import { useWellbeingStore } from '../store/wellbeingStore';
import { useFamilyStore } from '../store/familyStore';
import { FAMILY_ENABLED } from '../config/release';
import { useAppTheme } from '../theme';
import { ActionButton, BackgroundGlow } from '../components/ui';
import { ScreenStatusBar } from '../components/ScreenStatusBar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

/** Concentric ring that breathes like the design's `fu-pulse` keyframes (7s, opacity .55 → .25, scale 1 → 1.05). */
function PulseRing({ size, logo, delay, restingOpacity }: { size: number; logo: number; delay: number; restingOpacity: number }) {
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  const phase = useSharedValue(0);
  useEffect(() => {
    if (!reducedMotion) phase.value = withDelay(delay, withRepeat(withTiming(1, { duration: 3500, easing: Easing.inOut(Easing.ease) }), -1, true));
    return () => cancelAnimation(phase);
  }, [delay, phase, reducedMotion]);
  const style = useAnimatedStyle(() => reducedMotion
    ? { opacity: restingOpacity }
    : { opacity: 0.55 - phase.value * 0.3, transform: [{ scale: 1 + phase.value * 0.05 }] });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: (logo - size) / 2, top: (logo - size) / 2, width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: c.off }, style]} />;
}

export default function SplashScreen() {
  const { t, i18n } = useTranslation();
  const c = useAppTheme();
  const insets = useSafeAreaInsets();
  // Small phones: a smaller logo and name, so the promise is never pushed under the buttons.
  const small = useWindowDimensions().height < 740;
  const logo = small ? 80 : 112;
  const language = useAppStore((state) => state.selectedLanguage);
  const setLanguage = useAppStore((state) => state.setLanguage);
  const account = useAccountStore();
  const completed = useAppStore((state) => state.onboardingCompleted);
  const destination = useWellbeingStore((state) => state.launchDestination);
  const familyRole = useFamilyStore((state) => state.role);
  const [hydrated, setHydrated] = useState(useAppStore.persist.hasHydrated() && useWellbeingStore.persist.hasHydrated());

  useEffect(() => { void i18n.changeLanguage(language); }, [language, i18n]);
  useEffect(() => {
    const update = () => setHydrated(useAppStore.persist.hasHydrated() && useWellbeingStore.persist.hasHydrated());
    const a = useAppStore.persist.onFinishHydration(update);
    const b = useWellbeingStore.persist.onFinishHydration(update);
    update();
    return () => { a(); b(); };
  }, []);
  useEffect(() => {
    if (!hydrated || !account.ready) return;
    const target = entryDestination(account, completed, destination, familyRole);
    if (target) router.replace(target);
  }, [account, completed, destination, hydrated, familyRole]);

  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: c.bg }}>
      <ScreenStatusBar />
      <BackgroundGlow height={c.isDark ? 520 : 460} />

      {/* Logo, name and promise sit centred in the space above the buttons on every screen height. */}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}>
        <View style={{ width: logo, height: logo }}>
          {c.logoHalo ? <View pointerEvents="none" style={{ position: 'absolute', left: logo / 2 - 160, top: logo / 2 - 160, width: 320, height: 320, borderRadius: 160, backgroundImage: c.logoHalo }} /> : null}
          <PulseRing logo={logo} size={logo * 1.5} delay={0} restingOpacity={0.55} />
          <PulseRing logo={logo} size={logo * 2.1} delay={1200} restingOpacity={0.4} />
          <PulseRing logo={logo} size={logo * 2.7} delay={2400} restingOpacity={0.28} />
          <FocusLogo size={logo} />
        </View>
        <Text accessibilityRole="header" style={{ marginTop: small ? 16 : 28, color: c.text, fontSize: small ? 34 : 42, lineHeight: small ? 40 : 48, fontWeight: '800', letterSpacing: -1.68, textAlign: 'center' }}>Vaqt<Text style={{ color: c.accent, fontWeight: '800' }}>im</Text></Text>
        <Text style={{ marginTop: small ? 8 : 12, maxWidth: 320, color: c.text, fontSize: small ? 19 : 22, lineHeight: small ? 25 : 30, fontWeight: '700', letterSpacing: -0.44, textAlign: 'center' }}>{t('tagline')}</Text>
        <View style={{ marginTop: small ? 12 : 24, maxWidth: 320, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Icon name="shieldCheck" size={20} color={c.mint} strokeWidth={2} />
          <Text style={{ flexShrink: 1, color: c.text2, fontSize: 15, lineHeight: 22, fontWeight: '500', textAlign: 'center' }}>{t('promise')}</Text>
        </View>
      </View>

      <View style={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 20, gap: 18, alignItems: 'stretch' }}>
        <ActionButton
          title={completed ? t('home') : t('start')}
          arrow
          onPress={() => { useFamilyStore.getState().choosePersonal(); const target = entryDestination(account, completed, destination, familyRole); router.push(target ?? '/onboarding'); }}
        />
        {/* Vaqtim Family: a child's phone connects with the code from the parent's phone, without an account. */}
        {FAMILY_ENABLED && !completed && !account.user && isBackendConfigured() ? <ActionButton variant="outline" title={t('family.child.connectButton')} onPress={() => router.push('/family/connect')} /> : null}
        {/* Someone who already has an account signs in here and skips onboarding (see leaveAuth). */}
        {!completed && !account.user && isBackendConfigured() ? <Pressable accessibilityRole="button" onPress={() => { useFamilyStore.getState().choosePersonal(); router.push('/auth/sign-in'); }} hitSlop={8}
          style={({ pressed }) => ({ alignSelf: 'center', minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 5, marginVertical: -12, paddingHorizontal: 12, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ color: c.text2, fontSize: 15, fontWeight: '600' }}>{t('cloudAuth.haveAccount')}</Text>
          <Text style={{ color: c.accent, fontSize: 15, fontWeight: '800' }}>{t('cloudAuth.signIn')}</Text>
        </Pressable> : null}
        <View accessibilityRole="radiogroup" style={{ alignSelf: 'center', flexDirection: 'row', padding: 4, borderRadius: 16, backgroundColor: c.seg }}>
          {(['uz', 'ru', 'en'] as const).map((lang) => {
            const selected = language === lang;
            return <Pressable
              key={lang}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => { void Haptics.selectionAsync(); setLanguage(lang); }}
              style={{ width: 54, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? c.segOn : 'transparent', boxShadow: selected ? c.segSh : undefined }}
            >
              <Text style={{ color: selected ? c.text : c.text2, fontSize: 13, fontWeight: selected ? '800' : '700', letterSpacing: 0.26 }}>{lang.toUpperCase()}</Text>
            </Pressable>;
          })}
        </View>
      </View>
    </View>
  );
}
