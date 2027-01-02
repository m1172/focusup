import type { Locale } from '../types/app';

// Uzbek and some others read as words ("4 soat 30 minut"); the rest keep compact units ("4ч 30м", "4h 30m").
// No unit ends in a full stop: a duration is often the last word of a sentence.
export const durationUnits: Record<Locale, { hour: string; minute: string; lessThanMinute: string }> = {
  uz: { hour: ' soat', minute: ' minut', lessThanMinute: '<1 minut' },
  ru: { hour: 'ч', minute: 'м', lessThanMinute: '<1 мин' },
  en: { hour: 'h', minute: 'm', lessThanMinute: '<1 min' },
  es: { hour: ' h', minute: ' min', lessThanMinute: '<1 min' },
  fr: { hour: ' h', minute: ' min', lessThanMinute: '<1 min' },
  de: { hour: ' Std', minute: ' Min', lessThanMinute: '<1 Min' },
  pt: { hour: ' h', minute: ' min', lessThanMinute: '<1 min' },
  tr: { hour: ' sa', minute: ' dk', lessThanMinute: '<1 dk' },
  id: { hour: ' jam', minute: ' mnt', lessThanMinute: '<1 mnt' },
  hi: { hour: ' घं', minute: ' मि', lessThanMinute: '<1 मि' },
  bn: { hour: ' ঘণ্টা', minute: ' মিনিট', lessThanMinute: '<1 মিনিট' },
  zh: { hour: '小时', minute: '分钟', lessThanMinute: '<1分钟' },
  ja: { hour: '時間', minute: '分', lessThanMinute: '1分未満' },
  ko: { hour: '시간', minute: '분', lessThanMinute: '1분 미만' },
};

export function formatDuration(totalMinutes: number, locale: Locale): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const unit = durationUnits[locale];
  if (hours === 0) return `${minutes}${unit.minute}`;
  return minutes === 0 ? `${hours}${unit.hour}` : `${hours}${unit.hour} ${minutes}${unit.minute}`;
}
