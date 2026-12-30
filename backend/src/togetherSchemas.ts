import { z } from 'zod';

/** The group rules a person accepts before they create or join (src/app/together/rules.tsx). */
export const TOGETHER_RULES_VERSION = '2027-01';

const name = z.string().trim().min(1).max(40);
const text = z.string().trim().min(1).max(500);
/** Codes are shown as ABCD-EFGH; spaces, dashes and lower case are accepted. */
const code = z.string().max(20).transform((value) => value.toUpperCase().replace(/[\s-]/g, '')).pipe(z.string().regex(/^[A-HJKMNP-Z2-9]{8}$/));
const person = {
  displayName: name,
  locale: z.enum(['uz', 'ru', 'en']),
  /** Minutes east of UTC. */
  utcOffset: z.number().int().min(-840).max(840),
  rulesVersion: z.literal(TOGETHER_RULES_VERSION),
};
/** How long ago it happened on the phone. A little below zero is a wrong clock; the database treats it as "now". */
const secondsAgo = z.number().int().min(-86_400).max(2_592_000);

export const createGroupSchema = z.strictObject({ ...person, name, startsAt: z.iso.datetime({ offset: true }), minPeople: z.number().int().min(2).max(8) });
export const joinGroupSchema = z.strictObject({ ...person, code });
export const codeParamSchema = z.strictObject({ code });
export const idParamSchema = z.strictObject({ id: z.uuid() });
export const leaveGroupSchema = z.strictObject({ groupId: z.uuid() });
export const sendMessageSchema = z.strictObject({ clientId: z.uuid(), body: text });
export const statusSchema = z.strictObject({ protected: z.boolean() });
export const breakSchema = z.strictObject({ groupId: z.uuid(), breakId: z.uuid(), secondsAgo, body: text });
export const backSchema = z.strictObject({ groupId: z.uuid(), breakId: z.uuid(), secondsAgo });
export const reportSchema = z.strictObject({ messageId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER) });
export const muteSchema = z.strictObject({ muted: z.boolean() });
export const cursorSchema = z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
