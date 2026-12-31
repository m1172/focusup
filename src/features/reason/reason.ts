export const REASON_GOALS = ['family', 'sleep', 'learning', 'projects', 'sport', 'calm'] as const;
export const REASON_MAX = 80;
export type Reason = { kind: 'goal'; key: (typeof REASON_GOALS)[number] } | { kind: 'own'; text: string };
export type ReasonKind = 'none' | Reason['kind'];

export function cleanReason(value: unknown): Reason | null {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !('kind' in value)) return null;
  if (value.kind === 'goal' && 'key' in value) {
    const key = REASON_GOALS.find((goal) => goal === value.key);
    return key ? { kind: 'goal', key } : null;
  }
  if (value.kind !== 'own' || !('text' in value) || typeof value.text !== 'string') return null;
  const text = Array.from(value.text.trim().replace(/\s+/g, ' ')).slice(0, REASON_MAX).join('').trimEnd();
  return text ? { kind: 'own', text } : null;
}

export function reasonKind(reason: Reason | null): ReasonKind {
  return reason?.kind ?? 'none';
}

export function reasonText(reason: Reason, t: (key: string) => string): string {
  return reason.kind === 'own' ? reason.text : t(`onboarding.goals.${reason.key}`);
}

export function asksForReason({ onboarding, hadReason, added, busy }: { onboarding: boolean; hadReason: boolean; added: boolean; busy: boolean }): boolean {
  return onboarding && !hadReason && added && !busy;
}
