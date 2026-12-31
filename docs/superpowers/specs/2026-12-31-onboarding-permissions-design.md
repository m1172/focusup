# Permissions during onboarding

Approved by the owner on 31 December 2026 ("All permissions").

## Why

A person who starts alone should leave onboarding with the free blocks on and understand each permission. Until now the step protected one app, never asked about notifications and did not say what gets blocked.

## Goals

- The three free apps (Instagram, YouTube, TikTok) are offered together, all ticked. The person can untick any.
- Every permission has its own explanation: why, what to do, and what Vaqtim cannot see.
- Notifications are asked at the end.

Not goals: camera and microphone (asked when someone takes a photo or records), new native code, a change to what is free.

## Approaches

1. **Extend the existing step (chosen).** One screen for the apps, the existing access dialog, the existing battery step, one new page for notifications.
2. One checklist page with a row per permission. Rejected: Apple does not allow a skippable message before a Screen Time request (5.1.1(iv)), and a checklist page is exactly that.
3. A separate page per app. Rejected: three pages for one permission on Android.

## Flow

1. **What should Vaqtim block?** Three rows, each saying what closes. "Turn on protection" or "Later". The page never names Screen Time or access.
2. **Access.** One dialog for all chosen apps. Android: one Accessibility permission adds them all. iPhone: one Screen Time request, then Apple's list once per app, because Vaqtim cannot see which app was ticked.
3. **Battery (Android only).** Unchanged, shown when battery saving could stop the blocking.
4. **Protection is on.** Each row says what is blocked now. During onboarding, once the permission sheets close, people without a saved reason see the protected app names and the optional My reason question in place of the rows.
5. **Notifications.** Only during onboarding, and only while the system can still ask. iPhone has one button that always leads to Apple's request; Android also has "Not now".

"Later" and Android's Back leave the whole step. An app counts as added only while its real app is blocked (AGENTS.md rule 10). Then the choice between alone and friends follows (while groups are on), then the paywall.

## Picture guide

The owner asked for a guide that shows how to turn each access on. Every request now has numbered steps with a small drawing of the phone's own screen (`GuideSteps.tsx`, steps in `accessPrompt.ts`):

- **Accessibility (Android):** the line to tap, the switch, and Android's "full control" warning with Allow, then the way back. Android reads the reason and the privacy text first and agrees; the pictures are the next page, right before Settings opens.
- **Battery and usage access (Android):** the line to tap and what to choose.
- **iPhone:** Apple's app list and its Save button. Apple's own permission question gets words only, because Apple does not want apps to picture it or point at its Allow button.

They are drawings, not screenshots, so they follow the app's language and dark mode. The words were read from Android 16 in all three languages; other makers' Settings can differ a little.

## Failure cases

- iPhone, Screen Time refused: no app is added, one message says so, the step stays open.
- iPhone, one app cancelled in Apple's list: the other apps are still offered.
- The app is closed on the notifications page: the step does not return. Sleep and schedules ask when they need it.
