import { useState } from 'react';
import { KeyboardAvoidingView } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { Screen, TopBar } from '../../components/ui';
import { createBody, defaultCreateForm, isValidForm, NAME_LENGTH } from '../../features/together/createJoin';
import { Field, GroupSubmit, useMyName } from '../../features/together/form';
import { StartPicker } from '../../features/together/StartPicker';
import { createGroup } from '../../services/together/sync';
import { useAppStore } from '../../store/appStore';
import { useAppTheme } from '../../theme';

export default function CreateTogetherScreen() {
  const { name = '' } = useLocalSearchParams<{ name?: string }>();
  const { t } = useTranslation();
  const c = useAppTheme();
  const locale = useAppStore((state) => state.selectedLanguage);
  const mine = useMyName();
  const [now] = useState(() => new Date());
  const [saved, setForm] = useState(() => defaultCreateForm(name.slice(0, NAME_LENGTH), ''));
  const form = { ...saved, myName: mine.name };

  // No footer: the keyboard would cover it.
  return <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}><Screen contentStyle={{ gap: 18 }}>
    <TopBar title={t('together.create.title')} />
    <Text style={{ color: c.text2, fontSize: 14, lineHeight: 20, fontWeight: '500' }}>{t('together.create.body')}</Text>
    <Field label={t('together.create.name')} value={form.groupName} maxLength={NAME_LENGTH} placeholder={t('together.create.namePlaceholder')} onChangeText={(groupName) => setForm((current) => ({ ...current, groupName }))} />
    {mine.asking ? <Field label={t('together.myName')} value={mine.name} maxLength={NAME_LENGTH} autoCapitalize="words" placeholder={t('together.myNamePlaceholder')} onChangeText={mine.setTyped} /> : null}
    <StartPicker form={form} now={now} onChange={(change) => setForm((current) => ({ ...current, ...change }))} />
    <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t('together.create.startNote')}</Text>
    <GroupSubmit title={t('together.create.action')} valid={isValidForm(form)} onRefusedText={mine.ask}
      send={async () => { await createGroup(createBody(form, locale, new Date())); mine.save(); }} />
  </Screen></KeyboardAvoidingView>;
}
