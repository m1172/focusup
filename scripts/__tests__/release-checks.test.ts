import fs from 'fs';
import path from 'path';
import { pluginOptions, readSiteSupportEmail, readSwitches, supportEmailProblems, switchProblems } from '../release-checks';

const root = path.join(__dirname, '..', '..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');
const app = () => JSON.parse(read('app.json')).expo;
const switches = () => readSwitches(read('src/config/release.ts'));
const withOption = (plugin: string, option: string, value: boolean) => {
  const config = app();
  config.plugins = config.plugins.map((entry: unknown) => Array.isArray(entry) && entry[0] === plugin ? [plugin, { ...entry[1], [option]: value }] : entry);
  return config;
};

describe('release checks', () => {
  it('reads every release switch', () => {
    expect(Object.keys(switches()).sort()).toEqual(['ANDROID_APP_BLOCKING', 'FAMILY_ENABLED', 'IOS_APP_BLOCKING', 'PRO_ENABLED', 'WEBSITE_BLOCKING', 'WIDGETS_ENABLED']);
  });
  it('finds no problem in the switches and app.json as they are now', () => {
    expect(switchProblems(switches(), app())).toEqual([]);
  });
  it('stops a build with Family on in the code but not declared to Google Play', () => {
    expect(switchProblems({ ...switches(), PRO_ENABLED: true, FAMILY_ENABLED: true }, app()))
      .toEqual([expect.stringContaining('FAMILY_ENABLED is true but "enabled" of ./plugins/withMonitoringTool in app.json is false')]);
  });
  it('stops a build where a blocking switch and its native part disagree', () => {
    expect(switchProblems(switches(), withOption('./plugins/withFocusUpProtection', 'familyControls', false))).toEqual([expect.stringContaining('IOS_APP_BLOCKING')]);
    expect(switchProblems(switches(), withOption('./plugins/withAndroidAccessibility', 'enabled', false))).toEqual([expect.stringContaining('ANDROID_APP_BLOCKING')]);
  });
  it('stops a build with the widget built in but switched off in the code, on either phone', () => {
    expect(switchProblems(switches(), withOption('./plugins/withQuickLaunchWidget', 'enabled', true))).toEqual([expect.stringContaining('withQuickLaunchWidget')]);
    expect(switchProblems(switches(), withOption('./plugins/withFocusUpProtection', 'quickLaunchWidget', true))).toEqual([expect.stringContaining('quickLaunchWidget')]);
  });
  it('uses the plugin default when an option is left out, and counts a missing plugin as off', () => {
    expect(pluginOptions({ plugins: ['./plugins/withAndroidAccessibility'] }, './plugins/withAndroidAccessibility')).toEqual({});
    const noPlugins = switchProblems(switches(), { plugins: [] });
    expect(noPlugins).toHaveLength(2);
    expect(noPlugins.join(' ')).toContain('IOS_APP_BLOCKING');
    expect(noPlugins.join(' ')).toContain('ANDROID_APP_BLOCKING');
  });
  it('never lets Pro launch without Family', () => {
    expect(switchProblems({ ...switches(), PRO_ENABLED: true }, app())).toEqual([expect.stringContaining('launch together')]);
  });

  it('uses one support address in the website and the build settings', () => {
    const site = readSiteSupportEmail(read('website/src/content/site.ts'));
    const eas = JSON.parse(read('eas.json')).build.production.env.EXPO_PUBLIC_SUPPORT_EMAIL;
    expect(supportEmailProblems({ site, others: { 'eas.json': eas } })).toEqual([]);
  });
  it('reports a missing support address and one that differs', () => {
    expect(supportEmailProblems({ site: null, others: {} })).toHaveLength(1);
    expect(supportEmailProblems({ site: 'not an email', others: {} })).toHaveLength(1);
    expect(supportEmailProblems({ site: 'help@example.com', others: { 'eas.json': 'other@example.com', '.env.production': '' } }))
      .toEqual([expect.stringContaining('eas.json says the support email is other@example.com')]);
  });
});
