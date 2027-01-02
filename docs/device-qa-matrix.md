# Device QA matrix

What was really looked at on a simulator, an emulator or a phone, newest first. "Seen" means the screen was opened and looked at in that build. **Nothing in this file was tested on a real phone.** The checks a real phone still has to pass are in [launch/selling-checklist.md](launch/selling-checklist.md), section E.

## 1 January 2027 · Eleven more languages

Android emulator `Vaqtim_Redesign`, an older debug build running this branch's JavaScript. A temporary page set the language, the theme and a made-up account, and was removed afterwards.

### Seen

- The first page: the language button opens the list of 14, and choosing French there changed the page at once.
- At 360 x 640 points and at normal size, different languages on different screens: Home, Protect, Friends, Statistics, Settings, Sleep, Daily limits, Hard Mode, Permissions, OwnMinute features, the Pro page, creating a group, sign-up and three onboarding pages. Hindi, Bengali and Chinese also in dark mode. Nothing was cut off after the tab labels were allowed to shrink (German "Einstellungen").
- Hindi, Bengali, Chinese, Japanese and Korean use the phone's own font, with real bold letters.
- The sentence to type, half typed, in Hindi, Bengali and Korean: no letter is split between two colours.

### Not checked

- Any iPhone. Typing the sentences with a real Hindi, Bengali, Chinese, Japanese or Korean keyboard (only the rules are tested).
- The blocking pages, the Android service description, the widget and the iOS permission texts in the new languages: they need a new store build. `expo prebuild` generated them for both platforms, and the Swift texts compile on their own; the Kotlin was not compiled.
- No native speaker has read the translations yet.

## 31 December 2026 · My reason

Tested on the existing Android emulator `Vaqtim_Redesign` with OwnMinute 1.1.0 (12), the development build, at 320 dp wide. A local test launcher opened this branch’s screens with in-memory settings, a sample reason and no account or analytics. The Android Accessibility service was already enabled. The native status reported Instagram, YouTube and TikTok protected.

### Seen

- After turning on all three apps, the battery step appeared first. Dismissing it revealed the question with all three names. Later left the answer empty. Saving an empty answer showed the hint and stayed on the form. The hint initially fell below the screen, so the form now scrolls it into view. Retested successfully.
- Entering 81 characters saved 80. The long value in Settings initially split “My reason” mid-word. The narrower preview now keeps the English title intact. Editing, switching from text to a ready answer, saving and deleting worked. Delete returned the row to “Not set”.
- The typing step had no card. The wait without a reason had no card either. With an 80-character answer, “You wrote” and the text remained after the full minute, when Turn off became available. The Protect tab’s Instagram switch opened the same wait. “Keep it on” left protection on.
- Checked the question, Settings editor and wait in Uzbek, Russian and English, each in light and dark mode. The test launcher changed the locale and theme while the screens were open. The typed words stayed unchanged. The saved sleep choice and “You chose” followed the language. Save was reachable with Gboard’s floating keyboard open on both forms. The wait dismissed the keyboard and kept “Keep it on” visible.

### Not checked

- **Owner, real iPhone** — protect several apps together, then repeat with one cancelled in Apple’s picker. Check that the question waits for the last picker and lists only protected apps.
- **Owner, real PostHog session replay** — verify the entire form, the Settings value and the card inside the wait modal are masked. Automated tests cover the mask wrappers on the form and card.
- Full sign-up, a docked keyboard, a physical Android phone, cold-start persistence on hardware, live analytics delivery and changing every filter, extra protection and Hard Mode on a device. Jest covers storage, backups, data clearing, navigation guards and duplicate wait decisions.

## 30 December 2026: branch `feat/together` (OwnMinute Together)

iPhone 13 mini simulator, Uzbek, light and dark mode, a debug build with the switch turned on by hand, and a throwaway server on this computer. A simulator can't block apps, so "protected" was faked.

Seen: the empty page, creating (refused correctly when the phone can't block), joining with a code, the rules, waiting for the start, a running group on day 4, a break and the early return, the chat, a refused link, reporting, blocking and unblocking, the menu, the results, leaving one group for another from an invite, the "alone or with friends" page after onboarding, the Home row and the invite page (in a desktop browser).

### Two devices in one group, 30 December 2026

An Android emulator (`Vaqtim_Redesign`, Android 16, English) and an iPhone 17 simulator (`Vaqtim Redesign`, Russian, dark mode) in the same group, with two throwaway accounts and a separate test server on this computer (real Postgres with every migration, not production). Debug builds with the switch turned on by hand.

- **Android:** blocking was real. The Accessibility service was on, and the Shorts button in the real YouTube app was watched before, during and after a break.
- **iPhone:** a simulator has no Screen Time, so "protected" was faked. "Works" in this column is about the group, never about blocking.

| Check | iPhone simulator | Android emulator |
|---|---|---|
| Invite link opens the group page, with OwnMinute installed | Works (the app link that the website's button uses, opened directly) | Not done |
| The same without OwnMinute installed | Not done | Not done |
| Notifications are asked for once, right after creating or joining a group | Not done (no question appeared; whether they were already allowed was not checked) | Not done (they were already allowed) |
| Create, join, start and chat | Works: joined, chatted, saw the start | Works: created, chatted, saw the start. The start time was moved in the test database |
| Notifications arrive with OwnMinute closed | Not done | **Failed:** the app has no Firebase setup (`google-services.json`), so the phone gets no push token |
| Mute stops notifications | Not done | Not done |
| During a break the app is open, and the group sees the text | The text and the return showed in the chat | Works: the Shorts button came back |
| Coming back early blocks the app again at once | Not done | Works: the Shorts button was covered again |
| A one-day break ends by itself, OwnMinute not opened, after a restart during the break | Not done | Works: still open after the restart, covered again once the clock was moved a day ahead. Tried once, always with the restart |
| A break taken in airplane mode starts at once and reaches the group later | Not done | Works: starts at once, with the right start time on the server. At first it was not sent while the break page stayed open. **Fixed** the same day and tested again: sent 12 seconds after going online, with the page untouched |
| Server doesn't answer: launch, Home, Protect | Not done; the open chat said there is no internet and recovered by itself | Works: Home after 9 seconds (debug build) |
| Server doesn't answer: leaving the group | Not done | Works: left at once, and the server knew a second after it was back |
| Server doesn't answer: the browser | Not done | Not done |
| Turning blocking off in the phone's settings shows on the other phone | Works: showed "not protected" for the Android member | Works: reported within seconds, also when it was turned on again |
| Too few people: the start moves by a day | Works: the new date and the chat line showed. The start time was moved in the test database | Not done |

Also on the test server, through the API: two people joining for the last place at the same moment (one got in, the other got "full"), and a break and leaving sent at the same moment.

**Failed:** Android gets no notifications until Firebase is set up. This also affects support replies.

**Fixed:** a break taken offline was not sent while the break page stayed open. Whatever waits to be sent (a break, a return, leaving) is now tried again every 15 seconds while OwnMinute is open.

### The Friends tab, 30 December 2026

It replaces the group row on Home. The row was removed after these checks, and Home without it was seen on the emulator with the server off.

The same emulator (English, Russian and Uzbek, light mode, also at 360 points wide) and simulator (Russian, dark mode).

- Seen: the tab with and without a group, creating and joining a group (both end on the tab), the unread count on the tab, Back from the tab to Home, all five labels in Russian and Uzbek at 360 points.
- Seen with a keyboard: the normal one on the iPhone simulator, a floating and a physical one on the emulator. At first the bar covered the message field with those two. **Fixed.**
- Not seen: the normal docked keyboard on Android, and the tab opened from a notification.

### With the switch on in the code, 1 January 2027

Branch `feat/together-launch`, emulator `Vaqtim_Redesign` (Uzbek, light mode), an older debug build (12) running this branch's JavaScript, and a throwaway server on this computer with every migration. The second person was the API, not a phone.

- Seen: the Friends tab on Home's bar, the page without a group, an invite link, the request to protect an app first, joining with the rules box, chat in both directions, the start (moved in the test database) and the report and block sheet.
- Not seen: an iPhone, a break, the group menu, and the "alone or with friends" page after onboarding.

Notifications, the same day, on the same emulator with new local builds (debug and release type) that contain the Firebase setup. The release-type build was changed only to accept the test server over http, with updates switched off.

| Check | Android emulator |
|---|---|
| A group message arrives with OwnMinute closed (process ended, not force-stopped) | Works: about 4 seconds after sending |
| Tapping it while OwnMinute runs in the background | Works: opens the group |
| Tapping it with OwnMinute fully closed | **Fixed:** it opened Home, because the launch screen replaced the group a moment later. Seen in both builds; after the fix the release-type build opens the group |
| The same for a support reply | Same cause and same fix, covered by an automatic test only |
| Mute | Works for messages: no push was sent while muted |
| The notification's icon | **Fixed:** it was a plain circle, now OwnMinute's logo |
| The question that asks to allow notifications | Not done: permission was given with adb |

iPhone, the same day: one test notification sent straight through Expo arrived on a real iPhone (TestFlight build) with OwnMinute closed, after OwnMinute got its own Apple push key. A real support reply, a group message, tapping the notification and mute are not tested there.

### Still to check on real phones

The test build was installed and started on an iPhone 15 Pro and reached the test server. Nothing else was checked there, and no Android phone was used.

- iPhone: everything about blocking (Screen Time): a break opens the app, it ends by itself with OwnMinute closed and after a restart, and coming back early blocks at once.
- Both: the question about notifications, notifications with OwnMinute closed, and mute.
- Both: an invite from the website, with OwnMinute installed and without it.
- Both: the browser while the server doesn't answer.
- Android: writing in the chat with the normal keyboard; the message field must stay above it.
- Android: a break on a phone whose maker closes apps in the background.
- Once, on either phone: a report reaches Telegram, and `/delete` and `/ban` work. This needs a test bot, not the production one.

Needs a test server with the migration, a development build and two accounts. Don't use production for it.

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
| Widget: tap while OwnMinute runs | YouTube opens | YouTube and Instagram open |
| Widget: tap while OwnMinute is closed | Instagram opens | TikTok opens |
| Time in an app that is not added on the Protect tab | Fixed: it was never counted, so Home and Statistics stayed at 0 and a daily limit for that app could not run out. Now 42 seconds in Instagram showed on both pages, and a 15-minute limit closed Instagram by itself (the first 14.5 minutes were written into the app's data) | Not looked at; same code |
| Home open and untouched for 40 seconds | About 3% processor, no requests | Not measured |
| Phone restart with a schedule on | Not possible in the simulator (no Screen Time) | Works: YouTube is sent to OwnMinute before OwnMinute was opened |

In a debug build the developer menu comes first after a cold start; the widget's link is opened after a server is chosen.

### Works on both

| Check | Notes |
| --- | --- |
| Sign-in and sign-out | |
| Instagram, YouTube and TikTok inside OwnMinute, "Open a link" | Not signed in to any of them |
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
| A schedule blocks the real YouTube and opens OwnMinute's page | Works | |
| Post mode opens the real YouTube | Fixed | It opened Chrome; `realApp.ts` now uses `vnd.youtube://` |
| Filter off (typed sentence and one minute) and on again | Works | |
| Schedule: add, edit, delete. Daily limit: set | Works | On 29 December a 15-minute YouTube limit ran out while YouTube was open in OwnMinute, and the page closed by itself. The first 14 minutes were written into the app's data |
| Break: start, countdown | Works | |
| Hard Mode: start, settings locked, turn off after one minute | Works | |
| Free account | Works | Pro badges only on Break, Hard Mode and Status; they open the paywall |
| Delete account | Works | The account is gone from the server and the app starts over |
| Statistics | Fixed | Time spent inside OwnMinute was labelled "Saved today"; it now says "In OwnMinute today" |

### OwnMinute Family, iPhone as the parent and Android as the child

| Check | Result |
| --- | --- |
| Consent, add a child, code, child enters the code and a name | Works; the parent's page changed by itself |
| Child's phone: the real YouTube and YouTube inside OwnMinute are closed | Works |
| Parent allows YouTube inside OwnMinute | Works; it was open on the child's phone within seconds |
| Parent removes supervision | Works; the child's phone says so and the rules are gone |

### Not checked

- Purchases, restore and prices: no store products in the test setup. The Terms and Privacy links on the paywall were opened on iPhone on 29 December; they always opened the Uzbek page and now open in the app's language.
- Google, Apple and Telegram sign-in; signing in to Instagram, YouTube or TikTok; the Instagram account switcher.
- Push messages, widgets and a restart on a real phone.
- The real Instagram and TikTok apps.

## 29 December 2026: branch `feat/pro-app-filters` (Pro filters, session limit, sleep timer)

Development build with a local test server and a made-up OwnMinute account. The owner signed in to Instagram on the Android emulator; nobody was signed in to YouTube or TikTok.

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
| iPhone | TikTok's bottom bar inside OwnMinute | Seen, works after a fix | It lay under the home indicator |
| Both | A tapped TikTok video plays inside OwnMinute; no "You may like" list or "Open app" banners | Seen, works after a fix | It used to open Safari on iPhone and a blank page on Android |
| iPhone | A For You link inside OwnMinute | Seen, works | Shows that the part is hidden |
| Android | A Shorts link inside OwnMinute | Seen, works | Same |
| Android | Real YouTube: Shorts button covered, a tap on that spot closed, a Short opened from search closed, a normal video plays | Seen, works | Light mode |
| Android | Real TikTok is blocked whole | Seen, works | OwnMinute's TikTok screen opens instead |
| Android | Post mode, 5 minutes, opens the real TikTok and closes it when the time is up | Seen, works | |
| Android | Sleep Mode and a schedule covering the current time close the real apps whole | Seen, works | Sleep Mode: YouTube and Instagram. Schedule: YouTube |
| Android | Break: opens the real TikTok; "End break" closes it again | Seen, works | Pro was switched on for the test |
| Android | Hard Mode "Until I turn it off": closes the real YouTube whole, refuses Post mode and switching an app off, stays on after the app's JavaScript reloads | Seen, works | The Post mode message says "strict schedule", not Hard Mode. A full phone restart was not tried |
| Android | A used-up daily limit closing a real app | **Not checked** | The shortest limit is 15 minutes |
| Android | Real Instagram: Reels closed and the button covered | **Not checked** | Needs a sign-in. All three screen IDs and `clips_tab` exist in this version's resources, which does not prove that they are on the Reels screen |
| Both | Family: iPhone parent, Android child. Pairing, the real YouTube closed, a rule change, downtime, removing the child | Seen, works | Local test server, not two real phones |

## 10 and 11 November 2026: branch `codex/simple-and-launch-ready`

Devices:

- **iPhone SE (3rd generation) simulator**, iOS 17.0, 375 × 667 points (the smallest screen OwnMinute supports).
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
| Both | Screen Time prompt, Apple's app list, the shield, "Open in OwnMinute" | **Not checked** | Simulators have no Screen Time |

### Android emulator

| Build | Check | Result | Notes |
| --- | --- | --- | --- |
| Local debug build of this branch (versionCode 8) | The Android project compiles (`:app:assembleDebug`), including the changed shield text and the new notice | Passed | Android Studio's own Java is needed on this Mac; the other installed JDKs are for Intel |
| Same | Real YouTube opens normally with OwnMinute protecting it | Seen, works | With the older build from 3 November the whole app was blocked, which is what that build should do |
| Same | Tapping **Shorts** in the real YouTube | Seen, works | Goes back to Home, twice in a row, with the built-in IDs |
| Same | The notice after Shorts is closed | Seen, works after a fix | Android silently dropped the notice (a Toast) because notifications are off for OwnMinute. The service now draws the notice itself; it shows without the notification permission |
| Same | Search in the real YouTube | Seen, works | |
| Same, with the cover | The **Shorts** button of the real YouTube 21.32.4 is covered on Home (light mode) | Seen, works | The bar shows Home, an empty place, Subscriptions, You. The bar's top line stays whole |
| Same, with the cover | A tap on the covered place | Seen, works | The tap goes through to YouTube, Shorts opens and is closed with the notice; the cover is back at once |
| Same, with the cover | No cover where it must not be | Seen, works after a fix | Search with the keyboard, a video page, the launcher: no cover. Under the notification shade the first version left a white patch; the service now takes the cover away while another window lies over the button, and puts it back after |
| Same, with the cover | Dark mode, an app theme different from the phone's, Instagram's Reels button | **Not checked** | The emulator stays in light mode and has no Instagram. Instagram's button ID (`clips_tab`) is from memory |
| Same | A normal video opened from search | Seen, works | Two ads, then the video played; about a minute on the watch page without being sent back. One of the ads was a tall phone-shaped video and was also left alone |
| Same | `reel_time_bar` | Confirmed | It is on Home and on a normal video in 21.32.4, so it must stay out of the list |
| Same | The Accessibility service after installing a new build over the old one | Seen, works | It stayed on |
| Branch JavaScript | YouTube's and Instagram's pages say only Shorts or only Reels is closed in the real app | Seen, works | Earlier Instagram's row named both feeds; fixed (`realAppFeedName`) |
| Branch JavaScript | "OwnMinute features" page: ten Instagram accounts, Post mode 5/10/15/30, the Android-only "Reels and Shorts inside the real apps" row marked experimental | Seen, works | |
| Branch JavaScript | Home card that asks to let OwnMinute run in the background | Seen, works | |

### Not checked on Android

- **Instagram Reels inside the real Instagram.** Instagram is not installed on the emulator and needs the owner's sign-in. Its three IDs were never compared with the real app.
- **TikTok.** Not installed. It should open OwnMinute's screen, like any whole-app block.
- **OwnMinute's blocking screen on Android** (schedule, Sleep Mode, used-up limit). Its changed text compiles but was not opened on screen.
- **The "Keep OwnMinute running" step** right after the service is turned on. The service was already on, and the test did not switch system settings off and on. The battery and auto-start screens of Samsung, Xiaomi and OnePlus phones cannot be seen on a Pixel emulator at all.
- Post mode, Sleep Mode overnight, a restart, a night in the background.

### Not checked anywhere

- Purchases, restore and the paid screens with real store products.
- OwnMinute Family with two phones, including the "one Instagram account only" rule and the moved "delete family data" link (Family is switched off).
- Signing in to Instagram, YouTube or TikTok inside OwnMinute (needs real accounts).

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

### Permissions during onboarding — 2026-12-31

Android emulator (Android 16, this branch's JavaScript, test server off). The step was opened on its own by link, not at the end of a new sign-up:

- With no app added: all three apps ticked, "Turn on protection", the access dialog, Android's Accessibility settings, and back in OwnMinute all three apps were on. The battery step showed, then the notifications page, Android's own question, and Home.
- English at normal size, Russian and Uzbek at 360 x 640: the first page, the access dialog and the notifications page fit.
- The picture guides for Accessibility, battery and usage access, in English and Russian (small screen, scrolls). The usage guide was opened from this step for the test, not from its own page in onboarding. The iPhone drawings were seen on this emulator only.
- Accessibility was switched on with `adb`, not by hand.
- Not checked: any iPhone (one Screen Time request, then Apple's list three times in a row), a real Android phone, dark mode, the step at the end of a real sign-up.

### Protecting the first app during onboarding — 2026-12-29

Replaced on 2026-12-31 by the step above.

Android emulator (Android debug build 1.1.0, this branch's JavaScript, a local stand-in for the server):

- New user in Uzbek, light mode: time, age, plan, account, then step 5 of 5 with Instagram chosen in advance. The access dialog opened Android's Accessibility settings; back in OwnMinute, Instagram was added and the battery step showed. Continue opened the paywall, and closing it showed Home with Instagram protected.
- New user in Russian, dark mode, small screen (360 x 640): everything fits. The phone's Back button closed the step, the paywall followed, and no app was added.
- The Protect tab still shows the same access dialog when an app is switched on.
- Access was switched on with `adb`, not by hand in Settings. Not checked: any iPhone (simulators have no Screen Time, so the step is skipped there), a real Android phone, English on a device.

### Starting in the phone's language — 2026-12-29

Android emulator, first launch, with the language set for OwnMinute through `adb` (`cmd locale`): German opened in English, Russian in Russian, Uzbek in Uzbek. Uzbek picked on the German phone stayed after a restart. Not checked on an iPhone.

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
| Android | Real TikTok: For You closed, the rest usable (`FeedTab.kt`) | Seen, works (31 December) | See the next section |
| Android | Builds without that code keep TikTok blocked whole | Seen, works | |
| Android | TikTok's "Use TikTok app" inside OwnMinute opens TikTok's "Log in on tiktok.com with this account?" page | Seen, works | The last "Log in" tap is the owner's and was not made |
| iPhone | The same button asks first; the one-line sign-in hint shows | Seen, works | The simulator has no TikTok, so the hand-off needs a real iPhone |
| iPhone | "Passwords" above the keyboard on Instagram's and TikTok's sign-in pages | Seen, works | |

## 31 December 2026: branch `feat/pro-filters`, the filters combined with `main`

- **Android emulator** `Vaqtim_Redesign`: a new debug build with the native code, TikTok 48.3.3, Instagram and YouTube signed in by the owner.
- **iPhone simulator**: the installed development build with this branch's JavaScript.
- Both used a local test server and a made-up OwnMinute account.

| Device | Check | Result | Notes |
| --- | --- | --- | --- |
| Android | Real TikTok opens from OwnMinute and moves from For You to Inbox | Seen, works | For You shows for a moment while TikTok starts |
| Android | A tap on TikTok's Home tab goes back to Inbox, with OwnMinute's note; Profile stays open | Seen, works | Friends and posting were not tried |
| Android | A work schedule blocks the real TikTok whole | Seen, works | |
| Android | Real Instagram and YouTube open from OwnMinute; YouTube's Shorts button is covered | Seen, works | |
| iPhone | Pro filter cards for the three apps; saved choices come back after signing in | Seen, works | English only |
| iPhone | YouTube: Search only, comments and recommendations hidden, session clock, sleep timer choices | Seen, works | Neither timer was left to run out |

Not checked: a real phone; "Use TikTok app" on an iPhone; the AI label filter; YouTube without autoplay in lists.
