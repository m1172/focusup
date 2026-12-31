import { createElement, type ReactElement } from 'react';
import type { WebViewProps } from 'react-native-webview';
import { CleanSocialWebView } from '../CleanSocialWebView';
import type { SocialWebViewConfig } from '../../../types/social';

const { renderToStaticMarkup } = jest.requireActual<{ renderToStaticMarkup: (element: ReactElement) => string }>('react-dom/server');
const mockProps: WebViewProps[] = [];
jest.mock('react-native-webview', () => ({ __esModule: true, default: (props: WebViewProps) => { mockProps.push(props); return null; } }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: unknown }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('posthog-react-native', () => ({ PostHogMaskView: ({ children }: { children: unknown }) => children }));
jest.mock('react-i18next', () => ({ ...jest.requireActual('react-i18next'), useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('../../../services/analytics/productAnalytics', () => ({ captureProductEvent: jest.fn() }));
jest.mock('../../../services/subscription/revenueCat', () => ({}));
jest.mock('expo-notifications', () => ({}));
jest.mock('../../../services/performance/tapTiming', () => ({ msSinceLastTap: () => 0, perfLogsEnabled: false }));
jest.mock('../WebViewLoadingState', () => ({ WebViewLoadingState: () => null }));
jest.mock('../WebViewErrorState', () => ({ WebViewErrorState: () => null }));

/**
 * On iOS `sharedCookiesEnabled` keeps a second copy of every cookie and writes that copy over the browser's own
 * cookies whenever a page opens. The copy reaches the disk later than the browser's cookies, so after the app was
 * closed it could bring back an old sign-in and sign the user out of Instagram, YouTube or TikTok.
 */
describe.each(['instagram', 'youtube', 'tiktok'] as const)('the %s browser keeps its sign-in', (platform) => {
  it('uses the one saved cookie store and no second copy', () => {
    mockProps.length = 0;
    renderToStaticMarkup(createElement(CleanSocialWebView, { platform, blockerConfig: {} as SocialWebViewConfig, enabled: true }));
    expect(mockProps).toHaveLength(1);
    const props = mockProps[0]!;
    expect(props.sharedCookiesEnabled ?? false).toBe(false);
    // Either of these would keep cookies in memory only.
    expect(props.incognito ?? false).toBe(false);
    expect(props.cacheEnabled ?? true).toBe(true);
  });
});
