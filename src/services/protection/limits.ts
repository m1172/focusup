import type { SocialAppId } from '../../types/app';
import { AVAILABLE_APPS } from '../../features/apps/catalog';
import type { FocusUpAnalyticsEvent } from '../analytics/types';

export type ResetSchedule = { minute: number; previous?: number; switchAt?: number; startAt?: number };
export type FocusBlock = { platforms: SocialAppId[]; startedAt: number; endsAt: number };
export type Distractions = { focus: FocusBlock | null; jailed: SocialAppId[] };

export function validMinute(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 1440;
}
export function validReset(reset?: ResetSchedule): ResetSchedule {
  if (!reset || !validMinute(reset.minute)) return { minute: 0 };
  if (!Number.isSafeInteger(reset.switchAt)) return { minute: reset.minute };
  // A change that was taken back has no `previous`, but its `switchAt` still marks where the current period began.
  return {
    minute: reset.minute, switchAt: reset.switchAt,
    ...(validMinute(reset.previous) ? { previous: reset.previous } : {}),
    ...(Number.isSafeInteger(reset.startAt) ? { startAt: reset.startAt } : {}),
  };
}

// Use local calendar dates so crossing daylight saving doesn't shift the chosen hour.
export function limitWindow(reset: ResetSchedule, now = new Date()) {
  const pending = reset.switchAt !== undefined && now.getTime() < reset.switchAt;
  const minute = pending ? reset.previous ?? 0 : reset.minute;
  const at = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset,
    Math.floor(minute / 60), minute % 60).getTime();
  const day = at(0) > now.getTime() ? -1 : 0;
  return { start: pending ? Math.max(at(day), reset.startAt ?? 0) : Math.max(at(day), reset.switchAt ?? 0), end: pending ? reset.switchAt! : at(day + 1) };
}

export function changeReset(reset: ResetSchedule, minute: number, now = new Date()): ResetSchedule {
  if (!validMinute(minute) || reset.minute === minute) return reset;
  const previous = reset.switchAt && now.getTime() < reset.switchAt ? reset.previous ?? 0 : reset.minute;
  // Editing repeatedly must not move the end of the current period.
  const window = limitWindow(reset, now);
  if (previous === minute && reset.switchAt && reset.switchAt > now.getTime()) {
    return { minute, switchAt: reset.startAt };
  }
  return { minute, previous, switchAt: window.end, startAt: window.start };
}

export function savedUsage(events: FocusUpAnalyticsEvent[], id: SocialAppId, from: number, to: number) {
  let total = 0;
  for (const event of events) {
    if ((event.type !== 'SESSION_PAUSED' && event.type !== 'SESSION_ENDED') || event.platform !== id || event.timestamp < from) continue;
    for (const segment of event.segments) total += Math.max(0, Math.min(to, segment.end) - Math.max(from, segment.start));
  }
  return total;
}

export function selectedApps(ids: unknown): SocialAppId[] {
  return Array.isArray(ids) ? AVAILABLE_APPS.filter(id => ids.includes(id)) : [];
}

export function validFocus(focus?: FocusBlock | null, now = Date.now()): FocusBlock | null {
  if (!focus || !Number.isSafeInteger(focus.startedAt) || !Number.isSafeInteger(focus.endsAt) || focus.endsAt <= now) return null;
  const minutes = (focus.endsAt - focus.startedAt) / 60_000;
  const platforms = selectedApps(focus.platforms);
  return platforms.length && minutes >= 15 && minutes <= 120 && minutes % 5 === 0
    ? { platforms, startedAt: focus.startedAt, endsAt: focus.endsAt } : null;
}

export function blockReason(id: SocialAppId, state: Partial<Distractions>, now = Date.now()) {
  if (state.jailed?.includes(id)) return 'jail';
  return state.focus && state.focus.endsAt > now && state.focus.platforms.includes(id) ? 'focus' : null;
}
