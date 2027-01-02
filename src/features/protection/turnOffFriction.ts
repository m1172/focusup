/**
 * Turning protection on is easy (hold a button); turning it off is deliberately slow:
 * type a commitment sentence, then wait a minute with the option to keep it on.
 */
export const HOLD_TO_ENABLE_MS = 2000;
export const TURN_OFF_WAIT_MS = 60_000;

/**
 * Lower-case, one kind of apostrophe, single spaces, no trailing full stop, so only the words count. NFKC makes
 * the different ways keyboards write the same letter equal (Hindi, Korean, and full-width "１" and "，").
 */
export function normalizePhrase(text: string): string {
  return text.normalize('NFKC').toLocaleLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/\s+/g, ' ').trim().replace(/[.!。।]+$/, '');
}

export function phraseMatches(input: string, phrase: string): boolean {
  return normalizePhrase(input) === normalizePhrase(phrase);
}

/** Whole seconds left until `endsAt`, never negative. */
export function secondsLeft(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

/** "1:00", "0:07". */
export function formatCountdown(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** More characters than this arriving in one change counts as a paste. */
const PASTE_JUMP = 10;
/**
 * The new text, or null when it was pasted. The context menu is hidden, but keyboards and hardware shortcuts can
 * still paste: a jump of several characters at once is not typing.
 */
export function acceptTyping(previous: string, next: string): string | null {
  return next.length - previous.length > PASTE_JUMP ? null : next;
}

/** What turning a protected app off opens. During a group challenge (OwnMinute Together) it is a break the group sees. */
export function turnOffTarget({ hardMode, activeChallenge }: { hardMode: boolean; activeChallenge: boolean }): 'locked' | 'break' | 'sheet' {
  if (hardMode) return 'locked';
  return activeChallenge ? 'break' : 'sheet';
}

const fold = (char: string) => char.normalize('NFKC').toLocaleLowerCase().replace(/[‘’ʻʼ`´]/, "'");

const HANGUL = /[\u3131-\u318e\uac00-\ud7a3]/;
const HAN_OR_KANA = /[\u3040-\u30ff\u3400-\u9fff]/;
/**
 * The text without the end that the keyboard is still turning into the right letter: Korean keyboards build each
 * syllable from parts, Japanese and Chinese ones first show kana or Latin letters. That is not a mistake yet.
 */
function settled(input: string, phrase: string): string {
  if (HANGUL.test(phrase)) return HANGUL.test(input.slice(-1)) ? input.slice(0, -1) : input;
  return HAN_OR_KANA.test(phrase) ? input.replace(/[a-zａ-ｚ'’\s\u3040-\u30ff]+$/i, '') : input;
}

/**
 * Typing-game feedback: how many leading characters of the phrase are typed correctly
 * (case and apostrophe style don't matter) and whether something wrong follows them.
 */
export function typingProgress(input: string, phrase: string): { correct: number; mistake: boolean } {
  const typed = input.normalize('NFC');
  let correct = 0;
  while (correct < typed.length && correct < phrase.length && fold(typed[correct]!) === fold(phrase[correct]!)) correct += 1;
  return { correct, mistake: settled(typed, phrase).trimEnd().length > correct };
}

// Hindi and Bengali signs that are drawn together with the letter before them, and the sign that joins two letters.
const JOINS_PREVIOUS = /[\u0900-\u0903\u093a-\u094f\u0951-\u0957\u0962\u0963\u0981-\u0983\u09bc\u09be-\u09cd\u09d7]/;
const JOINS_NEXT = /[\u094d\u09cd]/;
/** The phrase as typed, next and remaining text for three colours, never cut inside a Hindi or Bengali letter. */
export function typingParts(phrase: string, correct: number): { done: string; next: string; rest: string } {
  const inside = (at: number) => at > 0 && at < phrase.length && (JOINS_PREVIOUS.test(phrase[at]!) || JOINS_NEXT.test(phrase[at - 1]!));
  let start = correct;
  while (inside(start)) start -= 1;
  let end = Math.min(phrase.length, Math.max(correct, start) + 1);
  while (inside(end)) end += 1;
  return { done: phrase.slice(0, start), next: phrase.slice(start, end), rest: phrase.slice(end) };
}
