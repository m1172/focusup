import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');
const android = 'modules/focusup-protection/android/src/main/res';

// The widgets can't use AppIcon.tsx, so each platform draws the same icons again.
describe('Home Screen widget icons', () => {
  const appIcon = read('src/components/AppIcon.tsx');
  const swift = read('modules/focusup-protection/extensions/FocusUpQuickLaunch.swift');
  const drawable = (app: string) => read(`${android}/drawable/focusup_quick_${app}.xml`);

  it('uses the colours of the app’s own icons on both platforms', () => {
    const colours = {
      instagram: ['FDF497', 'FD5949', 'D6249F', '285AEB'],
      youtube: ['FF0033'],
      tiktok: ['25F4EE', 'FE2C55'],
    };
    for (const [app, list] of Object.entries(colours)) for (const colour of list) {
      expect(appIcon.toUpperCase()).toContain(`#${colour}`);
      expect(drawable(app)).toContain(`#${colour}`);
      expect(swift).toContain(`0x${colour}`);
    }
  });

  it('draws the same TikTok note on Android', () => {
    const note = appIcon.match(/const TIKTOK = '([^']+)'/)?.[1];
    expect(note).toBeTruthy();
    expect(drawable('tiktok').split(note!)).toHaveLength(4);
  });

  it('shows the icons, not generic symbols or plain text', () => {
    expect(swift).not.toContain('systemName');
    const layout = read(`${android}/layout/focusup_quick_launch.xml`);
    for (const app of ['instagram', 'youtube', 'tiktok']) {
      expect(layout).toContain(`android:src="@drawable/focusup_quick_${app}"`);
      expect(layout).toContain(`android:contentDescription="@string/focusup_quick_${app}"`);
    }
  });
});
