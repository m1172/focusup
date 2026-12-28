import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { Icon, type IconName } from '../../components/Icon';
import { useAppTheme } from '../../theme';

/** One slim row on Home for a single thing to do next. The cross hides it for good. */
export function HintRow({ icon, title, body, tone = 'accent', onPress, onClose }: { icon: IconName; title: string; body?: string; tone?: 'accent' | 'mint'; onPress?: () => void; onClose?: () => void }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const color = tone === 'mint' ? c.mintInk : c.ink;
  return <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={body ? `${title}. ${body}` : title} disabled={!onPress} onPress={onPress}
    style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 16, backgroundColor: tone === 'mint' ? c.mintSoft : c.soft, opacity: pressed ? 0.8 : 1 })}>
    <Icon name={icon} size={19} color={color} strokeWidth={2.2} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ color, fontSize: 14, lineHeight: 19, fontWeight: '600' }}>{title}</Text>
      {body ? <Text style={{ color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{body}</Text> : null}
    </View>
    {onPress ? <Icon name="chevron" size={16} color={color} strokeWidth={2.2} /> : null}
    {onClose ? <Pressable accessibilityRole="button" accessibilityLabel={t('ui.close')} hitSlop={8} onPress={onClose} style={({ pressed }) => ({ width: 28, height: 28, marginRight: -6, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
      <Icon name="close" size={14} color={color} strokeWidth={2.4} />
    </Pressable> : null}
  </Pressable>;
}
