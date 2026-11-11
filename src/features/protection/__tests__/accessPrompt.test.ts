import i18n from '../../../i18n';
import { accessPrivacy, accessSteps, askAccess, setAccessPromptHost, type PendingAccess } from '../accessPrompt';

describe('the access page before a system permission', () => {
  afterEach(async () => { setAccessPromptHost(null); await i18n.changeLanguage('uz'); });

  it('lists three short steps for each phone, with the app name in them', async () => {
    await i18n.changeLanguage('en');
    expect(accessSteps('needsPermission', 'Instagram', true)).toEqual(['Allow Screen Time', 'Tick Instagram under Social', 'Tap Save']);
    expect(accessSteps('needsSelection', 'YouTube', true)).toEqual(['Open Social in Apple’s list', 'Tick YouTube', 'Tap Save']);
    expect(accessSteps('needsPermission', 'Instagram', false)).toEqual(['Open Downloaded apps', 'Tap Vaqtim protection', 'Turn it on']);
  });
  it('has the steps in every language', async () => {
    for (const language of ['uz', 'ru', 'en']) {
      await i18n.changeLanguage(language);
      for (const ios of [true, false]) expect(accessSteps('needsPermission', 'TikTok', ios)).toHaveLength(3);
      expect(accessSteps('needsSelection', 'TikTok', true)).toHaveLength(3);
    }
  });
  it('says on Android that the Reels and Shorts screens are checked, and never that the screen is not read', async () => {
    for (const language of ['uz', 'ru', 'en']) {
      await i18n.changeLanguage(language);
      const text = accessPrivacy('needsPermission', false)!;
      expect(text).toContain('Reels');
      expect(text).toContain('Shorts');
      expect(text).not.toMatch(/screen content|ekran mazmuni|содержимое экрана/i);
    }
  });
  it('shows no privacy line when only the app has to be chosen', () => {
    expect(accessPrivacy('needsSelection', true)).toBeUndefined();
  });
  it('returns null without a mounted page, so the caller can fall back to an alert', () => {
    expect(askAccess({ title: 'a', steps: [], action: 'b' })).toBeNull();
  });
  it('hands the request to the mounted page and resolves with its answer', async () => {
    let shown: PendingAccess | null = null;
    setAccessPromptHost((request) => { shown = request; });
    const answer = askAccess({ title: 'Lock Instagram', steps: ['one'], action: 'Continue' });
    expect(shown!.title).toBe('Lock Instagram');
    shown!.resolve(true);
    await expect(answer).resolves.toBe(true);
  });
});
