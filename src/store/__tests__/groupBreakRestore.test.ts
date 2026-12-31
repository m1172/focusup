import AsyncStorage from '@react-native-async-storage/async-storage';
import { useWellbeingStore } from '../wellbeingStore';

const restore = async (kind: 'group' | 'break', hours: number) => {
  const startedAt = Date.now();
  const temporary = { id: `${kind}-${startedAt}`, platform: 'instagram', startedAt, endsAt: startedAt + hours * 3_600_000, kind };
  await AsyncStorage.setItem('focusup-wellbeing-v1', JSON.stringify({ state: { temporary }, version: 1 }));
  await useWellbeingStore.persist.rehydrate();
  return useWellbeingStore.getState().temporary;
};

it('keeps a one-day group break after a restart, and nothing longer', async () => {
  expect(await restore('group', 24)).toMatchObject({ kind: 'group' });
  expect(await restore('group', 25)).toBeNull();
  expect(await restore('break', 24)).toBeNull();
  expect(await restore('break', 2)).toMatchObject({ kind: 'break' });
});
