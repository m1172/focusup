import { useFamilyStore } from '../../../store/familyStore';
import { reconcileProtection, resetProtectionController } from '../controller';
import type { FamilyPolicy } from '../../family/policy';

jest.mock('react-native', () => {
  const native = jest.requireActual('react-native');
  return Object.defineProperty(Object.create(native), 'Platform', { value: { ...native.Platform, OS: 'android', select: (options: Record<string, unknown>) => options.android ?? options.default } });
});
const mockApplyPlan = jest.fn(async (_plan: string) => undefined);
jest.mock('../nativeBridge', () => ({ protectionBridge: { getStatus: async () => ({ supported: true, authorized: true, selectedCount: 1, active: true }), applyPlan: (plan: string) => mockApplyPlan(plan) } }));
jest.mock('../../../store/subscriptionStore', () => ({ useSubscriptionStore: { getState: () => ({ isPro: false }) } }));
jest.mock('../../notifications/wellbeingNotifications', () => ({ scheduleWellbeingNotifications: jest.fn(async () => undefined) }));

const policy: FamilyPolicy = { schemaVersion: 1, protectedApps: ['youtube', 'tiktok'], browsers: { instagram: { enabled: true, followingFocus: true, hideSponsored: true } }, downtime: [] };
const lastPlan = () => JSON.parse(mockApplyPlan.mock.calls.at(-1)![0]) as { baseline: string[]; feedsOnly: string[] };

describe('Android plan on a supervised phone', () => {
  beforeEach(() => { resetProtectionController(); mockApplyPlan.mockClear(); });

  it('closes the whole app for every app the parent blocks, not only its short videos', async () => {
    useFamilyStore.getState().setSupervision({ parentName: '', childNickname: 'Ali', birthDate: '2012-05-10', policy, revision: 1 });
    await reconcileProtection();
    expect(lastPlan().baseline).toEqual(expect.arrayContaining(['instagram', 'youtube', 'tiktok']));
    expect(lastPlan().feedsOnly).toEqual([]);
  });
});
