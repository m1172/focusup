# AGENTS.md: rules and guide for AI assistants working on OwnMinute

This file is for any AI coding assistant (Claude, Codex, Cursor, Copilot, Gemini and others). Read it fully before you change anything. `CLAUDE.md`, `GEMINI.md` and `.github/copilot-instructions.md` only point here, so this is the single source of truth.

If something here no longer matches the code, trust the code, fix this file in the same change, and say so.

---

## 1. What OwnMinute is

OwnMinute (repo and slug `focusup`; called Vaqtim until January 2027) is a free iPhone and Android app that helps people stop endless scrolling.

- **Clean social apps inside OwnMinute.** Instagram, YouTube and TikTok open in OwnMinute's own browser (a WebView) with the short-video feeds hidden: Reels, Shorts and TikTok's For You. Messages, profiles, search and single shared videos keep working.
- **The real app gets blocked.** When you add an app on the Protect tab, OwnMinute blocks the real app on the phone: Screen Time (Family Controls) on iOS, an Accessibility service on Android. On iOS, opening the real app sends the user to OwnMinute instead. On Android, Instagram and YouTube stay usable and only their Reels and Shorts screens are closed and the Reels or Shorts button is covered with a patch that takes no touches (view IDs in `src/services/protection/androidFeeds.ts`, replaceable from `ownminute.app/android-feed-screens.json`; an empty screen list there blocks the whole app again, an empty `buttons` list switches the cover off); TikTok opens on its Inbox tab whenever its Home tab (For You) is selected, found by the bar's shape (`FeedTab.kt`); if the bar can't be found, TikTok is blocked whole. Schedules, sleep, limits, Hard Mode, Focus Mode, App Jail and an app blocked by a parent (OwnMinute Family) block the whole app on both.
- **Free extras:** Explore, recommendation and Home filters, Instagram Stories and messages-only mode, YouTube Explore/Trending, grayscale (inside OwnMinute), schedules, sleep mode, daily limits and Post mode (the real app opens for 5, 10, 15 or 30 minutes to post, 1 to 10 times a day, three by default). My reason shows a personal reminder during the one-minute wait to turn protection off. It stays out of settings backups and analytics.
- **Pro extras (switched on for 1.1.0, from the `release/1.1-all-features` branch):** Hard Mode (strict mode), breaks (temporary access), blocking extra apps, advanced statistics, a time limit per session, a YouTube sleep timer, Focus Mode and App Jail (`src/app/distracting-apps.tsx`), and extra filters inside each app (`src/services/blockers/filterAccess.ts` lists them). Everything that was free before these filters stays free.
- **OwnMinute Together (switched on in the app for the next store build, server open):** a free group of 2 to 8 friends that leaves Reels together for 14 days, with its own chat. A break means writing the admission text to the group, and lasts a day at most. Design: `docs/superpowers/specs/2026-12-30-vaqtim-together-design.md`.
- **Languages:** the app has 14: Uzbek, Russian, English, Spanish, French, German, Portuguese, Turkish, Indonesian, Hindi, Bengali, Simplified Chinese, Japanese and Korean (`src/utils/languages.ts`). Store listings, the website and the server have Uzbek, Russian and English only. A new user starts in the phone's language, or in English when OwnMinute doesn't have it (`src/utils/phoneLanguage.ts`). See "Languages" in section 9.

| Item | Value |
|---|---|
| App name | OwnMinute |
| Bundle ID / package | `com.m1172.focusup` (iOS and Android) |
| Expo owner / project | `m1172` / `focusup` |
| URL scheme | `focusup://` |
| App Store ID | `6829294178` |
| Website | https://ownminute.app (Cloudflare Pages project `vaqtim`; domain at Porkbun). The old address `vaqtim.pages.dev` must stay online: installed builds load their rules and legal pages from it |
| Backend | Supabase Edge Function `focusup-api` (production), Fastify app in `backend/` |
| Analytics | PostHog (`src/services/analytics/`) |

---

## 2. Hard rules (never break these)

These come straight from the project owner. Following them matters more than finishing a task.

### Money, accounts and stores
1. **OwnMinute's existing free features stay free.** The owner approved Pro ($1.99/month, first month $0.99 for new subscribers, $11.99/year; set on 30 December 2026) and Family ($3.99/month, $29.99/year) through Apple and Google. Family includes Pro for the parent and up to three children with one supervised device each. On 30 December 2026 the owner chose to hide Family for now and sell Pro alone, after billing passes device QA and the owner approves release. Don't show or promote Family until the owner brings it back. See `docs/subscriptions-setup.md`.
2. **Never touch App Store Connect's Business section:** agreements, tax forms, DAC7, bank accounts. The developer account (team `GH6PP8FUU8`) also hosts other apps. If a submission is blocked by one of these, tell the owner what's missing and stop.
3. **Never type passwords, card numbers or 2FA codes.** If a store console, Apple ID or Google sign-in asks for one, the owner signs in themselves.
4. **Don't build or upload to the stores until the owner says the fixes are done.** That covers TestFlight archives and uploads, Play `.aab` uploads and `npm run release`. Finish the code, run the checks, then ask. Put several fixes into one build.
5. **Production changes need the owner's OK first:** an over-the-air update (`npm run update:publish`), a website deploy, a backend or Supabase deploy, or a database migration.

21. **Security release gate:** security migrations, native cookie checks, and trusted-ingress staging verification must pass before the security release. See `docs/security.md`. Never enable trusted client-IP headers without proving the gateway overwrites them. On 25 November 2026 the owner chose to deploy the server part (migrations `202611090002`, `202611090003` and the API) to production without the staging test, with `EDGE_TRUSTED_CLIENT_IP_HEADER` left off. The staging test is still required before that header is ever turned on, and the native cookie checks still gate the 1.1.0 store release.

### Code and git
6. **Commit or push only when the owner asks.** Don't commit straight to `main`; work on a branch.
7. **Secrets never go into git or into a chat.** Keystores (`*.jks`), `credentials.json`, `credentials/`, `keys/` and `.env*` files are git-ignored and must stay that way. Don't print their contents. Only `.env.example` and `.env.production.example` are committed.
8. **`ios/` and `android/` are generated** by `npx expo prebuild` and git-ignored. Never edit them by hand. Native behaviour belongs in `app.json`, `plugins/*.js` or the local module `modules/focusup-protection/`.
9. **Add packages with `npx expo install <package>`**, never with `npm install <package>`, so versions match the Expo SDK.

### Product behaviour that must keep working
10. **Protect tab: an app counts as "added" only while its real app is blocked.** On iOS that means Screen Time access is given and the app is picked in Apple's list. On Android it means the Accessibility service is on. No path may add an app without the block: no "add anyway" button, and no silent adding when blocking isn't available. If access is taken away later, the app stops showing as added. The rule is `isRealAppBlocked()` in `src/features/protection/nativeAppSetup.ts`, used by `src/features/protection/useAppConnection.tsx`. The other way round too (owner, 31 December 2026): **an app that is off on the Protect tab is never blocked.** Daily limits, schedules and sleep skip it (`buildNativePlan`), and the Pro extra-apps list (`nativeApps`) never holds Instagram, YouTube or TikTok. Only a running Hard Mode routine, Focus Mode and App Jail (the person picks the app there), which all show the app as on and locked, and a parent's Family rules may block it.
11. **Short-video feeds are always hidden inside OwnMinute.** Free users can't turn Reels, Shorts or For You back on.
12. **Only new users do onboarding.** Someone who signs in to an existing account (one that has a cloud settings backup) goes straight to Home. See `leaveAuth()` in `src/features/auth/navigation.ts`. The last step, blocking the free apps and asking for notifications (`src/app/onboarding/protect.tsx`), opens on Home after the account exists, so a blocked app never leaves someone without OwnMinute; `afterOnboarding()` decides whether it opens.
13. **Every piece of user-facing text in the app exists in all 14 languages.** `src/translations/__tests__/resources.test.ts` fails if a key, a list item or a placeholder is missing in any language. Don't hard-code text in components.
14. **No made-up claims.** No fake user counts, testimonials, expert quotes or statistics, in the app, the store listing or the website.
15. **Page scripts are untrusted.** Anything a WebView page sends (`ReactNativeWebView.postMessage`) must pass the strict checks in `src/services/social-browser/messages.ts` before the app acts on it.
16. **Only Instagram cookies are touched.** The account switcher reads and writes cookies for `instagram.com` only, through the native functions `getSiteCookies`, `setSiteCookies` and `clearSiteData`. Saved sign-ins live in SecureStore, split into pieces of 1800 characters or less.
17. **OwnMinute Family rules only add restrictions.** On a supervised child's phone nothing the child does (settings, a restored personal backup, clearing data, signing in, breaks) may weaken the parent's rules, and the phone sends no analytics. Family rules never go into the personal settings backup. See `docs/family.md`.
18. **Free means free everywhere.** A feature marked `'free'` in `FEATURE_ACCESS` must also work in the native plan (`buildNativePlan`), the browser (`getEffectiveAppConfig`), its screen's route guard (`src/app/_layout.tsx`) and its notifications. Never show Pro wording ("Pro settings", Pro badges) on a free control.
19. **New backed-up settings go in `extensions`.** The backup format the live server and older builds know is fixed; grayscale, daily limits and filters added since (`EXTENSION_FILTERS`) live in `payload.extensions` (`src/services/backend/settingsExtensions.ts`, `backend/src/settingsCompat.ts`). Builds send `X-Vaqtim-Settings: 2`; older builds never see extensions, and their saves keep them. Builds with the Pro filters and session limits also send `X-Vaqtim-Extras: 1`: the 1.1.0 test builds reject keys they don't know, so the server hides those keys from them. Builds from January 2027 add `X-Vaqtim-Limits: 1` for Reset Time and the Post mode allowance, which are hidden from older builds the same way. Never raise the first header, because an older server reads any other value as "no extensions". If the server rejects the newest keys (not deployed yet), the app saves without them, and then without extensions.
20. **The "OwnMinute features" page tells the truth.** `src/services/capabilities/features.ts` lists every feature as available, experimental or not available. Change it together with the feature, and keep `docs/product-capabilities.md` in step.
24. **OwnMinute never loses a website sign-in.** This covers Instagram, YouTube, TikTok and any site added later. Only an action the user confirmed may remove one: clearing OwnMinute's data, deleting the account, or removing a saved Instagram account. Never set `sharedCookiesEnabled`, `incognito` or `cacheEnabled={false}` on the browser, and keep both Android cookie saves: every two seconds while a page is open (`cookieSaver.ts`) and when the app leaves the screen (`FocusUpProtectionModule.kt`).

22. **A solo user never waits for the group server, and leaving a group always works, also offline.** OwnMinute Together only adds to the app: launch, Home, Protect, onboarding and the browser must work the same without a group, without friends and without a connection. A break ends by itself after a day, and nothing in a group may turn blocking off for longer.
23. **People should not have to sign in again.** On Android, Home, the widget and the setup steps open the real apps, where people are already signed in (`src/features/apps/openSocialApp.ts`); the version inside OwnMinute stays as a choice in the app's settings. iPhone keeps each app's sign-in apart, so one sign-in inside OwnMinute is needed there: keep it as short as possible (saved passwords, TikTok's "Use TikTok app" in `src/features/webview/tiktokAppSignIn.ts`). Never copy, ask for or store a password.

---

## 3. Release switches

Some features are switched on or off in code. Change a switch and its partner together, never just one of them.

| Switch | File | Now | Partner that must match |
|---|---|---|---|
| `PRO_ENABLED` | `src/config/release.ts` | `true` (1.1.0) | `FEATURE_ACCESS` in `src/services/subscription/subscriptionService.ts`, RevenueCat keys, store products, the paywall rules and store checklists in `docs/subscriptions-setup.md` |
| `IOS_APP_BLOCKING` | `src/config/release.ts` | `true` | `familyControls` in the `withFocusUpProtection` plugin options in `app.json`; give `ios.runtimeVersion` a new value |
| `ANDROID_APP_BLOCKING` | `src/config/release.ts` | `true` | `enabled` in the `withAndroidAccessibility` plugin options in `app.json`; give `android.runtimeVersion` a new value; Google Play needs an Accessibility declaration and a video |
| `WEBSITE_BLOCKING` | `src/config/release.ts` | `false` | iOS applies the web filter to every web view, including OwnMinute's own, which showed "Website Not Allowed" |
| `FAMILY_ENABLED` | `src/config/release.ts` | `false` (hidden since 30 December 2026) | `PRO_ENABLED` must be on when this is on (Family includes Pro); server secret `FAMILY_ENROLLMENT_ENABLED` (default `false`) and `FAMILY_COUNTRIES` (`UZ`); `enabled` in the `withMonitoringTool` plugin options in `app.json` (Play's `isMonitoringTool`); the launch checks in `docs/family.md` |
| `WIDGETS_ENABLED` | `src/config/release.ts` | `true` (1.1.0) | `quickLaunchWidget` in the `withFocusUpProtection` options and `enabled` in the `withQuickLaunchWidget` options in `app.json`; new `ios.runtimeVersion` and `android.runtimeVersion` values |
| `TOGETHER_ENABLED` | `src/config/release.ts` | `true` (since 1 January 2027, for the next store build; the server is open since the same day) | with Family on as well a parent's phone has six tabs, two with the same icon: fix that first; server secret `TOGETHER_ENABLED` (default `false`; while off nobody can create or join a group, but people already in one can still chat and leave), migration `202612300001_together.sql`, the Telegram support chat for reports, the website with `/g/CODE` and the new Privacy Policy and Terms, and the store answers in `docs/launch/store-drafts.md` §7. Ship it in a store build, not over the air: builds 11 to 15 have the same runtime version, so any `update:publish` from code with this switch on would also show the groups there |

`npm run release:check` fails when a switch and its partner in `app.json` disagree, when Family is on without Pro, or when the support email differs between the website, `eas.json` and `.env.production` (`scripts/release-checks.js`).

iOS and Android follow the same Protect rule (rule 10): adding an app first asks for access to block the real app (Screen Time on iOS, the Accessibility service on Android). If either switch is turned off, that platform reports that it can't block apps, and its users can't add apps on the Protect tab.

---

## 4. Project map

```
src/app/                 Screens (Expo Router). Every file is a route; _layout.tsx files are navigators.
  (tabs)/                index = Home, focus = Protect, statistics, settings
  onboarding/            Onboarding steps (new users only)
  auth/                  Sign-in and the OAuth callback
  browser/[appId].tsx    The clean in-app browser for instagram / youtube / tiktok
src/features/            Screen pieces and logic per area (protection, webview, auth, onboarding, ...)
src/services/
  blockers/              Scripts injected into the pages that hide feeds (instagram/, youtube/, tiktok/)
  social-browser/        WebView routing, page messages, Instagram account switcher, app-promo hiding
  together/              OwnMinute Together: group state, offline outbox, breaks, reports (the Friends tab is src/app/(tabs)/together.tsx, other screens in src/app/together/, pieces in src/features/together/; open the tab with openGroup())
  protection/            Builds the native blocking plan (engine.ts) and calls native code (nativeBridge.ts)
  remote-config/         Blocker rules fetched from ownminute.app/blocker-config.json, and Android Reels/Shorts screen and button IDs from android-feed-screens.json, so both can change without a new build
  backend/               Account session and API client
  analytics/             PostHog product analytics
src/store/               zustand stores (persisted with AsyncStorage; secrets use SecureStore)
src/translations/        All app text: uz, ru and en by area, the other 11 languages in languages/<code>.json
src/config/release.ts    Release switches (section 3)
src/theme/, src/components/ui.tsx   OwnMinute's design tokens and shared components; use these for new UI
modules/focusup-protection/   Local Expo module: Swift (Screen Time, Shield, Monitor, cookies) and Kotlin (Accessibility, cookies)
plugins/                 Config plugins: Screen Time extensions and entitlements, Android Accessibility, release signing
backend/                 Fastify API (Node 22). Production runs as a Supabase Edge Function (supabase/functions/focusup-api)
supabase/                Migrations, Edge Functions, email templates
website/                 ownminute.app: Next.js static export on Cloudflare Pages, with its own package.json (see website/README.md)
store/, store.config.json  Store listing text, screenshots and iOS export options
scripts/                 release.sh, bump-build.js, release-preflight.js (its rules are in release-checks.js, with tests)
docs/                    Setup and launch guides (section 8)
```

---

## 5. Commands and checks

```bash
npm start                      # Metro dev server (dev client)
npm run ios                    # build and run on the iOS simulator
npm run android                # build and run on Android
npm run lint                   # expo lint
npm run typecheck              # tsc --noEmit
npm test                       # jest (whole suite)
npx expo-doctor                # dependency and config check
npm run backend:check          # backend lint, types and tests
cd website && npm run build    # website static build
```

**Before you say a task is done,** run `npm run lint`, `npm run typecheck` and `npm test`, and make sure all three pass. Then check the change in the running app (simulator or device) when it's something you can see. Report what you checked and what you couldn't.

---

## 6. Expo: don't trust your memory

This is Expo SDK 58 with React Native 0.88 and React 19. Expo changes APIs every SDK release. Before writing code that touches an Expo, EAS or React Native API:

1. Check the major version of `expo` in `package.json`.
2. Read the matching docs at `https://docs.expo.dev/versions/v58.0.0/`.
3. For anything else, start from https://docs.expo.dev/llms.txt and follow its links. Never answer from memory.

Routing uses **Expo Router**. Import `Link`, `router` and `useLocalSearchParams` from `expo-router`, and keep non-screen code out of `src/app/`.

Expo Go can't run this app because it has custom native code. Use a development build (`npm run ios` or `npm run android`).

---

## 7. Releasing

Store builds are made **locally** (Xcode and Gradle), not with EAS Build. The full guide is `docs/local-release-build.md`. Remember rule 4: only build when the owner says so.

- `npm run release` bumps the build number, runs `release:check`, regenerates the native folders, builds, and uploads to TestFlight and Play internal testing. Pass `--ios` or `--android` for one platform, or `--no-bump` to rebuild the same number.
- Build numbers: `ios.buildNumber` and `android.versionCode` in `app.json`. Every upload needs a higher number.
- **Over-the-air updates** (`npm run update:publish "<message>"`, channel `production`) only reach builds with the same runtime version. Both platforms use `1.2.0-focus-limits` since 1.2.0 (the OwnMinute name, Firebase push, eleven more languages, Reset Time, Focus Mode and App Jail are native changes); anything built earlier from 1.2.0 code used `1.2.0-ownminute`. 1.1.0 (builds 10 to 15, still named Vaqtim) uses `1.1.0-pro-family`, and 1.0.0 used `1.0.0-screentime` on iOS and `1.0.0-accessibility` on Android. An update for 1.1.0 has to be made from its own commit (`278a5ee`) with its own runtime, never from `main`. JavaScript-only fixes can ship this way. Native changes need a new store build.
- Known local build problems:
  - `pod install` needs `LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8`.
  - Gradle can run out of memory. Use `-Dorg.gradle.jvmargs="-Xmx4g -XX:MaxMetaspaceSize=1g"`.
- After uploading an iOS build, it still has to be added to the TestFlight groups in App Store Connect.
- **Server and app must agree on the settings format.** The live API is the Supabase Edge Function `focusup-api`, built from `backend/src/`. When you change `backend/src/schemas.ts` (or add a setting the app backs up), the server must be redeployed (`npx --yes supabase@2.121.0 functions deploy focusup-api --use-api --project-ref vrmfrhvzvjrktiosptdp`, after `npm run backend:check`), with the owner's OK (rule 5). Otherwise the server rejects every backup with `VALIDATION_ERROR`; this happened from 31 October to 3 November 2026. Since November 2026 the app falls back to saving without `extensions` when that happens (rule 19), but the old fields must never gain new keys.

### Testing limits
- The iOS simulator has **no Screen Time**. It reports blocking as unavailable, so the Protect tab can't add apps there. Test Screen Time, Apple's app list and shields on a real iPhone.
- On Android, the Accessibility service can be tested on an emulator or phone. On Android 13 and later, an app installed outside Google Play needs "Allow restricted settings" (App info, ⋮ menu) before its service can be turned on.
- Signing in to OwnMinute, Instagram and so on needs the owner to type their passwords (rule 3).
- Jest: variables used inside a `jest.mock()` factory must start with `mock` (for example `mockGetSettings`).

---

## 8. More documentation

| Topic | File |
|---|---|
| Launch checklist (stores, website, domain) | `docs/launch/README.md` |
| App Store, including Family Controls and review notes | `docs/launch/app-store.md` |
| Google Play | `docs/launch/google-play.md`, `docs/launch/google-play-step-by-step.md` |
| Local release builds | `docs/local-release-build.md` |
| Native blocking (Screen Time / Accessibility) | `docs/native-protection.md` |
| What works today, per feature | `docs/product-capabilities.md` |
| Backend and Supabase | `docs/backend-setup.md`, `docs/production-deployment.md` |
| Subscriptions (Pro and Family) | `docs/subscriptions-setup.md` |
| Logs and crash reports | `docs/observability.md` |
| Device test checklist | `docs/device-qa-matrix.md` |
| Telegram sign-in | `docs/launch/telegram-login.md` |
| Website | `website/README.md` |
| OwnMinute Family (parent and child phones) | `docs/family.md` |
| Selling Pro and Family: every step in order | `docs/launch/selling-checklist.md` |
| Texts for the stores at the paid launch (subscriptions, review notes, privacy, Accessibility declaration) | `docs/launch/store-drafts.md` |

---

## 9. How to work here

- Start from existing code. Most features already exist, so extend them instead of rebuilding.
- New UI uses OwnMinute's theme (`src/theme`) and components (`src/components/ui.tsx`), works in light and dark mode, and fits small phones.
- Add or update tests with every behaviour change: a pure function plus a unit test is the usual pattern.
- Keep code comments short and plain.
- **Languages.** A new text goes in uz, ru and en in its area file and, under the same key, in every `src/translations/languages/<code>.json`. Texts that iOS and Android show themselves are in `locales/`, `modules/focusup-protection/ios/ProtectionText.swift`, `ShieldText.kt`, `res/values-*/strings.xml` and `plugins/withFocusUpProtection.js`; those need a new store build. The server, cloud backups, builds from before 2027 and the website's legal pages accept only uz, ru and en, so always send them `serverLanguage(...)` (`src/utils/languages.ts`). Hindi, Bengali, Chinese, Japanese and Korean use the phone's font, because Manrope has no letters for them (`src/components/Typography.tsx`).
- When a user's report doesn't match what the code should do, find the cause before changing anything, and explain it in plain words.
- When you learn a new lasting rule from the owner, add it to section 2 of this file.
