import { buildPlan } from '../plan';

describe('buildPlan', () => {
  it('halves the daily time and counts the hours given back in a year', () => {
    const plan = buildPlan(120, 0.5, 25);
    expect(plan.target).toBe(60);
    expect(plan.hoursBack).toBe(365);
    expect(plan.books).toBe(52);
  });

  it('suggests a school schedule under 18 and a work schedule from 18', () => {
    expect(buildPlan(90, 0.5, 15).tips).toEqual(['open', 'block', 'school']);
    expect(buildPlan(90, 0.5, 17).tips[2]).toBe('school');
    expect(buildPlan(90, 0.5, 18).tips[2]).toBe('work');
    expect(buildPlan(90, 0.5, null).tips[2]).toBe('work');
  });

  it('gives back nothing when the habit is already at the floor', () => {
    expect(buildPlan(15, 0.5, 30).hoursBack).toBe(0);
  });
});
