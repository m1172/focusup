import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { AppIcon } from '../../components/AppIcon';
import { Icon } from '../../components/Icon';
import { ActionButton, BackButton, Screen } from '../../components/ui';
import { useAppTheme } from '../../theme';
import { appCatalog } from '../apps/catalog';
import { useAppStore } from '../../store/appStore';
import { isPlatformLocked } from '../../services/strict-mode/strictModeController';
import type { SocialAppId } from '../../types/app';

/** Covers the page when a hidden part (Reels, Shorts, For You…) was opened. */
export function ProtectedScreen({ appId, onReturn }: { appId: SocialAppId; onReturn: () => void }) {
  const c = useAppTheme(); const { t } = useTranslation();
  const strict = useAppStore((s) => s.strictSession);
  const locked = isPlatformLocked(appId, strict);
  return <Screen contentStyle={{ gap: 24 }}>
    <BackButton label={t('back')} onPress={onReturn} />
    <View style={{ alignItems: 'center', gap: 16, marginTop: 48, marginBottom: 8 }}>
      <View>
        <AppIcon appId={appId} size={72} />
        <View style={{ position: 'absolute', right: -6, bottom: -6, width: 32, height: 32, borderRadius: 16, backgroundColor: c.mintSoft, borderColor: c.bg, borderWidth: 3, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="shieldCheck" size={16} color={c.mintInk} />
        </View>
      </View>
      <Text accessibilityRole="header" style={{ color: c.text, fontSize: 18, lineHeight: 24, fontWeight: '700', textAlign: 'center' }}>{t('design.protectedTitle')}</Text>
    </View>
    <View style={{ gap: 10 }}>
      <ActionButton title={t('design.returnApp', { app: appCatalog[appId].name })} onPress={onReturn} />
      <ActionButton secondary title={t('design.temporaryTitle')} disabled={locked} onPress={() => {
        onReturn();
        router.push({ pathname: '/temporary-access', params: { appId } });
      }} />
    </View>
  </Screen>;
}
