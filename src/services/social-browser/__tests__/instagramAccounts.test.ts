import * as SecureStore from 'expo-secure-store';
import { protectionBridge } from '../../protection/nativeBridge';
import { useInstagramAccountsStore } from '../../../store/instagramAccountsStore';
import { useFamilyStore } from '../../../store/familyStore';
import { addInstagramAccount, clearInstagramAccounts, instagramAccountDetected, MAX_INSTAGRAM_ACCOUNTS, refreshInstagramAccount, removeInstagramAccount, switchInstagramAccount } from '../instagramAccounts';

const mockSecure = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn(async (key: string, value: string) => { if (value.length > 2048) throw new Error('too large'); mockSecure.set(key, value); }),
  getItemAsync: jest.fn(async (key: string) => mockSecure.get(key) ?? null),
  deleteItemAsync: jest.fn(async (key: string) => { mockSecure.delete(key); }),
}));

/** The browser's Instagram cookies, as the native module would hold them. */
let mockCookies = '[]';
jest.mock('../../protection/nativeBridge', () => ({
  protectionBridge: {
    canSwitchAccounts: () => true,
    getSiteCookies: jest.fn(async () => mockCookies),
    setSiteCookies: jest.fn(async (_domain: string, json: string) => { mockCookies = json; return true; }),
    clearSiteData: jest.fn(async () => { mockCookies = '[]'; return true; }),
  },
}));

const session = (user: string) => JSON.stringify([
  { name: 'ds_user_id', value: String([...user].reduce((sum, ch) => sum * 31 + ch.charCodeAt(0), 0)), domain: '.instagram.com' },
  { name: 'sessionid', value: `${user}-session-${'x'.repeat(3000)}`, domain: '.instagram.com', path: '/', mockSecure: true, httpOnly: true },
  { name: 'csrftoken', value: `${user}-csrf`, domain: '.instagram.com', path: '/', mockSecure: true, httpOnly: false },
]);
const state = () => useInstagramAccountsStore.getState();
const usernames = () => state().slots.map((slot) => slot.username);
const active = () => state().slots.find((slot) => slot.id === state().activeId);

describe('Instagram account switcher', () => {
  beforeEach(() => { mockSecure.clear(); mockCookies = '[]'; useInstagramAccountsStore.setState({ slots: [], activeId: null }); });

  it('adds the signed-in account and saves its sign-in in keychain-sized pieces', async () => {
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    expect(usernames()).toEqual(['alice']);
    expect(active()?.username).toBe('alice');
    expect(Number(mockSecure.get(`vaqtim.instagram.${state().activeId}.n`))).toBeGreaterThan(1);
    expect([...mockSecure.values()].every((value) => value.length <= 2048)).toBe(true);
  });

  it('adds a second account, then switches back with the first account’s own sign-in', async () => {
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    const alice = state().activeId!;

    expect(await addInstagramAccount()).toBe(true);
    expect(mockCookies).toBe('[]');
    expect(usernames()).toEqual(['alice', '']);

    mockCookies = session('bob');
    await instagramAccountDetected('bob', '');
    expect(usernames()).toEqual(['alice', 'bob']);
    expect(active()?.username).toBe('bob');

    expect(await switchInstagramAccount(alice)).toBe(true);
    expect(mockCookies).toBe(session('alice'));
    expect(active()?.username).toBe('alice');

    // Bob's sign-in was kept when leaving, so switching back restores it too.
    expect(await switchInstagramAccount(state().slots[1]!.id)).toBe(true);
    expect(mockCookies).toBe(session('bob'));
  });

  it('keeps a second sign-in even when Messages never showed its profile tab', async () => {
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    const alice = state().activeId!;
    await addInstagramAccount();
    const bob = state().activeId!;
    mockCookies = session('bob');
    expect(await switchInstagramAccount(alice)).toBe(true);
    expect(state().slots).toHaveLength(2);
    expect(await switchInstagramAccount(bob)).toBe(true);
    expect(mockCookies).toBe(session('bob'));
    await instagramAccountDetected('bob', '');
    expect(usernames()).toEqual(['alice', 'bob']);
  });

  it('finds an existing session without a page message and reconciles a signed-out browser', async () => {
    mockCookies = session('alice');
    await refreshInstagramAccount();
    const alice = state().activeId!;
    await instagramAccountDetected('alice', '');
    expect(usernames()).toEqual(['alice']);
    mockCookies = '[]';
    await refreshInstagramAccount();
    expect(state().activeId).toBeNull();
    expect(await switchInstagramAccount(alice)).toBe(true);
    expect(mockCookies).toBe(session('alice'));
  });

  it('does not clear a live sign-in if secure storage fails or its identity is missing', async () => {
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    mockCookies = session('alice').replace('alice-csrf', 'renewed-csrf');
    const renewed = mockCookies;
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('locked'));
    await expect(addInstagramAccount()).rejects.toThrow('locked');
    expect(mockCookies).toBe(renewed);
    mockCookies = JSON.stringify(JSON.parse(mockCookies).slice(1));
    await expect(addInstagramAccount()).rejects.toThrow('unknownInstagramAccount');
    expect(protectionBridge.clearSiteData).not.toHaveBeenCalled();
  });

  it('restores the last complete sign-in after an interrupted multi-part renewal', async () => {
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    const alice = state().activeId!;
    const originalWrite = jest.mocked(SecureStore.setItemAsync).getMockImplementation()!;
    jest.mocked(SecureStore.setItemAsync).mockImplementation(async (key, value, options) => {
      if (key === `vaqtim.instagram.${alice}.1`) throw new Error('interrupted');
      return originalWrite(key, value, options);
    });
    try {
      mockCookies = session('alice').replace('alice-session', 'renewed-session');
      await expect(addInstagramAccount()).rejects.toThrow('interrupted');
      expect(protectionBridge.clearSiteData).not.toHaveBeenCalled();
    } finally { jest.mocked(SecureStore.setItemAsync).mockImplementation(originalWrite); }

    // Simulate reopening the browser with no live cookies.
    mockCookies = '[]';
    await refreshInstagramAccount();
    expect(await switchInstagramAccount(alice)).toBe(true);
    expect(mockCookies).toBe(session('alice'));
    await addInstagramAccount();
    expect([...mockSecure.keys()].some(key => key.includes('.backup.'))).toBe(false);
  });

  it('can retry a failed removal without losing track of secure pieces', async () => {
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    const alice = state().activeId!;
    await addInstagramAccount();
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('locked'));
    await expect(removeInstagramAccount(alice)).rejects.toThrow('locked');
    expect(usernames()).toContain('alice');
    expect(await removeInstagramAccount(alice)).toBe(true);
    expect(mockSecure.size).toBe(0);
  });

  it('clears saved sign-ins, including interrupted backups, when the user clears OwnMinute data', async () => {
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    const alice = state().activeId!;
    await addInstagramAccount();
    mockCookies = session('bob');
    await instagramAccountDetected('bob', '');
    mockSecure.set(`vaqtim.instagram.${alice}.backup.n`, '1');
    mockSecure.set(`vaqtim.instagram.${alice}.backup.0`, 'test');
    mockSecure.set('other', 'keep');
    await clearInstagramAccounts();
    expect(state().slots).toEqual([]);
    expect(state().activeId).toBeNull();
    expect([...mockSecure.keys()]).toEqual(['other']);
  });

  it('keeps the original account if clearing fails or the browser silently skips a restore', async () => {
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    const alice = state().activeId!;
    await addInstagramAccount();
    mockCookies = session('bob');
    await instagramAccountDetected('bob', '');
    jest.mocked(protectionBridge.clearSiteData).mockResolvedValueOnce(false);
    await expect(switchInstagramAccount(alice)).rejects.toThrow('cookieClearFailed');
    expect(mockCookies).toBe(session('bob'));
    jest.mocked(protectionBridge.setSiteCookies).mockResolvedValueOnce(true);
    await expect(switchInstagramAccount(alice)).rejects.toThrow('cookieRestoreFailed');
    expect(mockCookies).toBe(session('bob'));
    expect(active()?.username).toBe('bob');
    expect(await switchInstagramAccount(alice)).toBe(true);
  });

  it('does not clear the current browser for expired or incomplete saved sign-ins', async () => {
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    const alice = state().activeId!;
    await addInstagramAccount();
    mockCookies = session('bob');
    await instagramAccountDetected('bob', '');
    const beforeClear = jest.fn();
    const cookies = JSON.parse(session('alice'));
    for (const invalid of [{ expires: 1 }, { raw: 'sessionid=test; Expires=Thu, 01 Jan 1970 00:00:00 GMT' }, { value: '' }]) {
      const snapshot = [cookies[0], { ...cookies[1], ...invalid }];
      mockSecure.set(`vaqtim.instagram.${alice}.0`, JSON.stringify({ version: 2, cookies: JSON.stringify(snapshot) }));
      mockSecure.set(`vaqtim.instagram.${alice}.n`, '1');
      expect(await switchInstagramAccount(alice, beforeClear)).toBe(false);
      expect(beforeClear).not.toHaveBeenCalled();
      expect(mockCookies).toBe(session('bob'));
    }
  });

  it('reconnects a missing sign-in immediately, including when all ten slots are taken', async () => {
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    const alice = state().activeId!;
    await addInstagramAccount();
    mockCookies = session('bob');
    await instagramAccountDetected('bob', '');
    const bob = state().activeId!;
    const extra = Array.from({ length: MAX_INSTAGRAM_ACCOUNTS - 2 }, (_, index) => ({
      id: String(index), username: `user${index}`, avatar: '', savedAt: 0,
    }));
    state().setSlots([...state().slots, ...extra], bob);
    mockSecure.delete(`vaqtim.instagram.${alice}.0`);
    expect(await switchInstagramAccount(alice)).toBe(false);
    expect(await addInstagramAccount(alice)).toBe(true);
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    expect(state().activeId).toBe(alice);
    expect(state().slots).toHaveLength(MAX_INSTAGRAM_ACCOUNTS);
    expect(mockSecure.has(`vaqtim.instagram.${alice}.0`)).toBe(true);
  });

  it('reconnects a selected legacy row without restoring its cookies or creating a duplicate', async () => {
    const slots = Array.from({ length: MAX_INSTAGRAM_ACCOUNTS }, (_, index) => ({
      id: String(index), username: `legacy${index}`, avatar: '', savedAt: Date.now(),
    }));
    state().setSlots(slots, null);
    expect(await switchInstagramAccount('2')).toBe(false);
    expect(await addInstagramAccount('2')).toBe(true);
    expect(protectionBridge.setSiteCookies).not.toHaveBeenCalled();
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    expect(state().activeId).toBe('2');
    expect(active()?.username).toBe('alice');
    expect(state().slots).toHaveLength(MAX_INSTAGRAM_ACCOUNTS);
  });

  it('drops an account that was added but never signed in when switching away', async () => {
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    const alice = state().activeId!;
    await addInstagramAccount();
    expect(await switchInstagramAccount(alice)).toBe(true);
    expect(usernames()).toEqual(['alice']);
  });

  it('uses the existing entry when Instagram’s own login signs in to a known account', async () => {
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    await addInstagramAccount();
    mockCookies = session('alice');
    await instagramAccountDetected('alice', '');
    expect(usernames()).toEqual(['alice']);
  });

  it('never switches to an account without a saved sign-in, and never removes the active one', async () => {
    useInstagramAccountsStore.setState({ slots: [{ id: 'a', username: 'alice', avatar: '', savedAt: 0 }, { id: 'b', username: 'bob', avatar: '', savedAt: 0 }], activeId: 'a' });
    expect(await switchInstagramAccount('b')).toBe(false);
    expect(state().activeId).toBe('a');
    expect(await removeInstagramAccount('a')).toBe(false);
    expect(await removeInstagramAccount('b')).toBe(true);
    expect(usernames()).toEqual(['alice']);
  });

  it('adds and switches nothing when a parent allowed one account', async () => {
    const policy = { schemaVersion: 1 as const, protectedApps: [], downtime: [], browsers: { instagram: { enabled: true, followingFocus: false, hideSponsored: false, singleAccount: true } } };
    useFamilyStore.setState({ role: 'child', supervision: { childNickname: 'A', parentName: 'B', birthDate: '2011-03-15', policy, revision: 1 } });
    useInstagramAccountsStore.setState({ slots: [{ id: 'a', username: 'alice', avatar: '', savedAt: 0 }, { id: 'b', username: 'bob', avatar: '', savedAt: 0 }], activeId: 'a' });
    expect(await addInstagramAccount()).toBe(false);
    expect(await switchInstagramAccount('b')).toBe(false);
    expect(useInstagramAccountsStore.getState().activeId).toBe('a');
    useFamilyStore.setState({ role: 'none', supervision: null });
  });

  it(`stops at ${MAX_INSTAGRAM_ACCOUNTS} accounts`, async () => {
    useInstagramAccountsStore.setState({ slots: Array.from({ length: MAX_INSTAGRAM_ACCOUNTS }, (_, index) => ({ id: String(index), username: `user${index}`, avatar: '', savedAt: 0 })), activeId: '0' });
    expect(await addInstagramAccount()).toBe(false);
  });
});

test('a forged username cannot overwrite another native account session', async () => {
  mockSecure.clear(); useInstagramAccountsStore.setState({ slots: [], activeId: null });
  mockCookies = session('alice'); await instagramAccountDetected('alice', '');
  const alice = state().activeId!;
  await addInstagramAccount(); mockCookies = session('bob'); await instagramAccountDetected('bob', '');
  const bob = state().activeId!;
  await switchInstagramAccount(alice);
  await instagramAccountDetected('bob', '', Date.now() + 120000);
  expect(state().activeId).toBe(alice);
  expect(usernames()).toEqual(['alice', 'bob']);
  await switchInstagramAccount(bob);
  expect(mockCookies).toBe(session('bob'));
});

describe('a sign-in is never thrown away', () => {
  beforeEach(() => { mockSecure.clear(); mockCookies = '[]'; useInstagramAccountsStore.setState({ slots: [], activeId: null }); });

  it('saves a signed-in account the page has not reported yet before adding another', async () => {
    mockCookies = session('alice');
    expect(await addInstagramAccount()).toBe(true);
    expect(mockCookies).toBe('[]');
    const alice = state().slots.find((slot) => slot.accountId)!;
    expect(state().slots).toHaveLength(2);
    expect(await switchInstagramAccount(alice.id)).toBe(true);
    expect(mockCookies).toBe(session('alice'));
    await instagramAccountDetected('alice', '');
    expect(usernames()).toEqual(['alice']);
  });

  it('keeps a just-finished sign-in when switching away before the page reports it', async () => {
    mockCookies = session('alice'); await instagramAccountDetected('alice', '');
    const alice = state().activeId!;
    await addInstagramAccount();
    mockCookies = session('bob');
    expect(await switchInstagramAccount(alice)).toBe(true);
    const bob = state().slots.find((slot) => slot.id !== alice)!;
    expect(await switchInstagramAccount(bob.id)).toBe(true);
    expect(mockCookies).toBe(session('bob'));
  });

  it('keeps the newer sign-in when the browser already signed in to the chosen account', async () => {
    mockCookies = session('alice'); await instagramAccountDetected('alice', '');
    const alice = state().activeId!;
    await addInstagramAccount();
    const renewed = session('alice').replace('alice-session', 'alice-renewed');
    mockCookies = renewed;
    expect(await switchInstagramAccount(alice)).toBe(true);
    expect(mockCookies).toBe(renewed);
    expect(usernames()).toEqual(['alice']);
  });

  it('stays signed in when the current sign-in cannot be saved', async () => {
    mockCookies = session('alice'); await instagramAccountDetected('alice', '');
    const alice = state().activeId!;
    await addInstagramAccount(); mockCookies = session('bob'); await instagramAccountDetected('bob', '');
    const renewed = session('bob').replace('bob-session', 'bob-renewed');
    mockCookies = renewed;
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('keychain'));
    await expect(switchInstagramAccount(alice)).rejects.toThrow();
    expect(mockCookies).toBe(renewed);
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('keychain'));
    await expect(addInstagramAccount()).rejects.toThrow();
    expect(mockCookies).toBe(renewed);
    expect(active()?.username).toBe('bob');
  });

  it('puts the current sign-in back when the other one cannot be restored', async () => {
    mockCookies = session('alice'); await instagramAccountDetected('alice', '');
    const alice = state().activeId!;
    await addInstagramAccount(); mockCookies = session('bob'); await instagramAccountDetected('bob', '');
    jest.mocked(protectionBridge.setSiteCookies).mockResolvedValueOnce(false);
    await expect(switchInstagramAccount(alice)).rejects.toThrow('cookieRestoreFailed');
    expect(mockCookies).toBe(session('bob'));
    expect(active()?.username).toBe('bob');
  });
});
