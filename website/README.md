# OwnMinute website

React website for OwnMinute (https://ownminute.app), built with Next.js 16 (App Router, static export), Motion for animation and Lenis for smooth scrolling. It is a separate project from the mobile app, with its own `package.json`.

| Path | Page |
| --- | --- |
| `/` | Picks `/uz/`, `/ru/` or `/en/` from the browser language |
| `/{lang}/` | Home |
| `/{lang}/support/` | Support |
| `/{lang}/privacy/` | Privacy Policy (required by App Store and Google Play) |
| `/{lang}/terms/` | Terms of Use |
| `/{lang}/delete-account/` | Account deletion (Google Play requires a web URL) |

Short links `/privacy/`, `/terms/`, `/support/` and `/delete-account/` redirect to the Uzbek pages on Cloudflare Pages (`public/_redirects`).

**`/app`** is the link to share: iPhone and iPad open the App Store app, Android opens the Google Play app, and computers land on the home page's download section (`#download`). If a store app can't open (some in-app browsers block it), the page falls back to the store's web page and shows an "Open in …" button. It is a Cloudflare Pages Function (`functions/app/index.ts`), so it only works on Cloudflare (or `npx wrangler pages dev out`), not with `npm run preview`.

**`/g/CODE`** is an invite to a group in OwnMinute Together. It shows the code with "Open OwnMinute" (`focusup://together/join?code=…`) and the store link, and opens nothing by itself, because iPhone shows an error when the app is missing. A wrong code goes to the home page. The function is `functions/g/[code].ts`, the page is `src/content/invite.ts`, and its tests are in the app (`src/features/together/__tests__/entry.test.ts`). To see it locally: `npm run build && npx wrangler pages dev out`.

## Where things are

- `src/content/site.ts`: all page text in Uzbek, Russian and English, plus the support email and store links.
- `src/content/legal.ts`: Privacy Policy and Terms.
- `app/[lang]/`: the pages. `app/globals.css`: design tokens (same colours as the app) and styles.
- `src/components/`: header, footer, the animated phone (`PhoneDemo`), scroll reveals and the other animations.

Animations only move `transform`/`opacity`, run once when a section comes into view, and switch off for visitors who turned on "Reduce motion".

**Pro** prices (`PRICES` in `src/content/site.ts`) show "Coming soon" until Pro is on sale. Build with `NEXT_PUBLIC_PLANS_LIVE=1` once both stores sell Pro. Family stays hidden.

## Develop and build

```bash
cd website
npm install
npm run dev        # http://localhost:4173 with live reload
npm run build      # static site in website/out
npm run preview    # serve website/out on http://localhost:4173
npm run typecheck
```

Store links live in `src/content/stores.ts` (App Store `id6829294178`, Google Play `com.m1172.focusup`). The buttons and `/app` both use them. To show "coming soon" instead, build with an empty value, for example `NEXT_PUBLIC_APP_STORE_URL= npm run build`.

Then replace the button icons with Apple's and Google's official store badges, as their brand rules require.

## Go live

1. **Domain:** `ownminute.app` is bought at Porkbun; its nameservers point to Cloudflare.
2. **Host on Cloudflare Pages (free):** connect the repository, set root directory `website`, build command `npm run build` and output directory `out`. Add `ownminute.app` and `www.ownminute.app` as custom domains. `SITE_URL` in `src/content/site.ts` and the canonical link in `public/index.html` already use it. Keep `vaqtim.pages.dev` online: installed builds still use it.
3. **Email:** the site's support address is `support@ownminute.app` (`SUPPORT_EMAIL` in `src/content/site.ts`). Cloudflare Email Routing forwards it to the `vaqtim.app@gmail.com` mailbox. Forwarding only receives: a reply from that mailbox shows its own address.
4. **Point the app at the site** in `.env` and the EAS production environment:
   - `EXPO_PUBLIC_PRIVACY_POLICY_URL=https://ownminute.app/privacy/`
   - `EXPO_PUBLIC_TERMS_URL=https://ownminute.app/terms/`
   - `EXPO_PUBLIC_SUPPORT_EMAIL=support@ownminute.app`
5. **Store listings:** the same Privacy Policy URL in App Store Connect and Google Play, and `https://ownminute.app/delete-account/` as Google Play's account deletion URL.
6. **Sign-in prompt:** iOS shows "wants to use vrmfrhvzvjrktiosptdp.supabase.co to Sign In". A Supabase custom domain such as `auth.ownminute.app` (paid Supabase add-on) shows your own domain instead.

## Before publishing the legal pages

`src/content/legal.ts` was drafted from how the app works in October 2026, not by a lawyer:

- Add the legal name and address of the company or person running OwnMinute.
- Have a lawyer check it, especially Uzbekistan's personal data law (local storage of citizens' data), and children's privacy rules if you ever target users under 16.
- Keep it in sync with the app: update it before adding a new data flow or provider.
