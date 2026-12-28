import type { FocusSchedule, SocialAppId } from '../../types/app';
import type { SleepPlan } from '../../services/protection/types';
import { sleepRoutine, validateSleepPlan } from '../../services/protection/engine';

/** What a row on the Protect tab says under its title: a text key with its values, and whether the rule is on. */
export type RoutineState = { on: boolean; key: string; params?: Record<string, string | number> };

const OFF: RoutineState = { on: false, key: 'simple.off' };

/** Sleep mode: the hours the apps are really closed, with the time before bed and after waking counted in. */
export function sleepState(sleep: SleepPlan): RoutineState {
  if (!sleep.enabled || !validateSleepPlan(sleep)) return OFF;
  const routine = sleepRoutine(sleep);
  return { on: true, key: 'simple.timeRange', params: { start: routine.start, end: routine.end } };
}

/** Schedules: the hours of the only one that is on, or how many are on. */
export function schedulesState(schedules: readonly FocusSchedule[]): RoutineState {
  const on = schedules.filter((item) => item.enabled);
  if (!on.length) return OFF;
  if (on.length === 1) return { on: true, key: 'simple.timeRange', params: { start: on[0]!.start, end: on[0]!.end } };
  return { on: true, key: 'simple.schedulesOn', params: { count: on.length } };
}

/** Daily limits: how many apps have one. */
export function limitsState(limits: Partial<Record<SocialAppId, number>>): RoutineState {
  const count = Object.values(limits).filter((minutes) => (minutes ?? 0) > 0).length;
  return count ? { on: true, key: 'simple.limitsOn', params: { count } } : { on: false, key: 'simple.limitsNone' };
}

/** One list instead of two: the apps Sleep mode closes, with the old "stay open" list taken out of it. */
export function sleepClosedApps(sleep: Pick<SleepPlan, 'apps' | 'allowedApps'>): SocialAppId[] {
  const closed = sleep.apps.filter((app) => !sleep.allowedApps.includes(app));
  return closed.length ? closed : [...sleep.apps];
}
