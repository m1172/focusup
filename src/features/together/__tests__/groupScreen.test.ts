import React, { createElement, type ReactNode } from 'react';
import TogetherScreen from '../../../app/together/index';
import type { TogetherGroup } from '../../../services/together/types';
import { useTogetherStore } from '../../../store/togetherStore';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- Optional server renderer has no installed declarations.
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (node: ReactNode) => string };

jest.mock('react-native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Jest mock factories cannot capture module imports.
  const React = require('react') as typeof import('react');
  const box = ({ children }: { children?: import('react').ReactNode }) => React.createElement('div', null, children);
  return {
    View: box, Pressable: box, ScrollView: box, KeyboardAvoidingView: box, ActivityIndicator: () => null, TextInput: ({ value }: { value: string }) => React.createElement('div', null, value),
    FlatList: ({ data, renderItem }: { data: { key: string }[]; renderItem: (row: { item: unknown }) => import('react').ReactNode }) => React.createElement('div', null, data.map((item) => React.createElement('div', { key: item.key }, renderItem({ item })))),
    Alert: { alert: jest.fn() }, Share: {}, Keyboard: { addListener: () => ({ remove: () => undefined }) }, AppState: { currentState: 'active', addEventListener: () => ({ remove: () => undefined }) }, Platform: { OS: 'ios' },
  };
});
jest.mock('posthog-react-native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- As above.
  const React = require('react') as typeof import('react');
  return { PostHogMaskView: ({ children }: { children?: import('react').ReactNode }) => React.createElement('mask', null, children) };
});
jest.mock('expo-router', () => ({ router: {}, useFocusEffect: () => undefined }));
jest.mock('expo-haptics', () => ({}));
jest.mock('expo-crypto', () => ({}));
jest.mock('expo-clipboard', () => ({}));
jest.mock('expo-notifications', () => ({}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string, values?: { name?: string }) => values?.name ? `${key} ${values.name}` : key, i18n: { language: 'en' } }) }));
jest.mock('../../../theme', () => ({ useAppTheme: () => ({}) }));
jest.mock('../../../components/Typography', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- As above.
  const React = require('react') as typeof import('react');
  return { Text: ({ children }: { children?: import('react').ReactNode }) => React.createElement('span', null, children) };
});
jest.mock('../../../components/Icon', () => ({ Icon: () => null }));
jest.mock('../../../components/ScreenStatusBar', () => ({ ScreenStatusBar: () => null }));
jest.mock('../../../components/ui', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- As above.
  const React = require('react') as typeof import('react');
  const box = ({ title, children }: { title?: string; children?: import('react').ReactNode }) => React.createElement('div', null, title, children);
  return { ActionButton: box, BackButton: box, BackgroundGlow: () => null, Card: box, CircleButton: () => null, Note: box, Screen: box, Sheet: () => null, SettingRow: box, Toggle: () => null, TopBar: box, EmptyState: box };
});
jest.mock('../../support/push', () => ({ syncSupportPush: jest.fn() }));
jest.mock('../../../services/backend/accountSession', () => ({ accountApi: () => ({}) }));
jest.mock('../../../services/notifications/notificationService', () => ({}));
jest.mock('../../../services/notifications/supportPush', () => ({}));
jest.mock('../../../services/together/sync', () => ({ togetherNow: () => Date.parse('2027-01-12T05:00:00Z') }));

// A server render reads a store's first state; these tests need the current one.
beforeEach(() => { jest.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot()); });
afterEach(() => jest.restoreAllMocks());

const group = (state: TogetherGroup['state']): TogetherGroup => ({ id: 'g', name: 'Secret club', code: state === 'gathering' ? 'ABCDEFGH' : null, state, startsAt: state === 'gathering' ? '2027-01-13T04:00:00Z' : '2027-01-11T04:00:00Z', endsAt: null, minPeople: 2, moves: 0, creatorMemberId: 'me' });
const open = (state: TogetherGroup['state']) => {
  useTogetherStore.setState({
    group: group(state), me: { memberId: 'me', muted: false },
    people: [{ memberId: 'me', name: 'Alisher', status: 'in', breakEndsAt: null, breaks: 0 }, { memberId: 'b', name: 'Bekzod', status: 'in', breakEndsAt: null, breaks: 1 }],
    messages: [
      { id: 1, clientId: null, memberId: 'b', name: 'Bekzod', kind: 'joined', body: null, startsAt: null, createdAt: '2027-01-12T04:00:00Z' },
      { id: 2, clientId: null, memberId: 'b', name: 'Bekzod', kind: 'text', body: 'private words', startsAt: null, createdAt: '2027-01-12T04:00:00Z' },
    ],
  });
  return renderToStaticMarkup(createElement(TogetherScreen));
};

it.each(['gathering', 'active', 'finished', 'closed'] as const)('keeps a %s group out of session replay', (state) => {
  const page = open(state);
  const outside = page.replace(/<mask>.*?<\/mask>/gs, '');
  for (const secret of ['Secret club', 'Bekzod', 'private words']) {
    expect([secret, page.includes(secret)]).toEqual([secret, true]);
    expect([secret, outside.includes(secret)]).toEqual([secret, false]);
  }
  expect(outside).not.toContain('ABCD');
});

it('offers a group or a code to someone without one', () => {
  useTogetherStore.setState(useTogetherStore.getInitialState(), true);
  const page = renderToStaticMarkup(createElement(TogetherScreen));
  expect(page).toContain('together.empty.create');
  expect(page).toContain('together.empty.join');
});
