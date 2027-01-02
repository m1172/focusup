import { act, createElement, type ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import DailyLimitsScreen from '../../../app/daily-limits';
import i18n from '../../../i18n';
import { useWellbeingStore } from '../../../store/wellbeingStore';

type ButtonNode = { props: { accessibilityLabel?: string; onClick?: () => void; onPress?: () => void } };
// The renderer comes with jest-expo, without a CommonJS type export.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createRoot } = require('test-renderer') as { createRoot: () => {
  render: (element: ReactElement) => void; unmount: () => void;
  container: { queryAll: (predicate: (node: ButtonNode) => boolean) => ButtonNode[] };
} };

jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  default: { View: require('react-native').View },
  useReducedMotion: () => true,
}));
jest.mock('../dailyLimit', () => ({ minutesUsedToday: async () => 0 }));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: () => true },
  useSegments: () => [],
  useFocusEffect: () => undefined,
}));

it('lets a free user add, adjust, and remove another limit without disturbing a saved limit', async () => {
  await i18n.changeLanguage('en');
  const previous = useWellbeingStore.getState();
  useWellbeingStore.setState({ dailyLimits: { instagram: 45 }, postLimit: 9 });
  const root = createRoot();
  const metrics = { frame: { x: 0, y: 0, width: 360, height: 640 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } };
  const press = async (label: string) => {
    const button = root.container.queryAll(node => node.props.accessibilityLabel === label)[0];
    const click = button?.props.onClick ?? button?.props.onPress;
    expect(click).toEqual(expect.any(Function));
    await act(async () => { click?.(); });
  };
  try {
    await act(async () => root.render(createElement(SafeAreaProvider, { initialMetrics: metrics }, createElement(DailyLimitsScreen))));
    await press('TikTok');
    expect(useWellbeingStore.getState().dailyLimits).toEqual({ instagram: 45, tiktok: 30 });
    await press('Increase TikTok');
    expect(useWellbeingStore.getState().dailyLimits.tiktok).toBe(35);
    await press('TikTok');
    expect(useWellbeingStore.getState().dailyLimits).toEqual({ instagram: 45 });
    // Switching it back on brings the chosen time back.
    await press('TikTok');
    expect(useWellbeingStore.getState().dailyLimits).toEqual({ instagram: 45, tiktok: 35 });
    await press('Increase Post mode per day');
    expect(useWellbeingStore.getState().postLimit).toBe(10);
  } finally {
    await act(async () => root.unmount());
    useWellbeingStore.setState(previous);
  }
});
