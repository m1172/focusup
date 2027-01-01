# Selling checklist: OwnMinute Pro and OwnMinute Family

> **Family is hidden since 30 December 2026** (`FAMILY_ENABLED = false`): the owner is not working on it for now, and Pro is sold on its own. Skip the Family steps below (products, entitlement, offering, server switch, store texts, forms and tests) until the owner brings it back.

Written 11 November 2026. Every step from "the code is ready" to "people can buy", in order. **You** = the owner (your accounts, passwords, phones, decisions). **Claude** = can be done in this repository when you ask. Nothing below has been started unless it says "Done".

Rules that apply the whole way (`AGENTS.md` section 2): nobody but you opens App Store Connect's Business section or types a password or code; no store build, deploy, migration or over-the-air update without your yes; Family stays hidden until the owner brings it back; the free features stay free.

Prices: Pro $1.99 a month (first month $0.99 for new subscribers), $11.99 a year. Family $3.99 a month, $29.99 a year. No free trials. How to set the first-month offer in both stores: [subscriptions-setup.md](../subscriptions-setup.md#first-month-offer).

## A. Code (now)

| # | Step | Who | Status |
|---|---|---|---|
| 1 | Review the branch `codex/simple-and-launch-ready` (folder `focusup-wow`): simpler screens, Android feed IDs, battery step, Post mode times, ten Instagram accounts, the "one Instagram account" Family rule, release checks, these documents | You | Done, merged into `main` in December 2026 |
| 2 | Commit, push, open a pull request | Claude, when you ask | Done |
| 3 | Bring it together with your own billing work in the `focusup` folder (branch `codex/vaqtim-billing`, not committed there). Both changed some of the same files, so expect a few conflicts | You decide the order; Claude can merge | Done |

## B. Accounts and papers (only you)

| # | Step | Notes |
|---|---|---|
| 4 | Apple: Paid Apps agreement, tax forms and bank account | In the Business section. The same team hosts your other apps. Claude never opens it |
| 5 | Apple: Small Business Program, if you want the lower commission | Your decision |
| 6 | Google Play: payments profile (merchant account) | Play account is yaxshila.ai |
| 7 | RevenueCat: one project for production and a separate one for sandbox tests | You sign in; never paste secret keys into a chat or into git |
| 8 | Legal check of the Family consent text against Uzbekistan's personal-data law | Text: `family.parent.consentBody` in `src/translations/family.ts`. See [family.md](../family.md) "Before the pilot" |
| 9 | Phones for testing: an iPhone with Developer Mode on and a sandbox Apple ID; a second iPhone or Android phone to act as the child (an iPhone child must be a child in Family Sharing); a real Android phone, best a Samsung or Xiaomi | Nothing has ever been tested on a real phone |

## C. Store products (you sign in; the values are ready)

| # | Step | Values |
|---|---|---|
| 10 | App Store Connect: one subscription group with `focusup_pro_monthly`, `focusup_pro_annual`, `focusup_family_monthly`, `focusup_family_annual`. Family ranked above Pro. Apple's subscription Family Sharing stays off | Names and descriptions: [store-drafts.md §1](store-drafts.md#1-subscription-names-and-descriptions) |
| 11 | Play Console: subscriptions `focusup_pro` and `focusup_family`, each with base plans `monthly` and `annual`; switch on Uzbekistan pricing | Same |
| 12 | RevenueCat: import the products. Entitlements `pro` and `family` (Family products give both). Offering `default` holds Pro, offering `family` holds Family, each with `$rc_monthly` and `$rc_annual`. Restore behaviour: "Keep with original App User ID". Connect Apple and Google server notifications | [subscriptions-setup.md](../subscriptions-setup.md) |
| 13 | Put the two **public** RevenueCat SDK keys in `.env.production` (`EXPO_PUBLIC_REVENUECAT_IOS_API_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY`). `npm run release:check` fails if either key is empty once Pro is on. Done: both were filled in on 29 December 2026 | You (the file is not in git) |

## D. Get the build ready to test

| # | Step | Who | Notes |
|---|---|---|---|
| 14 | Update packages to the versions Expo SDK 58 expects: `npx expo install --fix`, then lint, typecheck and tests | Claude | Done on 28 December 2026 on the branch `chore/update-dependencies` (13 packages, including expo, expo-router and react-native). It changes native code, so it needs a new store build. Run `npx expo install --check` again right before that build |
| 15 | `npx expo-doctor` | Claude | 20 of 20 checks pass on 28 December 2026, after step 14 |
| 16 | **Check Instagram's Reels screen IDs on a real Android phone.** Open the real Instagram with OwnMinute protecting it and tap Reels. If it does not go back: read the IDs (`adb shell uiautomator dump`), put them in `website/public/android-feed-screens.json` and in `ANDROID_FEED_SCREENS` | You sign in to Instagram; Claude reads the IDs | YouTube was seen working on an emulator on 11 November (Shorts goes back; Home, search and a normal video stay open), not yet on a phone. Instagram's IDs were never checked, and neither was the ID of its Reels button (`clips_tab`, used for the cover; read it in the same dump and put it in `buttons` in the same file and in `ANDROID_FEED_BUTTONS`). Until this is done, treat "Reels closed inside the real Instagram on Android" as unproven. An empty list `"instagram": []` in that file makes Android block the whole Instagram app again, which is the safe fallback |
| 17 | Staging: a separate Supabase project; apply the migrations there first (`202611090002_billing`, `202611090003_security`, `202611100001_family_simple_pairing`, after checking which ones production already has), deploy the API there with the sandbox RevenueCat secrets | You approve; Claude runs | Never point sandbox purchases at the production database |
| 18 | Security gate (rule 21): on staging, prove the gateway overwrites the client-IP header before `EDGE_TRUSTED_CLIENT_IP_HEADER` is ever turned on; check the native cookie behaviour on a phone | Claude prepares the test, you approve | [security.md](../security.md) |
| 19 | Local test builds with the paid switches on (development builds on your phones, not store builds): `PRO_ENABLED`, `FAMILY_ENABLED`, `withMonitoringTool` `enabled: true`, API pointed at staging | Claude builds when you say; you install | The Android code already compiles in a local debug build (11 November); these are the first builds with the paid screens on |

## E. Test on real phones

Tick each on iPhone and on Android. Details per feature: [device-qa-matrix.md](../device-qa-matrix.md) and [family.md](../family.md) "Testing".

| # | Check |
|---|---|
| 20 | First use in Uzbek on a small phone: onboarding, sign-up, add Instagram on the Protect tab through the access page, then the real app is blocked and leads to OwnMinute |
| 21 | Android: after turning the service on, the "Keep OwnMinute running" step opens the right battery and auto-start screens on that phone; blocking still works after a night and after a restart |
| 22 | Android: in the real YouTube, the Shorts button is covered in light and in dark mode, Shorts goes back with the notice and normal videos, search and comments work (seen on an emulator in light mode; repeat on the phone). Same for Instagram Reels after step 16. TikTok opens the OwnMinute screen |
| 23 | iPhone: Screen Time prompt, Apple's app list, the purple shield, "Open in OwnMinute", removing an app unblocks it |
| 24 | Post mode (5, 10, 15, 30 minutes; three a day), Sleep Mode overnight, a schedule, a daily limit, offline, restart, time-zone change |
| 25 | Purchases in sandbox: all four products, restore, cancel, expiry, Pro to Family upgrade, yearly to monthly, restore on the wrong account, the same account on the other platform |
| 26 | Hard Mode and breaks (Pro) |
| 27 | Family with two phones, every pair you can (iPhone and Android as parent and as child): code, rules applied, daily limit, bedtime, "one Instagram account only", usage numbers, removing the child, a fourth child is refused, an expired plan keeps the rules |
| 28 | Light and dark mode, Russian and English |

Fix what fails, then repeat the failed checks.

## F. Launch (each line needs your yes on the day)

| # | Step | Who |
|---|---|---|
| 29 | Production database: apply the migrations that are still missing | Claude, after your yes |
| 30 | Production API: set `REVENUECAT_SECRET_KEY`, `REVENUECAT_WEBHOOK_SECRET`, `REVENUECAT_ENVIRONMENT=PRODUCTION`, then deploy `focusup-api` (after `npm run backend:check`). This deploy also lets parents save the "one Instagram account only" rule | You set the secrets; Claude deploys after your yes |
| 31 | Website deploy: publishes `android-feed-screens.json` next to `blocker-config.json`. Done on 29 December 2026 | Claude, after your yes |
| 32 | In the code: `PRO_ENABLED = true` (`FAMILY_ENABLED` and `withMonitoringTool` stay `false`), new `ios.runtimeVersion` and `android.runtimeVersion`, higher build numbers. Then `npm run release:check` must pass (it fails if any pair disagrees). Done in the code for 1.1.0, build 10; the settings check passed on 29 December 2026 | Claude, after your yes |
| 33 | Server: `FAMILY_ENROLLMENT_ENABLED=true` (`FAMILY_COUNTRIES` stays `UZ`) | You or Claude after your yes |
| 34 | One store build per platform: `npm run release`. Play upload is by hand (the automatic upload has no permission on this account) | Claude builds after your yes; you upload to Play and add the iOS build to the TestFlight groups |
| 35 | Store forms: subscriptions attached to the iOS submission, new review notes, privacy label, Play data safety, the new Accessibility declaration and its video, the monitoring-tool and audience answers | You paste from [store-drafts.md](store-drafts.md) |
| 36 | Submit for review | You |
| 37 | After approval: website with the plans shown as on sale (`NEXT_PUBLIC_PLANS_LIVE=1`), and the "free" sentence in the store listings changed ([store-drafts.md §2](store-drafts.md#2-store-listing-lines-that-change-at-the-paid-launch)) | Claude deploys after your yes; you edit the listings |
| 38 | First week: watch failed purchases, RevenueCat webhook delivery, restore problems, and whether Reels and Shorts still close on Android. If Instagram or YouTube changes a screen, fix `android-feed-screens.json` and deploy the website: no new build needed | Both |

## If something goes wrong after launch

- **Reels or Shorts stop closing in a real Android app:** edit `android-feed-screens.json` (new IDs, or an empty list to block the whole app) and deploy the website. Phones pick it up the next time OwnMinute is opened (it asks the website at most once every 15 minutes).
- **The cover over the Reels or Shorts button sits in the wrong place or has the wrong colour:** in the same file, fix that app's entry under `buttons`, or give it an empty list (`"youtube": []`) to switch the cover off, and deploy the website. Closing the feed keeps working either way.
- **A filter breaks inside OwnMinute's browser:** `blocker-config.json`, same way.
- **Purchases fail:** new sign-ups for Family can be closed on the server (`FAMILY_ENROLLMENT_ENABLED=false`) without touching phones that are already supervised. Keep the API and the webhook running so existing buyers keep their plan.
