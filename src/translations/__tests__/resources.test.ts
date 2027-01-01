import fs from 'fs';
import path from 'path';
import { resources } from '..';
import { LANGUAGES } from '../../utils/languages';
import { phraseMatches, typingProgress } from '../../features/protection/turnOffFriction';

const root = path.join(__dirname, '../../..');
const all = LANGUAGES.map((language) => language.id);

/** Every text by its dotted key; list items count too, so lists stay aligned. */
function texts(value: unknown, prefix = ''): Record<string, string> {
  if (typeof value === 'string') return { [prefix]: value };
  return Object.assign({}, ...Object.entries(value as object).map(([key, child]) => texts(child, prefix ? `${prefix}.${key}` : key)));
}
const english = texts(resources.en.translation);
/** What the code fills in or draws: {{names}}, <links> and line breaks. */
const marks = (text: string) => (text.match(/\{\{\w+\}\}|<\/?\w+>/g) ?? []).sort();

describe('translation resources', () => {
  it('has one set of texts for every language people can choose', () => {
    expect(Object.keys(resources).sort()).toEqual([...all].sort());
  });

  describe.each(all)('%s', (id) => {
    const own = texts(resources[id].translation);

    it('has every text and list item that English has, and none of its own', () => {
      expect(Object.keys(own).sort()).toEqual(Object.keys(english).sort());
    });

    it('has no empty texts', () => {
      expect(Object.keys(own).filter((key) => !own[key]!.trim())).toEqual([]);
    });

    it('keeps every placeholder and link', () => {
      expect(Object.keys(own).filter((key) => marks(own[key]!).join() !== marks(english[key]!).join())).toEqual([]);
    });

    it('is not left in English', () => {
      const same = Object.keys(own).filter((key) => own[key] === english[key] && english[key]!.length > 25);
      expect(id === 'en' ? [] : same).toEqual([]);
    });

    it('names only the store of the phone a price is shown on (Apple guideline 2.3.10)', () => {
      const apple = /apple|app store|iphone|\bios\b/i, google = /google|android|play store/i;
      const { billing } = resources[id].translation;
      expect(billing.renewIos).toMatch(/apple/i);
      expect(billing.renewIos).not.toMatch(google);
      expect(billing.renewAndroid).toMatch(/google play/i);
      expect(billing.renewAndroid).not.toMatch(apple);
      for (const key of ['otherStore', 'freeNote', 'deleteNotice', 'changeSubmitted', 'ownership', 'activating'] as const) {
        expect(billing[key]).not.toMatch(apple);
        expect(billing[key]).not.toMatch(google);
      }
    });

    it('has sentences that can be typed', () => {
      for (const phrase of [resources[id].translation.friction.phrase, resources[id].translation.together.break.phrase]) {
        expect(phrase).toBe(phrase.normalize('NFC'));
        expect(phraseMatches(phrase, phrase)).toBe(true);
        expect(typingProgress(phrase.normalize('NFD'), phrase)).toEqual({ correct: phrase.length, mistake: false });
      }
    });
  });
});

describe('texts outside the app’s own screens', () => {
  const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');
  const module = 'modules/focusup-protection';
  // Apple names Simplified Chinese by its script; Android still uses the former code of Indonesian.
  const apple = (id: string) => id === 'zh' ? 'zh-Hans' : id;
  const android = (id: string) => id === 'en' ? 'values' : id === 'id' ? 'values-in' : `values-${id}`;

  it('has the iOS permission texts in every language', () => {
    const { locales } = JSON.parse(read('app.json')).expo as { locales: Record<string, string> };
    expect(Object.keys(locales).sort()).toEqual(all.map(apple).sort());
    const keys = Object.keys(JSON.parse(read('locales/en.json')).ios);
    for (const file of Object.values(locales)) expect(Object.keys(JSON.parse(read(file)).ios)).toEqual(keys);
  });

  it.each(all)('has the blocking pages, the widget and the Android service in %s', (id) => {
    expect(read(`${module}/ios/ProtectionText.swift`)).toContain(`"${id}": [`);
    expect(read(`${module}/android/src/main/java/expo/modules/focusupprotection/ShieldText.kt`)).toContain(`"${id}" to ShieldText(`);
    expect(read('plugins/withFocusUpProtection.js')).toMatch(new RegExp(`^  '?${apple(id)}'?: '`, 'm'));
    const strings = (folder: string) => [...read(`${module}/android/src/main/res/${folder}/strings.xml`).matchAll(/name="(\w+)">([^<]+)</g)];
    expect(strings(android(id)).map((item) => item[1])).toEqual(strings('values').map((item) => item[1]));
  });

  it.each(all)('calls the Android service in the access guide what Android calls it in %s', (id) => {
    const label = /focusup_protection_label">([^<]+)</.exec(read(`${module}/android/src/main/res/${android(id)}/strings.xml`))?.[1];
    expect(resources[id].translation.simple.access.pic.service).toBe(label);
  });
});
