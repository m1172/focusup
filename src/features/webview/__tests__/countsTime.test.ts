import { countsTime } from '../countsTime';

const open = { active: true, pageReady: true, showProtection: false, linkSheetVisible: false };

test('time counts while the page is on screen, whether or not the app is added on the Protect tab', () => {
  expect(countsTime(open)).toBe(true);
});

test('time does not count while the page is hidden, still loading or covered', () => {
  expect(countsTime({ ...open, active: false })).toBe(false);
  expect(countsTime({ ...open, pageReady: false })).toBe(false);
  expect(countsTime({ ...open, showProtection: true })).toBe(false);
  expect(countsTime({ ...open, linkSheetVisible: true })).toBe(false);
});
