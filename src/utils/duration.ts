import type { Locale } from '../types/app';
import { durationUnits, formatDuration } from './formatDuration';

export function formatDurationMs(durationMs: number, locale: Locale): string {
  const minutes = Math.floor(durationMs / 60_000);
  return durationMs > 0 && minutes === 0 ? durationUnits[locale].lessThanMinute : formatDuration(Math.max(0, minutes), locale);
}
