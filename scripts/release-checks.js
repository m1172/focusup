// Pure release checks, used by release-preflight.js and tested in scripts/__tests__.

/** Reads `export const NAME: boolean = true|false` switches from src/config/release.ts. */
function readSwitches(releaseSource) {
  const switches = {};
  for (const match of releaseSource.matchAll(/export const ([A-Z_]+)\s*:\s*boolean\s*=\s*(true|false)/g)) switches[match[1]] = match[2] === 'true';
  return switches;
}

/** The options a plugin is given in app.json ({} when it is listed without options, null when it is not listed). */
function pluginOptions(app, name) {
  for (const entry of app.plugins ?? []) {
    if (entry === name) return {};
    if (Array.isArray(entry) && entry[0] === name) return entry[1] ?? {};
  }
  return null;
}

// Each switch and the plugin option that must say the same thing. `fallback` is the plugin's own default.
const PARTNERS = [
  { name: 'IOS_APP_BLOCKING', plugin: './plugins/withFocusUpProtection', option: 'familyControls', fallback: true },
  { name: 'ANDROID_APP_BLOCKING', plugin: './plugins/withAndroidAccessibility', option: 'enabled', fallback: true },
  { name: 'FAMILY_ENABLED', plugin: './plugins/withMonitoringTool', option: 'enabled', fallback: false },
  { name: 'WIDGETS_ENABLED', plugin: './plugins/withFocusUpProtection', option: 'quickLaunchWidget', fallback: false },
  { name: 'WIDGETS_ENABLED', plugin: './plugins/withQuickLaunchWidget', option: 'enabled', fallback: false },
];

/** A switch in release.ts and its partner in app.json must agree, or the build ships half a feature. */
function switchProblems(switches, app) {
  const problems = [];
  for (const { name, plugin, option, fallback } of PARTNERS) {
    if (typeof switches[name] !== 'boolean') { problems.push(`${name} is missing from src/config/release.ts.`); continue; }
    const options = pluginOptions(app, plugin);
    const built = options === null ? false : options[option] ?? fallback;
    if (built !== switches[name]) problems.push(`${name} is ${switches[name]} but "${option}" of ${plugin} in app.json is ${built}. Change both together.`);
  }
  if (switches.FAMILY_ENABLED && !switches.PRO_ENABLED) problems.push('FAMILY_ENABLED is on but PRO_ENABLED is off. Family includes Pro, so it cannot be sold without it.');
  if (switches.TEMP_FORCE_PRO) problems.push('TEMP_FORCE_PRO is on in src/config/release.ts: everyone would get Pro for free.');
  return [...new Set(problems)];
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** One support address everywhere: the website's is the one people see, so the build settings must not name another. */
function supportEmailProblems({ site, others }) {
  if (!site || !EMAIL.test(site)) return ['The support email is missing or not an email address (SUPPORT_EMAIL in website/src/content/site.ts).'];
  return Object.entries(others).filter(([, value]) => value && value !== site)
    .map(([where, value]) => `${where} says the support email is ${value}, but the website says ${site}. Use one address.`);
}

/** Reads `export const SUPPORT_EMAIL = '…'` from the website's content file. */
function readSiteSupportEmail(siteSource) {
  return siteSource.match(/export const SUPPORT_EMAIL\s*=\s*['"]([^'"]*)['"]/)?.[1] ?? null;
}

/**
 * Android notifications need Firebase's google-services.json, named in app.json. `services` is the file's parsed
 * content, or null when it is missing. Without the setting the build works but Android gets no notifications.
 */
function firebaseProblems(app, services) {
  const file = app.android?.googleServicesFile;
  if (!file) return { problems: [], warnings: ['Android gets no notifications: android.googleServicesFile is not set in app.json (docs/backend-setup.md, "Android notifications").'] };
  if (!services) return { problems: [`${file} is named in app.json but is missing or not valid JSON.`], warnings: [] };
  const packages = (services.client ?? []).map((client) => client.client_info?.android_client_info?.package_name);
  if (!packages.includes(app.android.package)) return { problems: [`${file} is for another app: it has no client for ${app.android.package}.`], warnings: [] };
  return { problems: [], warnings: [] };
}

module.exports = { firebaseProblems, readSwitches, pluginOptions, switchProblems, supportEmailProblems, readSiteSupportEmail };
