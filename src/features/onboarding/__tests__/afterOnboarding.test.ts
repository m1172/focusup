import { afterOnboarding, suggestedApp } from '../afterOnboarding';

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

describe('the app chosen in advance', () => {
  it('is the one measured as used most', () => {
    expect(suggestedApp({ instagram: 20, youtube: 75, tiktok: 40 })).toBe('youtube');
  });

  it('is Instagram without measured time', () => {
    expect(suggestedApp(null)).toBe('instagram');
    expect(suggestedApp({})).toBe('instagram');
    expect(suggestedApp({ instagram: 0, youtube: 0, tiktok: 0 })).toBe('instagram');
  });
});
