import { resources } from '../../../translations';
import type { OutboxItem } from '../../../store/togetherStore';
import { acceptTyping, phraseMatches, turnOffTarget, typingProgress } from '../../protection/turnOffFriction';
import { breakErrorKey, breakView } from '../breakView';

const phrases = {
  en: "I couldn't control myself today. I'm taking a 1-day break and coming back tomorrow.",
  uz: "Men bugun o'zimni tuta olmadim. 1 kunlik tanaffus olaman va ertaga qaytaman.",
  ru: 'Сегодня я не могу удержаться. Беру перерыв на 1 день и вернусь завтра.',
};

it('uses the agreed texts', () => {
  for (const language of ['uz', 'ru', 'en'] as const) expect(resources[language].translation.together.break.phrase).toBe(phrases[language]);
});

it('refuses pasting', () => {
  expect(acceptTyping('', phrases.en)).toBeNull();
  expect(acceptTyping('Men', phrases.uz)).toBeNull();
  expect(acceptTyping('Men', 'Men ')).toBe('Men ');
  // A keyboard may finish a word.
  expect(acceptTyping('', 'Сегодня ')).toBe('Сегодня ');
  expect(acceptTyping(phrases.en, '')).toBe('');
});

it('matches each phrase as typed on a phone', () => {
  for (const phrase of Object.values(phrases)) {
    const typed = phrase.replace(/'/g, '’').toLowerCase().replace(/\.$/, '');
    expect(phraseMatches(typed, phrase)).toBe(true);
    expect(typingProgress(typed, phrase)).toEqual({ correct: phrase.length - 1, mistake: false });
    expect(phraseMatches(phrase.slice(0, 40), phrase)).toBe(false);
  }
});

it('shows the time left, and whether the text still waits', () => {
  const localBreak = { id: 'b1', app: 'instagram' as const };
  const waiting: OutboxItem[] = [{ userId: 'u', groupId: 'g', type: 'break', id: 'b1', app: 'instagram', startedAt: 0, body: 'text' }];
  expect(breakView({ localBreak, endsAt: 5000, outbox: waiting, now: 2000 })).toEqual({ kind: 'running', app: 'instagram', msLeft: 3000, waitingToSend: true });
  expect(breakView({ localBreak, endsAt: 5000, outbox: [], now: 2000 })).toMatchObject({ waitingToSend: false });
  expect(breakView({ localBreak, endsAt: 5000, outbox: [{ ...waiting[0]!, id: 'old' } as OutboxItem], now: 2000 })).toMatchObject({ waitingToSend: false });
  expect(breakView({ localBreak, endsAt: 5000, outbox: [], now: 5000 })).toEqual({ kind: 'choose' });
  expect(breakView({ localBreak, endsAt: null, outbox: [], now: 0 })).toEqual({ kind: 'choose' });
  expect(breakView({ localBreak: null, endsAt: 5000, outbox: [], now: 0 })).toEqual({ kind: 'choose' });
});

it('leads to the break screen only during a challenge', () => {
  expect(turnOffTarget({ hardMode: true, activeChallenge: true })).toBe('locked');
  expect(turnOffTarget({ hardMode: false, activeChallenge: true })).toBe('break');
  expect(turnOffTarget({ hardMode: false, activeChallenge: false })).toBe('sheet');
});

it('explains why a break did not start', () => {
  const keys = ['strictActive', 'groupBreakRunning', 'nativeUnavailable', 'selectProtectedApp', 'noChallenge', 'boom'].map((message) => breakErrorKey(new Error(message)));
  expect(new Set(keys).size).toBe(6);
  for (const language of ['uz', 'ru', 'en'] as const) for (const key of keys) {
    const text = key.split('.').reduce<unknown>((tree, part) => (tree as Record<string, unknown> | undefined)?.[part], resources[language].translation);
    expect([key, typeof text]).toEqual([key, 'string']);
  }
});
