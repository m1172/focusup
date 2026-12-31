import React, { createElement, type ReactNode } from 'react';
import type { TogetherGroup, TogetherMessage } from '../../services/together/types';
import { useAccountStore } from '../../store/accountStore';
import { useFamilyStore } from '../../store/familyStore';
import { useTogetherStore } from '../../store/togetherStore';
import { BottomNavigation } from '../BottomNavigation';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- Optional server renderer has no installed declarations.
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (node: ReactNode) => string };

let mockTogetherEnabled = true;
jest.mock('../../config/release', () => ({ FAMILY_ENABLED: false, get TOGETHER_ENABLED() { return mockTogetherEnabled; } }));
jest.mock('react-native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- Jest mock factories cannot capture module imports.
  const React = require('react') as typeof import('react');
  const box = ({ children, accessibilityLabel }: { children?: import('react').ReactNode; accessibilityLabel?: string }) => React.createElement('div', { 'aria-label': accessibilityLabel }, children);
  return { View: box, Pressable: box, Platform: { OS: 'ios' } };
});
jest.mock('expo-router', () => ({ router: {}, usePathname: () => '/' }));
jest.mock('expo-haptics', () => ({}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string, values?: { count?: string }) => [key, values?.count].filter(Boolean).join(' ') }) }));
jest.mock('../../theme', () => ({ useAppTheme: () => ({}) }));
jest.mock('../Icon', () => ({ Icon: () => null }));
jest.mock('../Typography', () => ({ Text: ({ children }: { children?: ReactNode }) => children }));
jest.mock('../../services/backend/accountSession', () => ({ isBackendConfigured: () => true }));
jest.mock('../../store/accountStore', () => ({ useAccountStore: jest.requireActual<typeof import('zustand')>('zustand').create(() => ({ user: null })) }));
jest.mock('../../store/familyStore', () => ({ useFamilyStore: jest.requireActual<typeof import('zustand')>('zustand').create(() => ({ role: 'none' })) }));

const group: TogetherGroup = { id: 'g', name: 'No Reels', code: null, state: 'active', startsAt: '2027-01-11T04:00:00Z', endsAt: '2027-01-25T04:00:00Z', minPeople: 2, moves: 0, creatorMemberId: 'me' };
const message = (id: number): TogetherMessage => ({ id, clientId: null, memberId: 'b', name: 'Bek', kind: 'text', body: 'x', startsAt: null, createdAt: '' });
/** The names a screen reader says, in order. */
const tabs = () => [...renderToStaticMarkup(createElement(BottomNavigation)).matchAll(/aria-label="([^"]*)"/g)].map((match) => match[1]);
const signIn = (user: { id: string } | null) => useAccountStore.setState({ user } as never);

beforeEach(() => {
  // A server render reads a store's first state; these tests need the current one.
  jest.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot());
  mockTogetherEnabled = true;
  signIn({ id: 'u' });
  useFamilyStore.setState({ role: 'none' });
  useTogetherStore.setState(useTogetherStore.getInitialState(), true);
});
afterEach(() => jest.restoreAllMocks());

it('has a tab for friends, also for someone without a group', () => {
  expect(tabs()).toEqual(['home', 'ui.protectTab', 'together.tab', 'stats', 'settings']);
});

it.each<[string, () => void]>([
  ['groups are switched off', () => { mockTogetherEnabled = false; }],
  ['nobody is signed in', () => signIn(null)],
  ['a parent supervises the phone', () => useFamilyStore.setState({ role: 'child' })],
])('has no tab for friends while %s', (_label, change) => {
  change();
  expect(tabs()).toEqual(['home', 'ui.protectTab', 'stats', 'settings']);
});

it('counts the messages nobody has read yet on the tab', () => {
  useTogetherStore.setState({ group, me: { memberId: 'me', muted: false }, messages: [1, 2, 3].map(message), seenId: 1 });
  expect(tabs()[2]).toBe('together.tab, together.unread 2');
  useTogetherStore.setState({ seenId: 3 });
  expect(tabs()[2]).toBe('together.tab');
});
