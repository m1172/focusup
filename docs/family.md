# OwnMinute Family

OwnMinute Family gives one parent Pro and management of up to three children, each with one supervised phone. iPhone and Android, in any mix. **Hidden since 30 December 2026** (`FAMILY_ENABLED = false`): the owner is not working on it for now, and Pro is sold without it. The code stays, and the server refuses new families until `FAMILY_ENROLLMENT_ENABLED` is set.

## How it works

1. **Parent** (signed-in OwnMinute account): Settings → OwnMinute Family → reads what it does and does not do, agrees to the consent text, sets up the family (country: Uzbekistan only for now).
2. **Add child**: only the birth date (it decides what a child may open). The child gets no email, account or onboarding, and the parent does not type a name.
3. **Pair**: the parent's phone shows an 8-character code (10 minutes, single use) and three short steps. Making a code needs a sign-in from the last 10 minutes. On the child's phone: launch screen → "I have a code from my parent" → the notice (what the parent sees) → "I understand" → the code and the child's own name. The phone is supervised right away; there is no second code to type. Its last step is the "Last step: allow blocking" panel on the supervised screen (Screen Time with the parent's Apple ID on iPhone, the Accessibility service on Android). The parent's screen shows "<name>'s phone is connected" and goes on to the rules. The child's name replaces the placeholder the parent's phone saved.
4. **Rules** (per child): blocked original apps, clean browsers (13 and over only) with their options (Stories, messages-only, one Instagram account only, YouTube Explore), a daily limit per clean browser (5 to 720 minutes, one limit across all that app's accounts), and downtime (bedtime, homework). Saved with a revision check, so two parent phones cannot overwrite each other.
5. **Child's phone** checks in on launch, when returning to the foreground, every 30 seconds while open, and on a content-free "family-refresh" push. It applies the rules and reports back. The parent sees **Setup needed**, **Waiting for device**, **Applied** or **Protection unavailable**.
6. **Usage**: at most once a minute while OwnMinute is open, and when it goes to the background, the phone sends the day totals of foreground time in OwnMinute's Instagram, YouTube and TikTok for the last 7 local days. Totals with a sequence number, so a retry or a late report never counts twice. The parent's screen shows today against each limit and the last 7 days; a day with no report shows "No data", never zero, and old numbers say when they were sent. Nothing about other apps, URLs, searches, accounts or messages is sent. The server deletes rows older than 7 days on every check-in.

## What the code does where

| Piece | File |
|---|---|
| Database (tables, functions, permissions) | `supabase/migrations/202611080001_family.sql`, usage: `202611090001_family_usage.sql` |
| API routes, shared by Fastify and the Edge Function | `backend/src/family.ts`, `backend/src/familySchemas.ts` |
| Rules logic (one resolver for native blocking, browsers and settings) | `src/services/family/resolver.ts`, `policy.ts` |
| Child phone sync, claim, release, usage report | `src/services/family/deviceSync.ts`, `src/store/familyStore.ts` |
| Parent's usage dashboard | `src/features/family/usage.ts`, `UsagePanel.tsx` |
| Daily limits in the browser (parent's and personal, the smaller wins; checked every 5 s; breaks don't lift a parent's limit) | `useDailyLimitReached` in `src/features/protection/dailyLimit.ts` |
| Android: persistent "OwnMinute Family is on" notification | `src/services/family/monitoringNotice.ts` |
| Android: Play's `isMonitoringTool` manifest flag (`child_monitoring`) | `plugins/withMonitoringTool.js` (off in `app.json` while Family is hidden) |
| No analytics on child phones | `src/services/family/analyticsGate.ts`, `src/services/analytics/productAnalytics.ts` |
| Supervised browser navigation | `classifySocialBrowserNavigation(..., supervised)` in `src/services/social-browser/navigation.ts` |
| Downtime and under-13 browser lock | `src/features/family/browserAccess.tsx` |
| iOS child authorization | `requestChildAuthorization` in `modules/focusup-protection/ios/FocusUpProtectionModule.swift` |
| Screens | `src/app/family/*`, Settings row, launch-screen button |
| Text (uz, ru, en) | `src/translations/family.ts` |

## Rules that must keep holding

- Family rules only add restrictions. A child's own settings, a restored personal backup, or turning a switch off cannot weaken them (`familyAppSettings`, `applyFamilyToPlan`, and the checks in `appStore` setters).
- Family rules are never in the personal settings backup (`user_settings`).
- Reels, Shorts and For You stay blocked in supervised browsers. If the remote config pauses one of those blockers, the browser closes with an error instead of showing the feed.
- Under 13: no Instagram, YouTube or TikTok inside OwnMinute. The server also rejects such rules (`FAMILY_UNDER_13_BROWSING`).
- The original app stays blocked while its clean version is allowed.
- "One Instagram account only" (`singleAccount`, read by `familySingleAccount` in `resolver.ts`): the child's Instagram in OwnMinute has no account switcher, so a second account cannot be added or switched to. Like every Family rule it only takes something away.
- Supervised browsers never hand links to another browser or app. Sign-in pages are allowed only on their exact sign-in paths.
- An app counts as protected only when the phone really blocks it. On a supervised iPhone that needs the **child** Screen Time authorization; a personal (individual) one does not count.
- The child is shown what the parent sees (the notice before connecting and the supervised screen), including the daily browsing minutes. Changing what is shared needs new text and a new `FAMILY_CONSENT_VERSION` (now `2026-11.2`).
- Usage limits count the session that is still open and survive restarts and account switches; the day changes at the phone's local midnight.
- Child phones send no PostHog events or session replay. A fresh install with the family path offered waits until someone picks the personal path.
- A child phone cannot use "Clear OwnMinute data", sign in to a personal account, or take breaks.
- Removal, replacement and family deletion are confirmed by the phone before its rules are lifted ("released" → the phone tells the server → then clears). Offline phones show as "Being removed" until they check in.

## Switches

| Switch | Where | Now |
|---|---|---|
| `FAMILY_ENABLED` | `src/config/release.ts` | `false`: no Settings row, no Children tab, no Family plan on the Pro page, no "Connect to my parent" button |
| `FAMILY_ENROLLMENT_ENABLED` | Edge Function secret / backend env | `false` (default): no new families, children or pairings |
| `FAMILY_COUNTRIES` | Edge Function secret / backend env | `UZ` |

Phones that are already supervised keep syncing whatever the switches say, so rules, removal and release keep working. The parent's own Family screens are hidden too, so unlink test children before installing a build with Family off (deleting the parent's account also releases them).

## Before the pilot (owner decisions and approvals)

1. **Legal check**: have the consent text (`family.parent.consentBody` in `src/translations/family.ts`), retention and hosting (Supabase region) checked against Uzbekistan's personal-data law (lex.uz act 4396428), including any rule about where data on Uzbek citizens must be stored. Bump `FAMILY_CONSENT_VERSION` in `backend/src/family.ts` when the text changes.
2. **Database migrations** (production change, needs your OK): `202611080001_family.sql`, `202611090001_family_usage.sql` and `202611100001_family_simple_pairing.sql` (the last replaces the claim function and drops the confirmation-code columns; run all three together), all otherwise additive (the second replaces `family_device_sync` with a version that also accepts usage; phones that send no usage keep working).
3. **Edge Function deploy** (needs your OK): after `npm run backend:check`, the command in `AGENTS.md` section 7. Existing routes are unchanged; `/v1/me/export` gains a `family` field. The rule "one Instagram account only" (`singleAccount` in `backend/src/familySchemas.ts`, added 10 November 2026) also needs this deploy: the server that is live today rejects a rule set that contains it, so deploy before turning Family on.
4. **Native build**: the iOS module has a new function, so the next store build needs a new `ios.runtimeVersion` (and, to keep the platforms together, `android.runtimeVersion`). Not changed yet, so it does not interfere with the release in progress.
5. **Apple**: confirm the Family Controls distribution entitlement covers `.child` authorization (it is the same entitlement; Apple's review notes should mention the family feature). App Store age rating and privacy labels must mention the child audience.
6. **Google Play**: update the Accessibility declaration and demo video to show the family use, and check the Families policy and target-audience declaration. Turn on `plugins/withMonitoringTool.js` (`"enabled": true` in `app.json`) in the same build that turns Family on, and fill in the data-safety form for the usage minutes. The Stalkerware rules ask for a persistent notification while supervised: Android shows one (it needs notification permission; the supervised screen shows the same text).
7. **Real-device tests** (below), then set `FAMILY_ENABLED = true` in a pilot build and `FAMILY_ENROLLMENT_ENABLED=true` on the server.

## Testing

Automated: `npm test` (resolver, sync loop, navigation, analytics gate, routes), `npm run backend:check` (the migration in an in-memory Postgres; every route through both the Edge handler and Fastify: cross-family access, device privilege, expired and replayed codes, revocation, revision conflicts, removal, turning 18, export, deletion).

By hand, on real phones (simulators have no Screen Time):

- iPhone child in Family Sharing: "Give permission" asks for the parent's Apple ID; then pick each app in Apple's list; parent sees **Applied**.
- iPhone not in Family Sharing as a child: the phone shows the "not a child account" message and the parent sees **Protection unavailable**.
- Android child: Accessibility service on/off changes the parent's status on the next check-in. On Android 13+, sideloaded builds need "Allow restricted settings" first.
- Every parent/child platform pair: iPhone→iPhone, iPhone→Android, Android→iPhone, Android→Android.
- Downtime: start and end boundaries (an open video stops), overnight, a weekday not in the list, changing the phone's time zone, rebooting.
- Offline child phone: rules keep working; changes wait; removal shows "Being removed" until it reconnects.
- Daily limit: a long session stops within about 5 seconds of reaching the limit; switching Instagram accounts doesn't reset it; closing and reopening OwnMinute keeps the count; midnight starts a new day.
- Usage dashboard: numbers appear within a minute; an offline phone shows "No data" or the time of the last report, never zero.
- Small screen, light and dark mode, all three languages.

## Not in this version

Subscriptions, whole-phone screen time, location, message monitoring, break requests, a TikTok messages-only mode. Background check-ins: pushes are handled while OwnMinute is open; when it is closed, the next open applies the changes (iOS and Android may delay or drop silent pushes).

The [billing setup](subscriptions-setup.md) covers the paid launch and staging. An expired subscription preserves existing rules and supervision. The parent can still clear blocks, schedules and limits or unlink the phone. New rules, pairing and the usage dashboard require active Family access.
