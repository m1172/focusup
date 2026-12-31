import { afterOnboarding, asksForNotifications } from '../afterOnboarding';

const base = { protectPending: true, togetherPending: false, paywallPending: true, checked: true, supported: true, alreadyProtected: false };

describe('what opens on Home after onboarding', () => {
  it('offers protection first, then the paywall', () => {
    expect(afterOnboarding(base)).toBe('protect');
    expect(afterOnboarding({ ...base, protectPending: false })).toBe('paywall');
    expect(afterOnboarding({ ...base, protectPending: false, paywallPending: false })).toBe('none');
  });

  it('offers solo or group after protection and before the paywall', () => {
    expect(afterOnboarding({ ...base, togetherPending: true })).toBe('protect');
    expect(afterOnboarding({ ...base, protectPending: false, togetherPending: true })).toBe('together');
    expect(afterOnboarding({ ...base, protectPending: false, togetherPending: true, paywallPending: false })).toBe('together');
  });

  it('waits until the phone says whether it can block apps', () => {
    expect(afterOnboarding({ ...base, checked: false, supported: false })).toBe('check');
  });

  it('skips the step where the phone cannot block apps or an app is already protected', () => {
    expect(afterOnboarding({ ...base, supported: false })).toBe('skipProtect');
    expect(afterOnboarding({ ...base, alreadyProtected: true })).toBe('skipProtect');
  });
});

describe('the notifications page', () => {
  const canAsk = { onboarding: true, granted: false, canAskAgain: true };

  it('follows protection during onboarding while the system can still ask', () => {
    expect(asksForNotifications(canAsk)).toBe(true);
  });

  it('stays away when there is nothing to ask', () => {
    expect(asksForNotifications({ ...canAsk, granted: true })).toBe(false);
    expect(asksForNotifications({ ...canAsk, canAskAgain: false })).toBe(false);
  });

  it('stays away when the step was opened later, from a group', () => {
    expect(asksForNotifications({ ...canAsk, onboarding: false })).toBe(false);
  });
});
