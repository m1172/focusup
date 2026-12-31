# Device QA matrix

What was really looked at on a simulator, an emulator or a phone, newest first. "Seen" means the screen was opened and looked at in that build. **Nothing in this file was tested on a real phone.** The checks a real phone still has to pass are in [launch/selling-checklist.md](launch/selling-checklist.md), section E.

## 28 December 2026: branch `claude/simple-redesign` (simpler pages, smaller type)

Devices:

- **iPhone 17 simulator**, iOS 27.2, mostly in Uzbek and Russian, dark mode.
- **Android emulator** `Vaqtim_Redesign`, Android 16, English, with the preinstalled YouTube app 19.17.42. Some pages also at 360 × 640 points.

Both ran the branch's JavaScript from a local Metro server against a local test API with throwaway accounts. Pro, Family and widgets were on, as in the code. The plan (free or Family) came from the test API, not from a store.

On 29 December the main pages were opened again on both after the branch was merged into `main`. The installed apps still had the native code from before `main`'s package updates.

Later on 29 December both apps were built again from `main` (debug builds, React Native 0.88.2) and opened:

| Check | iPhone simulator | Android emulator |
| --- | --- | --- |
| New native build starts, Home | Works | Works; the other main pages were opened too |
| Requests for the push token | Fixed: a signed-in phone that allows notifications asked for its token again and again without end (about 186 requests a second, 259% processor). Now it asks once | The library does not repeat the event here |
| Widget: add it from the picker | Works (medium and small). In the small one the icons ran to the edge; fixed and seen on the Home Screen | Fixed: the picker showed only the app icon and the widget took two rows; now a preview and 3 × 1 |
| Widget: tap while Vaqtim runs | YouTube opens | YouTube and Instagram open |
| Widget: tap while Vaqtim is closed | Instagram opens | TikTok opens |
| Time in an app that is not added on the Protect tab | Fixed: it was never counted, so Home and Statistics stayed at 0 and a daily limit for that app could not run out. Now 42 seconds in Instagram showed on both pages, and a 15-minute limit closed Instagram by itself (the first 14.5 minutes were written into the app's data) | Not looked at; same code |
| Home open and untouched for 40 seconds | About 3% processor, no requests | Not measured |
| Phone restart with a schedule on | Not possible in the simulator (no Screen Time) | Works: YouTube is sent to Vaqtim before Vaqtim was opened |

In a debug build the developer menu comes first after a cold start; the widget's link is opened after a server is chosen.

### Works on both

| Check | Notes |
| --- | --- |
| Sign-in and sign-out | |
| Instagram, YouTube and TikTok inside Vaqtim, "Open a link" | Not signed in to any of them |
| Sleep Mode: switch on, save | The switch moved from the header into the first row; in the header it was easy to miss |
| The app's pages opened one by one and looked at after the redesign | |

### iPhone simulator

| Check | Result | Notes |
| --- | --- | --- |
| Protect tab with no Screen Time | Works | The app is not added and a sheet says why |
| Notifications permission and switch, support chat | Works | |
| Language change to Russian, dark theme | Works | |
| Switches in rows with VoiceOver | Fixed | The row hid the switch from VoiceOver (`SettingRow` in `src/components/ui.tsx`). Read from the accessibility tree, not with VoiceOver itself |
| Screen Time prompt, Apple's app list, shield | **Not checked** | Simulators have no Screen Time |

### Android emulator

| Check | Result | Notes |
| --- | --- | --- |
| New user: welcome, time, age, benefit, email sign-up, Home | Works | Checked again on 29 December with "Allow usage access": Android's page opens, the measured minutes show, and the paywall opens once after sign-up |
| Protect switch, notice, Accessibility service on, app added | Works | |
| Shorts button covered in the real YouTube | Works | This YouTube is too old to load videos, so closing an open Shorts feed was not seen this time |
| A schedule blocks the real YouTube and opens Vaqtim's page | Works | |
| Post mode opens the real YouTube | Fixed | It opened Chrome; `realApp.ts` now uses `vnd.youtube://` |
| Filter off (typed sentence and one minute) and on again | Works | |
| Schedule: add, edit, delete. Daily limit: set | Works | On 29 December a 15-minute YouTube limit ran out while YouTube was open in Vaqtim, and the page closed by itself. The first 14 minutes were written into the app's data |
| Break: start, countdown | Works | |
| Hard Mode: start, settings locked, turn off after one minute | Works | |
| Free account | Works | Pro badges only on Break, Hard Mode and Status; they open the paywall |
| Delete account | Works | The account is gone from the server and the app starts over |
| Statistics | Fixed | Time spent inside Vaqtim was labelled "Saved today"; it now says "In Vaqtim today" |

### Vaqtim Family, iPhone as the parent and Android as the child

| Check | Result |
| --- | --- |
| Consent, add a child, code, child enters the code and a name | Works; the parent's page changed by itself |
| Child's phone: the real YouTube and YouTube inside Vaqtim are closed | Works |
| Parent allows YouTube inside Vaqtim | Works; it was open on the child's phone within seconds |
| Parent removes supervision | Works; the child's phone says so and the rules are gone |

### Not checked

- Purchases, restore and prices: no store products in the test setup. The Terms and Privacy links on the paywall were opened on iPhone on 29 December; they always opened the Uzbek page and now open in the app's language.
- Google, Apple and Telegram sign-in; signing in to Instagram, YouTube or TikTok; the Instagram account switcher.
- Push messages, widgets and a restart on a real phone.
- The real Instagram and TikTok apps.

## 29 December 2026: branch `feat/pro-app-filters` (Pro filters, session limit, sleep timer)

Development build with a local test server and a made-up Vaqtim account. The owner signed in to Instagram on the Android emulator; nobody was signed in to YouTube or TikTok.

| Device | Check | Result | Notes |
|---|---|---|---|
| Android emulator | Pro card on Free and Pro for all three apps; the offer sheet and paywall open | Seen, works | Uzbek and English, light mode |
| Android emulator, iPhone simulator | YouTube: comments and related videos hidden | Seen, works | |
| Android emulator | YouTube search only: Home empty, Subscriptions closed, results work | Seen, works | |
| Android emulator | YouTube: no autoplay in lists | Not proven | Lists did not autoplay with the filter off either |
| Android emulator | TikTok: comment button hidden, search closed | Seen, works | |
| Android emulator | 5-minute session limit closes YouTube; opening it again starts a new session | Seen, works | |
| Android emulator | Sleep timer button and sheet in the floating menu | Seen | The timer running out was not waited for |
| Android emulator | Instagram signed in: posts in Search hidden; comment buttons gone, comments pages and Saved closed; Saved tab hidden | Seen, works | Search results: 24 of 24 posts hidden, people kept |
| Android emulator | Instagram signed in: Favorites instead of Home | Seen, works | The account has no favorites, so Instagram's empty page showed |
| Android emulator | Instagram signed in: video posts, reposts, suggested posts and ads hidden, other posts kept | Seen, works after a fix | Posts no longer have a `<header>`, so ads, suggested posts and reposts were not recognised before |
| Android emulator | Instagram Home keeps loading when many posts are hidden | Seen, works after a fix | The feed stopped for good when the last loaded post was hidden |
| Android emulator | Instagram: posts labelled as AI | Not proven | No such post came up |
| Android to iPhone | New filters and the session limit restored by signing in on the other phone | Seen, works | Local server with this branch's code, not the live server |
| Both | Pro still loads when RevenueCat fails | Seen, works | The test key makes RevenueCat fail |

Not checked: YouTube and TikTok signed in (Subscriptions, TikTok inbox only); Instagram signed in on an iPhone, or in Russian or Uzbek; Russian and dark mode on a device; a real iPhone or Android phone.

## 29 December 2026: branch `release/1.1.0-build-11` with uncommitted TikTok fixes

- **iPhone simulator** "Vaqtim Redesign" and **Android emulator** `Vaqtim_Redesign` (debug build, versionCode 10), both running the branch's JavaScript from a local Metro server against a local test API with made-up accounts.
- Real apps on the emulator, from Google Play: YouTube 21.51.370, Instagram 460.0.0.45.74 and TikTok.

| Device | Check | Result | Notes |
| --- | --- | --- | --- |
| iPhone | TikTok's bottom bar inside Vaqtim | Seen, works after a fix | It lay under the home indicator |
| Both | A tapped TikTok video plays inside Vaqtim; no "You may like" list or "Open app" banners | Seen, works after a fix | It used to open Safari on iPhone and a blank page on Android |
| iPhone | A For You link inside Vaqtim | Seen, works | Shows that the part is hidden |
| Android | A Shorts link inside Vaqtim | Seen, works | Same |
| Android | Real YouTube: Shorts button covered, a tap on that spot closed, a Short opened from search closed, a normal video plays | Seen, works | Light mode |
| Android | Real TikTok is blocked whole | Seen, works | Vaqtim's TikTok screen opens instead |
| Android | Post mode, 5 minutes, opens the real TikTok and closes it when the time is up | Seen, works | |
| Android | Sleep Mode and a schedule covering the current time close the real apps whole | Seen, works | Sleep Mode: YouTube and Instagram. Schedule: YouTube |
| Android | Break: opens the real TikTok; "End break" closes it again | Seen, works | Pro was switched on for the test |
| Android | Hard Mode "Until I turn it off": closes the real YouTube whole, refuses Post mode and switching an app off, stays on after the app's JavaScript reloads | Seen, works | The Post mode message says "strict schedule", not Hard Mode. A full phone restart was not tried |
| Android | A used-up daily limit closing a real app | **Not checked** | The shortest limit is 15 minutes |
| Android | Real Instagram: Reels closed and the button covered | **Not checked** | Needs a sign-in. All three screen IDs and `clips_tab` exist in this version's resources, which does not prove that they are on the Reels screen |
| Both | Family: iPhone parent, Android child. Pairing, the real YouTube closed, a rule change, downtime, removing the child | Seen, works | Local test server, not two real phones |

## 10 and 11 November 2026: branch `codex/simple-and-launch-ready`

Devices:

- **iPhone SE (3rd generation) simulator**, iOS 17.0, 375 × 667 points (the smallest screen Vaqtim supports).
- **iPhone 18 Pro simulator**, iOS 27.0.
- **Android emulator** `Vaqtim_Test`, Android 16 (API 36), Pixel image, with the real YouTube app 21.32.4 from Google Play.

All three ran the branch's JavaScript from a local Metro server against a local test API, with throwaway test accounts. The paid switches (`PRO_ENABLED`, `FAMILY_ENABLED`) were off, as in the code.

### iPhone simulators

| Device | Check | Result | Notes |
| --- | --- | --- | --- |
| SE | First use in Uzbek, light mode: welcome, time, age, benefit, account, the sign-up and sign-in pages, the rest of onboarding, then Home | Seen, works | Nothing is cut off on the small screen |
| SE | Home, Protect, Sleep, Instagram's page, Settings, language choice in Uzbek, light mode | Seen, works | |
| SE | Protect tab: tapping an app with no Screen Time available | Seen, works | The simulator has no Screen Time, so the app is **not** added and a sheet says why (rule 10) |
| SE | Dark mode in Uzbek: Protect, Sleep, Instagram's page | Seen, works | |
| SE | Russian: Protect, Sleep, Schedule, daily limits, Instagram's page, Settings | Seen, works after two fixes | The "always on" label and the row of weekday chips on Schedule did not fit; both were fixed and seen again |
| SE | English: Protect, Sleep, Schedule, Instagram's page | Seen, works | |
| SE | `focusup://family` while Family is switched off | Seen, works | Goes to Home |
| 18 Pro | Home, Protect, Sleep, Instagram's page in Uzbek, light mode | Seen, works | |
| Both | Screen Time prompt, Apple's app list, the shield, "Open in Vaqtim" | **Not checked** | Simulators have no Screen Time |

### Android emulator

| Build | Check | Result | Notes |
| --- | --- | --- | --- |
| Local debug build of this branch (versionCode 8) | The Android project compiles (`:app:assembleDebug`), including the changed shield text and the new notice | Passed | Android Studio's own Java is needed on this Mac; the other installed JDKs are for Intel |
| Same | Real YouTube opens normally with Vaqtim protecting it | Seen, works | With the older build from 3 November the whole app was blocked, which is what that build should do |
| Same | Tapping **Shorts** in the real YouTube | Seen, works | Goes back to Home, twice in a row, with the built-in IDs |
| Same | The notice after Shorts is closed | Seen, works after a fix | Android silently dropped the notice (a Toast) because notifications are off for Vaqtim. The service now draws the notice itself; it shows without the notification permission |
| Same | Search in the real YouTube | Seen, works | |
| Same, with the cover | The **Shorts** button of the real YouTube 21.32.4 is covered on Home (light mode) | Seen, works | The bar shows Home, an empty place, Subscriptions, You. The bar's top line stays whole |
| Same, with the cover | A tap on the covered place | Seen, works | The tap goes through to YouTube, Shorts opens and is closed with the notice; the cover is back at once |
| Same, with the cover | No cover where it must not be | Seen, works after a fix | Search with the keyboard, a video page, the launcher: no cover. Under the notification shade the first version left a white patch; the service now takes the cover away while another window lies over the button, and puts it back after |
| Same, with the cover | Dark mode, an app theme different from the phone's, Instagram's Reels button | **Not checked** | The emulator stays in light mode and has no Instagram. Instagram's button ID (`clips_tab`) is from memory |
| Same | A normal video opened from search | Seen, works | Two ads, then the video played; about a minute on the watch page without being sent back. One of the ads was a tall phone-shaped video and was also left alone |
| Same | `reel_time_bar` | Confirmed | It is on Home and on a normal video in 21.32.4, so it must stay out of the list |
| Same | The Accessibility service after installing a new build over the old one | Seen, works | It stayed on |
| Branch JavaScript | YouTube's and Instagram's pages say only Shorts or only Reels is closed in the real app | Seen, works | Earlier Instagram's row named both feeds; fixed (`realAppFeedName`) |
| Branch JavaScript | "Vaqtim features" page: ten Instagram accounts, Post mode 5/10/15/30, the Android-only "Reels and Shorts inside the real apps" row marked experimental | Seen, works | |
| Branch JavaScript | Home card that asks to let Vaqtim run in the background | Seen, works | |

### Not checked on Android

- **Instagram Reels inside the real Instagram.** Instagram is not installed on the emulator and needs the owner's sign-in. Its three IDs were never compared with the real app.
- **TikTok.** Not installed. It should open Vaqtim's screen, like any whole-app block.
- **Vaqtim's blocking screen on Android** (schedule, Sleep Mode, used-up limit). Its changed text compiles but was not opened on screen.
- **The "Keep Vaqtim running" step** right after the service is turned on. The service was already on, and the test did not switch system settings off and on. The battery and auto-start screens of Samsung, Xiaomi and OnePlus phones cannot be seen on a Pixel emulator at all.
- Post mode, Sleep Mode overnight, a restart, a night in the background.

### Not checked anywhere

- Purchases, restore and the paid screens with real store products.
- Vaqtim Family with two phones, including the "one Instagram account only" rule and the moved "delete family data" link (Family is switched off).
- Signing in to Instagram, YouTube or TikTok inside Vaqtim (needs real accounts).

### Automated checks on 11 November

| Check | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm test` | Passed: 82 suites, 641 tests |
| `npm run backend:check` | Passed: 51 tests |
| `cd website && npm run build` | Passed |
| `npx expo-doctor` | Version 1.21.7 crashes when it starts on this Mac. The canary build of the tool passes 19 of 20 checks; the 20th is five packages not yet on the versions Expo SDK 58 expects (selling checklist, step 14) |
| `node scripts/release-preflight.js` | Not run to the end in this folder: it needs `.env.production`, which is only in the owner's folder. Its new checks have unit tests |

## October 2026: first iOS passes (history)

The app was still called FocusUp. Validation date: 2026-10-16. Scope: iOS only. No Android build or Android device testing was performed in this pass.

| Platform | OS version | Device | Feature | Steps | Expected | Actual | Result | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| iOS | 27.0 | iPhone 18 Pro Simulator | CNG prebuild | Run `npx expo prebuild --platform ios --no-install` | Generate app and configured extension targets | Generated FocusUp plus Monitor, Shield, Shield Action, and Live Activity targets | PASS | No hand-edited iOS sources were required; the local config plugin recreated the project. |
| iOS | 27.0 | iPhone 18 Pro Simulator | CocoaPods | Run Expo iOS build after prebuild | Resolve and install pods | CocoaPods installed successfully | PASS | Expo native module autolinking included FocusUpProtection. |
| iOS | 27.0 | iPhone 18 Pro Simulator | Native compile | Run `npx expo run:ios --device <simulator-udid>` | Compile app, native module, and embedded extensions | Xcode build succeeded with 0 errors; all four extensions compiled and embedded | PASS | Two build warnings remained: Expo Dev Launcher script dependency warning and ExpoModulesCore provider warning. |
| iOS | iOS 27.1 SDK | Generic iPhone arm64 | Device-architecture compile | Run `xcodebuild ... -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build` | Compile app and extensions for physical iOS architecture | Xcode reported `BUILD SUCCEEDED` | PASS | Unsigned compile only; it does not prove signing, installation, entitlement authorization, or runtime behavior. |
| iOS | 27.0 | iPhone 18 Pro Simulator | Extension packaging | Inspect built app `PlugIns` bundles and Info.plists | Each extension has executable and expected extension point | Monitor, Shield Configuration, Shield Action, and Live Activity bundles contain executables and expected extension points | PASS | All targets share `group.com.m1172.focusup.protection`. |
| iOS | 27.0 | iPhone 18 Pro Simulator | App install and launch | Install/open build with Expo CLI; inspect simulator screen and process | App opens without a native module or resource crash | FocusUp opened to the Uzbek Focus tab; app process remained running | PASS | This was a launch smoke check, not a full navigation walkthrough. |
| iOS | 27.0 | iPhone 18 Pro Simulator | Localization | Inspect launched Focus screen | Selected locale renders translated content | Uzbek text rendered on the Focus screen | PASS | Russian and English were not checked in this pass. |
| iOS | 27.0 | iPhone 18 Pro Simulator | FamilyControls authorization and picker | Request authorization and select applications | Authorization state and picker persist tokens | Not run; Screen Time APIs report unsupported in Simulator | NOT TESTED | Simulator behavior cannot validate physical Screen Time flows. |
| iOS | 27.0 | iPhone 18 Pro Simulator | Shields, schedules, Strict Mode, Temporary Access | Exercise protected apps, monitor callbacks, and expiry | Protection activates, expires, and reconciles | Not run | NOT TESTED | Requires a supported physical device and usable Family Controls entitlement. |
| iOS | 27.0 | iPhone 18 Pro Simulator | Live Activity runtime | Start, update, and end a Live Activity | Activity appears and updates correctly | Not run | NOT TESTED | Extension compilation passed; presentation/runtime behavior was not exercised. |
| iOS | 27.0 | iPhone 18 Pro Simulator | RevenueCat startup | Launch and inspect development logs | SDK initializes or reports a handled configuration error | Initialization logged an unknown error; the app remained open | FAIL | No offering or purchase flow was tested. Store keys/products remain unconfigured or unverified. |
| iOS | 27.0 | iPhone 18 Pro Simulator | Theme switching, navigation walkthrough, deep links, notifications | Exercise each user flow | Controls and routes work without crash | Not run | NOT TESTED | Only the currently rendered Focus tab was inspected. |
| iOS | 27.0.1 | iPhone 15 Pro (physical) | Device build/install | Run `npx expo run:ios --device <device-udid>` | Sign, install, and launch on device | Xcode timed out because Developer Mode is disabled on the paired iPhone | BLOCKED EXTERNALLY | Device testing requires the owner to enable Developer Mode in Settings → Privacy & Security, then retry. No device installation occurred. |
| iOS | 27.0.1 | iPhone 15 Pro (physical) | Family Controls entitlement and provisioning | Install signed build and request Screen Time authorization | Entitlements are provisioned and authorization succeeds | Not reached | BLOCKED EXTERNALLY | Confirm Family Controls capability and App Group provisioning in Apple Developer account after Developer Mode is enabled. |

### JavaScript validation

| Check | Result |
| --- | --- |
| Expo Doctor | PASS — 20/20 checks |
| TypeScript (`npx tsc --noEmit`) | PASS |
| ESLint (`npm run lint`) | PASS |
| Jest (`npm test`) | PASS — 17 suites, 96 tests |

### Out of scope

Android validation was intentionally deferred to honor the iOS-only instruction. No real Screen Time protection, subscription purchase, full UI navigation, WebView provider flow, schedule callback, restart, timezone/DST, permission revocation, or real-device behavior is claimed as tested.

### Native app handoff update — 2026-10-17

- The updated iOS app and shield extensions built for iPhone 18 Pro Simulator with zero errors and two existing warnings. Shield Action now uses the public iOS 26.5+ `openParentalControlsApp` response; the host consumes a short-lived App Group destination. The extension's privacy manifest declares its App Group defaults access.
- From FocusUp Home, tapping Instagram went directly to the website loading view, without the purple launch page.
- Opening `focusup://native-app/instagram` displayed the purple launch page. This exercises the route used by native interception; it does not simulate a real Screen Time shield or authorize protection.
- The handoff bridge tests cover supported destinations, rejected arbitrary payloads, native errors, and binaries missing the new native method. TypeScript and ESLint passed.
- Physical-device authorization, app selection, original Instagram shielding, the shield button handoff, and Android native execution remain unverified. To check on an authorized physical iPhone: enable native protection for Instagram, open the original Instagram app, confirm its system shield, choose Open FocusUp, then open the cleaner browser and verify that the original Instagram app is still shielded.

### Full-screen browser update — 2026-10-17

- Rebuilt and installed the iOS app on iPhone 18 Pro Simulator: zero errors and two existing build warnings. The browser now uses a full-screen modal with controller-managed iOS status-bar visibility.
- Checked Instagram Home and messages: headers remain below the camera cutout, the cutout area matches the website background, and the four bottom navigation items remain evenly spaced. The native session header is hidden in full-screen mode.
- Checked Stories: no native top or bottom padding surrounds the viewer, the status bar is hidden, and the close/reply controls remain reachable. Switching between full screen and browser controls preserved the Story session and restored status-bar visibility.
- Targeted viewport, message-validation, Instagram content, navigation, and translation tests pass (68 tests). ESLint and TypeScript pass. Physical-device and Android presentation checks remain pending.

### Instagram Search update — 2026-10-17

- On iPhone 18 Pro Simulator, tapping the bottom Search icon from Home opened Instagram's Search/Recent view automatically, with its existing search history and Cancel control.
- The iOS input accessory toolbar (previous/next/Done) no longer covers the website's bottom navigation. The search input remained focused and editable.
- Search navigation and Instagram content regression tests passed (15 tests); ESLint and TypeScript passed. No native rebuild or dependency change was needed.

## Cloud account checks

Use a fresh development build with configured Supabase/provider credentials and the email-code templates. Automated tests and JS export do not cover native consent screens.

- Open Settings → Your account on a small phone in Uzbek, Russian and English, light/dark mode and with the keyboard visible.
- Register/confirm an email code, resend it, sign in, recover the password, and terminate/reopen the app during recovery.
- Complete and cancel native Apple sign-in on iOS and Google/Telegram OAuth on both platforms. Background/kill the app during consent and test valid, expired and unsolicited callbacks.
- Sign out during a slow refresh and reopen the app; the old account must not return. Test offline sign-out and local privacy-data clearing.
- Back up from two devices, confirm a stale save produces a conflict, refresh explicitly and choose which copy to retain.
- Restore with notification permission denied and with Strict Mode/a strict routine active. Verify native app selections, temporary access and RevenueCat entitlement remain unchanged.
- Export account JSON through the share sheet and verify that passwords, tokens, analytics, cookies and browsing content are absent.
- Delete only the backup, then delete the cloud account with DELETE confirmation. Local settings must remain; store subscriptions must still be managed in the store.

## 29 December 2026: branch `feat/pro-app-filters`, real apps on Android and shorter sign-in on iPhone

- **Android emulator** `Vaqtim_Redesign` with this branch's JavaScript in the installed 1.1.0 (10) development build, and Instagram 460.0.0.45.74, YouTube 21.51.370 and TikTok 48.3.3 signed in by the owner.
- **iPhone simulator** without the real apps.

| Device | Check | Result | Notes |
| --- | --- | --- | --- |
| Android | `focusup://open/instagram` and `focusup://open/youtube` open the real, signed-in apps | Seen, works after a fix | Instagram 460 no longer answers `instagram://app`; `instagram://mainfeed` is used |
| Android | Real Instagram: Reels button covered, a tap on that spot stays on Home, Messages opens | Seen, works | A Reel opened from elsewhere was not tried |
| Android | Real YouTube: Shorts button covered; a tap on it and on a Short in the feed closes at once | Seen, works | |
| Android | Real TikTok: For You closed, the rest usable (`FeedTab.kt`) | **Not checked** | Kotlin tests pass and the debug build compiles, but the emulator had no space to install it |
| Android | Builds without that code keep TikTok blocked whole | Seen, works | |
| Android | TikTok's "Use TikTok app" inside Vaqtim opens TikTok's "Log in on tiktok.com with this account?" page | Seen, works | The last "Log in" tap is the owner's and was not made |
| iPhone | The same button asks first; the one-line sign-in hint shows | Seen, works | The simulator has no TikTok, so the hand-off needs a real iPhone |
| iPhone | "Passwords" above the keyboard on Instagram's and TikTok's sign-in pages | Seen, works | |
