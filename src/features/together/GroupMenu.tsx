import { useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { PostHogMaskView } from 'posthog-react-native';
import { useTranslation } from 'react-i18next';
import { ActionButton, SettingRow, Sheet, Toggle } from '../../components/ui';
import { accountApi } from '../../services/backend/accountSession';
import { refreshTogether, reloadTogether } from '../../services/together/sync';
import { useTogetherStore } from '../../store/togetherStore';
import { alertError } from './alertError';
import { confirmLeave } from './confirmLeave';

/** Everything about the group that is not the chat. Leaving is always here. */
export function GroupMenu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { group, me, people, blocks } = useTogetherStore();
  const [page, setPage] = useState<'menu' | 'blocked' | 'remove'>('menu');
  const close = () => { onClose(); setPage('menu'); };
  const go = (path: '/together/rules' | '/support') => { close(); router.push(path); };
  const mute = (muted: boolean) => {
    const show = (value: boolean) => useTogetherStore.setState((state) => ({ me: state.me && { ...state.me, muted: value } }));
    show(muted);
    void accountApi().muteTogether(muted).catch((error) => { show(!muted); alertError(t, error); });
  };
  const unblock = (id: string) => { void accountApi().unblockTogether(id).then(reloadTogether).catch((error) => alertError(t, error)); };
  const remove = (memberId: string, name: string) => Alert.alert(t('together.menu.removeTitle', { name }), t('together.menu.removeBody'), [
    { text: t('together.message.notNow'), style: 'cancel' },
    { text: t('together.menu.removeAction'), style: 'destructive', onPress: () => { void accountApi().removeTogetherMember(memberId).then(() => refreshTogether()).catch((error) => alertError(t, error)); } },
  ]);
  const others = people.filter((person) => person.memberId !== me?.memberId);
  const title = page === 'blocked' ? t('together.menu.blocked') : page === 'remove' ? t('together.menu.remove') : t('together.menu.title');

  return <Sheet visible={visible} onClose={close} title={title}>
    {page === 'menu' ? <>
      <SettingRow title={t('together.menu.mute')} subtitle={t('together.menu.muteNote')} right={<Toggle label={t('together.menu.mute')} value={Boolean(me?.muted)} onChange={mute} />} />
      <SettingRow title={t('together.menu.blocked')} value={blocks.length ? String(blocks.length) : undefined} onPress={() => setPage('blocked')} />
      {group && group.creatorMemberId === me?.memberId && others.length ? <SettingRow title={t('together.menu.remove')} onPress={() => setPage('remove')} /> : null}
      <SettingRow title={t('together.rules.title')} onPress={() => go('/together/rules')} />
      <SettingRow title={t('together.contact')} last onPress={() => go('/support')} />
      <ActionButton compact secondary title={t('together.leave.action')} onPress={() => confirmLeave(t, () => { close(); router.replace('/(tabs)'); })} />
    </> : <>
      <PostHogMaskView><ScrollView style={{ maxHeight: 320 }}>
        {page === 'blocked'
          ? blocks.length ? blocks.map((item, index) => <SettingRow key={item.id} title={item.name} last={index === blocks.length - 1} right={<ActionButton compact ghost title={t('together.menu.unblock')} onPress={() => unblock(item.id)} />} />)
            : <SettingRow title={t('together.menu.nobodyBlocked')} last />
          : others.map((person, index) => <SettingRow key={person.memberId} title={person.name} last={index === others.length - 1} onPress={() => remove(person.memberId, person.name)} />)}
      </ScrollView></PostHogMaskView>
      <ActionButton compact secondary title={t('back')} onPress={() => setPage('menu')} />
    </>}
  </Sheet>;
}
