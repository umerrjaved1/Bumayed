# DEVELOPMENT_STATUS.md — Bumayed

**Last updated:** 2026-12-02
**Current phase:** Phase 10 QA executed. Phase 11 not started.

## Completed
- Phase 0–6 approved
- Phase 7 sandbox payments, exercised on the live site
- Phase 8 notifications, content, moderation
- Phase 9 SEO, accessibility, and a performance pass. No Lighthouse score was recorded
- Phase 10 pass recorded in QA_TEST_PLAN.md:
  - Promotions and dealer packages grant only from the signed webhook. Refunds revoke them
  - Search filters, favorites, reports, listing submit/approve/remove, and admin permission checks passed
  - English LTR and Arabic RTL, with AED prices, checked at five widths

## Boosts (paid ad upgrades)
- Posting is free. Each ad can be boosted: Urgent, Featured or Premium, with price and days set in the database
- Boosted ads rank first on the default search sort (Premium, then Featured, then Urgent); other sorts are never overridden
- Featured and Premium ads also show in the homepage Featured row. Buying the same boost again extends it, up to 90 days ahead
- Checkout shows an order summary, then the provider page (Stripe) or a sandbox panel. Payments are confirmed only by the signed webhook, which also checks the amount
- Sellers get Payments history and clear notifications. A daily sweep closes ended boosts and unpaid payments
- Until a provider is configured, production shows "opening soon" instead of a broken checkout

## Pre-launch checks (2026-12-02)
- Photo uploads verified on production: 12 of 13 uploaded photos load from R2 (HTTP 200). The one missing photo was uploaded from a local `next dev` whose `.env.local` points at the production database without R2 keys, so the file went to that PC's `public/uploads`
- Monitoring: Sentry (server + browser, on only when `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` are set), Vercel Analytics and Speed Insights. `/api/health` now pings the database (503 when down)
- Smoke test: `npm run smoke [url]`. GitHub Actions runs it after every production deploy and every 6 hours
- Backups: Neon point-in-time restore, plus a nightly encrypted `pg_dump` (`.github/workflows/db-backup.yml`). Needs repo secrets `PROD_DATABASE_URL` and `BACKUP_PASSPHRASE`. The repo is public, so dumps are AES-256 encrypted
- Lighthouse (live, before this round of fixes), mobile / desktop:
  - Home: perf 72 / 72, a11y 97, best practices 96, SEO 100. Mobile TBT 760 ms, desktop CLS 0.45
  - Cars: perf 82 / 97, a11y 87 / 90, SEO 100
  - Listing: perf 73 / 76, a11y 97, SEO 92 / 100. Mobile LCP 9.2 s, desktop CLS 0.45
  - Fixed: footer layout shift, gallery and hero image priority, Firebase SDK deferred to idle, success and WhatsApp contrast, pagination list markup, heading order, accessible-name mismatches. Re-run after deploy

## Domain and security (2026-12-02)
- Live on https://www.bumayed.com. `bumayed.com` and plain http redirect there with 308. HSTS is on
- `bumayed.vercel.app` now redirects to www (except `/api/*`, so existing webhooks keep working)
- Security headers on every response: HSTS with subdomains, nosniff, frame-deny, referrer policy, permissions policy, and a CSP for framing, plugins, base and form targets. `X-Powered-By` removed
- Dev super-admin `admin.dev@bumayed.local` blocked on production, with a random password (the seed password is public in the repo). `scripts/ensure-super-admin.ts` now refuses remote databases
- Checked and fine: admin and payment APIs refuse anonymous callers, sandbox payments are off, source maps are not served, auth rate limits are stored in Postgres, and the listing API exposes only the contact phone the seller published

## Still open
- Email delivery, so password-reset links are not received. OTP stays off
- Not enough listings to show a second search page
- Client approval of notification copy and the prohibited-listing word list
- Stripe live key: add `PAYMENT_PROVIDER_API_KEY` in Vercel (restricted key needs Checkout Sessions: Write)
- Firebase browser key: restrict to the site's domains and the Remote Config / Installations APIs in Google Cloud
- Vercel `AUTH_URL` must be changed to `https://www.bumayed.com` (canonical, sitemap, robots, share links and Stripe return links use it)
- Stripe webhook endpoint must use `https://www.bumayed.com/api/payments/webhook/stripe` (Stripe does not follow the apex-to-www redirect)

## Live
https://www.bumayed.com
