# App Store: everything to fill in

Bundle ID: `com.m1172.focusup`. Team: `GH6PP8FUU8`. App name: **OwnMinute**. The listing text (English and Russian) is in [`store.config.json`](../../store.config.json) and is uploaded with `eas metadata:push`. App Store Connect does not offer Uzbek as a listing language.

## 1. Family Controls distribution entitlement

Locking the original Instagram, YouTube and TikTok apps uses Screen Time (Family Controls). TestFlight and App Store builds need Apple's distribution approval for it.

- **Requested:** 31 October 2026 (request ID `V27JP2FB77`).
- **Approved:** confirmed 2 November 2026. The App Store provisioning profiles for `com.m1172.focusup`, `.FocusUpMonitor`, `.FocusUpShield` and `.FocusUpShieldAction` now include `com.apple.developer.family-controls`.
- **Switched on from iOS build 5:** `IOS_APP_BLOCKING = true` in `src/config/release.ts` and `{ "familyControls": true }` in `app.json`. Builds 2–4 shipped without it. iOS has its own `ios.runtimeVersion` (`1.0.0-screentime`), so over-the-air updates for build 5 never reach those older builds.
- To turn it off again, set both switches back and change `ios.runtimeVersion`.

## 2. Create the app in App Store Connect

My Apps → **+** → New App: platform iOS, name **OwnMinute** (if taken, use the full title `OwnMinute: Block Reels, Shorts`), primary language English (U.S.), bundle ID `com.m1172.focusup`, SKU `vaqtim-ios`.

Done on 31 October 2026: the app's Apple ID is **6829294178** (saved in `eas.json` → `submit.production.ios.ascAppId`). China mainland is switched off in Pricing and Availability (it needs an ICP filing number, and the social sites are blocked there).

## 3. App Information

- **Category:** Productivity (primary), Social Networking (secondary). Set by `store.config.json`.
- **Content rights:** the app shows third-party content (Instagram and YouTube) that users access with their own accounts. Answer "Yes, it contains third-party content" and confirm you have the right to use it in this way, as the content is loaded from the services' own websites.
- **Age rating** (answer the questionnaire; Apple calculates the rating):
  - The app itself has no violence, sexual content, profanity, gambling, horror, drugs or medical content. But it opens Instagram and YouTube, which contain user posts, so answer like a social app: **Infrequent/Mild** for mature/suggestive themes, profanity or crude humor, realistic violence and alcohol/tobacco references; **None** for the rest.
  - **User-generated content: Yes. Messaging and chat: Yes** (Instagram messages).
  - **Unrestricted web access: No.** The in-app browser only opens Instagram, YouTube and their sign-in pages; other links open in Safari.
  - **Advertising: No. Gambling and contests: No. Parental controls: No.**
  - Expect a teen rating (13+ or 16+). That is normal for apps that open social networks.
- **Export compliance:** already answered in the build (`ITSAppUsesNonExemptEncryption = false`; the app only uses standard HTTPS).

## 4. App Privacy (the privacy "nutrition label")

**Do you or your third-party partners use data for tracking?** No. There are no ads and no cross-app tracking.

| Data type | Linked to the user | Used for |
|---|---|---|
| Contact Info → Email Address | Yes | App Functionality |
| Contact Info → Name | Yes | App Functionality |
| User Content → Customer Support | Yes | App Functionality (support chat) |
| User Content → Other User Content | Yes | App Functionality (settings backup) |
| Identifiers → User ID | Yes | App Functionality, Analytics |
| Identifiers → Device ID | Yes | App Functionality (push notification token) |
| Usage Data → Product Interaction | Yes | Analytics (events and session replay of OwnMinute's own screens) |
| Usage Data → Other Usage Data | Yes | Analytics (weekly app-usage minutes) |
| Diagnostics → Crash Data | Yes | App Functionality, Analytics |
| Diagnostics → Other Diagnostic Data | Yes | Analytics |

Not collected: location, health, financial info, contacts, browsing history, search history, photos/videos, audio, sensitive info. Social network passwords and content stay inside the website on the device and are not collected.

When paid plans launch, add **Purchases → Purchase History** (App Functionality).

**Privacy Policy URL:** `https://ownminute.app/en/privacy/` (set by `store.config.json`).

## 5. App Review information

- **Sign-in required:** Yes. Use the same reviewer account as Google Play: `vaqtim.review@gmail.com` (the password is in Play Console → App content → Sign in details; never put it in the repository).
- **Contact:** your name, email and phone (with country code).
- **Notes** (paste):

```
OwnMinute lets people use Instagram, YouTube and TikTok without short-video feeds (Reels, Shorts and the For You feed).

How to review:
1. Sign in with the demo account above: on the first screen choose "Continue with email" → "Sign in", then enter the email and password. The account is already confirmed, so no verification code is needed.
2. On Home, open YouTube. YouTube works without signing in; the Shorts shelf and the Shorts tab are hidden, while regular videos, search and subscriptions work.
3. Open Instagram or TikTok from Home. Reels and the For You feed are hidden; messages, profiles and posts stay. These need the reviewer's own Instagram or TikTok account to show content.
4. On the Protect tab, tap an app's plus button to add it. OwnMinute explains the Screen Time permission, then iOS asks for it and shows Apple's app picker; choose the same app there. The original app is then locked: opening it shows an OwnMinute screen that leads back to the clean version inside OwnMinute. Removing the app on the Protect tab unlocks it again.
5. The Statistics tab shows how much time short videos were taking and how much the user gets back.

The user signs in to Instagram, Google and TikTok on their own websites inside the app. OwnMinute never receives social media passwords. Account deletion is in Settings → Account → Delete account.

Screen Time (Family Controls) is used only to lock the apps the user picks in Apple's own picker. The choices stay on the device and are never sent to our servers.

OwnMinute is not affiliated with Meta, Google or ByteDance; the content is loaded from their public websites with the user's own account.
```

## 6. Screenshots

iPhone only (`supportsTablet` is off, so no iPad screenshots are needed). Required size: **6.9-inch, 1320 × 2868** (or 6.5-inch 1284 × 2778). Smaller iPhones reuse these. Up to 10 per language; 4–6 is plenty. See the plan in [README.md](README.md).

## 7. Build, upload and submit

```bash
eas build -p ios --profile production      # signs and builds in the cloud
eas submit -p ios --profile production     # uploads to App Store Connect / TestFlight
eas metadata:push                          # uploads the listing from store.config.json
```

Then in App Store Connect: test in TestFlight, attach the build to version 1.0, add screenshots, and **Submit for Review**. `store.config.json` sets manual release with phased rollout, so after approval you press *Release* yourself and it reaches all users over 7 days.

## 8. When Pro and Family launch

> **Family is hidden since 30 December 2026** (`FAMILY_ENABLED = false`): the owner is not working on it for now, and Pro is sold on its own. Skip the Family steps below (products, entitlement, offering, server switch, store texts, forms and tests) until the owner brings it back.

The code side is in [subscriptions-setup.md](../subscriptions-setup.md). These are the App Store Connect steps for the same submission. The Business section (Paid Apps agreement, tax, bank) is the owner's; nothing can be sold until the Paid Apps agreement is active.

1. **Subscriptions:** one subscription group, four products (`focusup_pro_monthly`, `focusup_pro_annual`, `focusup_family_monthly`, `focusup_family_annual`), Family ranked above Pro. For each product: display name and description in English and Russian, price, availability, and a **review screenshot** of the paywall with that plan selected, plus a review note saying where the paywall is (Settings → OwnMinute Pro). Family Sharing for the subscriptions stays **off** (the server refuses family-shared purchases).
2. **Attach the subscriptions to the app version** on the version page ("In-App Purchases and Subscriptions") the first time. Apple reviews them together with the build; a first subscription submitted without a build is not reviewed.
3. **Terms of Use in the listing:** Apple wants the Terms of Use (EULA) link in the App Store listing as well as in the app. Add this line to the end of the description in `store.config.json` (both languages), or set a custom EULA in App Information: `Terms of Use: https://ownminute.app/en/terms/` and keep the Privacy Policy URL field filled.
4. **Listing text:** the description must not call the whole app "free" any more. Use: "OwnMinute is free to use. Optional OwnMinute Pro and OwnMinute Family subscriptions add extra tools." Do not mention Android or Google Play anywhere in the iOS listing or screenshots.
5. **App Privacy:** add **Purchases → Purchase History** (linked to the user, App Functionality). For Family add **Usage Data → Product Interaction** for the child's daily minutes in OwnMinute's browsers if not already covered, and **Other Data** for the child's nickname and birth date (linked, App Functionality).
6. **Age rating:** answer **Parental controls: Yes** once Family is on.
7. **Review notes:** add this to the notes in section 5.

```
Subscriptions: Settings → OwnMinute Pro opens the paywall (OwnMinute Pro and OwnMinute Family, monthly and yearly). All existing blocking and filter features stay free; the paywall can be closed. Purchases are linked to the signed-in OwnMinute account and verified on our server; sandbox purchases are accepted. Restore purchases and Manage subscription are on the same screen.

OwnMinute Family: a parent subscribes, then adds a child (nickname and birth date only; the child has no account) in Settings → OwnMinute Family. The parent's phone shows a pairing code. On the child's phone: first screen → "Connect to my parent" → enter the code → read the supervision notice → the parent types the 6-digit confirmation code. On the child's iPhone, Screen Time asks for the parent's approval through Family Sharing (FamilyControls .child authorization). The child's phone always shows that it is supervised and what the parent can see. It shows no purchase screens and sends no analytics.
To test Family you need two devices; a short video of the pairing flow is at <link>.
```

8. **Record the Family video** for the note above (two phones are hard for a reviewer to set up), and give the reviewer account an active sandbox subscription path: nothing to pre-buy, the sandbox purchase works in the review build.
9. **Server:** `REVENUECAT_SANDBOX_PURCHASES` must be `allow` and RevenueCat's sandbox access on **Anybody** while the build is in review, or the reviewer's purchase will not unlock.

## 9. When OwnMinute Together launches

The groups are switched on in the app since 1 January 2027 (`TOGETHER_ENABLED = true`), so the next store build has a chat between users. Change the privacy label, the age-rating answers and the review notes in the same submission: [store-drafts.md §7](store-drafts.md#7-ownminute-together-groups-with-friends-what-changes-when-it-launches). The website is ready: on 1 January 2027 the invite page `/g/CODE` and the group parts of the Privacy Policy and Terms were live. The server is open since the same day ([backend-setup.md](../backend-setup.md#ownminute-together-groups-with-friends)).

## Review risks to know

- **Guideline 1.2 (user-generated content), from the first build with OwnMinute Together:** Apple wants a filter, a way to report, a way to block and published contact details, and quick action on reports. All four are in the app; the owner's side has to read the reports.

- **Guideline 5.2.2 (third-party content):** Apple can ask whether you have permission to show Instagram and YouTube. The notes above explain that users load the services' public websites with their own accounts, as similar apps on the App Store do. If Apple asks, answer in Resolution Center with the same explanation.
- **Guideline 4.3 (similar apps):** build 6 was rejected on 7 November 2026 because its feature set matched many other apps. For build 8 the onboarding was cut from 10 steps to 4 (the age, "why", life-in-weeks, "instead", goals and hold-to-commit screens were removed) and the listing was renamed from "Block Reels & Shorts" to "Calm Social Media". The app's features did not change. A bigger alternative, task-focused sessions, is kept in the git stash "build 7: task-focused sessions".
- **Guideline 5.1.1(iv) (permission requests):** build 8 was rejected on 16 November 2026 because the message before the Screen Time request had a "Not now" button. On iOS that message now has one button that always opens Apple's request and cannot be closed (`explainPermission` and `permissionMessageMustContinue` in `src/features/protection/nativeAppSetup.ts`). Never add a skip, cancel or close option to a message shown before an iOS permission request. Android keeps "Not now", because Google requires a way to decline.
- **The protection step in onboarding (step 5):** it asks which apps to block and has a "Later" button. It is a choice of apps, not a message about the permission, so it must never mention Screen Time or access. The message that follows still has one button on iOS (rule above), and so does the notifications page at the end of the step. The picture guide draws only Apple's app list, which OwnMinute opens itself. Never draw Apple's permission question or point at its Allow button.
- **Guideline 2.3.7 (trademarks in metadata):** the description and keywords mention "Reels" and "Shorts" descriptively. If Apple objects, remove them; nothing else needs to change.
- **Guideline 4.2 (minimum functionality):** reviewers sometimes call web-view apps "just a website". Version 1.0 has no Screen Time blocking, so this risk is higher: point to the filters that run on top of three services, the statistics, the Live Activity and the native onboarding if asked.
