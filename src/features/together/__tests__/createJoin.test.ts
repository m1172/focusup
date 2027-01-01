import { LANGUAGES } from '../../../utils/languages';
import { resources } from '../../../translations';
import { TOGETHER_RULES_VERSION } from '../../../services/together/types';
import type { TogetherGroup } from '../../../services/together/types';
import { afterError, createBody, dayChoices, defaultCreateForm, isValidForm, nameAnswer, nextStep, otherGroup } from '../createJoin';

const now = new Date(2026, 11, 31, 20, 15);

it('creates with the shown defaults', () => {
  const form = defaultCreateForm(' No Reels ', 'Ali');
  expect(form).toEqual({ groupName: ' No Reels ', myName: 'Ali', dayOffset: 1, time: '09:00', minPeople: 3 });
  expect(createBody(form, 'de', now).locale).toBe('en');
  expect(createBody(form, 'uz', now)).toEqual({
    name: 'No Reels', displayName: 'Ali', startsAt: new Date(2027, 0, 1, 9, 0).toISOString(), minPeople: 3,
    locale: 'uz', utcOffset: -now.getTimezoneOffset(), rulesVersion: TOGETHER_RULES_VERSION,
  });
});

it('needs a group name and a name', () => {
  expect(isValidForm(defaultCreateForm('No Reels', 'Ali'))).toBe(true);
  expect(isValidForm(defaultCreateForm('   ', 'Ali'))).toBe(false);
  expect(isValidForm(defaultCreateForm('No Reels', ' '))).toBe(false);
});

it('offers tomorrow and the 13 days after it', () => {
  const days = dayChoices(now, 'en', 'Tomorrow', ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);
  expect(days).toHaveLength(14);
  // 1 January 2027 is a Friday.
  expect(days[0]).toEqual({ offset: 1, title: 'Tomorrow', date: 'Jan 1' });
  expect(days[1]).toEqual({ offset: 2, title: 'Sa', date: 'Jan 2' });
  expect(days[2]!.title).toBe('Su');
  expect(days[13]).toMatchObject({ offset: 14, date: 'Jan 14' });
});

it('asks for a protected app first, then the rules, then goes', () => {
  const done = { canBlock: true, ready: true, rulesAccepted: true, valid: true };
  expect(nextStep({ canBlock: false, ready: false, rulesAccepted: false, valid: false })).toBe('cannotBlock');
  expect(nextStep({ ...done, ready: false, rulesAccepted: false, valid: false })).toBe('protect');
  expect(nextStep({ ...done, rulesAccepted: false, valid: false })).toBe('rules');
  expect(nextStep({ ...done, valid: false })).toBe('fill');
  expect(nextStep(done)).toBe('go');
});

it('opens the group when the person is already in one', () => {
  expect(afterError('TOGETHER_ALREADY_IN_GROUP')).toEqual({ open: '/together' });
});

it('names the group that stands in the way of another invite', () => {
  const group = (extra: Partial<TogetherGroup>): TogetherGroup => ({ id: 'g', name: 'Mine', code: 'ABCDEFGH', state: 'gathering', startsAt: '2027-01-11T04:00:00Z', endsAt: null, minPeople: 2, moves: 0, creatorMemberId: 'me', ...extra });
  const before = Date.parse('2027-01-10T04:00:00Z'), after = Date.parse('2027-01-12T04:00:00Z');
  expect(otherGroup(group({}), 'JJJJJJJJ', before)).toBe('Mine');
  expect(otherGroup(group({}), 'JJJJJJJJ', after)).toBe('Mine');
  expect(otherGroup(group({}), 'ABCDEFGH', before)).toBeNull();
  const active = group({ state: 'active', code: null, endsAt: '2027-01-25T04:00:00Z' });
  expect(otherGroup(active, 'JJJJJJJJ', after)).toBe('Mine');
  // A finished or closed group holds nobody.
  expect(otherGroup(active, 'JJJJJJJJ', Date.parse('2027-01-26T04:00:00Z'))).toBeNull();
  expect(otherGroup(group({ state: 'closed' }), 'JJJJJJJJ', after)).toBeNull();
  expect(otherGroup(null, 'JJJJJJJJ', before)).toBeNull();
});

it('saves a typed name to the account only when the server said it has none', async () => {
  expect(await nameAnswer(async () => 'Ali')).toEqual({ name: 'Ali', none: false });
  expect(await nameAnswer(async () => '')).toEqual({ name: '', none: true });
  expect(await nameAnswer(async () => null)).toEqual({ name: '', none: false });
  expect(await nameAnswer(async () => { throw new Error('offline'); })).toEqual({ name: '', none: false });
});

it('has a text for every server error, in every language', () => {
  const codes = ['TOGETHER_NOT_MEMBER', 'TOGETHER_CODE_INVALID', 'TOGETHER_CANNOT_JOIN', 'TOGETHER_BANNED', 'TOGETHER_FULL', 'TOGETHER_START_INVALID', 'TOGETHER_NOT_ACTIVE',
    'TOGETHER_BREAK_RUNNING', 'TOGETHER_NOT_CREATOR', 'TOGETHER_MESSAGE_NOT_FOUND', 'TOGETHER_TEXT_REFUSED', 'TOGETHER_CLOSED', 'RATE_LIMITED', 'NETWORK_ERROR', 'SOMETHING_NEW'];
  const keys = codes.map((code) => { const next = afterError(code); return 'textKey' in next ? next.textKey : ''; });
  expect(new Set(keys).size).toBe(codes.length);
  for (const { id: language } of LANGUAGES) for (const key of keys) {
    const text = key.split('.').reduce<unknown>((tree, part) => (tree as Record<string, unknown> | undefined)?.[part], resources[language].translation);
    expect([language, key, typeof text]).toEqual([language, key, 'string']);
  }
});
