import { useEffect, useMemo, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { PostHogMaskView } from 'posthog-react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import { ScreenStatusBar } from '../../components/ScreenStatusBar';
import { Text } from '../../components/Typography';
import { ActionButton, BackgroundGlow, CircleButton, EmptyState, Heading, Screen, TAB_BAR_HEIGHT, tabBarBottom } from '../../components/ui';
import { ChatRow } from '../../features/together/ChatRow';
import { GroupMenu } from '../../features/together/GroupMenu';
import { MessageSheet } from '../../features/together/MessageSheet';
import { PeopleRow } from '../../features/together/PeopleRow';
import { Results } from '../../features/together/Results';
import { cardFor, roomUnderInput } from '../../features/together/rows';
import { StatusCard } from '../../features/together/StatusCard';
import { useShowsTogetherTab } from '../../features/together/togetherTab';
import { useTogetherChat } from '../../features/together/useTogetherChat';
import { togetherNow } from '../../services/together/sync';
import type { TogetherGroup, TogetherMessage } from '../../services/together/types';
import { useTogetherStore } from '../../store/togetherStore';
import { useAppTheme } from '../../theme';

/** The day, the people and the chat on one screen. Without a group: how to get one. */
export default function TogetherScreen() {
  return useShowsTogetherTab() ? <Together /> : <Redirect href="/(tabs)" />;
}

function Together() {
  const group = useTogetherStore((state) => state.group);
  const chat = useTogetherChat();
  return group ? <GroupScreen group={group} chat={chat} /> : <NoGroup />;
}

function NoGroup() {
  const { t } = useTranslation();
  return <Screen contentStyle={{ gap: 18 }}>
    <Heading size="large" title={t('together.title')} />
    <EmptyState icon="users" title={t('together.empty.title')} message={t('together.empty.body')} />
    <View style={{ gap: 8 }}>
      <ActionButton title={t('together.empty.create')} arrow onPress={() => router.push('/together/create')} />
      <ActionButton ghost title={t('together.empty.join')} onPress={() => router.push('/together/join')} />
    </View>
  </Screen>;
}

function GroupScreen({ group, chat }: { group: TogetherGroup; chat: ReturnType<typeof useTogetherChat> }) {
  const c = useAppTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const people = useTogetherStore((state) => state.people);
  const onBreak = useTogetherStore((state) => Boolean(state.localBreak));
  const [now, setNow] = useState(togetherNow);
  useEffect(() => { const timer = setInterval(() => setNow(togetherNow()), 15_000); return () => clearInterval(timer); }, []);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (event) => setKeyboardHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const tabBar = tabBarBottom(insets.bottom) + TAB_BAR_HEIGHT + 10;
  // A floating or physical keyboard takes no room, so nothing has to give way to it.
  const typing = keyboardHeight > tabBar;
  // Both sheets close the keyboard first: after an alert it would come back and cover the sheet.
  const [menu, setMenu] = useState(false);
  const [pressed, setPressed] = useState<TogetherMessage | null>(null);
  const [text, setText] = useState('');
  // The list is inverted so it opens at the newest message and grows upward.
  const rows = useMemo(() => [...chat.rows].reverse(), [chat.rows]);
  const card = cardFor(group, now);
  const canSend = text.trim().length > 0;
  const submit = () => {
    if (!canSend) return;
    const body = text;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    setText('');
    // A refused text comes back, unless something new was typed meanwhile.
    void chat.send(body).then((result) => { if (result === 'refused') setText((current) => current || body); });
  };

  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <ScreenStatusBar />
    <BackgroundGlow height={260} />
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      {/* Names and messages belong to other people: the whole screen stays out of session replay. */}
      <PostHogMaskView style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: insets.top + 6, paddingBottom: 10, paddingHorizontal: 20 }}>
          <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.45 }}>{group.name}</Text>
          <CircleButton icon="sliders" label={t('together.menu.title')} onPress={() => { Keyboard.dismiss(); setMenu(true); }} />
        </View>
        {/* While typing, the chat needs the room. */}
        {typing || card === 'none' ? null : <View style={{ gap: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: c.line }}>
          {card === 'finished' ? <Results group={group} people={people} /> : <>
            <StatusCard group={group} phase={card} people={people.length} now={now} onBreak={onBreak} />
            <PeopleRow people={people} now={now} />
          </>}
        </View>}
        <FlatList
          inverted
          style={{ flex: 1 }}
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={({ item }) => <ChatRow row={item} onRetry={chat.retry} onPress={(message) => { Keyboard.dismiss(); setPressed(message); }} />}
          onEndReached={() => { void chat.loadOlder(); }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, flexGrow: 1, justifyContent: 'flex-end' }}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
        {chat.problem ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 8, padding: 12, borderRadius: 16, backgroundColor: c.redSoft }}>
          <Icon name="info" size={16} color={c.red} strokeWidth={2.3} />
          <Text accessibilityLiveRegion="polite" style={{ flex: 1, color: c.red, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{t(chat.problem === 'refused' ? 'together.errors.textRefused' : 'together.offline')}</Text>
        </View> : null}
        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: roomUnderInput(keyboardHeight, tabBar) }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingLeft: 14, padding: 4, borderRadius: 22, backgroundColor: c.card, boxShadow: c.sh }}>
            <TextInput value={text} onChangeText={setText} multiline maxLength={500} placeholder={t('together.message.placeholder')} placeholderTextColor={c.text3} accessibilityLabel={t('together.message.placeholder')}
              style={{ flex: 1, minHeight: 40, maxHeight: 128, paddingTop: 10, paddingBottom: 10, color: c.text, fontSize: 15, lineHeight: 21, fontFamily: 'Manrope-500' }} />
            <Pressable accessibilityRole="button" accessibilityLabel={t('supportChat.send')} accessibilityState={{ disabled: !canSend }} disabled={!canSend} onPress={submit}
              style={({ pressed: down }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', ...(canSend ? { backgroundImage: c.grad, boxShadow: c.sw } : { backgroundColor: c.off }), transform: [{ scale: down ? 0.92 : 1 }] })}>
              <Icon name="arrowUp" size={20} color="#FFFFFF" strokeWidth={2.6} />
            </Pressable>
          </View>
        </View>
      </PostHogMaskView>
    </KeyboardAvoidingView>
    <MessageSheet message={pressed} onClose={() => setPressed(null)} />
    <GroupMenu visible={menu} onClose={() => setMenu(false)} />
  </View>;
}
