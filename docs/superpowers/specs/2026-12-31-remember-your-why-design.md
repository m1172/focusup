# Remember your why: the person's own reason, shown when they turn protection off

Status: approved by the owner on 31 December 2026.

Size: a small change. JavaScript only, no native code, no new packages, no server change.

Base: `origin/main` (build 14, already contains the Vaqtim Together code with `TOGETHER_ENABLED = false`). The local branch `feat/hide-family` is older and has a different protect step; don't build on it.

## Why

Someone who turns protection off does it in a weak moment. Vaqtim already slows that down: type a sentence, then wait a minute next to a "Keep it on" button. That minute is empty today. Showing the person's own reason there reminds them of a decision they made with a clear head.

What the evidence says:

- In the [one sec study](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409), the option to back out worked best and a short delay also helped. The message on its own did not. So the reason joins the existing wait and "Keep it on" button; it doesn't replace them.
- That a personal reason works better than a general message is a guess. Vaqtim has not tested it.

## Goals

- A new user can give a reason in a few seconds, without an extra onboarding screen.
- The reason appears in the wait step, in the person's own words.
- Anyone can add, change or delete it later in Settings.

## Not in this version

- Voice recording, speech to text, AI-written messages, pictures.
- The reason on the iOS or Android blocked-app screen. People see it many times a day and would stop noticing it, and on newer iOS its button leads straight into Vaqtim.
- The reason on breaks, Post mode and the Together break screen. Add it there later if it helps here.
- Several reasons, reminders by notification, an A/B test.

## What must never happen

- **Blame.** No "you broke your promise". The card shows only the person's words.
- **Words put in someone's mouth.** "You wrote" appears only above text they typed. A ready answer says "You chose".
- **The text leaves the phone through Vaqtim.** Not in the settings backup, analytics, session replay, logs or error reports.
- **A new obstacle.** The wait, the typed sentence and the buttons stay as they are, with or without a reason.

## Approaches considered

1. **Ask right after the first protection, show it in the wait step (chosen; this is the mockup).** The person has just decided, and protection is already on if they leave. It uses the existing "Protection is on" state, so there is no extra screen.
2. Ask inside onboarding, before the account. More people would answer, but the goals screen that stood there was removed on 9 November 2026 when onboarding was shortened.
3. Ask when someone first turns protection off. Nothing is added for new users, but the reason would come from the weak moment, not from the clear one.

## Screen 1: asking

Where: `src/app/onboarding/protect.tsx`, the state after protection went on (`added`).

- During onboarding, if no reason is saved, this state shows a green label with the names of the protected apps ("Instagram, YouTube: protection is on"), the question, six ready answers, a text field, **Save** and **Later**. It replaces the app list and the "Continue" button of that state.
- This changes step 4 of `2026-12-31-onboarding-permissions-design.md`, where each app has a row saying what is blocked. The names in the label keep the important part: someone who cancelled one app in Apple's list still sees which ones are on.
- It appears only after the access sheets are closed. `added` becomes true when the first of several apps is protected, while the sheets for the others may still be open.
- Ready answers: family, sleep, learning, projects, sport, calm. The texts already exist under `onboarding.goals`. One answer only.
- The text field takes one line of up to 80 characters. Typing clears the ready answer; picking a ready answer clears the text.
- **Save** with nothing chosen shows a short hint and stays. **Save** and **Later** both go on to what follows today (`next()`: notifications, then the group choice when it is on, then the paywall).
- **Later** and Android's Back button save nothing, and the question does not come back by itself.
- If no app was protected, the question is not shown.
- If the step is opened later from a group, it looks as it does today.

## Screen 2: the wait step

Where: `TurnOffSheet` in `src/features/protection/FrictionControls.tsx`, step `wait`.

- A card between the title and the buttons: a small "You wrote" or "You chose", then the reason in larger type.
- It stays when the minute is over, until the person decides.
- Without a reason, the sheet looks exactly as it does today.
- The sheet reads the reason itself, so all four places that use it get the card: turning off an app, a filter or blocking in an app's settings, the extra protection switches, and Hard Mode.
- The first step (typing the sentence) does not change. The keyboard leaves no room there.
- Two lines of text must fit on a 320-point-wide phone without pushing "Keep it on" off the screen. The sheet already scrolls if it must.

## Settings

A row "My reason" in the second list of the Settings tab, next to language and theme, with the reason or "Not set" as its value. It opens a small screen with the same answers and text field, **Save**, and **Delete** when a reason exists.

This is also how existing users and people who tapped "Later" add one. They get no pop-up about it.

The row, the question and the screen are hidden on a supervised child's phone.

## Data

A new field in `src/store/onboardingStore.ts`:

```ts
type Reason = { kind: 'goal'; key: string } | { kind: 'own'; text: string };
reason: Reason | null; // null: not set
```

- A ready answer is saved as its key, so it follows the app's language. Own text is shown as typed.
- The old `goals` field stays untouched and is not used. It holds several answers from a screen that no longer exists, given for another purpose.
- One pure function cleans the input: trim, turn line breaks and repeated spaces into one space, cut at 80 characters, and treat an empty result or an unknown key as no reason. It also checks what is read back from storage.
- "Clear data" already resets this store. A test makes sure the reason goes too.
- The reason does not come back on a new phone or after a reinstall through Vaqtim's backup. The phone's own backup (iCloud or Google) may copy it.

## Privacy

- **Session replay records Vaqtim's screens and text fields are not masked by default** (`maskAllTextInputs: false`). The text field, the card in the wait step, and the Settings row's value must sit inside `PostHogMaskView`. Check on a real recording that all three are hidden, including inside the sheet, which is a `Modal`.
- The line under the text field says "We never receive this", not "Stored only on this phone" as in the mockup, because the phone's own backup may hold a copy.
- The website's privacy policy already says setup answers such as goals stay on the phone. Add "your own reason" to that sentence and to the masked items. The website deploy needs the owner's OK (AGENTS.md rule 5).

## Measuring

Three new events in `productAnalytics.ts`, sent under the existing analytics consent and never from a child's phone:

| Event | Properties |
|---|---|
| `reason_saved` | `kind` (`goal` or `own`), `source` (`onboarding` or `settings`) |
| `turn_off_wait_started` | `reason` (`none`, `goal` or `own`), `target` (`app`, `filter`, `extra` or `hard_mode`) |
| `turn_off_wait_ended` | the same, and `result` (`kept` or `turned_off`) |

Neither the text nor the chosen answer is sent, only its kind.

The number to watch is the share of started waits that end with `kept`. A wait that has no end event means the app was closed, and counts as neither.

Limit: people who give a reason may be more motivated anyway, so a better number for them does not prove the card works. Nothing measures turn-offs today, so there is no "before" number either. If the numbers look promising, a fair test hides the card for a random half of the people who have a reason.

## Texts

| Key | uz | ru | en |
|---|---|---|---|
| Question | Qaytgan vaqtni nimaga sarflaysiz? (exists) | На что вы потратите освободившееся время? (exists) | What will you do with the time? (exists) |
| Green label | {{apps}}: himoya yoqildi | {{apps}}: защита включена | {{apps}}: protection is on |
| Under it | Himoyani o‘chirmoqchi bo‘lsangiz, shuni eslatamiz. | Напомним об этом, если захотите отключить защиту. | We'll remind you if you want to turn protection off. |
| Field label | Yoki o‘z so‘zingiz bilan | Или своими словами | Or in your own words |
| Privacy line | Bizga yuborilmaydi | Мы это не получаем | We never receive this |
| Nothing chosen | Avval sababni tanlang yoki yozing | Сначала выберите или напишите причину | Choose or write a reason first |
| Card, own text | Siz yozgansiz | Вы написали | You wrote |
| Card, ready answer | Siz tanlagansiz | Вы выбрали | You chose |
| Settings row | Mening sababim | Моя причина | My reason |
| Row without a reason | Kiritilmagan | Не указана | Not set |
| Delete button | O‘chirish | Удалить | Delete |
| Features page | O‘z sababingiz: himoyani o‘chirishdan oldin eslatiladi | Ваша причина: напомним о ней перед отключением защиты | Your own reason, shown before you turn protection off |

## Also change

- `src/services/capabilities/features.ts` and `docs/product-capabilities.md`: a new free feature, available (rule 20).
- `AGENTS.md`, section 1: add it to the free extras. The feature is free, so no Pro wording anywhere (rule 18).
- `docs/device-qa-matrix.md`: the checks below.

## Done when

- Tests cover: the cleaning function, storage read-back with bad data, clearing data, the backup not containing the reason, when the question shows, and which card title appears.
- `npm run lint`, `npm run typecheck` and `npm test` pass.
- Seen in the running app: both screens and the Settings screen, in light and dark mode, in three languages, on a 320-point-wide phone, and with 80 characters of text.
- Checked on a real iPhone: the question after protecting several apps at once. The simulator has no Screen Time, so it can't show this.
- A real session recording shows the reason masked in all three places.

## Release

No release switch. It can go out with the next store build, or over the air to builds with runtime `1.1.0-pro-family`. Either one needs the owner's OK.

## Left to the builder

Spacing, icons, animation, the accessibility labels, and the exact file split.
