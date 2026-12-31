import { useFamilyStore } from '../../../store/familyStore';
import { usePersonalReason } from '../usePersonalReason';
import { ReasonCard } from '../ReasonCard';
import MyReasonScreen from '../../../app/my-reason';
import React, { createElement, type ReactNode } from 'react';
import ProtectStepScreen from '../../../app/onboarding/protect';
import { useOnboardingStore } from '../../../store/onboardingStore';
import { REASON_GOALS } from '../reason';
import { ReasonForm, useReasonDraft } from '../ReasonForm';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- No installed declarations for the server renderer.
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (node: ReactNode) => string };

let mockBusy = false;
let mockConnected: string[] = [];
jest.mock('../../protection/useAddApp', () => ({ useAddApp: () => ({ busy: mockBusy, isConnected: (id: string) => mockConnected.includes(id) }) }));
jest.mock('../../protection/useAppConnection', () => ({ FEED_NAME: {} }));
jest.mock('../../protection/useRealAppFeedName', () => ({ useRealAppFeedName: () => null }));
jest.mock('../../protection/nativeAppSetup', () => ({}));
jest.mock('../../../services/protection/nativeBridge', () => ({}));
jest.mock('../../../services/analytics/productAnalytics', () => ({}));
jest.mock('../../../services/notifications/reminderPreference', () => ({}));
jest.mock('expo-router', () => ({ router: {}, useFocusEffect: () => undefined }));
jest.mock('expo-haptics', () => ({}));
jest.mock('expo-notifications', () => ({}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string, values?: { apps?: string }) => [key, values?.apps].filter(Boolean).join(' ') }) }));
jest.mock('../../../theme', () => ({ useAppTheme: () => ({}) }));
jest.mock('../../../components/AppIcon', () => ({ AppIcon: () => null }));
jest.mock('../../../components/Icon', () => ({ Icon: () => null }));
function mockBox({ children }: { children?: ReactNode }) { return children; }
jest.mock('../../../components/Typography', () => ({ Text: mockBox }));
jest.mock('posthog-react-native', () => ({
  PostHogMaskView: ({ children }: { children?: ReactNode }) => jest.requireActual<typeof import('react')>('react').createElement('mask', null, children),
}));
jest.mock('react-native', () => ({
  View: mockBox, ScrollView: mockBox, Pressable: mockBox, KeyboardAvoidingView: mockBox, Platform: { OS: 'ios' },
  TextInput: ({ value }: { value: string }) => value,
}));
jest.mock('../../../components/ui', () => ({
  ActionButton: ({ title }: { title: string }) => title,
  TopBar: () => null, StatusDot: () => null, Note: 'div',
  Screen: ({ children, footer }: { children: ReactNode; footer: ReactNode }) => {
    const React = jest.requireActual<typeof import('react')>('react');
    return React.createElement(React.Fragment, null, children, footer);
  },
}));
jest.mock('../../onboarding/components', () => ({
  OnboardingHeader: () => null,
  StepTitle: ({ title }: { title: string }) => title,
  AnswerChips: ({ options }: { options: { label: string }[] }) => options.map(({ label }) => label),
}));

beforeEach(() => {
  jest.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot());
  mockBusy = false;
  useFamilyStore.setState({ role: 'none' });
  mockConnected = ['instagram', 'youtube'];
  useOnboardingStore.setState({ protectPending: true, reason: null });
});
afterEach(() => jest.restoreAllMocks());

const protect = () => renderToStaticMarkup(createElement(ProtectStepScreen));

it('names only protected apps when asking the question', () => {
  const page = protect();
  expect(page).toContain('onboarding.goalsTitle');
  expect(page).toContain('reason.protectedApps Instagram, YouTube');
  expect(page).not.toContain('TikTok');
  expect(page).toContain('onboarding.protect.later');
});

it('waits until the last picker and battery sheet are closed', () => {
  mockBusy = true;
  const page = protect();
  expect(page).toContain('onboarding.protect.doneTitle');
  expect(page).not.toContain('onboarding.goalsTitle');
});

it('does not ask again for an existing reason', () => {
  useOnboardingStore.getState().setReason({ kind: 'goal', key: 'sleep' });
  expect(protect()).toContain('onboarding.protect.doneTitle');
});

it('skips the question outside personal onboarding or without protection', () => {
  useFamilyStore.setState({ role: 'child' });
  expect(protect()).not.toContain('onboarding.goalsTitle');
  useFamilyStore.setState({ role: 'none' });
  useOnboardingStore.setState({ protectPending: false });
  expect(protect()).not.toContain('onboarding.goalsTitle');
  useOnboardingStore.setState({ protectPending: true });
  mockConnected = [];
  expect(protect()).not.toContain('onboarding.goalsTitle');
});

function expectMasked(page: string, ...words: string[]) {
  const outside = page.replace(/<mask>.*?<\/mask>/gs, '');
  for (const word of words) {
    expect(page).toContain(word);
    expect(outside).not.toContain(word);
  }
}

it('masks the entire form including answers and typed text', () => {
  function Form() {
    const { draft } = useReasonDraft({ kind: 'own', text: 'private words' });
    return createElement(ReasonForm, { draft });
  }
  expectMasked(renderToStaticMarkup(createElement(Form)), 'private words', ...REASON_GOALS.map((key) => `onboarding.goals.${key}`));
});

it('only offers deletion for a saved reason and masks its value', () => {
  const page = () => renderToStaticMarkup(createElement(MyReasonScreen));
  expect(page()).not.toContain('reason.delete');
  useOnboardingStore.getState().setReason({ kind: 'own', text: 'private words' });
  const saved = page();
  expect(saved).toContain('reason.delete');
  expectMasked(saved, 'private words');
});

it('labels only typed reasons as written, masking both kinds of card', () => {
  const own = renderToStaticMarkup(createElement(ReasonCard, { reason: { kind: 'own', text: 'private words' } }));
  expectMasked(own, 'reason.youWrote', 'private words');
  expect(own).not.toContain('reason.youChose');
  const goal = renderToStaticMarkup(createElement(ReasonCard, { reason: { kind: 'goal', key: 'sleep' } }));
  expectMasked(goal, 'reason.youChose', 'onboarding.goals.sleep');
  expect(goal).not.toContain('reason.youWrote');
});

it('hides an earlier personal reminder during pairing and supervision', () => {
  function Reminder() {
    const reason = usePersonalReason();
    return reason && createElement(ReasonCard, { reason });
  }
  useOnboardingStore.getState().setReason({ kind: 'own', text: 'private words' });
  expect(renderToStaticMarkup(createElement(Reminder))).toContain('private words');
  for (const role of ['pending', 'child'] as const) {
    useFamilyStore.setState({ role });
    expect(renderToStaticMarkup(createElement(Reminder))).toBe('');
  }
});
