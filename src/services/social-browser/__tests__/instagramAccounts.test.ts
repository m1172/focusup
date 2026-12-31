import { useInstagramAccountsStore } from '../../../store/instagramAccountsStore';
import { useFamilyStore } from '../../../store/familyStore';
import { protectionBridge } from '../../protection/nativeBridge';
import * as SecureStore from 'expo-secure-store';
import { addInstagramAccount, instagramAccountDetected, MAX_INSTAGRAM_ACCOUNTS, removeInstagramAccount, switchInstagramAccount } from '../instagramAccounts';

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
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('keychain'));
    await expect(switchInstagramAccount(alice)).rejects.toThrow();
    expect(mockCookies).toBe(session('bob'));
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('keychain'));
    await expect(addInstagramAccount()).rejects.toThrow();
    expect(mockCookies).toBe(session('bob'));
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
