# QA_ROLES_REPORT.md — role & permission QA

Date: 30 Nov 2026 · Environment: local dev server (`localhost:3001`) on the
local Docker database, seed accounts from `prisma/seed.ts`.

| Role | Test account |
|---|---|
| Guest | (not signed in) |
| Individual seller | `seller.dev@bumayed.local` |
| Dealer | `dealer.dev@bumayed.local` |
| Moderator | `moderator.dev@bumayed.local` |
| Super admin | `admin.dev@bumayed.local` |

## 1. Intended rights (from `src/modules/admin/policies.ts`)

| Capability | Moderator | Super admin |
|---|:-:|:-:|
| Admin dashboard, moderate listings, resolve reports, view users, view dealers | ✅ | ✅ |
| Suspend/block users, verify dealers, catalog, locations, commercial (packages), CMS content & banners, manage admins, audit log | ❌ | ✅ |

Sellers (individual, dealer) manage only their own ads. Dealer pages and dealer
packages are for `DEALER` (and `SUPER_ADMIN`). A moderator acts on other people's
ads only through the audited moderation actions.

## 2. Automated access matrix — 50 checks × 5 roles, **0 failures**

Every check sends a real request with that role's session. Mutation probes use
valid payloads against non-existent IDs: unauthorized roles must get 403, and
authorized roles get 404, so no data changes.

| Area | Guest | Individual | Dealer | Moderator | Super admin |
|---|---|---|---|---|---|
| `/dashboard`, My listings, Post ad, Favorites, Notifications | → login | ✅ | ✅ | ✅ | ✅ |
| `/dashboard/dealer`, `/dashboard/packages` | → login | → /dashboard | ✅ | → /dashboard | ✅ |
| Promote someone else's ad | → login | 404 | owner ✅ | 404 | 404 |
| `/admin`, listings, reports, users, dealers (pages) | → login | → /dashboard | → /dashboard | ✅ | ✅ |
| `/admin` catalog, locations, commercial, content, admins, audit-log (pages) | → login | → /dashboard | → /dashboard | → /admin | ✅ |
| Same admin areas via API (GET) | 401 | 403 | 403 | moderator areas 200, super-only 403 | 200 |
| Suspend user / change role / verify dealer | 401 | 403 | 403 | 403 | allowed (404 on fake ID) |
| Suspend or demote yourself | — | — | — | — | refused (400 `CANNOT_SELF`) |
| Moderate listing / resolve report | 401 | 403 | 403 | allowed | allowed |
| Create package, edit CMS page, create banner | 401 | 403 | 403 | 403 | (not fired: would create data) |
| Run expiry sweep | 401 | 403 | 403 | (not fired) | (not fired) |
| Pause someone else's ad | 401 | 403 | owner | 403 | 403 |
| Buy promotion on someone else's ad / buy dealer package as non-dealer | 401 | 403 | — | 403 | — |
| Preview a PENDING ad | 404 | owner ✅ | 404 | ✅ | ✅ |
| Dealer dashboard API | 401 | 403 | ✅ | 403 | ✅ |
| Login brute-force | — | rate limited after 10 tries / 15 min (429) ✅ | | | |

## 3. End-to-end flows (UI, local data, reversed afterwards)

| Flow | Result |
|---|---|
| Super admin sees 11 admin sections; moderator sees 5 | ✅ |
| Moderator: Users table has no actions column; Dealers has no verify/reject | ✅ |
| Super admin suspends a seller (with confirmation; Cancel leaves the user untouched) | ✅ |
| Suspended seller: new sign-in refused (`ACCOUNT_DISABLED`) | ✅ immediately |
| Suspended seller: existing session ends | ✅ within the 5-min re-check window (session gone, API 401) |
| Suspension written to audit log with before/after status | ✅ |
| Moderator rejects a pending ad: reason required, status `REJECTED`, reason stored, audit entry with reason, seller notified | ✅ |
| Remove asks for confirmation; Cancel keeps the ad | ✅ |
| Sign out available to every role (header menu + admin panel) | ✅ |
| Staff land on `/admin` after sign-in | ✅ |
| All admin pages: no render errors; no horizontal overflow at 390 px (en/ar) | ✅ |

## 4. Issues found and fixed

| # | Severity | Issue | Fix |
|---|---|---|---|
| 1 | **High (rights)** | Moderators and admins could **edit the text, price and photos of any seller's ad** through the seller API (`PATCH /api/seller/listings/:id`, photo upload/delete). These edits were not audited and bypassed the moderation flow. | New `assertOwnsListing` in `modules/listings/policies.ts`; used by `updateSellerListing` and the photo routes. Staff keep read and preview access plus the audited moderation actions. Unit tests added. Verified live: owner passes; individual, moderator and admin get 403. |
| 2 | High (UX) | Admins, moderators and dealers had no Sign out on desktop. | Header account menu for every role + Sign out in the admin panel. |
| 3 | Medium | Suspend/Block applied on a single click with no confirmation. | Confirmation naming the user (en/ar). |
| 4 | Medium | "Remove listing" applied on a single click. | Confirmation naming the ad (en/ar). |
| 5 | Low | The super admin's own row offered Suspend/Block, which the API refuses. | Own row shows "You" instead of actions. |
| 6 | Low | Staff landed on "Seller dashboard" after sign-in. | Admins/moderators go to `/admin` when there is no return URL. |

## 5. Open issues (not changed — need a product decision)

1. **Existing sessions survive a suspension for up to 5 minutes** (`SESSION_RECHECK_MS`).
   New sign-ins are refused immediately. Shorten the interval, or check status on
   sensitive API calls, if that window is too long.
2. **No UI to promote/demote admins.** The Admins page says to use the API. The
   capability exists (`admin.admins.manage`), but there's no screen for it.
3. **Catalog, Locations and Commercial pages are read-only** although the
   capability is called "manage". Packages can only be created through the API.
4. **Remove needs no reason** on the server (Reject does). The seller is now notified
   of a removal, but only with a generic explanation. Consider requiring one
   so the seller and the audit log have context.
5. **Audit log shows raw IDs** (`User:1eaa2d70`) instead of names, and no before/after
   in the list view (the data is stored in metadata).
6. **My listings shows every action on every row** regardless of status (from the UI audit).
   Confirmed during QA: "Submit" on a REJECTED ad returns 400, because the lifecycle only
   allows REJECTED → DRAFT, followed by an edit and resubmit.
7. **Moderators can create ads** (Post an Ad works for every role). This is harmless, but
   confirm it's intended.
8. Super admin's own create/edit actions (packages, CMS, banners, sweep) were not
   fired, to avoid creating data; their authorization was confirmed in code and by the
   403s for other roles.

## 6. Seller notifications for moderation decisions

Sellers are now clearly told when an admin or moderator acts on their ad.

| Event | In-app (bell + inbox) | Email | Opens |
|---|---|---|---|
| Approved | "Your ad is live: {title}" | ✅ | the live ad |
| Rejected | "Your ad was not approved: {title}" + "Reason: …" | ✅ | the ad preview (owner sees a "not approved" banner; guests get 404) |
| Removed by a moderator (new) | "Your ad was removed: {title}" | ✅ | My listings |
| Submitted / expiring / expired | Clear wording instead of "Status: PENDING" | ✅ | the ad |

- Every notice is in English and Arabic. The status words like "ACTIVE" no longer appear in either.
- **Header bell** with an unread count for every signed-in role (phone and desktop),
  plus a Notifications item in the account menu. Opening a notice marks it read
  and the count updates.
- **Emails** include the link and the Arabic text under the English.
- A seller removing their own ad, or re-activating it, sends nothing.
- Removals reuse the existing "rejected" notification type and preference toggle,
  marked `status: REMOVED`, so no database schema change was needed.

Verified end to end on local data: the moderator approved, rejected and removed one ad each.
The seller's bell went from 1 to 4 (en and ar), the inbox showed all three with the right
text and icons, the dev email log showed all three emails, and clicking the rejected
notice opened the ad preview and dropped the count to 3. Unit tests cover the wording,
links and email text (120 tests pass).

Still open:
- **No seller edit screen exists**, so a rejected seller can read the reason but can't
  fix and resubmit the ad in the UI. The lifecycle allows REJECTED → DRAFT → PENDING,
  but there's no page for it.
- The ad preview banner says "not approved" but doesn't repeat the reason (it's in the notice).
- Sellers who signed up with a phone only get the in-app notice; SMS/WhatsApp is deferred.
- Notices created before this change keep their old wording.

## 7. Test data


All QA changes to the local database were reversed: `seller.dev` reactivated,
`bulk-boats-01`, `bulk-cars-01` and `bulk-cars-16` set back to PENDING with their
original dates, login rate-limit rows cleared. The audit
entries and seller notifications from the tests remain in the local database as evidence.
