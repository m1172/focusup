import { Pressable, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from './Typography';
import { Icon, type IconName } from './Icon';
import { useShowsChildrenTab } from '../features/family/childrenTab';
import { useShowsTogetherTab, useTogetherBadge } from '../features/together/togetherTab';
import { useAppTheme } from '../theme';

export type TabKey = 'home' | 'protect' | 'together' | 'children' | 'stats' | 'settings';
const tabs: { key: TabKey; href: '/(tabs)' | '/(tabs)/focus' | '/(tabs)/together' | '/(tabs)/children' | '/(tabs)/statistics' | '/(tabs)/settings'; icon: IconName; label: string }[] = [
  { key: 'home', href: '/(tabs)', icon: 'home', label: 'home' },
  { key: 'protect', href: '/(tabs)/focus', icon: 'shield', label: 'ui.protectTab' },
  { key: 'together', href: '/(tabs)/together', icon: 'users', label: 'together.tab' },
  { key: 'children', href: '/(tabs)/children', icon: 'users', label: 'family.tab.title' },
  { key: 'stats', href: '/(tabs)/statistics', icon: 'stats', label: 'stats' },
  { key: 'settings', href: '/(tabs)/settings', icon: 'sliders', label: 'settings' },
];

function activeFromPath(path: string): TabKey {
  if (path.startsWith('/statistics')) return 'stats';
  if (path.startsWith('/focus')) return 'protect';
  if (path.startsWith('/together')) return 'together';
  if (path.startsWith('/children')) return 'children';
  if (path.startsWith('/settings') || path.startsWith('/schedule')) return 'settings';
  return 'home';
}

/** Floating 58px tab bar from the design (each tab fills an equal share of the bar, so a tap anywhere near an icon counts): 22px radius, 16px side inset. The surface is solid, so page text never shows through the labels. */
/** The friends' tab (OwnMinute Together) and the parent's Children tab (OwnMinute Family) show only on phones that can use them, the same on every screen that draws the bar. */
export function BottomNavigation({ active, onSelect }: { active?: TabKey; onSelect?: (key: TabKey) => void }) {
  const c = useAppTheme(); const insets = useSafeAreaInsets(); const { t } = useTranslation();
  const pathname = usePathname();
  const showChildren = useShowsChildrenTab();
  const showTogether = useShowsTogetherTab();
  const unread = useTogetherBadge();
  const current = active ?? activeFromPath(pathname);
  return <View accessibilityRole="tablist" style={{ position: 'absolute', left: 16, right: 16, bottom: Math.max(insets.bottom - 8, 12), height: 58, borderRadius: 22, backgroundColor: c.nav, boxShadow: c.navSh, flexDirection: 'row', alignItems: 'stretch', paddingHorizontal: 2, zIndex: 15 }}>
    {tabs.filter((tab) => (tab.key !== 'children' || showChildren) && (tab.key !== 'together' || showTogether)).map((tab) => {
      const selected = tab.key === current;
      const color = selected ? c.ink : c.text2;
      const badge = tab.key === 'together' ? unread : null;
      const label = badge ? `${t(tab.label)}, ${t('together.unread', { count: badge })}` : t(tab.label);
      return <Pressable key={tab.key} accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={label} onPress={() => { void Haptics.selectionAsync(); if (onSelect) onSelect(tab.key); else router.navigate(tab.href); }} style={({ pressed }) => ({ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, opacity: pressed ? 0.7 : 1 })}>
        <View collapsable={false} style={{ width: 44, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? c.soft : 'transparent' }}><Icon name={tab.icon} size={20} color={color} />
          {badge ? <View style={{ position: 'absolute', top: -3, left: 25, minWidth: 16, height: 16, paddingHorizontal: 4, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent }}>
            <Text style={{ color: '#FFFFFF', fontSize: 10, lineHeight: 13, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{badge}</Text>
          </View> : null}</View>
        {/* Tight letters: five Russian labels just fit a phone 360 points wide. */}
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color, fontSize: 11, letterSpacing: -0.2, fontWeight: selected ? '700' : '500' }}>{t(tab.label)}</Text>
      </Pressable>;
    })}
  </View>;
}
