import { Text } from './Typography';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppIcon } from './AppIcon';
import { AVAILABLE_APPS, appCatalog } from '../features/apps/catalog';
import type { SocialAppId } from '../types/app';
import { useAppTheme } from '../theme';

export function PlatformPicker({ value, onChange }: { value: SocialAppId[]; onChange: (apps: SocialAppId[]) => void }) {
  const c = useAppTheme();
  // Only the apps OwnMinute offers, plus any other app already saved, so it can still be unticked.
  const apps: SocialAppId[] = [...AVAILABLE_APPS, ...value.filter((id) => !(AVAILABLE_APPS as readonly SocialAppId[]).includes(id))];
  return <View>{apps.map((id, index) => <Pressable key={id} accessibilityRole="checkbox" accessibilityState={{ checked: value.includes(id) }} accessibilityLabel={appCatalog[id].name} onPress={() => onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id])} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.line }}><AppIcon appId={id} size={28} /><Text style={{ flex: 1, color: c.text, fontSize: 15, fontWeight: '600' }}>{appCatalog[id].name}</Text><Ionicons name={value.includes(id) ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={value.includes(id) ? c.primary : c.faint} /></Pressable>)}</View>;
}
