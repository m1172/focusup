import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { Text } from '../components/Typography';
import { ListCard, RadioDot, Screen, TopBar } from '../components/ui';
import { useAppStore } from '../store/appStore';
import { useAppTheme } from '../theme';
import type { Locale } from '../types/app';

/** Each language in its own name, with the English name beside it for people who can't read the current one. */
const options: { id: Locale; label: string; english: string }[] = [
  { id: 'uz', label: 'O‘zbekcha', english: 'Uzbek' },
  { id: 'ru', label: 'Русский', english: 'Russian' },
  { id: 'en', label: 'English', english: 'English' },
];

export default function LanguageScreen() {
  const { t, i18n } = useTranslation();
  const c = useAppTheme();
  const selected = useAppStore((state) => state.selectedLanguage);
  const setLanguage = useAppStore((state) => state.setLanguage);
  useEffect(() => { void i18n.changeLanguage(selected); }, [i18n, selected]);
  const choose = (id: Locale) => {
    void Haptics.selectionAsync();
    setLanguage(id);
    void i18n.changeLanguage(id);
    // A short pause so the new check mark is seen before going back.
    setTimeout(() => { if (router.canGoBack()) router.back(); }, 250);
  };
  return <Screen>
    <TopBar title={t('language')} />
    <View accessibilityRole="radiogroup"><ListCard>
      {options.map((option, index) => <Pressable key={option.id} accessibilityRole="radio" accessibilityState={{ checked: selected === option.id }} accessibilityLabel={option.label} onPress={() => choose(option.id)}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.line, opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ flex: 1, color: c.text, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{option.label}</Text>
        {option.english === option.label ? null : <Text style={{ color: c.text2, fontSize: 13, fontWeight: '500' }}>{option.english}</Text>}
        <RadioDot selected={selected === option.id} />
      </Pressable>)}
    </ListCard></View>
  </Screen>;
}
