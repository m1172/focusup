import { appLink } from '../../../../website/functions/app/index';
import { onRequestGet } from '../../../../website/functions/g/[code]';
import { invitePage } from '../../../../website/src/content/invite';
import type { TogetherGroup, TogetherMessage } from '../../../services/together/types';
import { homeRow, inviteStep, linkedInvite } from '../entry';

const start = Date.parse('2027-01-11T04:00:00Z'), DAY = 86_400_000;
const group = (state: TogetherGroup['state'] = 'active'): TogetherGroup => ({ id: 'g', name: 'No Reels', code: null, state, startsAt: new Date(start).toISOString(), endsAt: state === 'gathering' ? null : new Date(start + 14 * DAY).toISOString(), minPeople: 2, moves: 0, creatorMemberId: 'me' });
const messages = (count: number): TogetherMessage[] => Array.from({ length: count }, (_, index) => ({ id: index + 1, clientId: null, memberId: 'b', name: 'Bek', kind: 'text', body: 'x', startsAt: null, createdAt: '' }));

it('keeps an invite until Home is shown and the first app is protected', () => {
  const pendingInvite = 'ABCDEFGH';
  expect(inviteStep({ pendingInvite: null, homeShown: true, protectPending: false })).toBe('none');
  expect(inviteStep({ pendingInvite, homeShown: false, protectPending: false })).toBe('wait');
  expect(inviteStep({ pendingInvite, homeShown: true, protectPending: true })).toBe('wait');
  expect(inviteStep({ pendingInvite, homeShown: true, protectPending: false })).toBe('open');
});

it('leaves the sign-in link alone', () => {
  expect(linkedInvite('focusup://auth/callback?code=ABCDEFGH')).toBeNull();
  expect(linkedInvite('focusup://together/join')).toBeNull();
  expect(linkedInvite(null)).toBeNull();
  expect(linkedInvite('focusup://together/join?code=ABCDEFGH')).toBe('ABCDEFGH');
});

it('draws the Home row from the cache alone', () => {
  const base = { group: group(), messages: [], seenId: 0, myMemberId: 'me', now: start + 3 * DAY };
  expect(homeRow({ ...base, group: null, myMemberId: null })).toEqual({ kind: 'start' });
  expect(homeRow(base)).toEqual({ kind: 'group', name: 'No Reels', day: 4, badge: null });
  expect(homeRow({ ...base, messages: messages(3) })).toMatchObject({ badge: '3' });
  expect(homeRow({ ...base, messages: messages(5), seenId: 4 })).toMatchObject({ badge: '1' });
  expect(homeRow({ ...base, messages: messages(120) })).toMatchObject({ badge: '99+' });
  // The day counts only while the 14 days run.
  expect(homeRow({ ...base, group: group('gathering'), now: start - DAY })).toMatchObject({ day: null });
  expect(homeRow({ ...base, now: start + 14 * DAY })).toMatchObject({ day: null });
});

describe('the invite page on the website', () => {
  const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X)', android = 'Mozilla/5.0 (Linux; Android 16)';
  it('is made only for real codes', () => {
    for (const bad of ['<script>', 'ABCDEFG', 'ABCDEFGHI', 'abcdefgh', 'ABCDEFG0', 'ABCDEFGI', '']) expect(invitePage(bad, iPhone)).toBeNull();
    const page = invitePage('ABCDEFGH', iPhone)!;
    expect(page).toContain('ABCD-EFGH');
    expect(page).toContain('href="focusup://together/join?code=ABCDEFGH"');
    expect(page).toContain('<meta name="robots" content="noindex">');
    // Nothing opens by itself: iPhone shows an error when the app is missing.
    expect(page).not.toMatch(/location\s*[.=]/);
    for (const lang of ['uz', 'ru', 'en']) expect(page).toContain(`<div lang="${lang}"`);
  });

  it('offers the store of the phone, and both on a computer', () => {
    const ios = appLink('ios').web, play = appLink('android').web;
    const has = (userAgent: string) => { const page = invitePage('ABCDEFGH', userAgent)!; return [page.includes(ios), page.includes(play)]; };
    expect(has(iPhone)).toEqual([true, false]);
    expect(has(android)).toEqual([false, true]);
    expect(has('Mozilla/5.0 (Windows NT 10.0)')).toEqual([true, true]);
  });

  it('answers without being stored, and sends wrong codes home', async () => {
    const get = (code: string) => onRequestGet({ request: new Request(`https://vaqtim.pages.dev/g/${code}`), params: { code } });
    const good = await get('ABCDEFGH');
    expect([good.status, good.headers.get('Cache-Control')]).toEqual([200, 'no-store']);
    const bad = await get('nope');
    expect([bad.status, bad.headers.get('Location')]).toEqual([302, 'https://vaqtim.pages.dev/']);
  });
});
