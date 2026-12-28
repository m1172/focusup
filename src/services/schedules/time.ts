import type { FocusSchedule } from '../../types/app';

export function parseClock(value: string): number {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return Number.NaN;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

export function isScheduleActive(schedule: FocusSchedule, day: number, minuteOfDay: number): boolean {
  if (!schedule.enabled || schedule.start === schedule.end) return false;
  const start = parseClock(schedule.start);
  const end = parseClock(schedule.end);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return false;
  if (start < end) return schedule.weekdays.includes(day) && minuteOfDay >= start && minuteOfDay < end;
  if (minuteOfDay >= start) return schedule.weekdays.includes(day);
  if (minuteOfDay < end) return schedule.weekdays.includes((day + 6) % 7);
  return false;
}

/** Moves a clock time to the next (or previous) step on the grid, going round midnight. An unreadable time starts from the fallback. */
export function stepClock(value: string, direction: 1 | -1, stepMinutes = 15, fallback = '09:00'): string {
  const parsed = parseClock(value);
  const current = Number.isFinite(parsed) ? parsed : parseClock(fallback);
  const next = direction > 0 ? (Math.floor(current / stepMinutes) + 1) * stepMinutes : (Math.ceil(current / stepMinutes) - 1) * stepMinutes;
  const minutes = ((next % 1440) + 1440) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
