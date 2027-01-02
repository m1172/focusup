import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { Sheet } from '../../components/ui';
import { useAppTheme } from '../../theme';
import { useInstagramAccountsStore } from '../../store/instagramAccountsStore';
import { useFamilyStore } from '../../store/familyStore';
import {
  canSwitchInstagramAccounts, instagramAccountsLocked, isPendingInstagramAccount, MAX_INSTAGRAM_ACCOUNTS,
  refreshInstagramAccount, removeInstagramAccount,
} from '../../services/social-browser/instagramAccounts';

export function InstagramAccountsSheet({ onClose, onChange, onManage }: {
  onClose: () => void; onChange: (id?: string, retryId?: string) => Promise<boolean>; onManage: () => void;
}) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const allSlots = useInstagramAccountsStore((state) => state.slots);
  const activeId = useInstagramAccountsStore((state) => state.activeId);
  // OwnMinute Family: with one account allowed, only the account in use shows and nothing can be added.
  const oneOnly = useFamilyStore(() => instagramAccountsLocked());
  const available = canSwitchInstagramAccounts();
  const slots = allSlots.filter(slot => !isPendingInstagramAccount(slot) && (!oneOnly || slot.id === activeId));
  const recent = [...slots].sort((a, b) => Number(b.id === activeId) - Number(a.id === activeId) || b.savedAt - a.savedAt);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<string | null>('refresh');
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
  const { height } = useWindowDimensions();
  const removable = !oneOnly && slots.some(slot => slot.id !== activeId);

  useEffect(() => {
    void refreshInstagramAccount().catch(() => setFailed(true)).finally(() => setBusy(null));
  }, []);

  const run = async (key: string, operation: () => Promise<boolean>, reconnect?: string) => {
    if (running.current || instagramAccountsLocked()) return;
    running.current = true;
    setBusy(key);
    setFailed(false);
    try {
      if (await operation()) return;
      if (!reconnect || instagramAccountsLocked()) { setFailed(true); return; }
      Alert.alert(t('browser.signInAgain', { name: reconnect }), t('browser.signInAgainBody'), [
        { text: t('cancel'), style: 'cancel' },
        { text: t('cloudAuth.signIn'), onPress: () => void run(key, () => onChange(undefined, key)) },
      ]);
    } catch { setFailed(true); }
    finally { running.current = false; setBusy(null); }
  };

  const remove = (id: string, name: string) => Alert.alert(t('browser.removeAccount', { name }), t('browser.removeAccountBody'), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('browser.remove'), style: 'destructive', onPress: () => void run(id, async () => {
      const removed = await removeInstagramAccount(id);
      if (removed) setEditing(false);
      return removed;
    }) },
  ]);

  if (!available && !oneOnly) return <Sheet visible onClose={onClose} title={t('browser.switchAccount')}
    message={t(Platform.OS === 'android' ? 'billing.secureCookiesUnavailable' : 'browser.accountsUnavailable')}>
    <Pressable accessibilityRole="button" onPress={() => { onClose(); onManage(); }} style={[styles.add, { backgroundColor: c.soft }]}>
      <Text style={{ color: c.ink, fontSize: 15, fontWeight: '600' }}>{t('browser.manageAccount')}</Text>
    </Pressable>
  </Sheet>;

  const addLabel = allSlots.some(isPendingInstagramAccount) ? t('browser.continueLogin')
    : slots.length ? t('browser.addAccount') : t('cloudAuth.signIn');
  return <Sheet visible onClose={() => { if (!running.current) onClose(); }} title={t('browser.switchAccount')}>
    {recent.length ? <ScrollView style={{ maxHeight: Math.max(70, Math.min(height * 0.5, height - 280)), borderRadius: 16, backgroundColor: c.card2 }}>
      {recent.map((slot, index) => {
        const active = slot.id === activeId;
        const name = slot.username ? `@${slot.username}` : t('browser.unnamedAccount', { number: slots.indexOf(slot) + 1 });
        return <Pressable key={slot.id} accessibilityRole="button"
          accessibilityLabel={editing && !active ? t('browser.removeAccount', { name }) : name}
          accessibilityState={{ selected: active, busy: busy === slot.id }}
          disabled={!!busy || (editing && active)}
          onPress={() => {
            if (active) onClose();
            else if (editing) remove(slot.id, name);
            else void run(slot.id, () => onChange(slot.id), name);
          }}
          style={({ pressed }) => [styles.row, { borderTopWidth: index ? StyleSheet.hairlineWidth : 0, borderTopColor: c.border, backgroundColor: active || pressed ? c.soft : 'transparent' }]}>
          <View style={[styles.avatar, { backgroundColor: c.card }]}>
            <Text style={{ color: c.ink, fontWeight: '700', fontSize: 17 }}>{slot.username[0]?.toUpperCase() ?? slots.indexOf(slot) + 1}</Text>
            {slot.avatar ? <Image source={{ uri: slot.avatar }} style={[StyleSheet.absoluteFill, styles.avatar]} accessibilityIgnoresInvertColors /> : null}
          </View>
          <Text numberOfLines={1} style={{ flex: 1, color: active ? c.ink : c.text, fontSize: 15, fontWeight: '600' }}>{name}</Text>
          {busy === slot.id ? <ActivityIndicator color={c.ink} />
            : active ? <Ionicons name="checkmark-circle" size={23} color={c.accent} />
            : editing ? <Ionicons name="remove-circle" size={23} color={c.red} /> : null}
        </Pressable>;
      })}
    </ScrollView> : null}
    {!oneOnly && !editing && slots.length < MAX_INSTAGRAM_ACCOUNTS ? <Pressable accessibilityRole="button" accessibilityLabel={addLabel} disabled={!!busy}
      onPress={() => void run('add', () => onChange())} style={({ pressed }) => [styles.add, { backgroundColor: c.soft, opacity: pressed ? 0.65 : 1 }]}>
      {busy === 'add' ? <ActivityIndicator color={c.ink} /> : <Ionicons name="add" size={21} color={c.ink} />}
      <Text style={{ flexShrink: 1, color: c.ink, fontSize: 15, fontWeight: '700' }}>{addLabel}</Text>
    </Pressable> : null}
    <View style={styles.footer}>
      <Text accessibilityLiveRegion="polite" style={{ flex: 1, color: failed ? c.red : c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>
        {oneOnly ? t('browser.accountsLocked') : failed ? t('browser.switchFailed') : t('browser.accountsNote', { max: MAX_INSTAGRAM_ACCOUNTS })}
      </Text>
      {removable ? <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => setEditing(!editing)} style={styles.edit}>
        <Text style={{ color: c.ink, fontSize: 15, fontWeight: '600' }}>{t(editing ? 'browser.doneEditing' : 'browser.editAccounts')}</Text>
      </Pressable> : null}
    </View>
  </Sheet>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 14, paddingVertical: 8 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  add: { flexDirection: 'row', gap: 7, minHeight: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  footer: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 4 },
  edit: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
});
