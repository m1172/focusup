import type { OutboxItem } from '../../store/togetherStore';
import type { SocialAppId } from '../../types/app';

type BreakState = { localBreak: { id: string; app: SocialAppId } | null; /** When this break's opening ends; null when it is no longer open. */ endsAt: number | null; outbox: OutboxItem[]; now: number };
/** The break screen shows either the text to type or the break that runs. */
export function breakView({ localBreak, endsAt, outbox, now }: BreakState): { kind: 'choose' } | { kind: 'running'; app: SocialAppId; msLeft: number; waitingToSend: boolean } {
  if (!localBreak || endsAt === null || endsAt <= now) return { kind: 'choose' };
  return { kind: 'running', app: localBreak.app, msLeft: endsAt - now, waitingToSend: outbox.some((item) => item.type === 'break' && item.id === localBreak.id) };
}

const REASONS: Record<string, string> = {
  strictActive: 'together.break.errors.strict', groupBreakRunning: 'together.breakRunning', nativeUnavailable: 'together.break.errors.cannotBlock',
  selectProtectedApp: 'together.break.errors.notProtected', noChallenge: 'together.break.errors.noChallenge',
};
/** The text for what `takeGroupBreak` throws. */
export function breakErrorKey(error: unknown): string {
  return REASONS[error instanceof Error ? error.message : ''] ?? 'together.break.errors.unknown';
}
