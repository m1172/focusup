import { type ComponentRef, type ReactNode, useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { PostHogMaskView } from 'posthog-react-native';
import { Screen } from '../../components/ui';
import { Text } from '../../components/Typography';
import { useAppTheme } from '../../theme';
import { AnswerChips } from '../onboarding/components';
import { cleanReason, limitReasonInput, REASON_GOALS, type Reason } from './reason';

type ReasonDraft = {
  value: Reason | null;
  change: (value: Reason) => void;
  missing: boolean;
};

export function useReasonDraft(initial: Reason | null) {
  const [value, setValue] = useState(initial);
  const [missing, setMissing] = useState(false);
  const change = (next: Reason) => {
    setValue(next);
    setMissing(false);
  };
  const submit = () => {
    const reason = cleanReason(value);
    setMissing(!reason);
    return reason;
  };
  return { draft: { value, change, missing }, submit };
}

export function ReasonForm({ draft }: { draft: ReasonDraft }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const { value, change, missing } = draft;
  const options = REASON_GOALS.map((key, index) => ({
    key, label: t(`onboarding.goals.${key}`), value: index, selected: value?.kind === 'goal' && value.key === key,
  }));
  return <PostHogMaskView style={{ gap: 18 }}>
    <AnswerChips columns={2} options={options} onSelect={(index) => change({ kind: 'goal', key: REASON_GOALS[index] })} />
    <View style={{ gap: 7 }}>
      <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>{t('reason.ownLabel')}</Text>
      <TextInput accessibilityLabel={t('reason.ownLabel')}
        value={value?.kind === 'own' ? value.text : ''} onChangeText={(text) => change({ kind: 'own', text: limitReasonInput(text) })}
        style={{ color: c.text, backgroundColor: c.card, fontFamily: 'Manrope-500', fontSize: 16, minHeight: 48, borderRadius: 14, paddingHorizontal: 14, boxShadow: c.sh }} />
      <Text style={{ color: c.text2, fontSize: 13, fontWeight: '500' }}>{t('reason.private')}</Text>
      {missing ? <Text accessibilityLiveRegion="polite" style={{ color: c.red, fontSize: 14, fontWeight: '600' }}>{t('reason.missing')}</Text> : null}
    </View>
  </PostHogMaskView>;
}

/** Keep the field and validation hint in view when the keyboard or footer takes space. */
export function ReasonEditor({ children, draft, footer }: { children: ReactNode; draft: ReasonDraft; footer: ReactNode }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const height = useRef(0);
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
    <Screen scroll={false} glow={300} footer={footer}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 8, gap: 14 }}
        onLayout={({ nativeEvent: { layout } }) => {
          if (layout.height < height.current) scroll.current?.scrollToEnd({ animated: false });
          height.current = layout.height;
        }}
        onContentSizeChange={() => { if (draft.missing) scroll.current?.scrollToEnd(); }}>
        {children}
        <ReasonForm draft={draft} />
      </ScrollView>
    </Screen>
  </KeyboardAvoidingView>;
}
