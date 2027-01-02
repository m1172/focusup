import { pluralForm, withCount } from '../plural';

const ru = ['тренировка', 'тренировки', 'тренировок'];
const en = ['workout', 'workouts', 'workouts'];

describe('pluralForm', () => {
  it('follows Russian plural rules', () => {
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111].map((n) => pluralForm('ru', n, ru))).toEqual([
      'тренировка', 'тренировки', 'тренировки', 'тренировок', 'тренировок', 'тренировок', 'тренировок', 'тренировка', 'тренировки', 'тренировок', 'тренировка', 'тренировок',
    ]);
  });
  it('uses singular for zero too in French and Portuguese', () => {
    expect([0, 1, 2].map((n) => pluralForm('fr', n, ['jour', 'jours', 'jours']))).toEqual(['jour', 'jour', 'jours']);
    expect([0, 1, 2].map((n) => pluralForm('pt', n, ['dia', 'dias', 'dias']))).toEqual(['dia', 'dia', 'dias']);
  });
  it('uses singular only for one in English and Uzbek', () => {
    expect(withCount('en', 1, en)).toBe('1 workout');
    expect(withCount('en', 0, en)).toBe('0 workouts');
    expect(withCount('de', 0, ['Tag', 'Tage', 'Tage'])).toBe('0 Tage');
    expect(withCount('uz', 2, ['ta mashg‘ulot', 'ta mashg‘ulot', 'ta mashg‘ulot'])).toBe('2 ta mashg‘ulot');
  });
});
