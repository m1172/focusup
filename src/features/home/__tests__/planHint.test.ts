import { showPlanHint } from '../PlanHintCard';

const shown = { paidOn: true, signedIn: true, role: 'none', tier: 'free', closed: false, startCardShowing: false };

describe('showPlanHint', () => {
  it('shows the reminder to a signed-in person without a plan', () => {
    expect(showPlanHint(shown)).toBe(true);
  });

  it('never shows while Pro is switched off', () => {
    expect(showPlanHint({ ...shown, paidOn: false })).toBe(false);
  });

  it('stays closed once the person closed it', () => {
    expect(showPlanHint({ ...shown, closed: true })).toBe(false);
  });

  it('does not show to someone who already has Pro or Family', () => {
    expect(showPlanHint({ ...shown, tier: 'pro' })).toBe(false);
    expect(showPlanHint({ ...shown, tier: 'family' })).toBe(false);
  });

  it('waits until the plan is known, so a subscriber never sees it flash', () => {
    expect(showPlanHint({ ...shown, tier: undefined })).toBe(false);
  });

  it('does not show on a supervised child phone, without an account, or beside the "Start here" card', () => {
    expect(showPlanHint({ ...shown, role: 'child' })).toBe(false);
    expect(showPlanHint({ ...shown, role: 'pending' })).toBe(false);
    expect(showPlanHint({ ...shown, signedIn: false })).toBe(false);
    expect(showPlanHint({ ...shown, startCardShowing: true })).toBe(false);
  });
});
