import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';

/** Seconds on screen since mount, paused while the app is in the background. Keep it in a small component so the WebView does not render every second. */
export function useSessionSeconds(active: boolean) {
  const [seconds, setSeconds] = useState(0);
  const elapsed = useRef(0);
  useEffect(() => {
    let since = active && AppState.currentState === 'active' ? Date.now() : null;
    const update = () => setSeconds(Math.floor((elapsed.current + (since === null ? 0 : Date.now() - since)) / 1000));
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && active && since === null) since = Date.now();
      else if (state !== 'active' && since !== null) { elapsed.current += Date.now() - since; since = null; }
      update();
    });
    const timer = active ? setInterval(update, 1000) : null;
    update();
    return () => {
      if (since !== null) elapsed.current += Date.now() - since;
      if (timer) clearInterval(timer);
      subscription.remove();
    };
  }, [active]);
  return seconds;
}

export const formatSessionTime = (seconds: number) => {
  const hours = Math.floor(seconds / 3600), minutes = Math.floor((seconds % 3600) / 60), rest = seconds % 60;
  return (hours ? `${hours}:${String(minutes).padStart(2, '0')}` : `${minutes}`) + ':' + String(rest).padStart(2, '0');
};

/** Pro: one slim row with the ads and suggested posts found on the Instagram feed, and a button that hides them. */
export function BrowserSessionBar({ visible, ads, suggested, background, dark, onBlock }: {
  visible: boolean; ads: number; suggested: number; background: string; dark: boolean; onBlock: () => void;
}) {
  const { t } = useTranslation();
  if (!visible || ads + suggested === 0) return null;
  return <View style={[styles.bar, { backgroundColor: background, borderBottomColor: dark ? '#FFFFFF1F' : '#0000000F' }]}>
    <Text style={[styles.counts, { color: dark ? '#F5F5F5' : '#1C1C1E' }]}>{t('browser.ads', { count: ads })} · {t('browser.suggested', { count: suggested })}</Text>
    <Pressable accessibilityRole="button" onPress={onBlock} hitSlop={6} style={({ pressed }) => [styles.block, pressed && { opacity: 0.7 }]}>
      <Text style={styles.blockText}>{t('browser.blockThese')}</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 6, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  counts: { flex: 1, fontSize: 12, fontWeight: '500' },
  block: { minHeight: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: '#009AF5', justifyContent: 'center' },
  blockText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
});
