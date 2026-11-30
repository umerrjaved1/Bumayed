# DEVELOPMENT_STATUS.md — Bumayed

**Last updated:** 2026-11-26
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

## Still open
- Cloudflare R2 bucket `bumayed` stores new listing photos. Owners can open their own ads before a moderator approves them
- Email delivery, so password-reset links are not received. OTP stays off
- Not enough listings to show a second search page
- Client approval of notification copy and the prohibited-listing word list
- A real payment provider

## Live
https://bumayed.vercel.app
