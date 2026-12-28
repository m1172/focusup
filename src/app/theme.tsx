import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Haptics from 'expo-haptics';
import { Text } from '../components/Typography';
import { Screen, TopBar } from '../components/ui';
import { useAppStore } from '../store/appStore';
import { palettes, useAppTheme } from '../theme';

type Mode = 'light' | 'system' | 'dark';

/** A tiny phone screen drawn in the theme's own colours; "system" shows both halves. */
function Preview({ mode }: { mode: Mode }) {
  const screen = (p: typeof palettes.light) => <View style={{ flex: 1, padding: 8, gap: 5, backgroundColor: p.bg }}>
    <View style={{ height: 18, borderRadius: 6, backgroundImage: p.hero }} />
    <View style={{ height: 10, borderRadius: 4, backgroundColor: p.card, boxShadow: p.sh }} />
    <View style={{ height: 10, width: '70%', borderRadius: 4, backgroundColor: p.card, boxShadow: p.sh }} />
  </View>;
  return <View style={{ height: 76, borderRadius: 12, overflow: 'hidden', flexDirection: 'row', borderWidth: 1, borderColor: 'rgba(14,16,32,0.08)' }}>
    {mode === 'dark' ? screen(palettes.dark) : screen(palettes.light)}
    {mode === 'system' ? screen(palettes.dark) : null}
  </View>;
}

export default function ThemeScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const selected = useAppStore((s) => s.themeMode);
  const setTheme = useAppStore((s) => s.setTheme);
  const modes: Mode[] = ['light', 'system', 'dark'];
  return <Screen>
    <TopBar title={t('theme')} />
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 10 }}>
      {modes.map((mode) => {
        const on = selected === mode;
        return <Pressable key={mode} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={t(mode)} onPress={() => { void Haptics.selectionAsync(); setTheme(mode); }} style={({ pressed }) => ({ flex: 1, gap: 10, padding: 8, paddingBottom: 12, borderRadius: 18, borderWidth: 1.5, borderColor: on ? c.accent : 'transparent', backgroundColor: c.card, boxShadow: on ? undefined : c.sh, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <Preview mode={mode} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Text numberOfLines={1} style={{ color: on ? c.ink : c.text, fontSize: 13, fontWeight: '600' }}>{t(mode)}</Text>
          </View>
        </Pressable>;
      })}
    </View>
  </Screen>;
}
