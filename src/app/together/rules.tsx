import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Typography';
import { ActionButton, Card, Screen, TopBar } from '../../components/ui';
import { AuthLegal } from '../../features/auth/ui';
import { useAppTheme } from '../../theme';

/** The group rules. When they change, give TOGETHER_RULES_VERSION a new value here and on the server. */
export default function TogetherRulesScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const rules = t('together.rules.list', { returnObjects: true }) as string[];
  return <Screen contentStyle={{ gap: 16 }}>
    <TopBar title={t('together.rules.title')} />
    <Card style={{ gap: 14 }}>
      {rules.map((rule) => <View key={rule} style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ marginTop: 2 }}><Icon name="check" size={17} color={c.accent} strokeWidth={2.4} /></View>
        <Text style={{ flex: 1, color: c.text, fontSize: 15, lineHeight: 22, fontWeight: '500' }}>{rule}</Text>
      </View>)}
    </Card>
    <ActionButton secondary title={t('together.contact')} onPress={() => router.push('/support')} />
    <AuthLegal />
  </Screen>;
}
