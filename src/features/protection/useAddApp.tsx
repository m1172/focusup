import { Alert, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useProtectionStatusStore } from '../../store/protectionStatusStore';
import type { SocialAppId } from '../../types/app';
import { appCatalog } from '../apps/catalog';
import type { SavingsAppId } from '../savings/savings';
import { accessPrivacy, accessSteps } from './accessPrompt';
import { explainAccess, nativeBlockState, needsAccessFirst } from './nativeAppSetup';
import { isSavingsApp, useAppConnection } from './useAppConnection';

/**
 * Adding an app asks for access to block the real app first; it is added only once the real app is blocked.
 * The access page explains it and shows the steps; the system permission (and Apple's app list) follows.
 * With several apps (onboarding) one page speaks for all of them. Where this phone cannot block apps, a message
 * says so and the app stays out. Render `sheet` once.
 */
export function useAddApp() {
  const { t } = useTranslation();
  const { connect, connectAll, disconnect, isConnected, busy, sheet } = useAppConnection();
  const status = useProtectionStatusStore((state) => state.status);

  /** Resolves true once the person agreed to go on to the system screens. */
  const explain = async (first: SocialAppId, several: boolean): Promise<boolean> => {
    const state = nativeBlockState(status, first);
    if (state === 'active') return true;
    const name = appCatalog[first].name;
    if (state === 'unsupported') { Alert.alert(several ? t('ui.cannotAddAppsTitle') : t('ui.cannotAddTitle', { name }), t('ui.cannotAddBody')); return false; }
    const ios = Platform.OS === 'ios';
    const asksSystem = state === 'needsPermission';
    return explainAccess({
      title: several ? t('ui.lockPermissionAppsTitle') : t('ui.lockPermissionTitle', { name }),
      body: several && asksSystem ? t(ios ? 'ui.lockPermissionAppsIOS' : 'ui.lockPermissionAppsAndroid') : undefined,
      steps: accessSteps(state, first, ios),
      privacy: accessPrivacy(state, ios),
      action: t(asksSystem ? 'wellbeing.authorize' : 'browser.nativeBlockChooseAction'),
    }, asksSystem);
  };
  const requestConnect = (appId: SocialAppId) => {
    if (!isSavingsApp(appId)) { connect(appId); return; }
    void explain(appId, false).then((agreed) => { if (agreed) connect(appId, true); });
  };
  const requestConnectAll = (appIds: SavingsAppId[]) => {
    const [first, ...rest] = needsAccessFirst(status, appIds);
    if (!first) return;
    if (!rest.length) { requestConnect(first); return; }
    void explain(first, true).then((agreed) => { if (agreed) connectAll([first, ...rest]); });
  };
  return { requestConnect, requestConnectAll, disconnect, isConnected, busy, sheet };
}
