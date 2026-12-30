# Vaqtim Together: groups with their own chat

Status: approved by the owner on 30 December 2026 (chat on our own server, "Own chat").

Screens: the design canvas "Vaqtim Together", page "2-variant: sodda" (10 screens, texts in Uzbek).

## Why

People keep returning to Reels because their friends are still there. A group of friends leaves together, sees who is still in, and talks about it. Friends also bring new users, which Vaqtim needs to grow outside Uzbekistan.

## Goals

- Friends start a 14-day challenge together, on a chosen day, once enough people joined.
- One screen holds the day, the people and the chat.
- Someone who can't hold on takes a one-day break by typing a text that the group sees, and then comes back.
- The whole flow is small and clear.

## Not in this version

- Photos, voice messages, links, reactions, replies to one message, typing or "seen" marks.
- Public groups, search, or meeting strangers. A code from a friend is the only way in.
- More than one group at a time, joining after the start, or changing the date after creation.
- Friends' names on the blocked-app screen.

## What must never happen

- **A solo user waits for friends or for the group server.** Everything outside the group screens works without them.
- **A member is trapped.** Leaving the group is always possible, also offline.
- **Friends see what someone watches.** They see a status only, never apps, minutes or history.
- **Reels, Shorts or For You come back inside Vaqtim.** A break opens the real app only (AGENTS.md rule 11).

## Approaches considered

1. **Own chat on our server (chosen by the owner).** New tables and routes beside the existing ones. An open chat asks for new messages every few seconds; a closed one gets a push. No new service. Messages can take a few seconds.
2. Supabase Realtime. Messages appear at once, but the app would connect to the database service directly, which it does not do today, and the free plan has a connection limit. It can be added later without changing the tables.
3. Ready-made replies first, typing later. Smallest and easiest to moderate, but not the chat the owner asked for.

## How it works

### Solo or group

A new last page of onboarding, after the "protect your first app" step and before the paywall: **On my own** or **With friends**, plus "I have an invite code". It shows once. Closing it or pressing Back means solo. Later, a row on Home starts a group; while in a group, the row shows the group's name and the number of unread messages.

### Creating

The creator gives a group name (1 to 40 characters), their own name if the account has none, a day (tomorrow to 14 days ahead), a time, and the minimum number of people (2 to 8, creator included, default 3). A group holds at most 8. They get an 8-character code and a link to share.

### Joining

The link opens a small page on the Vaqtim website with two buttons, "Open Vaqtim" and "Get the app", and shows the code. Someone new installs the app and types the code. Joining needs an account, a name, and **at least one app whose real app is blocked right now** (`isRealAppBlocked`, AGENTS.md rule 10). Someone with no protected app goes through the existing protect step first. A phone that cannot block apps cannot join.

Blocking works from the moment the app is protected. The start begins the shared count; it does not switch blocking on.

### Start

- When the minimum is reached, everyone gets a push with the day and time.
- At the start time the server counts the members. Enough: the challenge is active. Not enough: the start moves by one day and the chat says so.
- After seven moves the group closes, and the creator can open a new one.
- The code stops working at the start.

No timer runs on the server. Every request for a group first brings it up to date ("settles" it), and the result depends only on the clock and who was a member at that time. So there is no push at the exact start, only when the minimum is reached.

### Days

Day 1 is the first 24 hours after the start; the challenge ends 14 times 24 hours after it. The app uses the server's clock.

### Status of each person

| Status | When |
|---|---|
| In | The phone last reported that at least one app is blocked |
| On a break | A break is running; shows the hours left |
| Not protected | The phone reported that nothing is blocked, for example after the permission was removed |
| Not seen | No report for 48 hours |

The phone reports on launch, on returning to the foreground, and when blocking changes. The report is one yes or no. If someone deletes Vaqtim, the group sees "Not seen" after two days, not at once.

### Break

1. The member taps **Break** and picks the app, if more than one is protected. A break covers one app.
2. They type the text, with the typing check of the turn-off step (no pasting): "I couldn't control myself today. I'm taking a 1-day break and coming back tomorrow." There is no extra one-minute wait: friends seeing the text is the brake.
3. The phone opens the app for 24 hours. The text goes to the chat.
4. After 24 hours the phone blocks the app again by itself, also when Vaqtim is closed. "I'm coming back now" ends the break early.

The phone acts first and the text is sent after. If the phone is offline, the text waits and is sent later, and the screen says so. If the phone cannot open the app, nothing is sent.

- Group breaks are free. There is no limit on how many, but only one runs at a time.
- While Hard Mode or a strict schedule covers the app, no group break is possible, the same as Post mode.
- A break also lifts Sleep, ordinary schedules and the daily limit for that app, like today's breaks.
- While a group break runs, Post mode and Pro breaks for another app are refused with a short explanation, because the phone holds one opening at a time.
- During an active challenge, turning a protected app off on the Protect tab or in its settings leads to the break screen, which also has "Leave the group". After leaving, the usual turn-off step applies.
- Post mode and Pro breaks stay as they are and are not reported to the group.

### Finish

The group screen shows each person's days: 14 minus the number of breaks, never below 0. Then "14 more days" (opens the create screen with the same name; friends join again with a new code) or "Continue on my own". Blocking stays on either way. The chat stays open for 30 days, then it is deleted.

### Leaving and removing

Anyone can leave at any time. The creator can remove a person. If the creator leaves, the person who joined first after them takes over. A group without members is deleted. Leaving offline takes effect on the phone at once and reaches the server later.

## Chat

- Text only, 1 to 500 characters. Lines the app writes itself (joined, left, started, moved, came back, finished) have no stored text; each phone shows them in its own language.
- While the chat is open and the app is in front, it asks for news every 4 seconds; after a minute without messages, every 15 seconds. A push triggers a check at once.
- A push goes to the other members with the sender's name and the start of the message. The group menu has "Mute". A failed push never makes sending fail.
- A message that failed to send stays visible with "Try again". Each message has an id made on the phone, so a retry never posts it twice.

### Safety

Apple asks apps with user content for filtering, reporting, blocking and contact details; Google asks for reporting and blocking. So:

- **Filter:** the server refuses messages with words from a short list (uz, ru, en) and messages with links.
- **Report:** press a message, then "Report". The server stores a copy and posts it to the existing support Telegram chat. The team answers that post with `/delete` (removes the message) or `/ban` (removes the person from the group and from using groups).
- **Block:** hides a person's messages and pushes from you. A blocked person cannot join a group you created; they only see "You can't join this group".
- **Contact:** the existing support chat and email.
- The first time someone creates or joins, they accept short group rules. The Terms get the same rules.

Someone on the owner's side has to read the reports, ideally within a day.

## Data

Stored on the server: group name, code, times, member names, membership, last report and its time, breaks (start, end), messages, reports, blocks and bans.

- All tables are private, with no direct access. Only the API calls the database functions, as with Family.
- Deleted: chat, breaks and membership 30 days after the group ends or closes; reports after 90 days. Old groups are removed in small batches during later requests, like the rate-limit table.
- Deleting an account removes the person's messages, membership, blocks and breaks. The account export gains their group membership and own messages.
- No message text or name goes to analytics. Group screens are masked in session replay. Analytics may count created, joined, started, break taken and finished.
- The group is not part of the settings backup. It comes from the server after sign-in.
- The Privacy Policy, Apple's privacy answers and Play's Data safety form need "messages" and "name", and that a reported message is sent to Telegram.

## Building blocks

| Part | Where |
|---|---|
| Tables and functions | A new file in `supabase/migrations/`, written like `202611080001_family.sql` |
| Routes, shared by Fastify and the Edge Function | `backend/src/together.ts`, `backend/src/togetherSchemas.ts`, connected like `family.ts` |
| Push | `backend/src/push.ts` with the tokens in `support_push_tokens`, which already belong to an account |
| Reports | `backend/src/telegram.ts` and the existing Telegram webhook in `edge.ts` |
| App logic and state | `src/services/together/`, `src/store/togetherStore.ts` (cached per account, cleared on sign-out) |
| Screens | `src/app/together/`, `src/features/together/`, a Friends tab in the bottom bar with the unread count (it replaced the row on Home on the owner's request, 30 December 2026) |
| Onboarding page | `src/app/onboarding/`, a new result in `afterOnboarding()` between protect and paywall |
| Typing check | `phraseMatches` and `typingProgress` in `turnOffFriction.ts` |
| Break | `temporary` in `wellbeingStore.ts` with a new kind `group`, and a `startGroupBreak` beside `startPostMode` in `controller.ts` |
| Invite page | `website/functions/g/`, written like `website/functions/app/` |
| Texts | `src/translations/together.ts` in uz, ru and en |

### Routes

All need a signed-in account and are limited per account. An open chat makes at most 15 requests a minute; the server's general limit is 120 a minute per account.

| Route | Does |
|---|---|
| `GET /v1/together?after=<id>` | The current group, its people, and messages after `<id>` (at most 100), plus the server's time |
| `POST /v1/together` | Create |
| `GET /v1/together/invite/:code` | What the code opens: group name, creator's name, start, people so far |
| `POST /v1/together/join`, `POST /v1/together/leave` | Join, leave |
| `POST /v1/together/messages` | Send |
| `POST /v1/together/status` | The phone's yes or no |
| `POST /v1/together/break`, `POST /v1/together/back` | Break with its text, early return |
| `POST /v1/together/report`, `PUT` and `DELETE /v1/together/blocks/:memberId` | Report, block, unblock |
| `DELETE /v1/together/members/:memberId`, `PUT /v1/together/mute` | Remove a person, mute |

### Traps the builder must handle

- `wellbeingStore.ts` drops any saved `temporary` longer than 120 minutes when the app restarts. Without a change, a one-day break would vanish on restart. `createTemporaryAccess()` in `engine.ts` also refuses more than 120 minutes. In both, allow 24 hours for the kind `group` only.
- `usableTemporary()` in `engine.ts` lets free users have only the kind `post`. Add `group`.
- `startPostMode` and `startTemporaryAccess` replace a running `temporary`. They must refuse while a group break runs for another app.
- Every request that changes a group, settling included, locks its row first and settles it before doing anything else. This also keeps message ids in order, so "messages after `<id>`" never skips one.
- An unfinished break text, leave or "back" waits in the store and is sent on the next launch, in order.
- A supervised child's phone (`familyRole` other than `none`) has no groups.
- An invite opened before sign-in or during onboarding is kept and opened at the end.

## Release

- `TOGETHER_ENABLED` in `src/config/release.ts` and a server secret with the same name, both `false` until launch. With the switch off, nothing of this shows.
- No native code changes. It still ships in a store build and not over the air, because chat changes the age-rating and privacy answers.
- The migration, the server deploy and the website deploy each need the owner's OK (AGENTS.md rule 5).
- Groups are free. Pro stays as it is.

## Order of work

1. Server: tables, functions, routes, reports, with tests.
2. App: group state, create, join, group screen with chat.
3. Break and return.
4. Onboarding page, Friends tab, invite page.
5. Safety screens, group rules, privacy and store texts, the features page and AGENTS.md.
6. Tests on two real phones, then the owner's decision to launch.

Each step ends with lint, types and tests passing, with the switch off.

## Done when

- Two phones, one iPhone and one Android, go from invite to start, chat, break and return.
- A one-day break ends by itself with Vaqtim closed, on both, also after a restart.
- With the group server unreachable, a solo user notices nothing.
- A report reaches Telegram, and `/delete` and `/ban` work.
- The start moves when too few joined, and the group closes after seven moves.

## Left to the builder

Exact wording in the three languages, spacing, database function names, the first word list, and the exact limits per route.
