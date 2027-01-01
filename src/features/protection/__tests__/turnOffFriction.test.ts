import { formatCountdown, phraseMatches, secondsLeft, typingParts, typingProgress } from '../turnOffFriction';

const phrase = 'Men bu filtrni o‘z xohishim bilan o‘chiryapman va vaqtimni o‘zim nazorat qilaman';

describe('turn-off phrase', () => {
  it('accepts the sentence regardless of case, spacing, apostrophe style or a final full stop', () => {
    expect(phraseMatches(phrase, phrase)).toBe(true);
    expect(phraseMatches("men bu filtrni o'z xohishim bilan  o'chiryapman va vaqtimni o'zim nazorat qilaman.", phrase)).toBe(true);
    expect(phraseMatches('MEN BU FILTRNI OʻZ XOHISHIM BILAN OʻCHIRYAPMAN VA VAQTIMNI OʻZIM NAZORAT QILAMAN', phrase)).toBe(true);
  });

  it('rejects partial or different text', () => {
    expect(phraseMatches('Men bu filtrni o‘chiryapman', phrase)).toBe(false);
    expect(phraseMatches('', phrase)).toBe(false);
    expect(phraseMatches(phrase + ' hozir', phrase)).toBe(false);
  });
});

describe('one-minute wait', () => {
  it('counts down whole seconds and stops at zero', () => {
    expect(secondsLeft(61_000, 1_000)).toBe(60);
    expect(secondsLeft(61_000, 60_500)).toBe(1);
    expect(secondsLeft(61_000, 90_000)).toBe(0);
  });

  it('formats the countdown', () => {
    expect(formatCountdown(60)).toBe('1:00');
    expect(formatCountdown(7)).toBe('0:07');
  });
});

describe('typing game progress', () => {
  it('counts correct leading characters and flags the first mistake', () => {
    expect(typingProgress('', phrase)).toEqual({ correct: 0, mistake: false });
    expect(typingProgress('men bu', phrase)).toEqual({ correct: 6, mistake: false });
    expect(typingProgress("Men bu filtrni o'z", phrase)).toEqual({ correct: 18, mistake: false });
    expect(typingProgress('Men bx', phrase)).toEqual({ correct: 5, mistake: true });
    expect(typingProgress(phrase, phrase).correct).toBe(phrase.length);
  });
});

describe('typing in other scripts', () => {
  it('accepts full-width and unaccented forms of the same letters', () => {
    expect(phraseMatches('１日休憩して、明日戻ります', '1日休憩して、明日戻ります。')).toBe(true);
    expect(phraseMatches('今天没忍住。休息1天,明天回来', '今天没忍住。休息1天，明天回来。')).toBe(true);
    expect(phraseMatches('यह फ़िल्टर'.normalize('NFD'), 'यह फ़िल्टर'.normalize('NFC'))).toBe(true);
  });
  it('does not call a letter wrong while the keyboard is still building it', () => {
    const korean = '스스로 끈다';
    for (const step of ['ㅅ', '스', '슷', '스스', '스슬', '스스로']) expect(typingProgress(step, korean).mistake).toBe(false);
    expect(typingProgress('가나', korean).mistake).toBe(true);
    for (const step of ['j', 'じ', 'じぶんn', '自分']) expect(typingProgress(step, '自分の意思').mistake).toBe(false);
    for (const step of ['wo', "wo zi'yuan", '我自']) expect(typingProgress(step, '我自愿关闭').mistake).toBe(false);
    expect(typingProgress('他', '我自愿关闭').mistake).toBe(true);
  });
  it('never cuts a joined Hindi or Bengali letter between two colours', () => {
    const phrase = 'फ़िल्टर';
    for (let at = 0; at <= phrase.length; at += 1) {
      const { done, next, rest } = typingParts(phrase, at);
      expect(done + next + rest).toBe(phrase);
      expect(next).not.toMatch(/^[\u093c-\u094d]/);
      expect(rest).not.toMatch(/^[\u093c-\u094d]/);
    }
    expect(typingParts('abc', 1)).toEqual({ done: 'a', next: 'b', rest: 'c' });
    expect(typingParts('abc', 3)).toEqual({ done: 'abc', next: '', rest: '' });
  });
});
