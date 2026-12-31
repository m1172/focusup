import { onboardingTranslations } from '../../../translations/onboarding';
import { asksForReason, cleanReason, limitReasonInput, REASON_GOALS, reasonKind, reasonText } from '../reason';

const own = (text: unknown) => cleanReason({ kind: 'own', text });

it('cleans typed text', () => {
  expect(own('  Qizim \n\n bilan   ko‘proq ')).toEqual({ kind: 'own', text: 'Qizim bilan ko‘proq' });
  expect(own(' \n ')).toBeNull();
  expect(own('a'.repeat(200))).toEqual({ kind: 'own', text: 'a'.repeat(80) });
});
it('never cuts an emoji in half or leaves a space at the end', () => {
  expect(limitReasonInput(`${'a'.repeat(79)}😀b`)).toBe(`${'a'.repeat(79)}😀`);
  expect(limitReasonInput(' a   b ')).toBe('a b ');
  expect(own(`${'a'.repeat(79)}😀b`)).toEqual({ kind: 'own', text: `${'a'.repeat(79)}😀` });
  expect(own(`${'a'.repeat(79)} b`)).toEqual({ kind: 'own', text: 'a'.repeat(79) });
});
it('refuses anything that is not a reason', () => {
  for (const bad of [null, undefined, 'sleep', [], {}, { kind: 'goal', key: 'unknown' }, { kind: 'goal' }, { kind: 'own', text: 3 }]) expect(cleanReason(bad)).toBeNull();
});
it('keeps only the known fields', () => {
  expect(cleanReason({ kind: 'goal', key: 'sleep', extra: 1 })).toEqual({ kind: 'goal', key: 'sleep' });
});
it('has text for every ready answer in uz, ru and en', () => {
  for (const locale of ['uz', 'ru', 'en'] as const) for (const key of REASON_GOALS) expect(onboardingTranslations[locale].goals).toHaveProperty(key);
});
it('asks once in onboarding, after an app is protected and the sheets are closed', () => {
  const ready = { onboarding: true, hadReason: false, added: true, busy: false };
  expect(asksForReason(ready)).toBe(true);
  for (const change of [{ onboarding: false }, { hadReason: true }, { added: false }, { busy: true }]) expect(asksForReason({ ...ready, ...change })).toBe(false);
});

it('uses the current language for a goal and leaves personal text alone', () => {
  const goal = { kind: 'goal', key: 'sleep' } as const;
  const typed = { kind: 'own', text: 'private words' } as const;
  expect(reasonKind(null)).toBe('none');
  expect(reasonKind(goal)).toBe('goal');
  expect(reasonKind(typed)).toBe('own');
  expect(reasonText(goal, (key) => key)).toBe('onboarding.goals.sleep');
  for (const locale of ['uz', 'ru', 'en'] as const) {
    const translate = () => onboardingTranslations[locale].goals.sleep;
    expect(reasonText(goal, translate)).toBe(translate());
    expect(reasonText(typed, translate)).toBe(typed.text);
  }
});
