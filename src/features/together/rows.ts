import type { TFunction } from 'i18next';
import { clockTime } from '../support/thread';
import { daysHeld, phaseAt, startLabel, type TogetherPhase } from '../../services/together/logic';
import type { TogetherGroup, TogetherMessage, TogetherPerson } from '../../services/together/types';
import type { PendingTogether } from './chatController';

/** What the group screen shows, without React. */
export type TogetherRow =
  | { kind: 'day'; key: string; day: Date }
  | { kind: 'line'; key: string; message: TogetherMessage }
  | { kind: 'message'; key: string; message: TogetherMessage | null; body: string; mine: boolean; /** Over the first of someone's messages in a row. */ name: string | null; isBreak: boolean; time: string; groupEnd: boolean; pending?: PendingTogether };

const hasBody = (message: TogetherMessage) => message.kind === 'text' || message.kind === 'break';

/** Oldest first: a day whenever the local day changes, app lines, and messages. Unsent ones come last, as "now". */
export function togetherRows(messages: TogetherMessage[], pending: PendingTogether[], now: Date, myMemberId: string): TogetherRow[] {
  const arrived = new Set(messages.map((message) => message.clientId));
  const items = [
    ...messages.map((message) => ({ key: `m${message.id}`, message, body: message.body ?? '', author: hasBody(message) ? message.memberId ?? `gone-${message.id}` : null, date: new Date(message.createdAt), unsent: undefined as PendingTogether | undefined })),
    ...pending.filter((item) => !arrived.has(item.clientId)).map((item) => ({ key: item.clientId, message: null, body: item.body, author: myMemberId, date: now, unsent: item })),
  ];
  const rows: TogetherRow[] = [];
  items.forEach((item, index) => {
    const day = item.date.toDateString(), previous = items[index - 1], next = items[index + 1];
    const newDay = !previous || previous.date.toDateString() !== day;
    if (newDay) rows.push({ kind: 'day', key: `d${item.key}`, day: item.date });
    if (item.author === null) { rows.push({ kind: 'line', key: item.key, message: item.message! }); return; }
    const mine = item.author === myMemberId;
    rows.push({
      kind: 'message', key: item.key, message: item.message, body: item.body, mine, isBreak: item.message?.kind === 'break',
      name: !mine && (newDay || previous.author !== item.author) ? item.message?.name ?? null : null, time: clockTime(item.date),
      groupEnd: !next || next.author !== item.author || next.date.toDateString() !== day || Boolean(next.unsent) !== Boolean(item.unsent),
      pending: item.unsent,
    });
  });
  return rows;
}

/** The lines the app writes itself. The server sends only what happened, so each phone reads them in its own language. */
export function lineText(message: TogetherMessage, t: TFunction, locale: string): string {
  return t(`together.lines.${message.kind}`, { name: message.name ?? t('together.someone'), time: message.startsAt ? startLabel(message.startsAt, locale) : '' });
}

export function cardFor(group: TogetherGroup | null, now: number): TogetherPhase | 'none' {
  return group ? phaseAt(group, now) : 'none';
}

export function resultRows(people: TogetherPerson[]): { memberId: string; name: string; days: number }[] {
  return people.map(({ memberId, name, breaks }) => ({ memberId, name, days: daysHeld(breaks) })).sort((a, b) => b.days - a.days);
}

/** `now` is the server's clock. */
export function personStatus(person: TogetherPerson, now: number, t: TFunction): { tone: 'in' | 'break' | 'off'; text: string } {
  const left = person.status === 'break' && person.breakEndsAt ? Date.parse(person.breakEndsAt) - now : 0;
  if (left > 0) return { tone: 'break', text: t('together.status.break', { hours: Math.ceil(left / 3_600_000) }) };
  if (person.status === 'unprotected' || person.status === 'unseen') return { tone: 'off', text: t(`together.status.${person.status}`) };
  return { tone: 'in', text: t('together.status.in') };
}

/** The space under the message field. The tab bar floats over the bottom of the screen, and a keyboard hides it only as far as it reaches. */
export function roomUnderInput(keyboardHeight: number, tabBar: number): number {
  return Math.max(10, tabBar - keyboardHeight);
}
