import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { ActionButton, Note } from '../../components/ui';
import { NumberedSteps } from '../family/components';
import { useAppTheme } from '../../theme';
import { setAccessPromptHost, type PendingAccess } from './accessPrompt';

/** The steps and the privacy line, the same on every page that asks for access to block apps. */
export function AccessExplain({ steps, privacy }: { steps: string[]; privacy?: string }) {
  return <View style={{ alignSelf: 'stretch', gap: 14 }}>
    {steps.length ? <NumberedSteps steps={steps} /> : null}
    {privacy ? <Note tone="mint" icon="eyeOff" style={{ padding: 14 }} textStyle={{ fontSize: 13, lineHeight: 18 }}>{privacy}</Note> : null}
  </View>;
}

/**
 * One page before every system permission: what happens, the steps, what Vaqtim does not see, one button.
 * Mounted once in the root layout; `askAccess()` opens it from anywhere.
 */
export function AccessSheet() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const insets = useSafeAreaInsets();
  const [request, setRequest] = useState<PendingAccess | null>(null);
  const [visible, setVisible] = useState(false);
  // The answer is given only after the sheet has gone, so a system screen never opens over a closing sheet.
  const answer = useRef<{ accepted: boolean; resolve: (accepted: boolean) => void } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finish = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const pending = answer.current;
    answer.current = null;
    pending?.resolve(pending.accepted);
  };
  useEffect(() => {
    setAccessPromptHost((next) => {
      // A second request while one is open counts as "not now" for the first.
      finish();
      setRequest((current) => { current?.resolve(false); return next; });
      setVisible(true);
    });
    return () => { setAccessPromptHost(null); finish(); };
  }, []);

  const close = (accepted: boolean) => {
    if (!request || answer.current) return;
    answer.current = { accepted, resolve: request.resolve };
    setRequest(null);
    setVisible(false);
    // iOS reports when the sheet is gone; the timer covers Android and a missed report.
    timer.current = setTimeout(finish, Platform.OS === 'ios' ? 900 : 300);
  };
  // Keep the text while the sheet slides away.
  const [last, setLast] = useState<PendingAccess | null>(null);
  if (request && request !== last) setLast(request);
  const shown = request ?? last;
  // On iOS a page before a system request has one button and cannot be closed.
  const canDecline = !shown?.mustContinue;
  const decline = () => { if (canDecline) close(false); };

  return <Modal visible={visible} transparent animationType="slide" onRequestClose={decline} onDismiss={finish}>
    <Pressable accessible={canDecline} accessibilityLabel={t('subscription.notNow')} onPress={decline} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: c.isDark ? 'rgba(0,0,0,0.6)' : 'rgba(14,16,32,0.4)' }}>
      <Pressable onPress={(event) => event.stopPropagation()} style={{ gap: 14, backgroundColor: c.card, paddingTop: 12, paddingHorizontal: 20, paddingBottom: insets.bottom + 20, borderTopLeftRadius: 30, borderTopRightRadius: 30, boxShadow: c.sheetSh }}>
        <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: c.off, alignSelf: 'center' }} />
        <View style={{ gap: 6 }}>
          <Text accessibilityRole="header" style={{ color: c.text, fontSize: 20, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4 }}>{shown?.title ?? ''}</Text>
          {shown?.body ? <Text style={{ color: c.text2, fontSize: 15, lineHeight: 21, fontWeight: '500' }}>{shown.body}</Text> : null}
        </View>
        <AccessExplain steps={shown?.steps ?? []} privacy={shown?.privacy} />
        <View style={{ gap: 10, marginTop: 2 }}>
          <ActionButton title={shown?.action ?? ''} onPress={() => close(true)} />
          {canDecline ? <ActionButton ghost compact title={t('subscription.notNow')} onPress={decline} /> : null}
        </View>
      </Pressable>
    </Pressable>
  </Modal>;
}
