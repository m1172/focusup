import { challengeDay, dateLabel, daysHeld, inviteCode, inviteLink, mergeTogether, phaseAt, pollDelay, startDate, startLabel, unreadCount } from '../logic';
import type { TogetherGroup, TogetherMessage } from '../types';

const HOUR = 3_600_000, DAY = 24 * HOUR;
const start = Date.parse('2027-01-11T04:00:00Z');
const group = (extra: Partial<TogetherGroup> = {}): TogetherGroup => ({
  id: 'g', name: 'No Reels', code: null, state: 'active', startsAt: new Date(start).toISOString(), endsAt: new Date(start + 14 * DAY).toISOString(), minPeople: 3, moves: 0, creatorMemberId: 'a', ...extra,
});
const message = (id: number, extra: Partial<TogetherMessage> = {}): TogetherMessage => ({
  id, clientId: null, memberId: 'b', name: 'Bek', kind: 'text', body: `m${id}`, startsAt: null, createdAt: new Date(start).toISOString(), ...extra,
});

it('counts days from the start', () => {
  const day = (offset: number) => challengeDay(group(), start + offset);
  expect([day(-HOUR), day(0), day(DAY - 60_000), day(DAY), day(14 * DAY - 1), day(20 * DAY)]).toEqual([1, 1, 1, 2, 14, 14]);
});

it('knows the phase without the server', () => {
  const gathering = group({ state: 'gathering', endsAt: null });
  expect(phaseAt(gathering, start - 1)).toBe('gathering');
  // Only the server knows whether enough people joined.
  expect(phaseAt(gathering, start)).toBe('starting');
  expect(phaseAt(group(), start + DAY)).toBe('active');
  expect(phaseAt(group(), start + 14 * DAY)).toBe('finished');
  expect(phaseAt(group({ state: 'finished' }), start)).toBe('finished');
  expect(phaseAt(group({ state: 'closed' }), start)).toBe('closed');
});

it('never counts below zero days', () => {
  expect([0, 2, 14, 16].map(daysHeld)).toEqual([14, 12, 0, 0]);
});

it('reads codes from anything people paste', () => {
  for (const text of ['ABCD-EFGH', ' abcdefgh ', 'abcd efgh', 'https://ownminute.app/g/ABCDEFGH', 'ownminute.app/g/abcdefgh/', 'https://vaqtim.pages.dev/g/ABCDEFGH', 'focusup://together/join?code=ABCDEFGH', 'focusup:///together/join?code=ABCD-EFGH&x=1', 'Join us: https://ownminute.app/g/ABCDEFGH now']) {
    expect([text, inviteCode(text)]).toEqual([text, 'ABCDEFGH']);
  }
  for (const text of ['', 'ABCD', 'ABCDEFG0', 'ABCDEFGHJ', 'focusup://auth/callback?code=ABCDEFGH', 'https://example.com/g/ABCDEFGH', 'https://ownminute.app/en?code=ABCDEFGH']) {
    expect([text, inviteCode(text)]).toEqual([text, null]);
  }
  expect(inviteCode(inviteLink('ABCD2345'))).toBe('ABCD2345');
  expect(inviteLink('ABCD2345')).toBe('https://ownminute.app/g/ABCD2345');
});

it('builds the start on the local day', () => {
  const at = startDate(1, '09:00', new Date(2026, 11, 31, 23, 50));
  expect([at.getFullYear(), at.getMonth(), at.getDate(), at.getHours(), at.getMinutes(), at.getSeconds()]).toEqual([2027, 0, 1, 9, 0, 0]);
  expect(startDate(14, '21:30', new Date(2027, 0, 1, 8)).getDate()).toBe(15);
});

it('polls slower when quiet', () => {
  expect([pollDelay(1000, 1000), pollDelay(1000, 60_999), pollDelay(1000, 61_000)]).toEqual([4000, 4000, 15_000]);
});

it('merges in order, once, and drops what the team deleted', () => {
  const merged = mergeTogether([message(1), message(3)], { messages: [message(3, { body: 'new' }), message(2)], deletedIds: [1] });
  expect(merged.map((item) => [item.id, item.body])).toEqual([[2, 'm2'], [3, 'new']]);
});

it('counts only what other people wrote as unread', () => {
  const messages = [message(1), message(2, { memberId: 'me' }), message(3, { kind: 'joined', body: null }), message(4, { kind: 'break' }), message(5)];
  expect([unreadCount(messages, 0, 'me'), unreadCount(messages, 1, 'me'), unreadCount(messages, 5, 'me')]).toEqual([3, 2, 0]);
});

it('writes the start on this phone\'s clock', () => {
  const at = new Date(2027, 0, 5, 9, 5);
  expect([dateLabel(at, 'en'), dateLabel(at, 'uz'), dateLabel(at, 'ru')]).toEqual(['Jan 5', '05.01', '05.01']);
  expect(['de', 'es', 'ja', 'ko'].map((language) => dateLabel(at, language))).toEqual(['05.01', '05/01', '1月5日', '1월 5일']);
  expect(startLabel(at.toISOString(), 'en')).toBe('Jan 5, 09:05');
  expect(startLabel(at.toISOString(), 'ru')).toBe('05.01, 09:05');
});
