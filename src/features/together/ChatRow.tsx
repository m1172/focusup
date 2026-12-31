import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Typography';
import type { TogetherMessage } from '../../services/together/types';
import { useAppTheme } from '../../theme';
import { dayLabel } from '../support/thread';
import { lineText, type TogetherRow } from './rows';

function Centered({ children, chip = false }: { children: ReactNode; chip?: boolean }) {
  const c = useAppTheme();
  return <View style={{ alignItems: 'center', marginVertical: chip ? 10 : 6 }}>
    <Text style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10, overflow: 'hidden', backgroundColor: chip ? c.card2 : 'transparent', color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '600', textAlign: 'center' }}>{children}</Text>
  </View>;
}

export function ChatRow({ row, onRetry, onPress }: { row: TogetherRow; onRetry: (clientId: string) => void; onPress: (message: TogetherMessage) => void }) {
  const c = useAppTheme();
  const { t, i18n } = useTranslation();
  if (row.kind === 'day') {
    const label = dayLabel(row.day, new Date());
    return <Centered chip>{label === 'today' ? t('supportChat.today') : label === 'yesterday' ? t('supportChat.yesterday') : label}</Centered>;
  }
  if (row.kind === 'line') return <Centered>{lineText(row.message, t, i18n.language)}</Centered>;
  const { mine, isBreak, pending, message } = row;
  const failed = pending?.state === 'failed', end = row.groupEnd || failed, tail = end ? 6 : 16;
  // A break stands out for everyone: it is the moment friends write back.
  const bubble = isBreak ? { backgroundColor: c.amberSoft } : mine ? { backgroundImage: c.grad } : { backgroundColor: c.card, boxShadow: c.sh };
  const ink = isBreak ? c.amber : mine ? '#FFFFFF' : c.text;
  const pressable = !mine && message !== null;
  return <View style={{ alignItems: mine ? 'flex-end' : 'flex-start', gap: 4, marginBottom: end ? 12 : 3 }}>
    {row.name ? <Text numberOfLines={1} style={{ marginLeft: 12, color: c.text2, fontSize: 12, lineHeight: 16, fontWeight: '700' }}>{row.name}</Text> : null}
    <Pressable accessibilityRole={pressable ? 'button' : undefined} accessibilityHint={pressable ? t('together.message.hint') : undefined} disabled={!pressable} onPress={() => { if (message) onPress(message); }}
      style={({ pressed }) => ({ maxWidth: '82%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, opacity: pressed || pending?.state === 'sending' ? 0.7 : 1, ...(mine ? { borderBottomRightRadius: tail } : { borderBottomLeftRadius: tail }), ...bubble })}>
      {isBreak ? <Text style={{ color: ink, fontSize: 12, lineHeight: 17, fontWeight: '700' }}>{t('together.message.break')}</Text> : null}
      <Text style={{ color: ink, fontSize: 15, lineHeight: 21, fontWeight: '500' }}>{row.body}</Text>
    </Pressable>
    {failed ? <Pressable accessibilityRole="button" hitSlop={8} onPress={() => onRetry(pending.clientId)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Icon name="info" size={13} color={c.red} strokeWidth={2.4} />
      <Text style={{ color: c.red, fontSize: 12, fontWeight: '600' }}>{t('together.message.failed')}</Text>
    </Pressable>
      : end ? <Text style={{ color: c.text2, fontSize: 11, fontWeight: '500', marginHorizontal: 4 }}>{pending ? t('supportChat.sending') : row.time}</Text> : null}
  </View>;
}
