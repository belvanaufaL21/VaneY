# Design System: "Elegant White & Pastel Pixel"

VaneY's look is clean white space with a calm lavender brand colour. Pastel accents are used sparingly, and pixel art appears only where it adds charm.

- **Pixel art is for character:** the mascot Koin, the logo, icons, badges, coins, the chest, progress, empty states, loading and celebrations.
- **The UI chrome stays quiet:** white cards, hairline borders and soft shadows. There are no thick dark frames.

History: this replaces "Cotton Candy" (glass and gradients), which replaced the earlier boxy "Cozy Pixel Ledger". It was redesigned on 2026-12-02.

## Palette: "Lavender Bliss"
Distribution: about 70 % white and neutrals, 20 % lavender, 10 % pastel accents.

**Where the colours live:**
- Tokens are RGB triplets in `src/styles/tokens.css`, consumed by Tailwind as `bg-primary`, `text-ink`, `bg-primary/40` and so on.
- Hex mirrors for places that cannot use CSS variables live in `src/styles/palette.ts`: stored category colours, `<meta theme-color>`, confetti and charts.
- **Never hard-code a colour in a component.**

### Foundation (light)
| Token | Hex | Use |
|---|---|---|
| `bg`, `surface`, `raised` | #FFFFFF | Page, cards, inputs, sheets, nav |
| `surface-2` | #F8F7FC | Secondary surface, tracks, hover rows, sidebar |
| `border` | #E8E4F0 | Hairline borders and dividers |
| `ink` | #3F3F4A | Primary text (charcoal) |
| `ink-muted` | #6E6E7A | Secondary text |
| `ink-subtle` | #858391 | Muted, large or non-essential text only |
| `outline` | #5C536C | Pixel-art outline; chart strokes at low alpha |

### Brand
| Token | Hex | Use |
|---|---|---|
| `primary` | #CDB7F6 | Primary buttons, FAB, celebration label |
| `primary-hover` | #BFA3EE | Hover and pressed fill |
| `primary-active` | #AB8DDF | Pixel "drop" shadow under primary buttons (never behind text) |
| `primary-soft` | #F0E9FC | Hero card, active nav pill, selected chips, icon tiles |
| `primary-strong` | #7959AD | Brand-coloured text and icons, focus ring, links |
| `action-ink` | #3F3F4A | Text on primary (charcoal, never white) |

### Pastels (fills only, always with charcoal text)
Mint #D5EFD9 · Butter #F7E7A8 · Peach #F8D8C6 · Cotton Pink #F4D2E1 · Baby Blue #CFE3F8 · Soft Coral #F3BFC2.

Category chips use them:

| Category | Pastel |
|---|---|
| Makanan & Minuman | Peach |
| Transportasi | Baby Blue |
| Tabungan | Mint |
| Belanja | Cotton Pink |
| Hiburan | Lavender |
| Tagihan | Butter |
| Kesehatan | Coral |

The other defaults use neighbouring tints; see `src/domain/categories/defaults.ts`.

### Status
| Status | Background | Text | Note |
|---|---|---|---|
| Success | #D5EFD9 | #326443 | |
| Warning | #F7E7A8 | #795B18 | |
| Danger | #F3BFC2 | **#8A303C** | Spec #983B46 is 4.28:1 on #F3BFC2, so it was darkened to pass 4.5:1 |
| Info | #CFE3F8 | #355C88 | |

Progress bars use deeper fills (`bar-healthy` #9273D0, `bar-attention` #A8842A, `bar-warning` #C8703F, `bar-over` #C95466), so the bar reads at ≥3:1 against its #F8F7FC track.

### Dark mode
Dark mode uses muted charcoal with controlled lavender. It is not an inversion of the light theme.

| Role | Hex |
|---|---|
| bg | #18181E |
| surface | #212029 |
| surface-2 | #2A2834 |
| border | #3A3748 |
| ink | #F0EEF6 |
| primary (unchanged) | #CDB7F6 |
| text on primary | #282138 |

Status backgrounds become deep tints with light pastel text. Fixed pastel fills (category chips, chart bars) keep charcoal text through `.on-pastel`, which re-points `--ink` locally.

### Contrast (enforced by `tests/unit/contrast.test.ts`)
- **Both themes, ≥4.5:1:**
  - every text/background token pair: ink, ink-muted and primary-strong on bg/surface/surface-2/primary-soft
  - action-ink on primary and primary-hover
  - each status text on its own background and on surface
- **≥3:1:** ink-subtle, the focus ring, and progress fills against their track.
- **Charcoal ≥4.5:1** on every pastel and every default category colour.
- Never white text on a pastel.

## Typography
- **Inter** (`font-sans`) for all UI, including headings (`text-2xl font-bold tracking-tight`), amounts, inputs, tables, chart labels and errors.
- **Pixelify Sans** (`font-pixel`) only for:
  - the logo wordmark
  - the dashboard greeting name and tagline
  - mascot speech
  - achievement titles
  - celebration messages
  - occasional decorative headings
- Money always uses `.tabular` (tabular numbers).

## Shape and depth
- **`.pixel-box`:** white card, 1px `border`, 1rem radius, soft shadow (`shadow-card`). `shadow-lift` on hover.
  - `-flat` and `-thin` are lighter variants.
  - `.soft-section` is a borderless `surface-2` group.
- **Hero** (`PixelCard tone="forest"`): `primary-soft` fill, lavender border, and a faint pixel-dot texture.
- **Pixel accents:**
  - `.pixel-corners` and `.pixel-corners-sm` give stepped corners for icon tiles, the progress track and chips.
  - `shadow-pixel` is the 3px lavender "drop" under primary buttons, which collapses on press.
- **Radii:** buttons and inputs `rounded-xl`; cards `rounded-2xl`; bottom sheet `rounded-t-3xl`.

## Components (`src/components/pixel`, `src/components/finance`)
**PixelButton / PixelLinkButton**

| Variant | Look |
|---|---|
| `primary` | "Pixel key": lavender, charcoal text, a pixel glint at the top-left, the icon in a white pixel-corner chip, and a stepped drop shadow with a soft glow (`shadow-key`). Lifts 1px on hover, drops 3px on press. |
| `secondary` | White keycap with a border, the icon in a lavender chip, and a 2px drop (`shadow-key-soft`) |
| `soft` | primary-soft |
| `surface` | |
| `danger` | Coral bg, danger text |

The legacy names `ink`, `gold`, `ghost` and `glass` are kept as aliases.

**ActionKey** is an icon-only pixel key for quick actions and toolbars.
- **Tones:** `primary` (lavender with a glint; the "+" spins a quarter turn on hover), `neutral` (white keycap), or a pastel tone (`baby`, `butter`, `mint`, `peach`, …).
- **Sizes:** `sm` 36 px, `md` 48 px, `lg` 56 px.
- **Label:** the `label` is the accessible name. It also appears as a charcoal tooltip on hover and keyboard focus, with an optional shortcut (N, S, [).
- **Icons used:**

  | Icon | Action |
  |---|---|
  | plus | Tambah |
  | camera | Scan Struk |
  | chart | Laporan |
  | piggy | Tabung |
  | wallet | Ambil |
  | edit | Ubah |
  | calendar | Periode baru |
  | download | Ekspor CSV |
  | shield | Backup JSON |
  | trophy | Rekap |
  | archive | Arsip |
  | eye | Buka |
  | check | Tandai dibaca |
  | rotate | Putar |

- **Keep text** on form submits, cancels, confirmations, onboarding steps, empty-state first actions and destructive actions (PixelButton). An icon alone is too ambiguous there.
- **Tooltip colours:** always charcoal `#3F3F4A` with white text, never `bg-ink`. `.on-pastel` re-points `--ink`, so `bg-ink` would make the tooltip invisible on pastel keys in dark mode.

**Other components:**
- IconButton.
- PixelCard, with a sans card title and a primary-soft icon tile.
- Field, PixelInput, PixelSelect, PixelTextarea and MoneyInput: white, with a lavender focus ring.
- StatusBadge: semantic bg/fg pairs, always with text and an icon.
- CategoryChip: pastel pixel-corner icon tile; selected state shown with a primary-strong border.
- PixelProgressBar: stepped track plus a spring fill.
- PixelSpinner: square dots.
- PixelSkeleton.
- PixelEmptyState: pixel tile plus a twinkle.
- PixelModal: bottom sheet on mobile, dialog on desktop.
- StatTile: white card with a pastel icon tile.
- TransactionCard, BudgetWarningCard, Mascot, SavingsChest, CoinSprite.

## Mascot "Koin"
Koin is a lavender pixel heart with pink cheeks, little mint hands and feet, and a heart speech bubble (`src/assets/sprites/mascot.ts`, 16×18).

Expressions:

| Expression | Used for |
|---|---|
| idle | Loading, scanner waiting |
| happy | Healthy budget |
| excited | Onboarding, OCR running |
| concerned | Attention or warning |
| encouraging | Over budget; supportive, never scolding (`serious` is an alias) |
| celebrate | Milestones and ranks |
| sleeping | Night or empty states |

- **Bubble:** the heart bubble pops in for happy, excited and celebrate.
- **Motion:** Koin blinks every 3–5 s and gently bobs.
- **Rule:** mood is always paired with a text message, and Koin never shames the user.

## Motion
- Micro-interactions run 120–250 ms:
  - button press: drop collapses, 3px translate
  - hover lift on cards
  - chip select
  - 0.2 s page fade/rise
  - nav pill slides via `layoutId`
- Animations never block input; sheets and toasts are interactive while animating.
- `useMotionReduced()` combines the OS setting and the in-app setting. Under reduced motion, the CSS zeroes durations and components skip Framer animations.

## Layout
- **Android (<1024 px):**
  - white top bar with a hairline
  - white bottom nav with a lavender active pill and a raised lavender "+" FAB
  - safe-area insets; touch targets ≥44 px
- **Windows (≥1024 px):** a floating white sidebar panel (`rounded-3xl`, pixel-dot texture behind the logo). Max content width 1200 px.
  - **Collapsible:** use the panel toggle next to the logo, or press **[**. Expanded it is a 272 px column; collapsed it is a 92 px icon rail.
    - The grid column animates; reduced motion makes it instant.
    - The state is remembered per device (`vaney-ui` → `sidebarCollapsed`).
    - In the rail, labels are `sr-only`, and each item shows a tooltip to the right on hover and focus.
  - **Navigation:** grouped under "Menu" and "Lainnya". Each item has its own pastel icon tile, which fills on hover and while active. The active item gets a sliding lavender pill and, when expanded, an animated pixel chevron.
  - **Bottom of the panel:**
    - Expanded: a Koin "Catat yuk!" card with the "+" key and N / S / [ keycaps, plus a profile row.
    - Collapsed: the "+" key and the avatar.
- **Dashboard order:**
  1. Lavender hero: balance, health with Koin, budget progress, quick actions.
  2. Savings.
  3. Income/expense stats.
  4. Alerts and category chart.
  5. Recent transactions.

## Assets
- `scripts/generate-icons.mjs` draws Koin (happy) on a #F0E9FC tile for every PWA icon and the favicon.
- Theme colour is #FFFFFF (light) / #18181E (dark).

## Screenshots
Run `npm run screenshots` (Playwright, Local Mode, emulated Pixel 7 and 1366×768). It writes `docs/screenshots/{android,windows}-<screen>-{light,dark}.png`. These are emulated viewports, not real devices.

## Accessibility checklist
- Visible 2px focus outline in `--focus`.
- Labels on all inputs.
- `aria-live` toasts and `role=alert` errors.
- Status is never conveyed by colour alone.
- Keyboard shortcuts are disabled while typing.
- `lang="id"`.
