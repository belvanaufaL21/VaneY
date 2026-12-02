# Design System — "Cotton Candy Pixel"

Soft, rounded and playful. Pastel glass surfaces, pill buttons and springy motion carry the look. Pixel art is used as an accent only: the mascot Koin, the icons, the chest and coin sprites, and the Pixelify headings. Body text and numbers stay in a clean sans font for legibility. (Redesigned 2026-12-02. This replaces the earlier boxy "Cozy Pixel Ledger" frames.)

## Color
Palette "Cotton Candy":

| Name (Tailwind) | Hex | Use |
|---|---|---|
| `cream` | #FFF7FC | Background (light) |
| `blush` / `surface` token | #F2DEF0 | Soft sections, tracks, inputs on hover |
| `lavender` (legacy alias `coin`) | #D3BCEB | Primary: gradients, active nav pill, selected chips |
| `sky` (legacy alias `leaf`) | #BBDFF2 | Accent: gradient partner, healthy status |
| `rose` (legacy alias `alert`) | #F3BCC6 | Alert fills, danger toasts |
| `plum` (legacy alias `forest`) | #594760 | Text, ink button, tooltips |
| `moss` | #8C74A3 | Deep lavender: selected rings, checkbox accent, chart "ideal" line |
| `peach` | #F8D3B8 | Warning (Waspada) fill |
| `berry` | #EE9DB2 | Progress fill at the limit or over budget (never behind text) |

Semantic tokens live in `src/styles/tokens.css`: `--bg`, `--surface`, `--surface-2`, `--raised`, `--ink`, `--ink-muted`, `--border`, `--shadow`, `--action`, `--action-2`, `--accent`, `--alert`, `--success`, `--warning`, `--danger`, `--focus`. Dark mode (deep plum `#241B2A`) swaps them under `[data-theme="dark"]`. The theme can be system, light or dark.

Contrast rules:
- Pastels are fills only. Text on them is always plum. The `.on-pastel` class re-points `--ink`/`--ink-muted` to plum so this holds in dark mode too.
- Plum is 8.0:1 on the background, 4.9:1 on lavender, 6.0:1 on sky, and 5.1:1 on rose.
- Status text colours (`--success`, `--warning`, `--danger`) are at least 4.5:1 on bg and surface in both themes.

## Typography
- **Pixelify Sans** (`font-pixel`) for headings, card titles, the greeting and the logo. The logo uses the `candy-text` gradient.
- **Inter** (`font-sans`) for body text and **all monetary amounts**. Pixel digits made 5 and S ambiguous, and money must be unambiguous.
- Amounts use `tabular-nums` (`.tabular`).

## Shape and depth
- `.pixel-box`: a 1.5rem-radius frosted card, `raised` at 78% with a 14px backdrop blur, a 1px lavender hairline and a soft plum shadow. The class name was kept so every screen picked up the new look. `-flat` and `-thin` are lighter variants (rings only).
- `.soft-section` (`PixelCard tone="plain"`): no frame at all, just a gentle gradient tint. Use it to group content without adding another box.
- `.candy-gradient` (lavender → pink → sky) and `.candy-gradient-warm` (rose → blush → lavender) for hero cards, primary buttons, the FAB and active pills.
- Shadows: `shadow-soft`, `shadow-lift`, and `shadow-glow` (lavender halo).
- Everything interactive is a pill (`rounded-full`). Cards are 1.5–2rem; inputs, icon bubbles and list rows are `rounded-2xl`.
- The ambient background is three blurred pastel blobs drifting slowly behind the app (dimmed in dark mode).

## Components (`src/components/pixel`, `src/components/finance`)
PixelButton / PixelLinkButton (variants: `primary` gradient, `gold` warm gradient, `ink` plum, `glass` for use on gradients, `ghost`, `surface`, `danger`) · IconButton · PixelCard (tones: `surface` glass, `plain` frameless, `forest` hero gradient, `gold`, `leaf`) · **Stagger / StaggerItem** (staggered entrance) · Field, PixelInput, PixelTextarea, PixelSelect, **MoneyInput** (id-ID grouping, numeric keypad) · PixelBadge / StatusBadge (pills) · CategoryChip (radio, round icon bubble) · PixelProgressBar (smooth spring fill with a gloss highlight, `role=progressbar`) · PixelSpinner (round dots) · PixelSkeleton (shimmer) · PixelEmptyState (floating gradient bubble), ErrorState · PixelTooltip · PixelModal (spring bottom sheet on mobile, dialog on desktop, blurred backdrop) / PixelDialog · PixelAvatar (gradient circle) · CoinSprite, CoinCounter · SavingsChest · Mascot · FinancialHealthIndicator · TransactionCard · BudgetWarningCard · StatTile (frameless, pastel icon bubble).

## Mascot "Koin"
A 16×18 original sprite with four moods:
- **happy:** healthy budget
- **concerned:** attention or warning
- **serious:** over budget
- **celebrate:** milestones and ranks

Mood is always paired with a text message.

## Status language (never color-only)
Every badge has a text label and an icon.

| Status | Label | Badge |
|---|---|---|
| none | Belum ada budget | surface-2 |
| healthy | Sehat | sky |
| attention | Perhatian | lavender |
| warning | Waspada | peach |
| limit | Batas Tercapai | rose with a danger ring |
| over | Melebihi Budget | solid danger with white text, plus a pulse (static under reduced motion) |

## Motion and interaction
- **Pages** enter with a spring (fade + rise + slight scale). Dashboard sections **stagger** in one after another.
- **Navigation:** the active item has a gradient pill that slides between items (`layoutId`), on both the sidebar and the mobile dock. The active dock icon hops.
- **Buttons** lift on hover and squish on press (spring easing). Icons tilt on hover. Gradient buttons have a sheen sweep. The FAB rotates on tap.
- **Feedback:**
  - Chips pop when selected.
  - Field errors shake once.
  - Toasts spring in and slide out.
  - The notification bell wiggles while there is unread mail.
  - The balance counts up.
  - Progress fills grow with a spring.
  - Skeletons shimmer.
- **Celebrations:** round and pill-shaped candy confetti that sways while it falls, coin bursts, the chest opening, and a screen shake when the budget is crossed.
- `useMotionReduced()` combines the OS setting with the in-app override. Under reduced motion, every animation becomes instant: the CSS rule zeroes durations, and the components skip their Framer animations.

## Layout
- **Android (<1024px):**
  - A translucent sticky top bar with no border.
  - Content opens with a time-of-day greeting (`jakartaGreeting`, Asia/Jakarta).
  - A floating glass dock at the bottom with a raised gradient "+" FAB.
  - Safe-area insets. Touch targets ≥44px.
- **Windows (≥1024px):**
  - A floating glass sidebar (264px column) with the "Tambah Transaksi" gradient button. N/S shortcuts.
  - Max content width 1200px. Supports Window Controls Overlay.
- **Fewer boxes:**
  - Stats are frameless tiles.
  - "Peringatan" and "Transaksi Terbaru" are frameless soft sections.
  - Lists use hairline dividers or none, never thick rules.

## Accessibility checklist
- Visible focus: a 3px `--focus` ring, rounded. Inputs show a focus ring plus a glow.
- Labels on all inputs.
- `aria-live` toasts; `role=alert` on form errors.
- Keyboard shortcuts (N = new transaction, S = scan) are disabled while typing.
- `lang="id"`.
- Status is never conveyed by colour alone.
