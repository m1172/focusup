import { useEffect, useRef } from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { openSocialApp } from '../../features/apps/openSocialApp';
import { useAppTheme } from '../../theme';
import { isCleanPlatform } from '../../types/social';

/** The Android Home Screen widget's link: the same choice as a tap on OwnMinute's Home, with Home left underneath. */
export default function OpenAppScreen() {
  const { appId } = useLocalSearchParams<{ appId: string }>();
  const c = useAppTheme();
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current || !isCleanPlatform(appId)) return;
    handled.current = true;
    router.replace('/(tabs)');
    void openSocialApp(appId);
  }, [appId]);
  if (!isCleanPlatform(appId)) return <Redirect href="/(tabs)" />;
  return <View style={{ flex: 1, backgroundColor: c.background }} />;
}
