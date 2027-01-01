import { sentences } from '../format';

describe('sentences', () => {
  it('starts every sentence with a capital in all three languages', () => {
    expect(sentences('ota-onangiz bu ilovani ochmagan.')).toBe('Ota-onangiz bu ilovani ochmagan.');
    expect(sentences('родитель не открыл(а) это приложение.')).toBe('Родитель не открыл(а) это приложение.');
    expect(sentences('YouTube is closed right now. your parent set this time.')).toBe('YouTube is closed right now. Your parent set this time.');
  });
  it('leaves names and web addresses alone', () => {
    expect(sentences('Supervised by Aziza, see ownminute.app')).toBe('Supervised by Aziza, see ownminute.app');
  });
});
