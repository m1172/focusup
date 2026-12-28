import { View } from 'react-native';
import { Text } from './Typography';
import { useAppTheme } from '../theme';
import { useTranslation } from 'react-i18next';

export type HeroBar = { key: string | number; label: string; value: number; current?: boolean };

/** "2 soat 34 minut": the total on Statistics. */
export function HeroDuration({ durationMs }: { durationMs: number }) {
  const c = useAppTheme();
  const { t } = useTranslation();
  const minutes = Math.floor(durationMs / 60_000);
  const hours = Math.floor(minutes / 60);
  const number = { color: '#FFFFFF', fontSize: 28, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.7 };
  const unit = { color: c.onHero, fontSize: 14, fontWeight: '600' as const };
  return <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
    {hours > 0 ? <><Text style={number}>{hours}</Text><Text style={[unit, { marginRight: 5 }]}>{t('ui.hoursUnit')}</Text></> : null}
    <Text style={number}>{minutes % 60}</Text><Text style={unit}>{t('ui.minutesUnit')}</Text>
  </View>;
}

/** Rounded bar chart inside the hero card; the current slot is solid white with a glow. */
export function HeroBars({ bars, height, barWidth, radius, accessibilityLabel }: { bars: HeroBar[]; height: number; barWidth: number; radius: number; accessibilityLabel: string }) {
  const c = useAppTheme();
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  return <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height }}>
      {bars.map((bar) => <View key={bar.key} style={{ width: barWidth, height: bar.value > 0 ? Math.max(radius, Math.round(bar.value / max * height)) : Math.round(radius * 0.75), borderRadius: radius, backgroundColor: bar.current ? '#FFFFFF' : c.heroBar, boxShadow: bar.current ? c.heroBarGlow : undefined }} />)}
    </View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
      {bars.map((bar) => <View key={bar.key} style={{ width: barWidth, alignItems: 'center' }}><Text numberOfLines={1} style={{ minWidth: barWidth, width: 30, textAlign: 'center', color: bar.current ? '#FFFFFF' : c.onHero, fontSize: 11, lineHeight: 15, fontWeight: bar.current ? '700' : '500' }}>{bar.label}</Text></View>)}
    </View>
  </View>;
}
