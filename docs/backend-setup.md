# FocusUp backend

A FocusUp account is now required after onboarding. Registration must complete email confirmation before app access is granted. See [release readiness](release-readiness.md) for current email-delivery and production-environment checks.

The default deployment runs the API as a Supabase Edge Function, with Supabase Auth and PostgreSQL in the same project. Follow [production deployment](production-deployment.md) to deploy without Render or a purchased domain. The shared TypeScript gateway, schemas and Edge handler live in `backend/`; an optional Node.js 22 / Fastify adapter supports local development. Neither adapter adds server dependencies to the Expo bundle. There is no separate database, ORM, Redis service or file-storage requirement for this MVP.

Supported authentication paths are email/password, Google, Apple and Telegram. Provider credentials must be configured before social sign-in works. The account screen is available at Settings → Your account. Mobile services in `src/services/backend/` handle secure refresh-token storage, serialized refresh, native Apple sign-in on iOS, Google/Telegram browser OAuth, callback validation, automatic settings sync (`settingsSyncRuntime.ts`: the first sign-in on a device restores an existing cloud copy, otherwise uploads local settings; later changes upload a few seconds after they happen) and account deletion.

## Optional local Node API with hosted Supabase

1. Create a Supabase project. Pick a region suitable for your users.
2. Apply every file in `supabase/migrations/` once, in filename order. This includes the initial schema and the follow-up settings-conflict fix. You can run them in the SQL Editor or use the Supabase CLI from the repository root:

   ```sh
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

3. Copy the backend environment template and install the independent server packages:

   ```sh
   cp backend/.env.example backend/.env
   npm --prefix backend ci
   ```

4. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` in `backend/.env`. Use current publishable/secret keys; legacy keys have been disabled for this project. The secret is used for account deletion, Edge rate limiting and the explicit Telegram provisioning command. Never put it in an `EXPO_PUBLIC_` variable or mobile build.
5. In Supabase Auth, enable email confirmation, set the minimum password length to 8, and configure the Site URL and permitted redirect URLs. Set `AUTH_REDIRECT_URL` to your real callback destination. For a mobile development build, use `focusup://auth/callback`; its Expo Router screen is implemented. For web, use your exact origin plus `/auth/callback`. The backend currently uses one fixed callback per deployment, so use separate environment configuration for native and web testing. Add that exact destination to Supabase's redirect allowlist. Do not ship a callback pointing to localhost.
6. Set `EXPO_PUBLIC_API_URL` in the root `.env` to the backend base URL (including the function path for Edge deployment), reload Metro, then build a fresh development client. The account flow adds Expo SecureStore, Crypto, WebBrowser, AppleAuthentication, FileSystem and Sharing; native configuration is in `app.json`. Run `npx eas-cli build --profile development --platform all` for EAS builds. Native social callback flows require the configured `focusup` scheme.
7. Start the server:

   ```sh
   npm run backend:dev
   curl http://localhost:3000/health
   curl http://localhost:3000/ready
   ```

`/health` checks the process; `/ready` checks that Supabase's Data API can reach the migrated table. A health response alone does not confirm database setup. An unavailable or paused Supabase project will fail readiness. Use the dashboard SQL Editor if the local CLI or Docker is unavailable.

The API defaults to port 3000 and listens on all interfaces for phone testing. An Android emulator normally reaches the host at `http://10.0.2.2:3000`; a physical phone needs the computer's LAN address on the same network. The client requires an explicit `allowInsecureHttp: true` for HTTP development. Production traffic must use HTTPS.

## Authentication providers

### Email and password

Registration requires at least 8 characters. `POST /v1/auth/sign-up` returns `{ session: null, confirmationRequired: true }` when confirmation is enabled. Confirm the email, then sign in. The API never returns signup user details when there is no session.

The mobile screens use **email verification codes**. In Supabase Auth → Email Templates, copy `supabase/templates/confirmation.html` into Confirm signup and `supabase/templates/recovery.html` into Reset password. Both include `{{ .Token }}`. Keep the same code in any translated template. The local Supabase config already points to these files. Hosted dashboard templates must be configured separately; running a database migration does not change them.

Hosted Free projects using Supabase's default email provider can reject template changes until custom SMTP is configured. Configure an email provider first: copy `supabase/.env.example` to `supabase/.env` and fill in its SMTP values (`[auth.email.smtp]` in `supabase/config.toml` reads them), then run `npx supabase config push --project-ref YOUR_PROJECT_REF` to apply the checked-in authentication settings and templates. The default provider only sends to authorized project-team addresses, so it is insufficient for public registration. Do not disable email confirmation to bypass this requirement.

For signup, enter the received code in the app. `/v1/auth/verify-code` verifies it with type `signup`. The screen can resend confirmation if needed. Password recovery requests a code through `/v1/auth/forgot-password`, verifies it with type `recovery`, then presents a new-password screen. The recovery flag is persisted with the refresh token until the password has been updated successfully. The token-hash `/v1/auth/verify` endpoint remains available for other clients; the mobile callback accepts PKCE OAuth codes only and never accepts arbitrary session tokens from a deep link.

Configure production SMTP before launching email authentication publicly; Supabase's built-in email service has delivery restrictions and is intended for testing. See [Supabase password auth](https://supabase.com/docs/guides/auth/passwords), [email templates](https://supabase.com/docs/guides/auth/auth-email-templates) and [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

### Google

Create a Google OAuth client in Google Cloud and configure the Google provider in Supabase Auth. Register the exact Supabase callback shown in that provider's dashboard, usually `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`, in Google's authorized redirect URIs. Use `openid`, email and profile scopes. Add native client IDs in Supabase if using native Google tokens.

After setup, include `google` in `AUTH_OAUTH_PROVIDERS`. The backend supports browser OAuth with PKCE and native Google ID-token exchange. See [Supabase Google setup](https://supabase.com/docs/guides/auth/social-login/auth-google).

### Apple

Enable Sign in with Apple for the app's identifier `com.m1172.focusup` in your Apple developer account. For browser OAuth, configure a Services ID, signing key/client secret and Supabase callback in Apple's developer portal, then configure the Apple provider in Supabase. Put the Services ID first in Supabase's client-ID list for web OAuth; include the app's bundle ID for native tokens. Maintain the Apple client secret according to its expiry.

After setup, include `apple` in `AUTH_OAUTH_PROVIDERS`. The backend supports browser OAuth with PKCE and native Apple ID tokens with a nonce. On iOS, the account screen uses the official native Apple button when supported, with a fresh nonce; Android/web use browser OAuth. See [Supabase Apple setup](https://supabase.com/docs/guides/auth/social-login/auth-apple).

### Telegram

Use Telegram's current **OIDC login**, which Supabase can handle as a custom provider. This avoids a separate custom JWT issuer, synthetic email addresses and a password-based Telegram bridge. Telegram users may have `email: null`; the API and mobile types support this.

1. Create/select the application's bot in BotFather. In its Login Widget settings, get the OIDC **Client ID and Client Secret**. The client secret is distinct from the bot API token.
2. In Supabase Auth Providers, create an OIDC provider with identifier `custom:telegram`, issuer `https://oauth.telegram.org`, your BotFather credentials and scopes `openid` and `profile`. Enable **email optional**, PKCE and nonce validation. Telegram does not supply a separate UserInfo endpoint; use the claims in its ID token through OIDC discovery, rather than inventing a UserInfo URL.
3. Copy the **exact callback URL displayed by Supabase for this custom provider** into BotFather's Allowed URLs. Custom provider callbacks may differ from built-in provider callbacks.
4. Enable the provider and include `telegram` in `AUTH_OAUTH_PROVIDERS`.

An explicit provisioning command can create/update this configuration. Put `TELEGRAM_CLIENT_ID` and `TELEGRAM_CLIENT_SECRET` in `backend/.env` and run:

```sh
npm --prefix backend run auth:telegram
```

This command changes the connected project's Telegram provider. It does not run on API startup. Register the displayed dashboard callback in BotFather afterward. It does not request phone numbers, permission to message users, or bot access.

Supabase documents up to three custom providers on Free, so Telegram fits without a paid auth broker. Real consent/callback compatibility still needs testing against your configured project and bot. References: [Telegram Login](https://core.telegram.org/bots/telegram-login), [Supabase custom providers](https://supabase.com/docs/guides/auth/custom-oauth-providers).

### Mobile OAuth flow

Set `AUTH_OAUTH_PROVIDERS=google,apple,telegram` only after those providers are configured, plus a fixed `AUTH_REDIRECT_URL`. `/v1/auth/providers` reports the enabled methods.

1. Generate a fresh cryptographically random PKCE verifier on the device (43–128 URL-safe characters). Keep it for this login attempt only. Compute the base64url SHA-256 challenge.
2. Call `startOAuth(provider, codeChallenge)` and open the returned URL in the system authentication browser.
3. Consume the redirect through an Expo Router callback screen. Associate it with the pending sign-in attempt; reject unexpected callbacks. Do not accept arbitrary callback URLs or tokens from an untrusted deep link.
4. Extract `code` and call `exchangeOAuth(code, originalCodeVerifier)`. Supabase verifies the PKCE binding; a code without the original verifier cannot complete login. Clear the pending verifier after completion/cancellation. The verifier stays on the device until exchange.
5. Keep access tokens in memory and refresh tokens in an appropriate secure mobile store. Serialize refresh attempts, replace rotated refresh tokens, and clear tokens after sign-out/deletion. This API client deliberately supplies no persistent storage or automatic retries.

For native Apple/Google, use `signInWithIdToken(provider, idToken, rawNonce)` instead. Generate a new nonce per attempt and pass the provider's required form when obtaining the ID token; Supabase validates it against the supplied raw nonce. Follow the provider's SDK nonce rules.

The implemented native flow uses `WebBrowser.openAuthSessionAsync`; web uses a full-page redirect with only the short-lived PKCE verifier in session storage. Native refresh tokens use Expo SecureStore; access tokens stay in memory. Web account sessions are in memory and end on page reload. OAuth callback delivery is deduplicated so Android router and browser completion cannot redeem the same code twice. A custom-scheme callback needs a development build rather than an Expo Go callback assumption.

## API

All bodies and responses are JSON except successful 204 responses. Private endpoints require `Authorization: Bearer <Supabase access token>`. Identity always comes from Supabase Auth verification, never a supplied user ID.

| Method | Path | Body / behavior |
| --- | --- | --- |
| GET | `/health`, `/ready` | Process / database readiness |
| GET | `/v1/auth/providers` | Enabled sign-in methods |
| POST | `/v1/auth/sign-up` | `email`, `password`, optional `captchaToken` |
| POST | `/v1/auth/sign-in` | `email`, `password`, optional `captchaToken` |
| POST | `/v1/auth/refresh` | `refreshToken`; returns rotated session |
| POST | `/v1/auth/verify` | `tokenHash`, `type` (`email` or `recovery`) |
| POST | `/v1/auth/verify-code` | `email`, `token` (6–10 digits), `type` (`signup` or `recovery`) |
| POST | `/v1/auth/resend-confirmation` | `email`, optional `captchaToken`; generic 202 response |
| POST | `/v1/auth/forgot-password` | `email`, optional `captchaToken`; generic 202 response |
| POST | `/v1/auth/oauth/start` | `provider`, `codeChallenge`; fixed-callback authorize URL |
| POST | `/v1/auth/oauth/exchange` | `code`, `codeVerifier`; returns session |
| POST | `/v1/auth/id-token` | `provider` (`apple` or `google`), `idToken`, `nonce` |
| POST | `/v1/auth/sign-out` | Private; revokes refresh sessions globally; 204 |
| PATCH | `/v1/auth/password` | Private; `password`; 204 |
| GET | `/v1/me` | Private; account and profile |
| PUT | `/v1/me/profile` | Private; `displayName` (max 80 characters) |
| GET | `/v1/me/settings` | Private; backup or `{ revision: 0, payload: null, updatedAt: null }` |
| PUT | `/v1/me/settings` | Private; `expectedRevision`, `payload` |
| DELETE | `/v1/me/settings` | Private; `expectedRevision`; retains a revision tombstone |
| GET | `/v1/me/export` | Private; account/profile/settings export |
| DELETE | `/v1/me` | Private; deletes Supabase account and cascades app data; 204 |
| GET | `/v1/blocker-config` | Public; data-only config compatible with existing blocker client |

Sessions have `{ accessToken, refreshToken, expiresAt, user: { id, email } }`. Error responses have `{ error: { code, message, fields? }, requestId }`. Handle 400 validation, 401 sign-in required, 409 backup conflict, 429 throttling and 503 upstream unavailability. There is no endpoint to grant Pro; RevenueCat remains authoritative.

## Settings and privacy

`captureSettingsBackup()` builds the supported version-1 payload from the current stores: language, theme, app/filter preferences, schedules, goals/reminder choices, launch destination and sleep plan. Save after an explicit backup choice:

```ts
const api = createBackendClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL!,
  getAccessToken: () => currentSession?.accessToken ?? null,
});
const cloud = await api.getSettings();
const saved = await api.saveSettings(cloud.revision, captureSettingsBackup());
```

This low-level snippet assumes a caller manages `currentSession`; the account screens use the shared `accountApi()` and secure session manager instead. The API does not silently retry writes or resolve conflicts. A 409 requires reading the new revision and asking the user which settings to keep. Avoid blindly uploading an old local snapshot with a newly fetched revision.

Backups are bounded to a 64 KiB request and at most 50 schedules. Unknown fields, malformed times, unsupported app IDs and duplicate schedule IDs are rejected. SQL provides a second payload-size bound. A transactional compare-and-swap prevents lost updates, including on the first write. Deleting a backup preserves its revision so a stale device cannot immediately recreate it.

Only profile and settings data are backed up. Browsing history, social cookies/passwords/messages, measured usage, age/onboarding answers, raw analytics, strict/temporary sessions, native permissions/selections, notification IDs and purchase entitlements remain outside these endpoints. Protection continues locally without a network connection. The restore UI rejects an active strict session or strict routine, preserves native selections/permissions, temporary sessions and purchase state, and reconciles device protection after applying preferences. Reminder flags are disabled if notification permission is absent; the restore action never requests permission. Native apply failures roll back preferences and attempt to reapply the previous protection plan. Invalid cloud payloads are rejected before store updates.

The privacy screen clears local data and secure account/pending-login storage. Cloud deletion is separate in Your account: deleting a backup leaves local settings intact; deleting an account requires typing DELETE and confirming the action. Sign-out clears local tokens even when the server cannot be reached and reports when other refresh sessions could not be revoked. Deleting the Supabase account does not cancel an App Store/Play subscription or delete RevenueCat history. Global sign-out revokes refresh tokens; already-issued JWTs can remain valid until expiry under Supabase's session model.

The public blocker config initially has empty platform overrides, preserving the app's tested bundled rules. Set `EXPO_PUBLIC_BLOCKER_CONFIG_URL=https://YOUR_API/v1/blocker-config` to connect the existing client. Only ship reviewed data-only overrides; no client config-write endpoint exists.

## Support chat (free, via Telegram)

Help → **Chat with the team** opens an in-app chat (`src/app/support.tsx`) for signed-in users. Each message is stored in `public.support_messages` and the bot posts it to your team's Telegram chat; **reply to that post in Telegram** and the answer appears in the app within a few seconds. Users can only read their own thread (RLS); all writes go through the Edge API with the server key. No paid service is involved: the Telegram Bot API is free, and the chat fits in the Supabase Free plan (the app polls every 5 s only while the chat is open).

Routes: `GET /v1/support/messages?after=<id>` and `POST /v1/support/messages` (private, 8 sends/minute per user), and `POST /v1/support/telegram` (Telegram webhook, checked against `TELEGRAM_WEBHOOK_SECRET`).

Setup:

1. In @BotFather create a bot (`/newbot`), or reuse one, and copy its token. Use a bot whose token has not been shared anywhere.
2. Create a Telegram group for support, add the bot, and send any message in the group.
3. In `backend/.env` set `TELEGRAM_BOT_TOKEN` and a random `TELEGRAM_WEBHOOK_SECRET` (for example `openssl rand -hex 32`), then run `npm --prefix backend run support:telegram`. It prints the chats the bot has seen; copy the group's id (it starts with `-100`) into `TELEGRAM_SUPPORT_CHAT_ID`.
4. Apply the migration and give the Edge Function the same three values:
   ```bash
   npx supabase db push
   npx supabase secrets set TELEGRAM_BOT_TOKEN=... TELEGRAM_SUPPORT_CHAT_ID=... TELEGRAM_WEBHOOK_SECRET=...
   npx supabase functions deploy focusup-api
   ```
5. Run `npm --prefix backend run support:telegram` again. It sets the webhook and posts a "connected" message to the group.

Each post shows the user's name/email, a short `#u…` tag per user, the message and the app/rule versions. Only text replies are delivered (the bot says so for other kinds), and a 👍 reaction confirms that a reply reached the app. Messages are removed with the account.

### Reply notifications (free, via Expo push)

When a reply is saved, the webhook also sends a push notification ("FocusUp" plus the first 100 characters of the answer) through Expo's free push service (`https://exp.host/--/api/v2/push/send`); tapping it opens the chat. The app asks for notification permission once, the first time the user writes in the chat; devices that already allow notifications register silently after sign-in. Tokens are stored in `public.support_push_tokens` (migration `202610200002`): users can read only their own rows, the Edge API writes them through `PUT`/`DELETE /v1/support/push-token`, each user keeps at most five devices, sign-out removes the device's token, and tokens Expo reports as `DeviceNotRegistered` are dropped. A failed push never fails the webhook.

Needs no new secrets, but remote push only works in a development or store build (not Expo Go on Android) with push credentials set up in EAS: run `npx eas-cli@latest credentials` for an APNs key on iOS and an FCM V1 service account key on Android. If you turn on enhanced push security in the EAS dashboard, the backend will also need an Expo access token, which it doesn't send yet.

### Android notifications (Firebase)

Android needs a Firebase project, or the phone gets no push token. Support replies and OwnMinute Together both use it. iPhone uses an Apple push key (APNs) in Expo instead: **OwnMinute Push**, key ID `6BCBH6NPB7` (team `GH6PP8FUU8`), created and assigned to `com.m1172.focusup` on 1 January 2027. It is limited to Production and to this one app, so it works for TestFlight and App Store builds, but not for development builds on an iPhone. Apple allows one download only; the file is kept in `keys/` (git-ignored). A test notification sent through Expo that day arrived on a real iPhone with OwnMinute closed. The other key in the Expo account, `84ZD65LSA9`, belongs to another app and is refused for OwnMinute with `TopicDisallowed`. Changing the key needs no new build.

Done on 1 January 2027: steps 1 to 4 (Firebase project `vaqtim-e4d28`, owned by the Google account that has Play Console). A group message reached an emulator with OwnMinute closed, in a local test build. Step 5, a store build and a real phone, is still open.

1. Firebase console: create a project with Google Analytics **off**, and add an Android app with the package `com.m1172.focusup`.
2. Save its `google-services.json` in the project root and set `"googleServicesFile": "./google-services.json"` under `android` in `app.json`. The file holds public identifiers and may be committed. GitHub may still warn about the Google API key in it.
3. Firebase console → Settings → Service accounts → **Generate new private key**. This file is a secret: keep it in `keys/` (git-ignored) and never commit it.
4. expo.dev → project `focusup` → Credentials → Android → `com.m1172.focusup` → **FCM V1 service account key** → upload that file. The owner does this.
5. Make a new Android build (an update over the air is not enough), then test on a phone with OwnMinute closed.

The small icon is `assets/notification-icon.png` (white on transparent, 96x96), set in the `expo-notifications` plugin in `app.json`. Without it Android shows a plain circle.

`npm run release:check` warns while step 2 is missing, and fails when the file is missing or belongs to another app.

## OwnMinute Together (groups with friends)

Groups, their chat, breaks and reports live in `backend/src/together.ts` and `supabase/migrations/202612300001_together.sql`. All tables are private; only the API calls the database functions. Routes start with `/v1/together` and are listed in the design (`docs/superpowers/specs/2026-12-30-vaqtim-together-design.md`).

- Secret `TOGETHER_ENABLED` (default `false`): while it is off nobody can create or join a group. People already in a group can still read, write, take a break and leave.
- Order: apply the migration, deploy `focusup-api`, then set the secret. Each step needs the owner's OK. The app has its own switch in `src/config/release.ts`, on since 1 January 2027, so the server must stay open: without it the Friends tab shows, but nobody can create or join a group.
- Done in production on 1 January 2027: the migration is applied and the secret is `true`. The API was already deployed with the group routes. Creating a group there with a real account is not tested yet.
- **Reports** use the support chat's Telegram bot and group, so set that up first. A report arrives as a post that starts with 🚩. Reply `/delete` to remove the message, or `/ban` to also remove the person and close groups to them. Someone should read reports within a day. Without Telegram the report is saved, but the app says "try again".
- Pushes go through the same Expo service as support replies.
- Old data is removed during later requests: groups 30 days after they end, reports after 90 days. Any request about a group does it, also reading one, and a group older than that is never shown. There is no scheduled job, so with no use at all the rows stay until the next request; the Privacy Policy says so.

## Deployment and checks

Build and run the independent backend:

```sh
npm --prefix backend run build
npm --prefix backend start
# Or build the container from backend/:
docker build -t focusup-backend backend
docker run --env-file backend/.env -e NODE_ENV=production -p 3000:3000 focusup-backend
```

The production API runs in Supabase Edge Functions; see [production deployment](production-deployment.md). These build/container commands are only for the optional Node adapter. Choosing that adapter for production would require a separate HTTPS Node host. Allowlist exact web origins with `CORS_ORIGINS`; native apps do not need CORS. Set `TRUST_PROXY` only to your hosting proxy's trusted IP/CIDR so rate limiting uses the correct client address. The optional Fastify adapter has an in-memory limiter for one instance; the deployed Edge handler instead uses shared PostgreSQL counters and does not trust forwarded IP headers. Before enabling Supabase CAPTCHA, connect a challenge UI and pass its `captchaToken`; the API accepts tokens but the current account form has no CAPTCHA widget. Keep Supabase and API signup rate limits enabled.

```sh
npm run backend:check
npm --prefix backend run build
npm run typecheck
npm run lint
npm test
```

Backend tests cover auth guards, OAuth URL/PKCE forwarding, credential isolation, validation, rate/body limits and database behavior. The migration test runs real PostgreSQL in PGlite with a small Supabase-auth fixture; it checks RLS, stale revisions, direct-write denial, tombstones, payload limits and account cascades. Additional mobile tests cover refresh races, sign-out during initialization/refresh, corrupt secure records, PKCE callback validation/deduplication/expiry, strict restore guards and native rollback. Automated tests do not validate live Supabase/provider credentials or native browser consent screens. To run a full local Supabase stack, install Docker and a compatible CLI, run `npx supabase start`, and apply migrations with `npx supabase db reset` only against the disposable local database.

As checked on 2026-10-17, [Supabase Free](https://supabase.com/pricing) includes a 500 MB database, 50,000 monthly active users, 5 GB egress and 1 GB storage; inactive projects can pause after one week. It is a reasonable MVP starting point for small settings snapshots. Monitor actual database size and bandwidth, keep independent backups, and revisit paid hosting/backups before relying on production availability. Free does not include automatic database backups.
