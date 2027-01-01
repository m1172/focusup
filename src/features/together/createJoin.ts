import { dateLabel, phaseAt, startDate } from '../../services/together/logic';
import { TOGETHER_RULES_VERSION, type CreateTogetherBody, type TogetherGroup } from '../../services/together/types';
import type { Locale } from '../../types/app';
import { serverLanguage } from '../../utils/languages';

/** What the create and join screens decide, without React. */
export const NAME_LENGTH = 40;
export const PEOPLE = { min: 2, max: 8 };
export type CreateForm = { groupName: string; myName: string; dayOffset: number; time: string; minPeople: number };

export function defaultCreateForm(groupName: string, myName: string): CreateForm {
  return { groupName, myName, dayOffset: 1, time: '09:00', minPeople: 3 };
}
export function isValidForm(form: CreateForm): boolean {
  return Boolean(form.groupName.trim() && form.myName.trim());
}
/** Who this phone says it is; the same part goes with creating and joining. */
export function personBody(myName: string, locale: Locale, now: Date) {
  return { displayName: myName.trim(), locale: serverLanguage(locale), utcOffset: -now.getTimezoneOffset(), rulesVersion: TOGETHER_RULES_VERSION };
}
export function createBody(form: CreateForm, locale: Locale, now: Date): CreateTogetherBody {
  return { ...personBody(form.myName, locale, now), name: form.groupName.trim(), startsAt: startDate(form.dayOffset, form.time, now).toISOString(), minPeople: form.minPeople };
}
/** The 14 days a group may start on. `weekdays` begins with Monday. */
export function dayChoices(now: Date, locale: string, tomorrow: string, weekdays: readonly string[]) {
  return Array.from({ length: 14 }, (_, index) => {
    const date = startDate(index + 1, '12:00', now);
    return { offset: index + 1, title: index === 0 ? tomorrow : weekdays[(date.getDay() + 6) % 7]!, date: dateLabel(date, locale) };
  });
}

/** The name of the group this person has to leave before joining with `code`, or null when nothing stands in the way. */
export function otherGroup(group: TogetherGroup | null, code: string, now: number): string | null {
  if (!group || group.code === code || ['finished', 'closed'].includes(phaseAt(group, now))) return null;
  return group.name;
}
/** `none` only when the server said the account has no name: after a failed request a typed name must not replace a real one. */
export async function nameAnswer(load: () => Promise<string | null>): Promise<{ name: string; none: boolean }> {
  try { const name = await load(); return { name: name ?? '', none: name === '' }; }
  catch { return { name: '', none: false }; }
}

export function nextStep({ canBlock, ready, rulesAccepted, valid }: { canBlock: boolean; ready: boolean; rulesAccepted: boolean; valid: boolean }): 'cannotBlock' | 'protect' | 'rules' | 'fill' | 'go' {
  if (!canBlock) return 'cannotBlock';
  if (!ready) return 'protect';
  if (!rulesAccepted) return 'rules';
  return valid ? 'go' : 'fill';
}

const ERROR_TEXTS: Record<string, string> = {
  TOGETHER_NOT_MEMBER: 'notMember', TOGETHER_CODE_INVALID: 'codeInvalid', TOGETHER_CANNOT_JOIN: 'cannotJoin', TOGETHER_BANNED: 'banned', TOGETHER_FULL: 'full',
  TOGETHER_START_INVALID: 'startInvalid', TOGETHER_NOT_ACTIVE: 'notActive', TOGETHER_BREAK_RUNNING: 'breakRunning', TOGETHER_NOT_CREATOR: 'notCreator',
  TOGETHER_MESSAGE_NOT_FOUND: 'messageGone', TOGETHER_TEXT_REFUSED: 'textRefused', TOGETHER_CLOSED: 'closed', RATE_LIMITED: 'tooMany', NETWORK_ERROR: 'network',
};
/** A double tap, or a group joined on another phone: the group itself is the answer. The join screen first checks `otherGroup`. */
export function afterError(code: string): { open: '/together' } | { textKey: string } {
  return code === 'TOGETHER_ALREADY_IN_GROUP' ? { open: '/together' } : { textKey: `together.errors.${ERROR_TEXTS[code] ?? 'unknown'}` };
}
