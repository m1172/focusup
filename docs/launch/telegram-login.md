# Telegram login on the OwnMinute website domain

Telegram tells people which website they signed in to ("You have successfully logged in on …"). With Supabase's
hosted Telegram login that is the raw Supabase address. These steps move it to the OwnMinute website,
`ownminute.app`. They were done on production on 1 January 2027; keep them for a new project or another domain.
The app itself does not change and needs no new build.

How it works: the app opens Telegram's own login page → Telegram sends the user back to
`https://ownminute.app/telegram/callback` (a Pages Function, `website/functions/telegram/callback.ts`) →
the function passes that to the Edge API, which checks Telegram's signed answer and sends the app a one-time
code → the app trades the code for an OwnMinute session. Existing Telegram accounts are kept as long as the
bot stays the same (matched by the ID Telegram gives that bot). Only `/telegram/callback` runs code; the rest of the website stays static.

Do the steps in this order, so Telegram login keeps working the whole time.

## 1. Database

Apply the new migration `supabase/migrations/202610300001_telegram_login.sql`
(`npx supabase db push`, or paste it into the Supabase SQL editor).

## 2. Website

```bash
cd website
npm run deploy
```

`wrangler pages deploy` picks up the `functions/` folder automatically. Check:
`https://ownminute.app/telegram/callback` shows "Sign-in could not be completed…" (expected without a login).

## 3. BotFather

In the @BotFather mini app → the login bot (`@ownminute_login_bot`) → **Login Widget**, add the allowed URL
`https://ownminute.app/telegram/callback`. The client ID and client secret appear on that page
once the URL is saved. When the bot already handles Supabase's login, keep its Supabase callback until step 4 is live.

## 4. Edge function secrets

Set these on the `focusup-api` function (Supabase dashboard → Edge Functions → Secrets, or
`npx supabase secrets set`). Never paste them into chat or commit them.

| Secret | Value |
| --- | --- |
| `TELEGRAM_LOGIN_CLIENT_ID` | The bot's numeric client ID (same as `TELEGRAM_LOGIN_CLIENT_ID` in `backend/.env`) |
| `TELEGRAM_LOGIN_CLIENT_SECRET` | The bot's client secret (same as `TELEGRAM_LOGIN_CLIENT_SECRET`) |
| `TELEGRAM_LOGIN_ORIGIN` | `https://ownminute.app` |
| `TELEGRAM_LOGIN_KEY` | 48+ random characters, e.g. `openssl rand -base64 48` |

All four must be set; until then Telegram keeps using the Supabase-hosted login. If the live function is older than
this feature, also redeploy it: `npx supabase functions deploy focusup-api`.

## 5. Test on a phone

Sign in with Telegram. The Telegram message should now name `ownminute.app`. Sign in again with the same
Telegram account and check it is the same OwnMinute account (same settings). Once it works, the old Supabase
callback URL can be removed from BotFather.

## Changing the bot

**Don't change the login bot once people use it.** Telegram gives the same person a different ID (`sub`) for each bot,
although its discovery document lists public subject types. After a change, everyone who signed up through the old bot
gets a new, separate account. Seen on production on 1 January 2027.

That day `@ownminute_login_bot` replaced `@focusup_login_bot`, because a bot's username can't be changed. Two older
Telegram accounts were affected. One was linked again: after its owner signed in through the new bot, the new
`telegram_id` in `app_metadata` was moved from the new empty account to the old one. The old bot's values stay in `backend/.env` as `TELEGRAM_CLIENT_ID` and
`TELEGRAM_CLIENT_SECRET`. Going back has the same effect on everyone who joined through the new bot.

## Moving to another domain

Connect the domain to the same Pages project, add `https://<domain>/telegram/callback` in BotFather, then set
`TELEGRAM_LOGIN_ORIGIN=https://<domain>`. The function picks up a changed secret without a redeploy. With
the same bot, nobody loses their account.

New accounts get an internal address `tg-<telegram id>@<website host>`. No email is ever sent to it.
