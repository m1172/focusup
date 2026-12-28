import { blockingIssue, keepRunningStep, makerName } from '../blockingHealth';

const base = { android: true, wantedApps: ['instagram' as const], supported: true, authorized: true, background: { batteryRestricted: false, hasAutoStart: true, maker: 'xiaomi' } };

describe('blocking health on Android', () => {
  it('says nothing on iPhone, without blocked apps, or when everything is set', () => {
    expect(blockingIssue({ ...base, android: false, authorized: false })).toBeNull();
    expect(blockingIssue({ ...base, wantedApps: [], authorized: false })).toBeNull();
    expect(blockingIssue(base)).toBeNull();
  });
  it('reports Accessibility switched off first, then battery saving', () => {
    expect(blockingIssue({ ...base, authorized: false, background: { ...base.background, batteryRestricted: true } })).toEqual({ kind: 'accessibilityOff', apps: ['instagram'] });
    expect(blockingIssue({ ...base, background: { ...base.background, batteryRestricted: true } })).toEqual({ kind: 'battery', maker: 'xiaomi', hasAutoStart: true });
  });
  it('names the phone maker', () => {
    expect(makerName('samsung')).toBe('Samsung');
    expect(makerName('')).toBe('');
  });
  it('offers the keep-running step once, on Android, only when battery saving is a risk', () => {
    const restricted = { batteryRestricted: true, hasAutoStart: false, maker: 'samsung' };
    expect(keepRunningStep({ android: true, background: restricted, shown: false })).toEqual({ maker: 'samsung', hasAutoStart: false });
    expect(keepRunningStep({ android: true, background: restricted, shown: true })).toBeNull();
    expect(keepRunningStep({ android: false, background: restricted, shown: false })).toBeNull();
    expect(keepRunningStep({ android: true, background: base.background, shown: false })).toBeNull();
    expect(keepRunningStep({ android: true, background: null, shown: false })).toBeNull();
  });
});
