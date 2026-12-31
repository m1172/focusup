import AsyncStorage from '@react-native-async-storage/async-storage';
import { useWellbeingStore } from '../wellbeingStore';


describe('extra protected apps', () => {
  it('never holds Instagram, YouTube or TikTok: only the Protect switch decides about those', () => {
    useWellbeingStore.getState().setNativeApps(['instagram', 'snapchat', 'youtube', 'tiktok', 'snapchat']);
    expect(useWellbeingStore.getState().nativeApps).toEqual(['snapchat']);
  });
  it('drops them from a list saved by an older version', async () => {
    await AsyncStorage.setItem('focusup-wellbeing-v1', JSON.stringify({ state: { nativeApps: ['instagram', 'reddit'] }, version: 1 }));
    await useWellbeingStore.persist.rehydrate();
    expect(useWellbeingStore.getState().nativeApps).toEqual(['reddit']);
  });
});
