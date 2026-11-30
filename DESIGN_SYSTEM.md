# DESIGN_SYSTEM.md — Bumayed

**Status:** v2 — design-system pass (Nov 2026). Supersedes the v1 "premium
motion" direction. See `UI_UX_AUDIT.md` for the audit that motivated it.

Direction: **trustworthy UAE automotive marketplace** — calm, legible,
photography-led, one clear action per view. Midnight navy + amber gold brand,
kept from v1. No decorative motion, glows, grid textures or gradient text.

Tokens live in `src/app/globals.css` (`:root` / `.dark`, oklch) and are exposed
to Tailwind 4 through `@theme inline`.

---

## 1. Color

| Token | Light value | Use |
|---|---|---|
| `primary` | navy `oklch(0.30 0.07 255)` | Prices, links, strong secondary buttons (Call, Apply), brand tile, active states |
| `accent` | gold `oklch(0.79 0.15 75)` | **Primary CTA only** (Search, Post an ad), Featured badge, active-tab underline |
| `accent-foreground` | navy ink | Text on gold (AA) |
| `accent-strong` | `oklch(0.50 0.11 65)` | Gold-family *text/icons on white* (raw `accent` fails contrast there) |
| `background` | white | Page and cards |
| `surface` | `oklch(0.975 0.004 250)` | Page-header bands, alternating sections, empty states, auth backdrop |
| `muted` / `secondary` | cool greys | Skeletons, chips, hover fills |
| `foreground` / `muted-foreground` | navy ink / `oklch(0.47 …)` | Body / secondary text (≥ 4.5:1 on white and surface) |
| `border` / `input` | `0.915` / `0.87` greys | Hairlines / form-control borders (inputs are a step darker so fields read as fields) |
| `ring` | navy `oklch(0.45 0.12 255)` | Focus outline — visible on white *and* on gold buttons |
| `success` | `oklch(0.56 0.13 155)` | Negotiable, verified, success alerts (AA as text) |
| `warning` | gold | Pending / draft notices (`bg-warning/10 border-warning/40`) |
| `destructive` | red | Errors, Urgent badge, destructive actions |
| `whatsapp` / `whatsapp-hover` | brand green | WhatsApp contact button only |
| `ink` | `oklch(0.17 0.04 258)` | Hero band and footer |

Rule of thumb: **one gold element per viewport**. Everything else is navy, grey
or white.

## 2. Typography

- Latin: **Plus Jakarta Sans** (`--font-jakarta`). Arabic: **Noto Sans Arabic**,
  which becomes the first font when `html[dir="rtl"]`.
- RTL headings get `letter-spacing: 0` and `line-height: 1.35` (Arabic script
  needs the room; negative tracking breaks joins).

| Role | Class |
|---|---|
| Hero H1 | `text-[1.75rem] sm:text-4xl lg:text-[2.75rem] font-bold` |
| Page H1 (`PageHeader`) | `text-2xl sm:text-3xl font-bold` |
| Section H2 (`SectionHeading`) | `text-xl sm:text-2xl font-bold` |
| Detail-page H2 | `text-lg font-bold` |
| Card title | `text-[0.9375rem] font-semibold`, 1 line |
| Card price | `text-lg font-bold text-primary` |
| Body / secondary | `text-sm`–`text-base`, `text-muted-foreground` |

Prices and counts use `tabular-nums`; numbers format via `Intl.NumberFormat`
(`en-AE` / `ar-AE`).

## 3. Spacing, radius, elevation, layout

- **Container:** `container-page` utility = `max-width: 80rem` + `px-4 sm:px-6 lg:px-8`.
  Use it for every page section instead of repeating the classes.
- **Section rhythm:** `py-10 sm:py-14` on the homepage; `py-8 sm:py-10` under a `PageHeader`.
- **Radius:** `--radius: 0.5rem` (8 px). Buttons/inputs/chips `rounded-lg`/`rounded-md`,
  cards and panels `rounded-xl` (~11 px). No `rounded-2xl/3xl` in new code.
- **Elevation** (`@theme` tokens → utilities):
  `shadow-xs` (small floating controls) · `shadow-card` (resting cards that need lift) ·
  `shadow-raised` (hover, menus, gallery arrows) · `shadow-overlay` (hero search panel, dialogs).
  Default is flat with a 1 px border.
- **Breakpoints:** Tailwind defaults (`sm 640 · md 768 · lg 1024 · xl 1280`).
  Desktop navigation and filter sidebar start at `lg`; below that the hamburger
  drawer, filter sheet and bottom tab bar (`< md`) take over.
- **Motion:** colour/shadow transitions ≤ 200 ms, 3 % image zoom on category tiles.
  `fade-up` / `fade-in` keyframes exist (8 px, 350 ms) but are not used on
  page load. `prefers-reduced-motion` disables all of it.

## 4. Components

### Primitives (`src/components/ui`)

| Component | Spec |
|---|---|
| `Button` | Sizes `xs 28 · sm 32 · default 36 · lg 40 · xl 48` px (+ icon sizes). Variants `default` (navy), `accent` (gold CTA), `outline`, `secondary`, `ghost`, `destructive`, `whatsapp`, `link`. Flat — no glow or shimmer. Phones get a 40 px min-height. |
| `Input` / `Textarea` / `SelectTrigger` | 40 px, `rounded-lg`, white fill, darker `input` border, navy focus ring at 15 %. 44 px on phones and inside `AuthShell`. |
| `Select` / `DropdownMenu` items | Grey highlight (`bg-muted`), not gold; check mark in navy; logical `ps/pe/end` so RTL is correct. |
| `Badge` | `rounded-md`, semibold. Variants add `featured`, `success`, `warning`. |
| `Card` | `rounded-xl border shadow-card`, 20 px padding. |
| `Dialog` / `Sheet` | Navy 50 % scrim, no blur; `shadow-overlay`; close button at `end`. |
| `Pagination` | Current page is a filled navy button. |
| `Table` | `text-start`, 12 px cell padding. |

### Composites (`src/components/shared`, `layout`)

| Component | Purpose |
|---|---|
| `PageHeader` | Breadcrumb + H1 + description + actions + optional tab row, on the `surface` band. Used by browse, content and all account pages. |
| `SectionHeading` | H2 + subtitle + "View all" link (or custom trailing control). |
| `ListingCard` | 4:3 photo, Featured/Urgent badges, photo count, save heart; price → title → year · km; footer with location and seller type. |
| `CategoryCard` | 16:10 photo tile + name + live count (+ description on desktop). |
| `SearchBar` | Category tabs (underline), keyword, region, gold Search. |
| `EmptyState` | Dashed `surface` panel, icon, title, body, primary + secondary action. |
| `SpecList` | Two-column key/value table with hairlines. |
| `SiteHeader` | Solid white sticky bar; nav with gold underline for the current section. |
| `MobileTabBar` | Full-width bottom bar (`< md`), gold "Sell" tile in the middle. |
| `AuthShell` | Centered card on `surface` for every auth screen. |

## 5. RTL rules

- `dir` is set on `<html>`; use logical utilities only (`ms/me/ps/pe/start/end`,
  `text-start/end`, `border-s/e`). The v2 pass removed the last physical
  `left/right/pl/pr` from the UI primitives.
- Directional icons (arrows, chevrons) flip with `rtl:rotate-180`;
  non-directional icons do not.
- Plates and phone inputs stay `dir="ltr"` inside RTL pages by design.

## 6. Accessibility baseline

- Text tokens meet WCAG 2.2 AA on white and `surface`; gold text uses `accent-strong`.
- Visible 2 px navy focus outline on every focusable element.
- Touch targets ≥ 40 px on phones (buttons, tabs, chips, card hearts 36 px + spacing).
- Landmarks: one `h1` per page, labelled `nav` regions (breadcrumb label is localized),
  `aria-current` on active nav/tab, `aria-pressed` on toggles, `aria-live` on result counts.
