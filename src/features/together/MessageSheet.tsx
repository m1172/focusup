import { useState } from 'react';
import { Alert } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { PostHogMaskView } from 'posthog-react-native';
import { useTranslation } from 'react-i18next';
import { SettingRow, Sheet } from '../../components/ui';
import { accountApi } from '../../services/backend/accountSession';
import { reloadTogether } from '../../services/together/sync';
import type { TogetherMessage } from '../../services/together/types';
import { alertError } from './alertError';

/** Copy, report or block, for a message someone else wrote. Alerts open over the sheet, which closes after them. */
export function MessageSheet({ message, onClose }: { message: TogetherMessage | null; onClose: () => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const name = message?.name ?? t('together.someone');
  const run = async (work: () => Promise<unknown>, after: () => void) => {
    if (busy) return;
    setBusy(true);
    try { await work(); after(); } catch (error) { alertError(t, error); } finally { setBusy(false); }
  };
  const block = () => { if (message?.memberId) void run(() => accountApi().blockTogetherMember(message.memberId!), () => { onClose(); void reloadTogether(); }); };
  const askBlock = (title: string) => Alert.alert(title, t('together.message.blockBody', { name }), [
    { text: t('together.message.notNow'), style: 'cancel', onPress: onClose },
    { text: t('together.message.block', { name }), style: 'destructive', onPress: block },
  ]);
  return <Sheet visible={Boolean(message)} onClose={onClose} title={t('together.message.title')}>
    <PostHogMaskView>
      <SettingRow title={t('together.message.copy')} chevron={false} onPress={() => { void Clipboard.setStringAsync(message?.body ?? ''); onClose(); }} />
      <SettingRow title={t('together.message.report')} subtitle={t('together.message.reportNote')} chevron={false} last={!message?.memberId}
        onPress={() => { if (message) void run(() => accountApi().reportTogetherMessage(message.id), () => { if (message.memberId) askBlock(t('together.message.reported')); else onClose(); }); }} />
      {message?.memberId ? <SettingRow title={t('together.message.block', { name })} chevron={false} last onPress={() => askBlock(t('together.message.blockTitle', { name }))} /> : null}
    </PostHogMaskView>
  </Sheet>;
}
