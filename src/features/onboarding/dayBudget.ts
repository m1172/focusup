import type { Locale } from '../../types/app';
import { pluralForm } from '../../utils/plural';
import { timeEquivalents } from '../statistics/timeEquivalents';

/** Onboarding is focused on the three apps FocusUp targets first. */
export const ONBOARDING_APPS = ['instagram', 'youtube', 'tiktok'] as const;
export type OnboardingAppId = (typeof ONBOARDING_APPS)[number];

/**
 * The 24-hour day shown during onboarding: 8 hours of sleep, 8 of work or study, and the
 * 8 that are actually yours. Every assumption lives here so the reveal footnote can state them plainly.
 */
export const SLEEP_HOURS = 8;
export const WORK_HOURS = 8;
export const FREE_HOURS = 24 - SLEEP_HOURS - WORK_HOURS;
export const MIN_APP_MINUTES = 15;
export const MAX_APP_MINUTES = 480;
export const HOURS_PER_BOOK = 7;
export const MINUTES_PER_WORKOUT = 45;
export const HOURS_PER_EVENING = 3;
const DAY_MINUTES = 24 * 60;
const FREE_MINUTES = FREE_HOURS * 60;
const SLEEP_MINUTES = SLEEP_HOURS * 60;
const DAYS_PER_YEAR = 365.25;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** How one day splits, in minutes. Social media comes out of free time first, then out of sleep. */
export type DayBudget = {
  sleep: number;
  work: number;
  social: number;
  free: number;
  /** Sleep minutes social media eats once free time runs out. */
  sleepLost: number;
  /** Share of the free hours spent on social media, 0–1. */
  freeShare: number;
};

export function splitDay(dailyMinutes: number): DayBudget {
  const social = clamp(Math.round(dailyMinutes), 0, FREE_MINUTES + SLEEP_MINUTES);
  const sleepLost = Math.max(0, social - FREE_MINUTES);
  return {
    sleep: SLEEP_MINUTES - sleepLost,
    work: WORK_HOURS * 60,
    social,
    free: Math.max(0, FREE_MINUTES - social),
    sleepLost,
    freeShare: Math.min(1, social / FREE_MINUTES),
  };
}

/** What a year of that habit adds up to. */
export type YearCost = {
  weekHours: number;
  yearHours: number;
  /** Whole free days (FREE_HOURS each) a year spent on social media. */
  freeDays: number;
  books: number;
  workouts: number;
  evenings: number;
};

export function yearCost(dailyMinutes: number): YearCost {
  const yearHours = (clamp(dailyMinutes, 0, DAY_MINUTES) / 60) * DAYS_PER_YEAR;
  return {
    weekHours: (yearHours / DAYS_PER_YEAR) * 7,
    yearHours,
    freeDays: yearHours / FREE_HOURS,
    books: Math.floor(yearHours / HOURS_PER_BOOK),
    workouts: Math.floor((yearHours * 60) / MINUTES_PER_WORKOUT),
    evenings: Math.floor(yearHours / HOURS_PER_EVENING),
  };
}

/** Share of waking hours (24 h minus sleep) spent on social media, 0–1. */
export function wakingShare(dailyMinutes: number) {
  return Math.min(1, clamp(dailyMinutes, 0, DAY_MINUTES) / (DAY_MINUTES - SLEEP_MINUTES));
}

/** Weeks-ahead grid. No life expectancy is assumed: the grid only covers the next few years. */
export const WEEKS_PER_YEAR = 52;
export const HORIZON_YEARS = [1, 5, 10] as const;
export type HorizonYears = (typeof HORIZON_YEARS)[number];
export const MIN_AGE = 13;
export const MAX_AGE = 79;

/** How the weeks of the next `years` split. `scrolling + sleep + remaining === total`. */
export type WeeksAhead = {
  total: number;
  /** Weeks spent scrolling at today's daily habit. */
  scrolling: number;
  /** Weeks spent asleep. */
  sleep: number;
  /** Weeks for everything else. */
  remaining: number;
  /** `scrolling` as years. */
  scrollingYears: number;
};

/** Splits the coming weeks the same way `splitDay` splits one day: scrolling comes out of free time, then sleep. */
export function weeksAhead(years: number, dailyMinutes: number): WeeksAhead {
  const total = Math.round(clamp(years, 0, 100) * WEEKS_PER_YEAR);
  const day = splitDay(dailyMinutes);
  const scrolling = Math.round((total * day.social) / DAY_MINUTES);
  const sleep = Math.min(total - scrolling, Math.round((total * day.sleep) / DAY_MINUTES));
  return { total, scrolling, sleep, remaining: total - scrolling - sleep, scrollingYears: scrolling / WEEKS_PER_YEAR };
}

/** One run of same-coloured cells in a row of the weeks grid. */
export type GridRun = { row: number; start: number; length: number; kind: 'scrolling' | 'sleep' | 'remaining' };

/** Lays the weeks out in rows of `columns`, scrolling first so it is what the eye meets, as per-row runs. */
export function weekGridRuns(weeks: WeeksAhead, columns: number): GridRun[] {
  const runs: GridRun[] = [];
  let cursor = 0;
  for (const kind of ['scrolling', 'sleep', 'remaining'] as const) {
    let left = weeks[kind];
    while (left > 0) {
      const row = Math.floor(cursor / columns);
      const start = cursor % columns;
      const length = Math.min(left, columns - start);
      runs.push({ row, start, length, kind });
      cursor += length;
      left -= length;
    }
  }
  return runs;
}

/** What `years` of the daily habit could be instead, split the way `timeEquivalents` does. */
export type Instead = { hours: number; books: number; workouts: number; evenings: number };

export function insteadOf(dailyMinutes: number, years: number): Instead {
  const minutes = clamp(dailyMinutes, 0, DAY_MINUTES) * DAYS_PER_YEAR * Math.max(0, years);
  const { readingHours, readingMinutes, workouts } = timeEquivalents(minutes);
  const restMinutes = Math.max(0, minutes - readingMinutes - workouts * MINUTES_PER_WORKOUT);
  return {
    hours: Math.floor(minutes / 60),
    books: Math.floor(readingHours / HOURS_PER_BOOK),
    workouts,
    evenings: Math.floor(restMinutes / 60 / HOURS_PER_EVENING),
  };
}

/** Daily minutes after cutting by `cut` (0–1), rounded to 15 minutes; never below 15. */
export function targetMinutes(dailyMinutes: number, cut: number) {
  return Math.max(15, Math.round((dailyMinutes * (1 - clamp(cut, 0, 1))) / 15) * 15);
}

/** Free days a year given back by dropping from `dailyMinutes` to the rounded target. */
export function reclaimedFreeDays(dailyMinutes: number, cut: number) {
  return Math.max(0, yearCost(dailyMinutes).freeDays - yearCost(targetMinutes(dailyMinutes, cut)).freeDays);
}

/** The mark between thousands; where it is a comma the decimal mark is a point, and the other way round. */
function thousandsMark(locale: Locale | string) {
  if (['uz', 'ru', 'fr'].includes(locale)) return ' ';
  return ['es', 'de', 'pt', 'tr', 'id'].includes(locale) ? '.' : ',';
}

/** "22,812" in English, "22 812" in Russian and Uzbek, "22.812" in German. Avoids Intl, which Hermes may not ship. */
export function formatInteger(value: number, locale: Locale | string) {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, thousandsMark(locale));
}

/**
 * Word form for a possibly fractional count. Russian uses the genitive singular for fractions
 * ("6,5 года") and French and Portuguese the singular below two; otherwise it follows the [one, few, many]
 * forms used across the app.
 */
export function unitFor(locale: Locale | string, display: string, forms: readonly string[]) {
  const mark = thousandsMark(locale);
  const n = Number(display.replace(/\s/g, '').split(mark).join('').replace(',', '.'));
  if (!Number.isInteger(n) && locale === 'ru') return forms[1];
  if (!Number.isInteger(n) && locale !== 'fr' && locale !== 'pt') return forms[2];
  return pluralForm(locale, n, forms);
}

/** Tap-to-pick answer ranges: [from, to) with the value a tap selects. `to` of the last one is open. */
export type AnswerRange = { from: number; to: number; pick: number };

export const MINUTE_ANSWERS: AnswerRange[] = [
  { from: 0, to: 30, pick: 15 },
  { from: 30, to: 60, pick: 45 },
  { from: 60, to: 120, pick: 90 },
  { from: 120, to: 180, pick: 150 },
  { from: 180, to: 240, pick: 210 },
  { from: 240, to: Infinity, pick: 300 },
];

export function answerFor(value: number, answers: AnswerRange[]) {
  return answers.findIndex((a) => value >= a.from && value < a.to);
}
