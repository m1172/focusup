import { appLink } from '../../../../website/functions/app/index';
import { onRequestGet } from '../../../../website/functions/g/[code]';
import { invitePage } from '../../../../website/src/content/invite';
import type { TogetherMessage } from '../../../services/together/types';
import { inviteStep, linkedInvite, unreadBadge } from '../entry';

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

it('counts what is not read yet, up to 99', () => {
  expect(unreadBadge([], 0, 'me')).toBeNull();
  expect(unreadBadge(messages(3), 0, 'me')).toBe('3');
  expect(unreadBadge(messages(5), 4, 'me')).toBe('1');
  expect(unreadBadge(messages(5), 5, 'me')).toBeNull();
  expect(unreadBadge(messages(120), 0, 'me')).toBe('99+');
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
