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
6. **Moderators can create ads** (Post an Ad works for every role). This is harmless, but
   confirm it's intended.
7. Super admin's own create/edit actions (packages, CMS, banners, sweep) were not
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
- Sellers who signed up with a phone only get the in-app notice; SMS/WhatsApp is deferred.
- Notices created before this change keep their old wording.

## 7. Edit & resubmit a rejected ad

A rejected seller can now fix their ad and send it back for review.

- **Editor:** `/dashboard/listings/[id]/edit` opens the Post-an-Ad wizard pre-filled
  with the ad: category, make/model/trim (or the typed "Other" values), specs, text,
  price, location, phone, video and photos. The moderator's reason is shown at the top,
  and the last button reads "Resubmit for review".
- **Owner only, drafts and rejected ads only.** Other users and staff get 404, guests
  are sent to log in, and live/pending/sold ads redirect to My listings.
- **Resubmitting** moves the ad to PENDING, clears the reason and rejection date, sends
  "Ad submitted for review", and uses no extra quota slot.
- **Photos can be removed** in the wizard (new delete button on each photo).
- **Ways in:** the rejection notice and email open the editor directly. My listings shows
  a status badge, the reason and a gold "Edit & resubmit" button. The ad's own page shows
  the owner the reason and the same button.
- **My listings only offers valid actions** for each status. The server computes them from
  the lifecycle rules, and Promote appears only on live ads. This closes the earlier open issue about every action showing on every row.
- **Bug found and fixed during testing:** saving through the wizard dropped spec fields it
  has no input for (colour, body type, warranty). The editor now carries them through
  unchanged when the category stays the same. A unit test covers this.

Verified on local data: moderator rejects → seller sees the reason in My listings → editor
pre-filled (en and ar, 390 px, no overflow) → description edited → resubmitted → ad PENDING,
reason cleared, notice sent, extra specs kept. Afterwards the ad row matched the
pre-test snapshot exactly. 126 unit tests pass.

## 8. Full regression before commit

Run on the local database after a full backup; the backup was restored afterwards.

| Area | Checks | Result |
|---|---|---|
| Static | typecheck, ESLint, 126 unit tests, Prettier on changed files, en/ar keys (699 each) | ✅ |
| Rights matrix | 54 checks × 5 roles, now including the edit page (own rejected ad, live ad, missing ad, someone else's ad) and the rejected ad's page | ✅ 0 failures |
| Post a new ad (wizard, create mode) | "Other" make/model typed, 2 photos uploaded, 1 removed (file deleted from disk), submitted → PENDING | ✅ |
| Rejected → edit → resubmit | typed make restored; switched to Toyota Camry; Save draft keeps REJECTED + reason; Resubmit → PENDING, reason cleared, seller notified | ✅ |
| Draft editing | "Edit your ad", no rejection box, "Submit for moderation" | ✅ |
| Number plates | rejected plate ad re-opened with emirate/code/number/type; resubmitted; plate specs unchanged | ✅ |
| My listings | correct badge and buttons per status for seller (Draft, Pending, Rejected, Active, Sold) and dealer (Active, Sold) | ✅ |
| Seller actions | submit draft, pause → reactivate live ad ✅; renew on a live ad refused (400); another seller editing → 403 | ✅ |
| Moderator decisions | approve / reject / remove → correct bilingual notices, links (rejected → editor), bell 12 → 15 in en and ar | ✅ |
| Photo rights | owner only; individual, moderator, super admin → 403 | ✅ |
| Suspension | admin suspends → login refused; reactivates → login works; moderator cannot suspend (403) | ✅ |
| Pages | 23 pages (guest, account, en/ar) × 360 / 768 / 1280 px: no horizontal overflow, one h1 each, no runtime errors; no 500s in the server log | ✅ |

Found during this round, not changed:
- **"Save draft" in the wizard gives no confirmation message.** It saves, but the seller
  isn't told. This was already the case before the edit feature.
- **Removed ads are hidden from My listings,** so the removal notice's link opens a list
  without that ad. This is existing behaviour; consider showing removed ads read-only.

## 9. Test data

All QA changes to the local database were reversed: `seller.dev` reactivated,
`bulk-boats-01`, `bulk-cars-01` and `bulk-cars-16` set back to PENDING with their
original dates (`bulk-cars-16` verified identical to its pre-test snapshot), login rate-limit rows cleared. The audit
entries and seller notifications from the tests remain in the local database as evidence.

The final regression round (section 8) ran on a full `pg_dump` backup that was restored
afterwards (counts verified: 240 ads, 9 notifications, 9 audit entries, 200 photos, 5 users),
and the one test photo file was deleted from `public/uploads`.
