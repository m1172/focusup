# Remember Your Why Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** People save their own reason for using Vaqtim, and see it in the one-minute wait when they turn protection off.

**Architecture:** One small module, `src/features/reason/`, holds the rules (cleaning, wording, when to ask) and two components: a form and a card. The reason is one new field in the persisted onboarding store. The protect step, a new Settings screen and `TurnOffSheet` only place those components.

**Tech Stack:** Expo SDK 58, React Native 0.88, expo-router, zustand, i18next, posthog-react-native, jest.

**Spec:** `docs/superpowers/specs/2026-12-31-remember-your-why-design.md`

## Global Constraints

- Read `AGENTS.md` first. Its section 2 rules win over this plan.
- Work on branch `feat/remember-your-why`, created from `origin/main`, in its own worktree. Copy the spec and this plan into it. Never stage `founder/`.
- The commit steps need the owner's OK (rule 6). Commit locally on that branch only. No push, pull request, store build, over-the-air update or website deploy.
- JavaScript only: no native code, no new packages, no server change, no release switch.
- The reason and the chosen ready answer never go into the settings backup, analytics, logs or error reports. Every place that shows them sits inside `PostHogMaskView`.
- Exact values: ready answers `family`, `sleep`, `learning`, `projects`, `sport`, `calm`, one at a time; own text at most 80 characters.
- Wording: "You wrote" only above typed text, "You chose" above a ready answer. Nothing that blames.
- The wait (60 seconds), the typed sentence and the buttons of `TurnOffSheet` do not change.
- The feature is free: no Pro wording.
- Every text exists in uz, ru and en, copied from the spec's Texts table.
- UI uses `src/theme` and `src/components/ui.tsx`, in light and dark mode, on a 320-point-wide phone.
- Jest runs only `**/__tests__/**/*.test.ts`. Screens are rendered with `react-dom/server.node` and mocks, as in `src/features/together/__tests__/groupScreen.test.ts`.
- Before each commit: the task's tests, `npm run lint` and `npm run typecheck`.

## Review Focus

1. Saving the reason in onboarding must not flash the old app list while the next page is being decided (Task 3).
2. On iPhone, the first app is added while Apple's list for the next one is still coming. The question waits, and the label names only the apps that are really protected (Task 3).
3. Pasted line breaks, spaces only, or an emoji at the 80-character edge must not give an empty card or a broken character (Task 1).
4. "Keep it on" tapped twice while the sheet slides away must count once (Task 5).
5. A saved ready answer follows a language change, and an answer key this build does not know means "no reason", not a raw key on screen (Tasks 1 and 2).

## Files

| File | Responsibility |
|---|---|
| Create `src/features/reason/reason.ts` | Type, cleaning, wording, when to ask |
| Create `src/features/reason/ReasonForm.tsx` | Ready answers, text field, privacy line, hint |
| Create `src/features/reason/ReasonCard.tsx` | The card in the wait step |
| Create `src/features/reason/__tests__/reason.test.ts`, `reasonScreens.test.ts` | Tests |
| Create `src/translations/reason.ts` | Texts, key `reason` |
| Create `src/app/my-reason.tsx` | Settings screen |
| Create `src/features/protection/turnOffWait.ts` and its test | Counts each wait once |
| Modify `src/store/onboardingStore.ts` | Field `reason` |
| Modify `src/app/onboarding/protect.tsx`, `src/features/protection/useAppConnection.tsx`, `useAddApp.tsx`, `KeepRunningSheet.tsx` | Asking, once the sheets are closed |
| Modify `src/features/protection/FrictionControls.tsx` and the four callers of `TurnOffSheet` | Card and events |
| Modify `src/app/_layout.tsx`, `src/app/(tabs)/settings.tsx` | Route and row |
| Modify `src/services/analytics/productAnalytics.ts` | Three event names |

---

### Task 1: The rules

**Files:** Create `src/features/reason/reason.ts`; Test `src/features/reason/__tests__/reason.test.ts`

**Interfaces:**
- Produces:

```ts
export const REASON_GOALS = ['family', 'sleep', 'learning', 'projects', 'sport', 'calm'] as const;
export const REASON_MAX = 80;
export type Reason = { kind: 'goal'; key: (typeof REASON_GOALS)[number] } | { kind: 'own'; text: string };
export type ReasonKind = 'none' | 'goal' | 'own';
/** Anything (form input, stored data) to a valid reason, or null. */
export function cleanReason(value: unknown): Reason | null;
export function reasonKind(reason: Reason | null): ReasonKind;
/** `t('onboarding.goals.<key>')` for a ready answer, the text itself otherwise. */
export function reasonText(reason: Reason, t: (key: string) => string): string;
export function asksForReason(input: { onboarding: boolean; hadReason: boolean; added: boolean; busy: boolean }): boolean;
```

- [x] **Step 1: Write the failing tests**

```ts
const own = (text: unknown) => cleanReason({ kind: 'own', text });

it('cleans typed text', () => {
  expect(own('  Qizim \n\n bilan   ko‘proq ')).toEqual({ kind: 'own', text: 'Qizim bilan ko‘proq' });
  expect(own(' \n ')).toBeNull();
  expect(own('a'.repeat(200))).toEqual({ kind: 'own', text: 'a'.repeat(80) });
});
it('never cuts an emoji in half or leaves a space at the end', () => {
  expect(own(`${'a'.repeat(79)}😀b`)).toEqual({ kind: 'own', text: `${'a'.repeat(79)}😀` });
  expect(own(`${'a'.repeat(79)} b`)).toEqual({ kind: 'own', text: 'a'.repeat(79) });
});
it('refuses anything that is not a reason', () => {
  for (const bad of [null, undefined, 'sleep', [], {}, { kind: 'goal', key: 'unknown' }, { kind: 'goal' }, { kind: 'own', text: 3 }]) expect(cleanReason(bad)).toBeNull();
});
it('keeps only the known fields', () => {
  expect(cleanReason({ kind: 'goal', key: 'sleep', extra: 1 })).toEqual({ kind: 'goal', key: 'sleep' });
});
it('has text for every ready answer in uz, ru and en', () => {
  for (const locale of ['uz', 'ru', 'en'] as const) for (const key of REASON_GOALS) expect(onboardingTranslations[locale].goals).toHaveProperty(key);
});
it('asks once in onboarding, after an app is protected and the sheets are closed', () => {
  const ready = { onboarding: true, hadReason: false, added: true, busy: false };
  expect(asksForReason(ready)).toBe(true);
  for (const change of [{ onboarding: false }, { hadReason: true }, { added: false }, { busy: true }]) expect(asksForReason({ ...ready, ...change })).toBe(false);
});
```

Also assert `reasonKind(null)` is `'none'`, and that `reasonText` returns `onboarding.goals.sleep` for a goal with `t = (key) => key` and the typed text for `own`.

- [x] **Step 2: Run** `npx jest src/features/reason`. Expected: FAIL, module not found.
- [x] **Step 3: Implement `reason.ts`.** Length is counted in code points (`Array.from`), cut after the spaces are joined, then trimmed at the end.
- [x] **Step 4: Run** `npx jest src/features/reason`. Expected: PASS.
- [x] **Step 5: Commit** `feat(reason): add the rules for a personal reason`

### Task 2: Saving it on the phone only

**Files:** Modify `src/store/onboardingStore.ts`; Test `src/store/__tests__/onboardingStore.test.ts`, `src/services/privacy/__tests__/clearFocusUpData.test.ts`, `src/services/backend/__tests__/settingsExtensions.test.ts`

**Interfaces:**
- Consumes: `Reason`, `cleanReason` from Task 1.
- Produces: `useOnboardingStore` state `reason: Reason | null` (initially `null`) and `setReason(reason: Reason | null): void`, which stores `cleanReason(reason)`.

- [x] **Step 1: Write the failing tests**
  - Store: `setReason({ kind: 'own', text: '  a  b ' })` gives `{ kind: 'own', text: 'a b' }`; `setReason(null)` gives `null`.
  - Store: a saved version 5 state with `reason: { kind: 'goal', key: 'sleep' }` rehydrates to the same; one with `reason: { kind: 'goal', key: 'gone' }` and one without `reason` rehydrate to `null` and keep `shortFormMinutes: 150`.
  - Store: a saved state with `goals: ['sleep']` and no `reason` stays `reason: null`.
  - `clearFocusUpData.test.ts`, in "also forgets onboarding answers": after `setReason({ kind: 'own', text: 'private words' })` and the wipe, `reason` is `null` and no AsyncStorage value contains `private words`.
  - `settingsExtensions.test.ts`: with that reason set, `JSON.stringify(captureSettingsBackup())` contains neither `private words` nor `"reason"`.
- [x] **Step 2: Run** `npx jest src/store/__tests__/onboardingStore.test.ts src/services/privacy src/services/backend/__tests__/settingsExtensions.test.ts`. Expected: FAIL, `setReason is not a function`.
- [x] **Step 3: Implement.** Add `reason` to `Persisted` and `partialize`. Keep version 5 and `migrateOnboarding` as they are: check the stored value in the persist option `merge`, which runs on every start, not only after a version change.
- [x] **Step 4: Run the same command.** Expected: PASS, with the existing migration tests unchanged.
- [x] **Step 5: Commit** `feat(reason): keep the reason in the onboarding store`

### Task 3: Asking after the first protection

**Files:** Create `src/translations/reason.ts`, `src/features/reason/ReasonForm.tsx`, `src/features/reason/__tests__/reasonScreens.test.ts`; Modify `src/translations/index.ts`, `src/app/onboarding/protect.tsx`, `src/features/protection/useAppConnection.tsx`, `src/features/protection/useAddApp.tsx`, `src/features/protection/KeepRunningSheet.tsx`, `src/services/analytics/productAnalytics.ts`

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces:
  - Translation keys `reason.protectedApps` (`{{apps}}`), `reason.body`, `reason.ownLabel`, `reason.private`, `reason.missing`, `reason.youWrote`, `reason.youChose`, `reason.row`, `reason.notSet`, `reason.delete`. The question stays `onboarding.goalsTitle`.
  - `useReasonDraft(initial: Reason | null): { draft: ReasonDraft; submit: () => Reason | null }` and `<ReasonForm draft={draft} />`, both from `ReasonForm.tsx`. `submit` returns the cleaned reason, or `null` after showing `reason.missing`.
  - `useKeepRunningStep()` also returns `open: boolean`. `useAppConnection()` and `useAddApp()` also return `busy: boolean`.
  - `ProductEvent` gains `'reason_saved'`.

- [x] **Step 1: Write the failing tests** in `reasonScreens.test.ts`, with the mocks of `groupScreen.test.ts` (including `mask`) and `useAddApp` mocked with changeable `busy` and connected apps:
  - Protect step, onboarding, Instagram and YouTube connected, not busy: shows `onboarding.goalsTitle` and `reason.protectedApps` with `Instagram, YouTube`, and not `TikTok`.
  - The same with `busy: true`: shows `onboarding.protect.doneTitle` and not `onboarding.goalsTitle`.
  - A reason saved before the step opened: shows `onboarding.protect.doneTitle`.
  - `ReasonForm` started with own text `private words`: the text appears only inside `<mask>`, and so do the six ready answers.
- [x] **Step 2: Run** `npx jest src/features/reason`. Expected: FAIL.
- [x] **Step 3: Add the texts** from the spec's table and register `reason` for all three languages in `src/translations/index.ts`. Run `npx jest src/translations`. Expected: PASS.
- [x] **Step 4: Implement `busy`.** `useAppConnection` is busy from the start of `connect` or `connectAll` until its promise settles (also on failure), or while the battery step is `open`. `useAddApp` passes it on.
- [x] **Step 5: Implement `ReasonForm`.** Ready answers use `AnswerChips` with `columns={2}`. One line of input with `maxLength={REASON_MAX}`. **Implementation note:** the field uses `limitReasonInput` instead of native `maxLength` so an emoji after 79 letters fits. Typing clears the ready answer, picking one clears the text, and either clears the hint. The hint is announced (`accessibilityLiveRegion="polite"`). The whole form sits inside `PostHogMaskView`.
- [x] **Step 6: Implement the protect step.** Read `hadReason` once when the screen opens, so saving does not bring the app list back. Footer: `t('save')` and `t('onboarding.protect.later')`; both call the existing `next()`. Save stores the reason first and sends `captureProductEvent('reason_saved', { kind, source: 'onboarding' })`. `KeyboardAvoidingView` as in `AccountScreen.tsx`, so the keyboard covers neither the field nor Save. Android's Back button stays as it is.
- [x] **Step 7: Run** `npx jest src/features/reason src/features/protection src/features/auth src/translations`. Expected: PASS.
- [x] **Step 8: Commit** `feat(reason): ask for a reason once the first app is protected`

### Task 4: My reason in Settings

**Files:** Create `src/app/my-reason.tsx`; Modify `src/app/_layout.tsx`, `src/app/(tabs)/settings.tsx`; Test `src/features/auth/__tests__/guardRedirects.test.ts`, `src/features/reason/__tests__/reasonScreens.test.ts`

**Interfaces:** Consumes `useReasonDraft`, `ReasonForm`, `reasonText`, `setReason`. Produces the route `/my-reason`.

- [x] **Step 1: Write the failing tests**
  - `guardRedirects.test.ts`, in the existing tables: `/my-reason` lands on `my-reason` for `signedIn`, on `(tabs)` for `child` and on `start` for `signedOut`.
  - `reasonScreens.test.ts`: the screen shows `reason.delete` only when a reason exists.
- [x] **Step 2: Run** `npx jest src/features/auth/__tests__/guardRedirects.test.ts src/features/reason`. Expected: FAIL.
- [x] **Step 3: Implement the screen**: `TopBar` titled `reason.row`, the question, `ReasonForm` started with the saved reason, Save, and Delete. Save sends `reason_saved` with `source: 'settings'`. Both go back. Register it in `_layout.tsx` inside the `appAllowed` group, in its own guard `familyRole === 'none'`, redirecting to `(tabs)`.
- [x] **Step 4: Add the row** after the theme row, only when the family role is `none`. `SettingRow`'s `value` is not masked, so pass the value through `right` inside `PostHogMaskView`, with `chevron`, one line, at most half the row wide, styled like `value`. Without a reason it shows `reason.notSet`.
- [x] **Step 5: Run the command from Step 2.** Expected: PASS.
- [x] **Step 6: Commit** `feat(reason): add My reason to Settings`

### Task 5: The card in the wait step, and counting

**Files:** Create `src/features/reason/ReasonCard.tsx`, `src/features/protection/turnOffWait.ts`, `src/features/protection/__tests__/turnOffWait.test.ts`; Modify `src/features/protection/FrictionControls.tsx`, `src/features/protection/useAppConnection.tsx`, `src/features/protection/ExtraProtectionSettings.tsx`, `src/app/app-settings/[appId].tsx`, `src/app/strict-mode.tsx`, `src/services/analytics/productAnalytics.ts`; Test `src/features/reason/__tests__/reasonScreens.test.ts`

**Interfaces:**
- Consumes: `Reason`, `ReasonKind`, `reasonKind`, `reasonText`, the store's `reason`.
- Produces:

```ts
export type TurnOffTargetKind = 'app' | 'filter' | 'extra' | 'hard_mode';
type Wait = { reason: ReasonKind; target: TurnOffTargetKind };
export function createTurnOffWait(send: (event: 'turn_off_wait_started' | 'turn_off_wait_ended', properties: Wait & { result?: 'kept' | 'turned_off' }) => void): {
  start: (wait: Wait) => void;
  end: (result: 'kept' | 'turned_off') => void;
};
```

  - `<ReasonCard reason={reason} />`; `TurnOffSheet` gains the required prop `target: TurnOffTargetKind`. `ProductEvent` gains both event names.

- [x] **Step 1: Write the failing tests**
  - `turnOffWait.test.ts`: `start` then `end('kept')` twice sends one started and one ended event with the same `reason` and `target`; `end` without `start` sends nothing; a second `start` after an `end` counts as a new wait.
  - `reasonScreens.test.ts`: `ReasonCard` shows `reason.youWrote` and the text for `own`, `reason.youChose` and `onboarding.goals.sleep` for `goal`, both inside `<mask>`.
- [x] **Step 2: Run** `npx jest src/features/protection/__tests__/turnOffWait.test.ts src/features/reason`. Expected: FAIL.
- [x] **Step 3: Implement both files.** Card: `c.soft` background, radius 18, small label in `c.ink`, the reason in 17-point bold `c.text`, centred.
- [x] **Step 4: Put them into `TurnOffSheet`.** The card stands between the title and the buttons, only in step `wait` and only with a reason. `start` runs when the wait begins, `end('kept')` in `keep`, `end('turned_off')` before `onTurnOff`. Closing during the typing step sends nothing.
- [x] **Step 5: Pass `target`** in the four callers: `useAppConnection` `app`; app settings `app` when neither a filter nor a blocking switch is being turned off, otherwise `filter`; `ExtraProtectionSettings` `extra`; `strict-mode` `hard_mode`.
- [x] **Step 6: Run** `npx jest src/features src/app && npm run typecheck`. Expected: PASS.
- [x] **Step 7: Commit** `feat(reason): show the reason while someone waits to turn protection off`

### Task 6: Feature list and documents

**Files:** Modify `src/services/capabilities/features.ts` and its test, `src/translations/features.ts`, `docs/product-capabilities.md`, `AGENTS.md` (section 1, free extras), `website/src/content/legal.ts`, `docs/superpowers/specs/2026-12-31-onboarding-permissions-design.md`

- [x] **Step 1: Write the failing test:** the `general` group contains `{ key: 'myReason', status: 'available' }`.
- [x] **Step 2: Run** `npx jest src/services/capabilities`. Expected: FAIL.
- [x] **Step 3: Implement**, with the "Features page" texts from the spec, after `postMode`.
- [x] **Step 4: Update the documents.** `legal.ts`: "Your other setup answers (such as your age, goals and your own reason) stay on your phone", and "your own reason" in the list of masked items. Permissions design, step 4: one line that the question now replaces the rows during onboarding. In `product-capabilities.md`, mark device behaviour as not tested.
- [x] **Step 5: Run** `npx jest src/services/capabilities src/translations && cd website && npm run build`. Expected: PASS. Don't deploy.
- [x] **Step 6: Commit** `docs(reason): list the feature and update the privacy text`

### Task 7: Whole check

**Files:** Modify `docs/device-qa-matrix.md`

- [x] **Step 1: Run** `npm run lint && npm run typecheck && npm test`. Expected: all pass.
- [x] **Step 2: Look at it** on the existing `Vaqtim_Redesign` emulator, where blocking is real. Don't create a new emulator. Check the question after protecting three apps, Later, Save with nothing chosen, Save with own text, the wait step with and without a reason and after the minute is over, and My reason (change, delete).
- [x] **Step 3: Repeat the three screens** in light and dark mode, in uz, ru and en, at 320 points wide, with 80 characters of text and the keyboard open. "Keep it on" and Save must stay reachable.
- [x] **Step 4: Write down** in `docs/device-qa-matrix.md` what was seen, and under "Not checked" what was not. Two checks need the owner:
  - A real iPhone: the question after several apps at once, also with one app cancelled in Apple's list. The simulator has no Screen Time.
  - A real PostHog recording: the reason is masked in the form, the Settings row and the wait step.
- [x] **Step 5: Commit** `docs(reason): record the device checks`
