import type { TogetherGroup, TogetherMessage, TogetherView } from './types';

/** Pure rules of OwnMinute Together. `now` is always the server's clock: phone time plus `clockOffset` in togetherStore. */
export const CHALLENGE_DAYS = 14;
const DAY = 86_400_000;
const SITE = 'ownminute.app';

export type TogetherPhase = 'gathering' | 'starting' | 'active' | 'finished' | 'closed';
/** `starting`: the start time passed, but only the server knows whether enough people joined. */
export function phaseAt(group: TogetherGroup, now: number): TogetherPhase {
  if (group.state === 'gathering') return now < Date.parse(group.startsAt) ? 'gathering' : 'starting';
  if (group.state === 'active') return group.endsAt && now >= Date.parse(group.endsAt) ? 'finished' : 'active';
  return group.state;
}

/** 1 to 14. */
export function challengeDay(group: TogetherGroup, now: number): number {
  return Math.min(CHALLENGE_DAYS, Math.max(1, Math.floor((now - Date.parse(group.startsAt)) / DAY) + 1));
}

export function daysHeld(breaks: number): number {
  return Math.max(0, CHALLENGE_DAYS - breaks);
}

/** The chosen day (1 = tomorrow) at "HH:MM" on this phone's clock. */
export function startDate(dayOffset: number, time: string, now: Date): Date {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hours, minutes);
}

/** Codes have no look-alikes (no I, L, O, 0, 1), the same as backend/src/family.ts. */
const CODE = /^[A-HJKMNP-Z2-9]{8}$/;
const clean = (value: string) => { const code = value.toUpperCase().replace(/[\s-]/g, ''); return CODE.test(code) ? code : null; };
/** The invite code in what someone typed, pasted or opened: the code itself, our invite page (also at its old address) or the app link. */
export function inviteCode(text: string): string | null {
  const page = /(?:^|[\s/])(?:(?:www\.)?ownminute\.app|vaqtim\.pages\.dev)\/g\/([A-Za-z0-9-]+)/i.exec(text);
  if (page) return clean(page[1]!);
  const link = /focusup:\/\/\/?together\/join\?(?:[^\s#]*&)?code=([A-Za-z0-9-]+)/i.exec(text);
  return clean(link ? link[1]! : text);
}
export function inviteLink(code: string): string {
  return `https://${SITE}/g/${code}`;
}

/** How long an open chat waits before it asks again: quicker while people are writing. */
export function pollDelay(lastActivityAt: number, now: number): 4000 | 15000 {
  return now - lastActivityAt < 60_000 ? 4000 : 15_000;
}

export function mergeTogether(current: TogetherMessage[], view: Pick<TogetherView, 'messages' | 'deletedIds'>): TogetherMessage[] {
  const byId = new Map([...current, ...view.messages].map((message) => [message.id, message]));
  for (const id of view.deletedIds) byId.delete(id);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

export function unreadCount(messages: TogetherMessage[], seenId: number, myMemberId: string): number {
  return messages.filter((message) => message.id > seenId && message.memberId !== myMemberId && (message.kind === 'text' || message.kind === 'break')).length;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (value: number) => String(value).padStart(2, '0');
/** "Jan 5" in English, "05.01" in Uzbek and Russian, as in the server's push (backend/src/together.ts). */
export function dateLabel(date: Date, locale: string): string {
  const day = date.getDate(), month = date.getMonth() + 1;
  if (locale === 'en') return `${MONTHS[month - 1]} ${day}`;
  if (locale === 'zh' || locale === 'ja') return `${month}月${day}日`;
  if (locale === 'ko') return `${month}월 ${day}일`;
  return `${two(day)}${['uz', 'ru', 'de', 'tr'].includes(locale) ? '.' : '/'}${two(month)}`;
}
export function startLabel(startsAt: string, locale: string): string {
  const date = new Date(startsAt);
  return `${dateLabel(date, locale)}, ${two(date.getHours())}:${two(date.getMinutes())}`;
}
