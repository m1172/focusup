import { createTurnOffWait } from '../turnOffWait';

it('ignores a close during typing and counts each decision only once', () => {
  const send = jest.fn();
  const wait = createTurnOffWait(send);
  wait.end('kept');
  expect(send).not.toHaveBeenCalled();
  const first = { reason: 'own', target: 'filter' } as const;
  wait.start(first);
  wait.start(first);
  wait.end('kept');
  wait.end('kept');
  const second = { reason: 'none', target: 'hard_mode' } as const;
  wait.start(second);
  wait.end('turned_off');
  expect(send.mock.calls).toEqual([
    ['turn_off_wait_started', first],
    ['turn_off_wait_ended', { ...first, result: 'kept' }],
    ['turn_off_wait_started', second],
    ['turn_off_wait_ended', { ...second, result: 'turned_off' }],
  ]);
});
