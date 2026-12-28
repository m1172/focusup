import { descenderRoom } from '../descenderRoom';

/** How far the lowest letter ("g") reaches below the line in every bundled Manrope weight, per point of text. */
const LOWEST_LETTER = 0.255;
/** The part of a line below the baseline on Android, which cuts a line shorter than the font's own from both ends. */
const below = (fontSize: number, lineHeight: number) => 0.3 * fontSize + Math.min(0, lineHeight - 1.366 * fontSize) / 2;

test.each([[32, 38], [30, 36], [18, 23], [20, 25], [48, 52], [60, 68]])('a %i/%i title has room for the bottom of "y" and "g"', (fontSize, lineHeight) => {
  const style = descenderRoom({ fontSize, lineHeight }, 1);
  expect(below(fontSize, lineHeight) + Number(style?.paddingBottom)).toBeGreaterThanOrEqual(LOWEST_LETTER * fontSize);
});

test('the extra room does not move anything around the text', () => {
  expect(descenderRoom({ fontSize: 32, lineHeight: 38 }, 1)).toEqual({ paddingBottom: 2, marginBottom: -2 });
  expect(descenderRoom({ fontSize: 32, lineHeight: 38, marginBottom: 10, paddingBottom: 4 }, 1)).toEqual({ paddingBottom: 6, marginBottom: 8 });
  expect(descenderRoom({ fontSize: 32, lineHeight: 38, margin: 5, marginVertical: 10, padding: 1, paddingVertical: 4 }, 1)).toEqual({ paddingBottom: 6, marginBottom: 8 });
});

test('grows with the text size chosen on the phone', () => {
  expect(Number(descenderRoom({ fontSize: 32, lineHeight: 38 }, 2)?.paddingBottom)).toBeGreaterThanOrEqual(2 * 1.4);
});

test('text that already fits, or whose size is fixed by the screen, is left alone', () => {
  expect(descenderRoom({ fontSize: 16, lineHeight: 24 }, 1)).toBeNull();
  expect(descenderRoom({ fontSize: 32 }, 1)).toBeNull();
  expect(descenderRoom(undefined, 1)).toBeNull();
  expect(descenderRoom({ fontSize: 32, lineHeight: 38, height: 38 }, 1)).toBeNull();
  expect(descenderRoom({ fontSize: 32, lineHeight: 38, marginBottom: 'auto' }, 1)).toBeNull();
});
