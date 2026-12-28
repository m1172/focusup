import { View } from 'react-native';
import { Text } from '../../components/Typography';
import { useAppTheme } from '../../theme';

/** A large code, e.g. the pairing code on the parent's phone or the confirmation code on the child's. */
export function BigCode({ code, label }: { code: string; label: string }) {
  const c = useAppTheme();
  return <View accessible accessibilityLabel={`${label}: ${code.split('').join(' ')}`} style={{ alignItems: 'center', gap: 6, paddingVertical: 16, borderRadius: 18, backgroundColor: c.card, boxShadow: c.sh }}>
    <Text style={{ color: c.text2, fontSize: 12, fontWeight: '600' }}>{label}</Text>
    <Text selectable adjustsFontSizeToFit numberOfLines={1} style={{ color: c.text, fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: 4, paddingHorizontal: 12 }}>{code}</Text>
  </View>;
}

/** Numbered instructions, one short sentence each. */
export function NumberedSteps({ steps }: { steps: string[] }) {
  const c = useAppTheme();
  return <View style={{ gap: 10 }}>
    {steps.map((step, index) => <View key={step} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primarySoft }}>
        <Text style={{ color: c.primary, fontSize: 12, fontWeight: '700' }}>{index + 1}</Text>
      </View>
      <Text style={{ flex: 1, color: c.text, fontSize: 14, lineHeight: 19, fontWeight: '500' }}>{step}</Text>
    </View>)}
  </View>;
}
