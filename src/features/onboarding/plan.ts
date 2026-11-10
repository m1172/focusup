import { HOURS_PER_BOOK, targetMinutes, yearCost } from './dayBudget';

export type PlanTip = 'open' | 'block' | 'school' | 'work';

/** Under this age the schedule tip talks about school, from it on about work. */
export const ADULT_AGE = 18;

export type Plan = {
  /** Daily minutes after the cut. */
  target: number;
  /** Hours a year given back by going from today's habit to the target. */
  hoursBack: number;
  books: number;
  tips: PlanTip[];
};

/** What the plan step shows: the yearly gain and the three tips that fit the person's age. */
export function buildPlan(dailyMinutes: number, cut: number, age: number | null): Plan {
  const target = targetMinutes(dailyMinutes, cut);
  const hoursBack = Math.max(0, Math.round(yearCost(dailyMinutes).yearHours - yearCost(target).yearHours));
  return {
    target,
    hoursBack,
    books: Math.floor(hoursBack / HOURS_PER_BOOK),
    tips: ['open', 'block', age !== null && age < ADULT_AGE ? 'school' : 'work'],
  };
}
