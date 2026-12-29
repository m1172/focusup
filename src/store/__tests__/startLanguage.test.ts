import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from '../../i18n';
import { useAppStore } from '../appStore';

jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'ru' }] }));

test('a new user starts in the phone language', () => {
  expect(useAppStore.getState().selectedLanguage).toBe('ru');
  expect(i18n.language).toBe('ru');
});

test('a language saved earlier wins over the phone language', async () => {
  await AsyncStorage.setItem('focusup-preferences-v1', JSON.stringify({ state: { selectedLanguage: 'uz' }, version: 5 }));
  await useAppStore.persist.rehydrate();
  expect(useAppStore.getState().selectedLanguage).toBe('uz');
});
