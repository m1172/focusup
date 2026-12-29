import { useState } from 'react';
import { Modal, Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { Text } from '../../components/Typography';
import { ActionButton } from '../../components/ui';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import { useAppTheme } from '../../theme';
import type { SocialAppId } from '../../types/app';
import { appCatalog } from '../apps/catalog';
import { AccessExplain } from './AccessSheet';
import { accessPrivacy, accessSteps } from './accessPrompt';
import { nativeBlockState, permissionMessageMustContinue } from './nativeAppSetup';
import { isSavingsApp, useAppConnection } from './useAppConnection';

/**
 * Shown before an app is added when its real app is not blocked yet: the steps and the system permission,
 * or why this phone cannot block it. The system prompt (and Apple's app list) follows.
 */
function AddDialog({ appId, onClose, onAllow }: { appId: SocialAppId | null; onClose: () => void; onAllow: () => void }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const status = useProtectionStatusStore((state) => state.status);
  // Keep showing the last app while the dialog fades out, so it never flashes empty.
  const [shown, setShown] = useState(appId);
  if (appId && appId !== shown) setShown(appId);
  const name = shown ? appCatalog[shown].name : '';
  const state = shown ? nativeBlockState(status, shown) : 'unsupported';
  // Before a system permission request the message cannot be skipped or closed: its one button goes to the request.
  const mustContinue = state === 'needsPermission' && permissionMessageMustContinue();
  const close = mustContinue ? undefined : onClose;
  const ios = Platform.OS === 'ios';
  // Asking for access: the same numbered steps and privacy line as everywhere else.
  const explain = state === 'needsPermission' || state === 'needsSelection' ? { steps: accessSteps(state, name, ios), privacy: accessPrivacy(state, ios) } : null;

  return <Modal visible={Boolean(appId)} transparent animationType="fade" onRequestClose={close}>
    <Pressable accessible={!mustContinue} accessibilityLabel={t('ui.gotIt')} onPress={close} style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 20, backgroundColor: c.isDark ? 'rgba(0,0,0,0.6)' : 'rgba(14,16,32,0.4)' }}>
      <Pressable onPress={(event) => event.stopPropagation()} style={{ gap: 14, padding: 18, maxHeight: height - insets.top - insets.bottom - 24, borderRadius: 22, backgroundColor: c.card, boxShadow: c.sheetSh }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {shown ? <AppIcon appId={shown} size={40} /> : null}
          <Text accessibilityRole="header" style={{ flex: 1, color: c.text, fontSize: 16, lineHeight: 22, fontWeight: '700' }}>{t(explain ? 'ui.lockPermissionTitle' : 'ui.cannotAddTitle', { name })}</Text>
        </View>
        {explain ? <AccessExplain steps={explain.steps} privacy={explain.privacy} /> : <Text style={{ color: c.text2, fontSize: 14, lineHeight: 19, fontWeight: '500' }}>{t('ui.cannotAddBody')}</Text>}
        {/* An app is added only with its real app blocked, so where blocking is impossible there is nothing to offer. */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {mustContinue ? null : <ActionButton compact secondary style={{ flex: 1, paddingHorizontal: 8 }} title={t(explain ? 'subscription.notNow' : 'ui.gotIt')} onPress={onClose} />}
          {explain ? <ActionButton compact style={{ flex: 1, paddingHorizontal: 8 }} title={t(state === 'needsSelection' ? 'browser.nativeBlockChooseAction' : 'wellbeing.authorize')} onPress={onAllow} /> : null}
        </View>
      </Pressable>
    </Pressable>
  </Modal>;
}

/**
 * Adding an app asks for access to block the real app first; it is added only once the real app is blocked.
 * Where this phone cannot block apps, the dialog says so and the app stays out. Render `sheet` once.
 */
export function useAddApp() {
  const { connect, disconnect, isConnected, sheet } = useAppConnection();
  const status = useProtectionStatusStore((state) => state.status);
  const [adding, setAdding] = useState<SocialAppId | null>(null);
  const requestConnect = (appId: SocialAppId) => {
    const state = isSavingsApp(appId) ? nativeBlockState(status, appId) : 'active';
    if (state !== 'active') setAdding(appId);
    else connect(appId);
  };
  return { requestConnect, disconnect, isConnected, sheet: <>{sheet}<AddDialog appId={adding} onClose={() => setAdding(null)}
    // The system permission prompt does not show while the dialog is still closing.
    onAllow={() => { const appId = adding; setAdding(null); if (appId) setTimeout(() => connect(appId, true), 350); }} /></> };
}
