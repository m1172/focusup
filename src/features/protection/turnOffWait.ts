import type { ReasonKind } from '../reason/reason';

export type TurnOffTargetKind = 'app' | 'filter' | 'extra' | 'hard_mode';
type Wait = { reason: ReasonKind; target: TurnOffTargetKind };
type Result = 'kept' | 'turned_off';
type Send = (event: 'turn_off_wait_started' | 'turn_off_wait_ended', properties: Wait & { result?: Result }) => void;

export function createTurnOffWait(send: Send) {
  let active: Wait | null = null;
  return {
    start(wait: Wait) {
      if (active) return;
      active = wait;
      send('turn_off_wait_started', wait);
    },
    end(result: Result) {
      if (!active) return;
      const wait = active;
      active = null;
      send('turn_off_wait_ended', { ...wait, result });
    },
  };
}
