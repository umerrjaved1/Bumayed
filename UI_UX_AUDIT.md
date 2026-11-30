# UI_UX_AUDIT.md — Bumayed design audit & redesign report

Date: 30 Nov 2026 · Scope: all public, auth and account routes in this repo ·
Stack: Next.js 16 (App Router) · Tailwind 4 · shadcn/base-ui · next-intl (en/ar).

---

## 1. Audit summary

The product was functionally solid (URL-driven filters, RTL-aware gallery,
bilingual routing, empty states) but the visual layer read as a **generic
"AI premium" template** rather than a trustworthy marketplace:

| # | Problem | Severity | Where |
|---|---|---|---|
| 1 | Heavy decorative motion: blurred fade-ups, scroll reveals that hid content until JS ran, count-up stats, infinite marquee, pointer spotlight, shimmer on badges, animated gradient text, floating glow blobs | High | Homepage, results header, auth, 404, content pages |
| 2 | Transparent header over the hero that changed colour on scroll, plus a reading-progress bar; nav legibility depended on the photo behind it | High | All pages |
| 3 | Three different page-title patterns (dark ink band with grid + blob, plain `text-3xl`, extrabold `text-4xl`) | High | Browse vs content vs dashboard |
| 4 | Over-rounded, over-shadowed surfaces (`rounded-3xl`, `rounded-[2rem]`, custom coloured shadows on 14 files) | Medium | Cards, panels, CTA |
| 5 | Gold used for everything (CTAs, icons, dropdown highlights, focus ring, chips) → no clear primary action; gold text/icons on white failed contrast | High | Site-wide |
| 6 | Oversized type (H1 up to 6xl, section H2 4xl) competing with the search box | Medium | Homepage |
| 7 | Listing cards: lift + 7 % image zoom + arrow pop on hover, gradient overlay on every photo, three pill chips, no seller type | Medium | All grids |
| 8 | Primitives undersized for a consumer site (buttons/inputs 32 px) and patched per page with `h-11 rounded-xl` overrides | Medium | Forms, filters |
| 9 | RTL bugs in primitives: `text-left`, `pl/pr`, `right-2` in Select, Dropdown, Dialog close, Alert, Table, Avatar, Pagination | High (ar) | Every dropdown/dialog in Arabic |
| 10 | Header overflowed horizontally at 768 px (sw 972 px) — nav + 4 controls didn't fit | High | Tablet, all pages |
| 11 | Arabic search tabs wrapped onto two lines at 390 px | Medium | Homepage (ar) |
| 12 | 404 quick links: 4 items in a 3-column grid (orphaned tile) | Low | 404 |
| 13 | Mobile detail page: back button overlapped the Featured badge | Low | Detail (phones) |
| 14 | Dashboard pages were unstyled shadcn defaults, raw role enums, no breadcrumbs | Medium | Account area |
| 15 | Auth: dealer/individual choice was a segmented control with the explanation hidden below; gold info boxes | Medium | Register, login |
| 16 | Homepage "2 Languages" stat and similar filler numbers | Low | Homepage |

## 2. What changed (and why it is better)

### Design system (Phase 2)
- **Tokens** (`globals.css`): kept navy/gold brand; added `surface`, `accent-strong`,
  `whatsapp`, an elevation scale (`shadow-xs/card/raised/overlay`), a
  `container-page` utility, navy focus ring, darker `input` borders, AA-safe
  `muted-foreground` and `success`; radius 12 → 8 px. Removed marquee, spotlight,
  glass, grid/dots textures, gradient text, shimmer, pulse-ring, float, ken-burns.
  *Why:* one source of truth; consistency comes from tokens instead of per-page overrides.
- **Primitives:** Button (flat, 5 sizes, `whatsapp` variant), Input/Textarea/Select
  (40 px, white fill, clearer borders), Badge (`featured/success/warning`), Card,
  Dialog/Sheet (navy scrim), Pagination (filled current page), Table, Dropdown;
  all physical direction classes replaced with logical ones.
- **New composites:** `PageHeader`, `SectionHeading`.
- Removed unused `Reveal`, `Spotlight`, `CountUp` components.

### Header, footer, navigation (Phase 3)
- Solid white sticky header with a hairline shadow on scroll; static brand tile;
  gold underline marks the current section; quiet country/language controls;
  single gold "Post an Ad". Desktop nav from `lg`, hamburger below → no overflow at any width.
- Mobile drawer: light header, compact rows, navy active state.
- Bottom tab bar: full-width, solid, safe-area aware (was a floating glass pill).
- Footer: removed glow, watermark and hover-arrow animation; clearer column headings and contrast.

### Homepage (Phase 3)
- Hero: one overlay, plain-language H1 ("Find your next car, motorcycle or boat in the
  UAE/Gulf"), search panel as the focal point with underline category tabs, trust row.
- Categories: compact photo tiles with live counts (2×2 on phones, 4-up on desktop).
- Featured / Latest: standard grids (swipe rail on phones), alternating `surface` band.
- Popular makes: static grid of make links instead of an auto-scrolling marquee.
- How it works: three plain step cards. Dealer CTA: solid navy panel.
- Removed the count-up stats strip (decorative; per-category counts remain where they help).

### Marketplace (Phase 4)
- **Results page:** `PageHeader` with breadcrumb + category tabs carrying the result
  count; bordered filter sidebar with a titled header; toolbar with count + sort;
  mobile toolbar sticky under the header with Filters (count badge) + Sort.
- **Filter drawer:** rounded-top sheet, sticky Apply/Reset bar with safe-area padding.
- **Listing card:** fixed 4:3 photo, price first (navy, bold) → title → year · mileage,
  footer with location and **seller type** (Dealer shows a verified icon); flat
  Featured/Urgent badges; white save heart; hover = border + soft shadow only.
- **Detail page:** balanced two-column layout; gallery arrows always visible on desktop,
  4:3 thumbnails with navy ring; key-facts chips; actions row; specifications as a
  two-column key/value table; sticky seller card with **price + Call + WhatsApp** together;
  separate safety note; mobile full-width sticky contact bar.
- Empty state: calm dashed panel with clear primary/secondary actions.

### Authentication (Phase 5)
- `AuthShell`: centered card on the `surface` band, consistent 44 px fields/buttons.
- Register: Individual/Dealer as **selectable cards** with icon, radio indicator and
  the explanation inside each card.
- Info/error/success alerts unified (navy-tint info, red error, warning for pending);
  gold icons switched to `accent-strong` for contrast; verify screens lost pulse rings.

### Remaining pages (Phase 6)
- About/FAQ/Terms/Privacy/Contact: `PageHeader` + readable column with prose styles for CMS copy.
- 404 and error pages simplified; 404 category grid fixed.
- Dashboard home: quick-action tiles + account summary card; My listings with underline
  status tabs, skeleton loading, card rows; Favorites, Notifications, Packages,
  Dealer dashboard and Promote all use `PageHeader` with breadcrumbs.
- Post-an-Ad wizard: segmented step progress and clearer step label.

## 3. Arabic / RTL
- Fixed physical-direction classes in Select, Dropdown, Dialog, Alert, Table, Avatar,
  Tooltip, Pagination, Button and Badge.
- Arabic heading tracking/leading rule; search tabs single-line and scrollable;
  breadcrumb landmark label localized; mobile badge/back-button collision fixed.
- Verified `/ar` home, results, filter drawer and detail at 390 px; language switch
  keeps `keyword` and `sort` (`/en/cars?keyword=Lexus&sort=priceAsc` → `/ar/cars?…`).

## 4. Accessibility
- Contrast: gold text replaced with `accent-strong`; `muted-foreground` and `success` darkened.
- Focus: navy 2 px outline + ring visible on white and gold.
- Semantics: listing grids are `ul/li`; result count is `aria-live`; tabs/toggles use
  `aria-current` / `aria-pressed` / `aria-selected`; status banner uses `role="status"`.
- Content no longer hidden behind scroll-reveal JS.

## 5. Testing report
| Check | Result |
|---|---|
| `tsc --noEmit` | Pass |
| `eslint src` | Pass (0 problems) |
| `vitest run` | 16 files, 112 tests pass |
| Horizontal overflow, 360 px — 16 routes en/ar | None |
| Horizontal overflow, 768 / 1024 / 1280 / 1440 px — home + cars en/ar | None (768 previously overflowed by 204 px) |
| Search → results, sort, language switch | Works; query preserved |
| Sign-in (seed dealer, local DB) → dashboard, My listings, Dealer dashboard | Renders correctly |
| Mobile filter drawer open/close | Works |
| `next build` | **Not run** — the project's `build` script runs `prisma migrate deploy`; run it in CI/Vercel |

## 6. Remaining issues / recommendations
1. **My listings shows every lifecycle action on every row** (Submit, Pause, Reactivate,
   Renew, Mark sold) regardless of status, and rows show no status badge. Hiding invalid
   actions needs the status in the seller DTO and the rules in `modules/listings/lifecycle.ts` — a
   logic change, so it was left out of this visual pass.
2. Admin console (`/admin`) only inherits the new primitives; it was not visually reviewed
   (needs an admin session).
3. Local seed photos often don't match the listing title (data issue, not UI).
4. Dark theme tokens exist but dark mode is still not enabled or contrast-checked.
5. Category tabs in the hero search are buttons with `role="radio"`; adding arrow-key
   roving focus would complete the keyboard pattern.
6. Several pre-existing shadcn files under `src/components/ui` were already not
   Prettier-formatted before this pass; they were left as they were to keep the diff focused.
