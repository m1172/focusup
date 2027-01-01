import i18n from '../../../i18n';
import { LANGUAGES } from '../../../utils/languages';
import { accessPages, accessPrivacy, accessSteps, askAccess, batterySteps, usageSteps, type GuideStep, setAccessPromptHost, type PendingAccess } from '../accessPrompt';

describe('the access page before a system permission', () => {
  afterEach(async () => { setAccessPromptHost(null); await i18n.changeLanguage('uz'); });

  const texts = (steps: GuideStep[]) => steps.map((step) => step.text);
  const pictures = (steps: GuideStep[]) => steps.map((step) => step.picture?.kind ?? null);

  it('shows on Android what each Settings screen looks like, up to the full-control warning and the way back', async () => {
    await i18n.changeLanguage('en');
    const steps = accessSteps('needsPermission', 'instagram', false);
    expect(texts(steps)).toEqual(['Tap OwnMinute protection. It is under “Downloaded apps” or “Installed apps”', 'Turn on the switch', 'Android warns about full control. Tap Allow', 'Come back to OwnMinute']);
    expect(pictures(steps)).toEqual(['row', 'switch', 'buttons', null]);
    expect(steps[2]!.note).toContain('same warning');
  });
  it("draws Apple's app list, but never Apple's own permission question", async () => {
    await i18n.changeLanguage('en');
    const steps = accessSteps('needsPermission', 'instagram', true);
    expect(texts(steps)).toEqual(['Allow Screen Time', 'Open Social and tick Instagram', 'Tap Save at the top']);
    expect(pictures(steps)).toEqual([null, 'appleList', 'appleSave']);
    expect(pictures(accessSteps('needsSelection', 'youtube', true))).toEqual(['appleList', 'appleSave']);
  });
  it('has every guide in every language', async () => {
    const seen = new Set<string>();
    for (const { id: language } of LANGUAGES) {
      await i18n.changeLanguage(language);
      const guides = [accessSteps('needsPermission', 'tiktok', false), accessSteps('needsPermission', 'tiktok', true), accessSteps('needsSelection', 'tiktok', true), batterySteps(), usageSteps()];
      const words = guides.flat().flatMap((step) => [step.text, step.note ?? '', ...Object.values(step.picture ?? {})]);
      expect(words.filter((word) => String(word).includes('simple.access'))).toEqual([]);
      seen.add(texts(guides[0]!).join());
    }
    expect(seen.size).toBe(LANGUAGES.length);
  });
  it('gives the Android guide its own page after the privacy text; iPhone keeps one page', () => {
    const steps = accessSteps('needsPermission', 'instagram', false);
    expect(accessPages({ steps, privacy: 'x' }, false)).toEqual(['why', 'how']);
    expect(accessPages({ steps, privacy: undefined }, false)).toEqual(['how']);
    expect(accessPages({ steps: [], privacy: 'x' }, false)).toEqual(['why']);
    expect(accessPages({ steps, privacy: 'x' }, true)).toEqual(['all']);
  });
  it('says on Android that the Reels and Shorts screens are checked, and never that the screen is not read', async () => {
    for (const { id: language } of LANGUAGES) {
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
    const answer = askAccess({ title: 'Lock Instagram', steps: [{ text: 'one' }], action: 'Continue' });
    expect(shown!.title).toBe('Lock Instagram');
    shown!.resolve(true);
    await expect(answer).resolves.toBe(true);
  });
});
