import { useState } from 'react';
import { router } from 'expo-router';
import { Alert, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { IconName } from '../../components/Icon';
import { IconTile, ProBadge, SettingRow, Toggle } from '../../components/ui';
import { useSubscription } from '../../hooks/useSubscription';
import { canUseFeature, isFeatureAvailable } from '../../services/subscription/subscriptionService';
import { useAppStore } from '../../store/appStore';
import { shortVideoBlockedApps, WEBSITE_DOMAINS } from '../../services/protection/engine';
import { useRealAppFeedName } from './useRealAppFeedName';
import type { BlockingSwitch, SocialAppId } from '../../types/app';
import { enableAfterNativeBlock, ensureNativeAuthorization } from './nativeAppSetup';

type Props = {
  appId: SocialAppId;
  name: string;
  /** The feed this app's blocking is about, e.g. "Reels". */
  feature: string;
  locked: boolean;
  onLockedPress: () => void;
  /** Turning a switch off goes through the parent's confirmation sheet. */
  onRequestTurnOff: (key: BlockingSwitch) => void;
};

/** "Block the real app" and "Block the website": each works on its own, apart from what the in-app browser hides. Rows only: they sit inside the page's card. */
export function BlockingSwitches({ appId, name, feature, locked, onLockedPress, onRequestTurnOff }: Props) {
  const { t } = useTranslation();
  const setBlocking = useAppStore((state) => state.setBlocking);
  const setAppEnabled = useAppStore((state) => state.setAppEnabled);
  const nativeOn = useAppStore((state) => shortVideoBlockedApps({ [appId]: state.apps[appId] }).includes(appId));
  const websiteOn = useAppStore((state) => Boolean(state.apps[appId]?.blockWebsite));
  const [busy, setBusy] = useState<BlockingSwitch | null>(null);
  const domain = WEBSITE_DOMAINS[appId]?.[0] ?? '';
  const websiteSupported = Platform.OS === 'ios';
  const realFeed = useRealAppFeedName(appId);
  const isPro = useSubscription().isPro;
  const websiteLocked = !canUseFeature(isPro, 'blockWebsiteVersion');

  const turnOnNative = () => {
    setBusy('blockNativeApp');
    void enableAfterNativeBlock(appId, name, feature, (blocked) => {
      // Same switch as on the Protect tab, so both always show the same state.
      if (blocked) { setBlocking(appId, 'blockNativeApp', true); setAppEnabled(appId, true); }
      else Alert.alert(t('wellbeing.nativeTitle'), t('wellbeing.nativeUnavailable'));
    })
      .catch(() => Alert.alert(t('wellbeing.nativeTitle'), t('wellbeing.failed')))
      .finally(() => setBusy(null));
  };
  const turnOnWebsite = () => {
    if (websiteLocked) { router.push({ pathname: '/pro', params: { source: 'settings' } }); return; }
    setBusy('blockWebsite');
    void ensureNativeAuthorization().then((state) => {
      if (state === 'authorized') setBlocking(appId, 'blockWebsite', true);
      else if (state === 'unsupported') Alert.alert(t('browser.blockWebsite'), t('browser.websiteUnavailable'));
    }).catch(() => Alert.alert(t('wellbeing.nativeTitle'), t('wellbeing.failed'))).finally(() => setBusy(null));
  };

  const allRows: { key: BlockingSwitch; icon: IconName; title: string; hint?: string; value: boolean; disabled: boolean; onEnable: () => void }[] = [
    { key: 'blockNativeApp', icon: 'shieldCheck', title: t('browser.blockRealApp', { name }), hint: realFeed ? t('browser.blockRealAppHintFeeds', { feed: realFeed }) : undefined, value: nativeOn, disabled: false, onEnable: turnOnNative },
    { key: 'blockWebsite', icon: 'globe', title: t('browser.blockWebsite'), hint: websiteSupported ? t('browser.blockWebsiteHint', { domain }) : t('browser.websiteIosOnly'), value: websiteOn && !websiteLocked, disabled: !websiteSupported, onEnable: turnOnWebsite },
  ];
  // Website blocking is Pro: hidden in the free release, shown with a Pro badge once Pro exists.
  const rows = allRows.filter((row) => row.key !== 'blockWebsite' || isFeatureAvailable('blockWebsiteVersion'));

  return <>{rows.map((row, index) => <SettingRow key={row.key} last={index === rows.length - 1} icon={<IconTile name={row.icon} tone={row.value ? 'mint' : 'accent'} />} title={row.title} subtitle={row.hint}
    badge={row.key === 'blockWebsite' && websiteLocked ? <ProBadge /> : undefined}
    right={<Toggle label={row.title} value={row.value} disabled={row.disabled || busy !== null || (locked && row.value)}
      onDisabledPress={locked && row.value ? onLockedPress : undefined}
      onChange={(next) => { if (next) row.onEnable(); else onRequestTurnOff(row.key); }} />} />)}</>;
}
