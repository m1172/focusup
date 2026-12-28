export type FirstStepId = 'open' | 'block' | 'limit';

/** `new`: never shown. `seen`: the card has been on Home. `finished`: gone for good. Kept on this phone only. */
export type FirstStepsStage = 'new' | 'seen' | 'finished';

export type FirstStepsInput = {
  stage: FirstStepsStage;
  /** A clean app has been opened inside Vaqtim at least once. */
  opened: boolean;
  /** A real app is blocked right now (isRealAppBlocked). */
  blocked: boolean;
  /** A daily limit is set for at least one app. */
  limitSet: boolean;
};

export type FirstSteps = {
  /** `steps`: the checklist. `done`: the one-time "all set" card. `none`: nothing. */
  show: 'none' | 'steps' | 'done';
  steps: { id: FirstStepId; done: boolean }[];
  doneCount: number;
  /** The first step still to do. */
  next: FirstStepId | null;
  /** The stage to save after showing this. */
  nextStage: FirstStepsStage;
};

/**
 * The "Start here" card on Home. Someone who already did all three steps before the card ever showed never
 * sees it; someone who finishes them while it is showing gets the "all set" card once.
 */
export function firstSteps({ stage, opened, blocked, limitSet }: FirstStepsInput): FirstSteps {
  const steps: FirstSteps['steps'] = [{ id: 'open', done: opened }, { id: 'block', done: blocked }, { id: 'limit', done: limitSet }];
  const doneCount = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done)?.id ?? null;
  const base = { steps, doneCount, next };
  if (stage === 'finished') return { ...base, show: 'none', nextStage: 'finished' };
  if (next === null) return stage === 'seen' ? { ...base, show: 'done', nextStage: 'seen' } : { ...base, show: 'none', nextStage: 'finished' };
  return { ...base, show: 'steps', nextStage: 'seen' };
}
