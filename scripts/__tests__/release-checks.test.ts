import fs from 'fs';
import path from 'path';
import { firebaseProblems, pluginOptions, readSiteSupportEmail, readSwitches, supportEmailProblems, switchProblems } from '../release-checks';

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
    expect(Object.keys(switches()).sort()).toEqual(['ANDROID_APP_BLOCKING', 'FAMILY_ENABLED', 'IOS_APP_BLOCKING', 'PRO_ENABLED', 'TOGETHER_ENABLED', 'WEBSITE_BLOCKING', 'WIDGETS_ENABLED']);
  });
  it('finds no problem in the switches and app.json as they are now', () => {
    expect(switchProblems(switches(), app())).toEqual([]);
  });
  // Each case flips one side, so it holds whether a switch is on or off today.
  it('stops a build where Family in the code and the Google Play declaration disagree', () => {
    const { FAMILY_ENABLED } = switches();
    expect(switchProblems(switches(), withOption('./plugins/withMonitoringTool', 'enabled', !FAMILY_ENABLED)))
      .toEqual([expect.stringContaining(`FAMILY_ENABLED is ${FAMILY_ENABLED} but "enabled" of ./plugins/withMonitoringTool in app.json is ${!FAMILY_ENABLED}`)]);
  });
  it('stops a build where a blocking switch and its native part disagree', () => {
    expect(switchProblems(switches(), withOption('./plugins/withFocusUpProtection', 'familyControls', false))).toEqual([expect.stringContaining('IOS_APP_BLOCKING')]);
    expect(switchProblems(switches(), withOption('./plugins/withAndroidAccessibility', 'enabled', false))).toEqual([expect.stringContaining('ANDROID_APP_BLOCKING')]);
  });
  it('stops a build where the widget and its switch disagree, on either phone', () => {
    const { WIDGETS_ENABLED } = switches();
    expect(switchProblems(switches(), withOption('./plugins/withQuickLaunchWidget', 'enabled', !WIDGETS_ENABLED))).toEqual([expect.stringContaining('withQuickLaunchWidget')]);
    expect(switchProblems(switches(), withOption('./plugins/withFocusUpProtection', 'quickLaunchWidget', !WIDGETS_ENABLED))).toEqual([expect.stringContaining('quickLaunchWidget')]);
  });
  it('uses the plugin default when an option is left out, and counts a missing plugin as off', () => {
    expect(pluginOptions({ plugins: ['./plugins/withAndroidAccessibility'] }, './plugins/withAndroidAccessibility')).toEqual({});
    const off = { ...switches(), PRO_ENABLED: false, FAMILY_ENABLED: false, WIDGETS_ENABLED: false };
    const noPlugins = switchProblems(off, { plugins: [] });
    expect(noPlugins).toHaveLength(2);
    expect(noPlugins.join(' ')).toContain('IOS_APP_BLOCKING');
    expect(noPlugins.join(' ')).toContain('ANDROID_APP_BLOCKING');
  });
  it('lets Pro be sold without Family, but never Family without Pro', () => {
    const family = (value: boolean) => withOption('./plugins/withMonitoringTool', 'enabled', value);
    expect(switchProblems({ ...switches(), PRO_ENABLED: true, FAMILY_ENABLED: false }, family(false))).toEqual([]);
    expect(switchProblems({ ...switches(), PRO_ENABLED: true, FAMILY_ENABLED: true }, family(true))).toEqual([]);
    expect(switchProblems({ ...switches(), PRO_ENABLED: false, FAMILY_ENABLED: true }, family(true))).toEqual([expect.stringContaining('Family includes Pro')]);
  });

  it('wants a Firebase file for this app before Android can get notifications', () => {
    const android = { package: 'com.m1172.focusup', googleServicesFile: './google-services.json' };
    const services = (name: string) => ({ client: [{ client_info: { android_client_info: { package_name: name } } }] });
    expect(firebaseProblems({ android }, services('com.m1172.focusup'))).toEqual({ problems: [], warnings: [] });
    expect(firebaseProblems({ android }, services('com.other.app')).problems).toEqual([expect.stringContaining('another app')]);
    expect(firebaseProblems({ android }, null).problems).toEqual([expect.stringContaining('missing')]);
    expect(firebaseProblems({ android: { package: 'com.m1172.focusup' } }, null)).toEqual({ problems: [], warnings: [expect.stringContaining('no notifications')] });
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
