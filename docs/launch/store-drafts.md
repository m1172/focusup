# Store drafts for the paid launch (Pro and Family)

> **Family is hidden since 30 December 2026** (`FAMILY_ENABLED = false`): the owner is not working on it for now, and Pro is sold on its own. Skip the Family steps below (products, entitlement, offering, server switch, store texts, forms and tests) until the owner brings it back.

Drafts written on 11 November 2026 for the owner to paste. Nothing here has been entered in App Store Connect, Play Console or RevenueCat. Product IDs and prices come from [subscriptions-setup.md](../subscriptions-setup.md); the order of work is in [selling-checklist.md](selling-checklist.md).

Before pasting, check every sentence against the build you are submitting. Only say what that build does (rule 14 in `AGENTS.md`).

## 1. Subscription names and descriptions

Apple shows a display name (30 characters at most) and a description (45 at most) per language. Google shows a name (55 at most) and up to four benefits (40 each). All texts below fit; the limits are from memory, so if a console refuses one, shorten it there. App Store Connect has no Uzbek language as far as I know: use Russian and English there, and all three on Google Play if *Manage translations* offers Uzbek.

### Apple: four products, one subscription group

Group name (shown on the manage screen): **OwnMinute**. Rank **Family above Pro**; the two periods of a tier share a level.

| Product ID | Price | English name | Russian name | Uzbek name |
|---|---|---|---|---|
| `focusup_pro_monthly` | $1.99 / month, first month $0.99 | OwnMinute Pro (monthly) | OwnMinute Pro (месяц) | OwnMinute Pro (oylik) |
| `focusup_pro_annual` | $11.99 / year | OwnMinute Pro (yearly) | OwnMinute Pro (год) | OwnMinute Pro (yillik) |
| `focusup_family_monthly` | $3.99 / month | OwnMinute Family (monthly) | OwnMinute Family (месяц) | OwnMinute Family (oylik) |
| `focusup_family_annual` | $29.99 / year | OwnMinute Family (yearly) | OwnMinute Family (год) | OwnMinute Family (yillik) |

| Tier | English description | Russian description | Uzbek description |
|---|---|---|---|
| Pro | Hard Mode, breaks, more apps, deeper stats | Строгий режим, перерывы, больше приложений | Qattiq rejim, tanaffus, ko‘proq ilovalar |
| Family | Pro for you, rules for up to 3 children | Pro для вас и правила для 3 детей | Sizga Pro, 3 tagacha bolaga qoidalar |

### Google Play: two subscriptions, each with `monthly` and `annual` base plans

| Subscription ID | English name | Russian name | Uzbek name |
|---|---|---|---|
| `focusup_pro` | OwnMinute Pro | OwnMinute Pro | OwnMinute Pro |
| `focusup_family` | OwnMinute Family | OwnMinute Family | OwnMinute Family |

Benefits, **Pro**:

| English | Russian | Uzbek |
|---|---|---|
| Hard Mode: can't be turned off on a whim | Строгий режим: не выключить сгоряча | Qattiq rejim: shoshib o‘chirib bo‘lmaydi |
| Short breaks when you need the real app | Короткие перерывы, когда нужно | Kerak bo‘lganda qisqa tanaffus |
| Block more apps on your phone | Блокировка других приложений | Boshqa ilovalarni ham bloklash |
| Detailed statistics | Подробная статистика | Batafsil statistika |

Benefits, **Family**:

| English | Russian | Uzbek |
|---|---|---|
| Everything in Pro for the parent | Всё из Pro для родителя | Ota-ona uchun Pro’dagi hammasi |
| Up to 3 children, one phone each | До 3 детей, по одному телефону | 3 tagacha bola, har biriga bitta telefon |
| Set limits and bedtime from your phone | Лимиты и время сна с вашего телефона | Limit va uyqu vaqtini siz belgilaysiz |
| See time spent in OwnMinute per day | Время в OwnMinute по дням | OwnMinute’dagi kunlik vaqtni ko‘ring |

Each benefit is a feature that exists in the code today. Two of them are still **Pro and unverified on a device** (blocking extra apps, breaks); drop a line if device QA shows it is not ready.

## 2. Store listing lines that change at the paid launch

The listings in [google-play.md](google-play.md) and `store.config.json` say "OwnMinute is free". Change that sentence when the plans go live:

- English: `OwnMinute is free to use. OwnMinute Pro and OwnMinute Family are optional subscriptions.`
- Russian: `OwnMinute можно использовать бесплатно. OwnMinute Pro и OwnMinute Family — подписки по желанию.`
- Uzbek: `OwnMinute’dan bepul foydalanish mumkin. OwnMinute Pro va OwnMinute Family — ixtiyoriy obuna.`

Apple also asks every app with auto-renewing subscriptions to show, in the app and in the description: the subscription's name, its length, its price, and working links to the Terms and the Privacy Policy. The paywall (`src/features/subscription/PaywallView.tsx`) shows the store's own price and period; add the two links to the bottom of the App Store description. This is the English text; use `/ru/` or `/uz/` in the other listings, because the short addresses without a language always open Uzbek:

```
Terms: https://ownminute.app/en/terms/
Privacy: https://ownminute.app/en/privacy/
```

## 3. Apple review notes (replace the notes in app-store.md §5 when the paid build is submitted)

The reviewer account stays `vaqtim.review@gmail.com`; its password is in Play Console only and is never written in this repository. Attach the four subscriptions to the same submission as the build.

```
OwnMinute lets people use Instagram, YouTube and TikTok without short-video feeds (Reels, Shorts and the For You feed).

FREE (no purchase needed)
1. Sign in with the demo account: "Continue with email" → "Sign in". The account is already confirmed.
2. On Home, open YouTube. It works without a YouTube sign-in; Shorts are hidden, normal videos and search work.
3. On the Protect tab, tap an app to add it. OwnMinute explains the Screen Time permission, iOS asks for it and shows Apple's app picker; choose the same app there. The original app is then locked and opening it leads back to the clean version inside OwnMinute. Schedules, Sleep Mode and daily limits on this tab are free too.

SUBSCRIPTIONS (Apple In-App Purchase)
4. Settings → the plans card opens the purchase screen. It lists OwnMinute Pro and OwnMinute Family, monthly and yearly, with the store price. A new subscriber also sees the introductory price of the first month of OwnMinute Pro (monthly), with the full price after it. "Restore purchases" and "Manage subscription" are on the same screen.
5. OwnMinute Pro adds more filters inside Instagram, YouTube and TikTok, a time limit per session, a YouTube sleep timer, Hard Mode (protection that needs a typed confirmation to turn off), short breaks, blocking extra apps and detailed statistics.
6. OwnMinute Family includes Pro for the parent and lets the parent manage up to three children, each with one phone.

FAMILY (needs a second device)
7. Parent phone: Settings → OwnMinute Family → agree to the consent text → Add child (birth date only) → the phone shows an 8-character code.
8. Child phone: install OwnMinute, on the first screen choose "I have a code from my parent", read what the parent will see, enter the code and the child's name. The child does not create an account.
9. The child phone then asks for Screen Time access with the parent's Apple ID (Family Sharing child account). The parent phone shows the phone as connected and the rules page: blocked apps, daily limits, bedtime.

What a parent sees: only the time spent in Instagram, YouTube and TikTok inside OwnMinute, per day, for the last 7 days. No messages, searches, accounts, location or other apps. The child is shown this before connecting, and the child's phone sends no analytics.

The user signs in to Instagram, Google and TikTok on their own websites inside the app. OwnMinute never receives social media passwords. Account deletion is in Settings → Account → Delete account; deleting a family is on the OwnMinute Family page.

Screen Time (Family Controls) is used only to lock the apps picked in Apple's own picker. The choices stay on the device.

OwnMinute is not affiliated with Meta, Google or ByteDance.
```

If the reviewer cannot test step 9 (no Family Sharing child device), say so in the notes and attach a screen recording of the two phones.

## 4. App Store privacy label: what changes

Keep the table in [app-store.md §4](app-store.md#4-app-privacy-the-privacy-nutrition-label) and add:

| Data type | Linked to the user | Used for | Why |
|---|---|---|---|
| Purchases → Purchase History | Yes | App Functionality | RevenueCat and OwnMinute's server keep the plan, store, product and expiry for the account |
| Usage Data → Other Usage Data | Yes | App Functionality (in addition to Analytics) | A supervised child's daily minutes in OwnMinute's browsers are shown to the parent |
| Contact Info → Name | Yes | App Functionality | Already listed; now also the child's first name typed on the child's phone |
| Other Data → Other Data Types | Yes | App Functionality | The child's birth date, typed by the parent (decides what a child may open) |

Not collected, still: location, contacts, browsing history, search history, messages, photos, payment card details (Apple and Google handle payment; OwnMinute never sees a card). Tracking: **No**.

Age rating and audience: the app is not made for children to download on their own; a parent sets up a child's phone. Answer the age-rating questions as before, and mention the Family feature in the review notes (above).

## 5. Google Play data safety: what changes

Keep the table in [google-play.md](google-play.md#data-safety) and add:

| Data type | Collected | Shared | Optional? | Purposes |
|---|---|---|---|---|
| Financial info → Purchase history | Yes | No | Optional (only when a plan is bought) | App functionality, account management |
| Personal info → Other info (child's birth date) | Yes | No | Optional (only in OwnMinute Family) | App functionality |
| App activity → Other actions (a child's daily minutes in OwnMinute, 7 days kept) | Yes | No | Optional (only in OwnMinute Family) | App functionality |

RevenueCat processes purchases for us, so it counts as a service provider, not as sharing. Data deletion URL stays the same.

Other Play forms to revisit in the same submission (owner, in Play Console): the **target audience and Families policy** answers, because a child's phone can now be supervised; and the **`isMonitoringTool`** flag, which `plugins/withMonitoringTool.js` adds as `child_monitoring` when `FAMILY_ENABLED` is on. Android shows a permanent "OwnMinute Family is on" notification on a supervised phone, which is what Google's stalkerware rules ask for.

## 6. Google Play Accessibility declaration (replaces the old text)

The older declaration said the service cannot read screen content. That is no longer true: since the "Reels and Shorts inside the real app" feature the service has `canRetrieveWindowContent=true`. Submit this text with the first build that contains the feature.

- Is the app's core functionality based on Accessibility? **No.** It is one optional feature.
- Does the app use the Accessibility API to help people with disabilities? **No** (`isAccessibilityTool` is `false`).
- Description to paste:

```
OwnMinute uses the AccessibilityService API only for an optional feature that the user turns on: blocking short-video feeds in the Instagram, YouTube and TikTok apps the user adds on the Protect tab.

What the service does:
1. It reads the package name of the app in the foreground, to know when one of the apps the user added is open. During a schedule, Sleep Mode or a daily limit the user set, it shows an OwnMinute screen that opens the filtered version inside OwnMinute.
2. In Instagram and YouTube only, it checks whether the Reels or Shorts screen is visible by looking up a short, fixed list of view IDs of those screens. When one is visible, it performs the system Back action and shows a short notice, so the rest of the app (messages, posting, search, normal videos) keeps working.
3. In the same two apps, it finds the position of the Reels or Shorts button in the bottom bar by its view ID and draws a plain patch in the bar's colour over it, so the button is not in view. The patch does not take touches or focus. To remove the patch when a keyboard, the notification shade or a dialog is over that place, the service reads the position and layer of the windows on screen, not their content.

4. In TikTok only, it finds the bottom tab bar by the position of its buttons and checks which tab is selected. When the Home tab (the For You feed) is open, it opens TikTok's Inbox tab and shows the same notice, so messages, posting, search and profiles keep working.

What it does not do: it does not read, store or transmit any text, messages, passwords, typed input, images or other screen content, takes no screenshots, performs no gestures and no taps other than Back and opening TikTok's Inbox tab, and does not change settings. No accessibility data leaves the device.

Before the user is sent to Android settings, OwnMinute shows an in-app disclosure that explains this and asks for consent. The user can remove an app on the Protect tab or turn the service off in Android settings at any time.
```

- **Video** (a short screen recording on a real Android phone, uploaded to YouTube as unlisted; record it in English):
  1. Open OwnMinute → Protect tab. Tap **YouTube** to add it.
  2. Hold on the access page for a few seconds so the disclosure can be read, then tap the button.
  3. Android settings → Accessibility → **OwnMinute protection** → turn it on, accept Android's own dialog.
  4. Back in OwnMinute: the "Keep OwnMinute running" step (if the phone shows it), then YouTube shows as added.
  5. Open the real **YouTube** app. Play a normal video for a few seconds: it works.
  6. Show the bottom bar: the **Shorts** button is covered. Tap its place: Shorts opens, the app goes back and the OwnMinute notice appears.
  7. Add **TikTok** on the Protect tab, open the real TikTok: it switches from For You to the Inbox and the OwnMinute notice appears.
  8. Back in OwnMinute, remove YouTube on the Protect tab; open YouTube Shorts again to show it is no longer blocked.

  Use Instagram instead of YouTube in the video only after its Reels screen has been confirmed to close on a real phone (see the checklist).

## 7. OwnMinute Together (groups with friends): what changes when it launches

The app switch is on since 1 January 2027, so the next store build needs this section. It adds a chat between users, so it goes out in a store build with these answers changed in the same submission.

**App Store privacy label.** Both types are already in the table of [app-store.md §4](app-store.md#4-app-privacy-the-privacy-nutrition-label); they get a second reason:

| Data type | Linked to the user | Used for | Why |
|---|---|---|---|
| User Content → Other User Content | Yes | App Functionality | Group messages, group name, breaks and reports |
| Contact Info → Name | Yes | App Functionality | The name the other people in the group see |
| Usage Data → Other Usage Data | Yes | App Functionality | Whether blocking is on, one yes or no, shown to the group |

Check Apple's current wording for *User Content → Emails or Text Messages* before submitting. If it covers messages sent inside an app, choose that type for the group chat. Tracking: **No**.

**Apple age rating.** User-generated content: **Yes**. Messaging and chat: **Yes**, now also OwnMinute's own chat between people who know each other's code, not only Instagram messages.

**Google Play data safety.** Add or change:

| Data type | Collected | Shared | Optional? | Purposes |
|---|---|---|---|---|
| Messages → Other in-app messages (group chat, next to the support chat) | Yes | No | Optional | App functionality |
| Personal info → Name (shown to the group) | Yes | No | Optional | App functionality |
| App activity → Other actions (breaks, whether blocking is on) | Yes | No | Optional | App functionality |

What a person sends to their own group is sent because they chose to, and Telegram and Expo process it for us, so none of it counts as "shared". Data deletion: messages go with the account.

**Google Play content rating (IARC).** Users can interact or exchange content: **Yes**, also through OwnMinute's own chat. Users can report and block: **Yes**. The chat is not public.

**Review notes** (add to the notes in §3):

```
GROUPS WITH FRIENDS (free, optional)
Friends tab (third in the bottom bar) → "Create a group" or "I have an invite code". Up to 8 people who have the same invite code leave Reels together for 14 days and can write to each other. There is no public list of groups or people. The app works fully without a group. Creating or joining one needs at least one blocked app on the Protect tab.
The demo account is already in a group with sample messages.
- Rules: shown before a person creates or joins a group, and part of the Terms of Use.
- Filter: messages with offensive words or links are refused.
- Report or block: tap a message from someone else. Reports reach our team, who delete the message or close groups to the person.
- Leave, mute or see blocked people: the menu at the top right of the group.
- Contact: Settings → "Chat with the team", or the support email in the listing.
```

Before submitting, make the demo group: the review account and a second account of ours, a few sample messages, and a start day so that the group is still running during the review. Check that the menu names above match the build.

**What someone has to do every day after launch:** read the reports in the support Telegram group and answer them with `/delete` or `/ban`.

## 8. What is not drafted here

- Screenshots of the purchase screen (Apple asks for one per subscription for review): take them from the sandbox build.
- Prices per country: pick the price points in each console and check the Uzbekistan storefront.
- Anything in App Store Connect's Business section (agreements, tax, bank): the owner's alone.
