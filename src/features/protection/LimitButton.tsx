import { Pressable } from 'react-native';
import { Text } from '../../components/Typography';
import { useAppTheme } from '../../theme';

export function LimitButton({ label, glyph, disabled, onPress }: { label: string; glyph: string; disabled?: boolean; onPress: () => void }) {
  const c = useAppTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    onPress={onPress} style={({ pressed }) => ({
      minHeight: 44, minWidth: 44, paddingHorizontal: 10, borderRadius: 14, alignItems: 'center',
      justifyContent: 'center', backgroundColor: c.soft, opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
    })}>
    <Text style={{ color: c.ink, fontSize: glyph.length > 1 ? 14 : 21, fontWeight: '700' }}>{glyph}</Text>
  </Pressable>;
}
