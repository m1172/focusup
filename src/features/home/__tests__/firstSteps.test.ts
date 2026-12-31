import { firstSteps } from '../firstSteps';

const none = { opened: false, blocked: false, limitSet: false };
const all = { opened: true, blocked: true, limitSet: true };

describe('firstSteps', () => {
  it('shows all three steps to a new user and points at the first one', () => {
    const view = firstSteps({ stage: 'new', ...none });
    expect(view.show).toBe('steps');
    expect(view.steps.map((step) => step.id)).toEqual(['open', 'block', 'limit']);
    expect(view.doneCount).toBe(0);
    expect(view.next).toBe('open');
    expect(view.nextStage).toBe('seen');
  });

  it('points at the first step that is still open, in order', () => {
    expect(firstSteps({ stage: 'seen', ...none, opened: true }).next).toBe('block');
    expect(firstSteps({ stage: 'seen', opened: true, blocked: true, limitSet: false }).next).toBe('limit');
    // A later step done first does not move the pointer past an earlier open one.
    const view = firstSteps({ stage: 'seen', opened: false, blocked: false, limitSet: true });
    expect(view.next).toBe('open');
    expect(view.doneCount).toBe(1);
  });

  it('never shows the card to someone who had done everything before it appeared', () => {
    const view = firstSteps({ stage: 'new', ...all });
    expect(view.show).toBe('none');
    expect(view.nextStage).toBe('finished');
  });

  it('shows the "all set" card once to someone who finished while the card was showing', () => {
    const view = firstSteps({ stage: 'seen', ...all });
    expect(view.show).toBe('done');
    expect(view.next).toBeNull();
    expect(view.doneCount).toBe(3);
  });

  it('stays gone once finished, even if a step is undone later', () => {
    expect(firstSteps({ stage: 'finished', ...all }).show).toBe('none');
    const view = firstSteps({ stage: 'finished', ...none });
    expect(view.show).toBe('none');
    expect(view.nextStage).toBe('finished');
  });

  it('comes back as steps, not as "all set", if a step is undone before the card was closed', () => {
    expect(firstSteps({ stage: 'seen', opened: true, blocked: false, limitSet: true }).show).toBe('steps');
  });

  it('asks for protection first where the real app opens (Android)', () => {
    const view = firstSteps({ stage: 'new', opened: false, blocked: false, limitSet: false, realApps: true });
    expect(view.steps.map((step) => step.id)).toEqual(['block', 'open', 'limit']);
    expect(view.next).toBe('block');
  });
});
