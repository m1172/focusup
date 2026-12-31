import i18n from '../../../i18n';
import type { TogetherGroup, TogetherKind, TogetherMessage, TogetherPerson } from '../../../services/together/types';
import { cardFor, lineText, personStatus, resultRows, togetherRows, roomUnderInput } from '../rows';

const now = new Date(2027, 0, 12, 12, 0);
const at = (day: number, hour: number) => new Date(2027, 0, day, hour).toISOString();
const message = (id: number, extra: Partial<TogetherMessage> = {}): TogetherMessage => ({ id, clientId: null, memberId: 'b', name: 'Bek', kind: 'text', body: `m${id}`, startsAt: null, createdAt: at(12, 9), ...extra });
const translator = (language: 'uz' | 'ru' | 'en') => i18n.getFixedT(language);

it('puts days, lines and messages in order', () => {
  const rows = togetherRows([
    message(1, { createdAt: at(11, 20) }), message(2, { createdAt: at(11, 21) }), message(3, { kind: 'started', body: null, memberId: null, name: null }),
    message(4, { memberId: 'me', name: 'Ali' }), message(5, { kind: 'break', body: 'text' }),
  ], [{ clientId: 'c1', body: 'soon', state: 'sending' }], now, 'me');
  expect(rows.map((row) => row.kind)).toEqual(['day', 'message', 'message', 'day', 'line', 'message', 'message', 'message']);
  const shown = rows.flatMap((row) => row.kind === 'message' ? [[row.body, row.mine, row.name, row.isBreak, row.groupEnd, row.pending?.state ?? null]] : []);
  expect(shown).toEqual([
    // The name stands over the first of someone's messages, the time under the last.
    ['m1', false, 'Bek', false, false, null], ['m2', false, null, false, true, null],
    ['m4', true, null, false, true, null], ['text', false, 'Bek', true, true, null], ['soon', true, null, false, true, 'sending'],
  ]);
  expect(new Set(rows.map((row) => row.key)).size).toBe(rows.length);
});

it('shows a sent message once, even before its answer arrives', () => {
  const rows = togetherRows([message(9, { clientId: 'c1', memberId: 'me' })], [{ clientId: 'c1', body: 'm9', state: 'sending' }], now, 'me');
  expect(rows.filter((row) => row.kind === 'message')).toHaveLength(1);
});

it("writes system lines in the phone's language", () => {
  const kinds: Exclude<TogetherKind, 'text' | 'break'>[] = ['joined', 'left', 'started', 'moved', 'back', 'finished', 'closed'];
  for (const language of ['uz', 'ru', 'en'] as const) {
    const lines = kinds.map((kind) => lineText(message(1, { kind, body: null, startsAt: kind === 'moved' ? new Date(2027, 0, 13, 9).toISOString() : null }), translator(language), language));
    expect(lines.every((line) => line && !line.includes('together.') && !line.includes('{{'))).toBe(true);
    expect(new Set(lines).size).toBe(kinds.length);
    expect(lines[0]).toContain('Bek');
    expect(lines[3]).toContain(language === 'en' ? 'Jan 13, 09:00' : '13.01, 09:00');
  }
  expect(lineText(message(1, { kind: 'left', name: null }), translator('en'), 'en')).toBe('Someone left the group');
});

it('shows the right card for each phase', () => {
  const start = Date.parse('2027-01-11T04:00:00Z'), DAY = 86_400_000;
  const group = (state: TogetherGroup['state']): TogetherGroup => ({ id: 'g', name: 'n', code: null, state, startsAt: new Date(start).toISOString(), endsAt: state === 'gathering' ? null : new Date(start + 14 * DAY).toISOString(), minPeople: 2, moves: 0, creatorMemberId: 'me' });
  expect(cardFor(null, start)).toBe('none');
  expect(cardFor(group('gathering'), start - 1)).toBe('gathering');
  expect(cardFor(group('gathering'), start)).toBe('starting');
  expect(cardFor(group('active'), start + DAY)).toBe('active');
  expect(cardFor(group('active'), start + 14 * DAY)).toBe('finished');
  expect(cardFor(group('closed'), start)).toBe('closed');
});

it('sorts results and never goes below 0 days', () => {
  const person = (memberId: string, breaks: number): TogetherPerson => ({ memberId, name: memberId.toUpperCase(), status: 'in', breakEndsAt: null, breaks });
  expect(resultRows([person('a', 2), person('b', 16), person('c', 0), person('d', 2)])).toEqual([
    { memberId: 'c', name: 'C', days: 14 }, { memberId: 'a', name: 'A', days: 12 }, { memberId: 'd', name: 'D', days: 12 }, { memberId: 'b', name: 'B', days: 0 },
  ]);
});

it('says how each person is doing', () => {
  const person = (extra: Partial<TogetherPerson>): TogetherPerson => ({ memberId: 'a', name: 'A', status: 'in', breakEndsAt: null, breaks: 0, ...extra });
  const t = translator('en'), clock = Date.parse('2027-01-12T00:00:00Z');
  expect(personStatus(person({}), clock, t)).toEqual({ tone: 'in', text: 'In' });
  expect(personStatus(person({ status: 'break', breakEndsAt: '2027-01-12T04:10:00Z' }), clock, t)).toEqual({ tone: 'break', text: 'Break, 5 h left' });
  // The phone's clock passed the end before the next answer came.
  expect(personStatus(person({ status: 'break', breakEndsAt: '2027-01-11T23:00:00Z' }), clock, t)).toEqual({ tone: 'in', text: 'In' });
  expect(personStatus(person({ status: 'unprotected' }), clock, t).tone).toBe('off');
  expect(personStatus(person({ status: 'unseen' }), clock, t).tone).toBe('off');
});

it('keeps the message field above the tab bar, whatever the keyboard covers', () => {
  // No keyboard, or a floating or physical one, which takes no room.
  expect(roomUnderInput(0, 80)).toBe(80);
  // Only the thin bar a physical keyboard leaves on screen.
  expect(roomUnderInput(55, 80)).toBe(25);
  expect(roomUnderInput(336, 80)).toBe(10);
});
