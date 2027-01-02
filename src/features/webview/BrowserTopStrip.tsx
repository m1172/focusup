import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { formatSessionTime, useSessionSeconds } from './BrowserSessionBar';

/** True for page colors where light text reads better (Instagram's and YouTube's dark themes). */
export function isDarkColor(hex: string): boolean {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) return false;
  const [r, g, b] = match.slice(1).map((part) => parseInt(part, 16) / 255);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! < 0.5;
}

/** Under the status bar: time in this session and how many posts or videos it took, in the page's own colors. */
export function BrowserTopStrip({ active, background, count, unit, account }: {
  active: boolean; background: string; count: number; unit: 'posts' | 'videos';
  account?: { username: string; open: () => void };
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const time = formatSessionTime(useSessionSeconds(active));
  const dark = isDarkColor(background);
  const color = dark ? '#F5F5F5' : '#1C1C1E';
  const label = count > 0 ? t(unit === 'posts' ? 'browser.postsSeen' : 'browser.videosSeen', { count }) : null;
  const name = account?.username ? `@${account.username}` : t('browser.accounts');
  return <View style={[styles.strip, { paddingTop: insets.top, backgroundColor: background, borderBottomColor: dark ? '#FFFFFF1F' : '#0000000F' }]}>
    <View style={[styles.row, account && styles.split]}>
      {account ? <Pressable accessibilityRole="button" accessibilityLabel={`${t('browser.switchAccount')}, ${name}`}
        onPress={account.open} style={({ pressed }) => [styles.account, pressed && { opacity: 0.6 }]}>
        <Ionicons name="person-circle-outline" size={20} color={color} />
        <Text numberOfLines={1} style={[styles.text, { color }]}>{name}</Text>
        <Ionicons name="chevron-down" size={14} color={color} />
      </Pressable> : null}
      <View accessible accessibilityRole="timer" accessibilityLabel={[t('browser.sessionClock', { time }), label].filter(Boolean).join(', ')} style={styles.timer}>
        <Ionicons name="stopwatch-outline" size={18} color={dark ? '#A8A8A8' : '#737378'} />
        <Text numberOfLines={1} style={[styles.text, { color }]}>{label ? `${time} · ${label}` : time}</Text>
      </View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  strip: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  split: { paddingHorizontal: 14, justifyContent: 'space-between' },
  account: { minHeight: 44, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  timer: { maxWidth: '60%', flexDirection: 'row', alignItems: 'center', gap: 5 },
  text: { flexShrink: 1, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
