import { type Ref, useRef, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, TextInput, View, type TextInputInstance } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Animated, { Easing, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { Text } from '../../components/Typography';
import { ActionButton, Note, Screen } from '../../components/ui';
import { OnboardingHeader } from '../../features/onboarding/components';
import { FlowIntro, PARENT_STEPS } from '../../features/family/flow';
import { familyErrorMessage, useFamilyParentStore } from '../../features/family/parentData';
import { accountApi } from '../../services/backend/accountSession';
import { ageOn, isBirthDate } from '../../services/family/policy';
import { useAppTheme } from '../../theme';

const digits = (value: string, length: number) => value.replace(/\D/g, '').slice(0, length);

/** One big number field; moves on to the next one when it is full. */
function DateField({ label, value, onChange, length, placeholder, invalid, onFilled, inputRef, flex = 1 }: {
  label: string; value: string; onChange: (value: string) => void; length: number; placeholder: string; invalid: boolean; onFilled?: () => void; inputRef?: Ref<TextInputInstance>; flex?: number;
}) {
  const c = useAppTheme();
  return <View style={{ flex, gap: 8 }}>
    <Text style={{ color: c.text2, fontSize: 12, fontWeight: '600', textAlign: 'center' }}>{label}</Text>
    <TextInput ref={inputRef} accessibilityLabel={label} value={value} placeholder={placeholder} placeholderTextColor={c.text3} keyboardType="number-pad" maxLength={length}
      onChangeText={(text) => { const clean = digits(text, length); onChange(clean); if (clean.length === length) onFilled?.(); }}
      style={{ minHeight: 52, borderRadius: 16, backgroundColor: c.card, boxShadow: c.sh, color: c.text, fontSize: 18, fontFamily: 'Manrope-700', textAlign: 'center', fontVariant: ['tabular-nums'], borderWidth: 1.5, borderColor: invalid ? c.red : 'transparent' }} />
  </View>;
}

/** Parent, step 1 of 2: only the child's birthday. The child types their own name on their phone. */
export default function AddChildScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  const overview = useFamilyParentStore((state) => state.overview);
  const load = useFamilyParentStore((state) => state.load);
  const [day, setDay] = useState(''), [month, setMonth] = useState(''), [year, setYear] = useState('');
  const [busy, setBusy] = useState(false);
  const monthField = useRef<TextInputInstance>(null), yearField = useRef<TextInputInstance>(null);
  const birthDate = `${year.padStart(4, '0')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const complete = day.length > 0 && month.length > 0 && year.length === 4;
  const validDate = complete && isBirthDate(birthDate) && new Date(`${birthDate}T00:00:00`) <= new Date();
  const age = validDate ? ageOn(birthDate) : null;
  const error = complete && !validDate ? t('family.addChild.invalidDate') : age !== null && age >= 18 ? t('family.addChild.tooOld') : null;

  const add = () => {
    if (!overview || !validDate || error) return;
    setBusy(true);
    // A placeholder name until the child types theirs on their phone.
    void accountApi().addFamilyChild(t('family.addChild.defaultName'), birthDate, overview.consentVersion)
      .then(async (child) => { await load(); router.replace({ pathname: '/family/pair/[childId]', params: { childId: child.id } }); })
      .catch((failure) => Alert.alert(t('family.addChild.title'), familyErrorMessage(failure))).finally(() => setBusy(false));
  };

  // No footer: the number pad would cover it. The button sits under the fields, and the pad closes once the year is typed.
  return <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}><Screen contentStyle={{ gap: 0 }}>
    <OnboardingHeader step={1} from={0} total={PARENT_STEPS} />
    <FlowIntro typing icon="calendar" title={t('family.addChild.birthdayTitle')} body={t('family.addChild.subtitle')} />
    <Animated.View entering={reducedMotion ? undefined : FadeInDown.delay(240).duration(420).easing(Easing.out(Easing.cubic))} style={{ marginTop: 24, flexDirection: 'row', gap: 10 }}>
      <DateField label={t('family.addChild.day')} value={day} onChange={setDay} length={2} placeholder="15" invalid={Boolean(error)} onFilled={() => monthField.current?.focus()} />
      <DateField label={t('family.addChild.month')} value={month} onChange={setMonth} length={2} placeholder="03" invalid={Boolean(error)} onFilled={() => yearField.current?.focus()} inputRef={monthField} />
      <DateField label={t('family.addChild.year')} value={year} onChange={setYear} length={4} placeholder="2013" invalid={Boolean(error)} onFilled={() => Keyboard.dismiss()} inputRef={yearField} flex={1.5} />
    </Animated.View>
    {error ? <Text accessibilityLiveRegion="polite" style={{ marginTop: 12, color: c.red, fontSize: 13, fontWeight: '500', textAlign: 'center' }}>{error}</Text> : null}
    {age !== null && !error ? <Text style={{ marginTop: 14, color: c.text2, fontSize: 14, fontWeight: '600', textAlign: 'center' }}>{t('family.rules.age', { count: age })}</Text> : null}
    {age !== null && age < 13 ? <View style={{ marginTop: 14 }}><Note tone="mint" icon="info">{t('family.addChild.under13')}</Note></View> : null}
    <View style={{ marginTop: 18 }}><ActionButton title={busy ? t('cloudAuth.loading') : t('family.addChild.add')} arrow disabled={!validDate || Boolean(error) || busy} onPress={add} /></View>
    <Text style={{ marginTop: 14, color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500', textAlign: 'center' }}>{t('family.addChild.startsBlocked')}</Text>
  </Screen></KeyboardAvoidingView>;
}
