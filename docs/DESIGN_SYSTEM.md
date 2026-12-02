# Design System — "Cozy Pixel Ledger"

A warm, readable pixel-art style. The pixel look goes in borders, icons, sprites and headings. Body text and numbers stay in a clean sans font for legibility.

## Color
| Token | Light | Dark | Use |
|---|---|---|---|
| `forest` | #182820 | — | Brand dark, hero card, borders (light) |
| `moss` | #395443 | — | Primary action, shadows |
| `leaf` | #A8CB83 | — | Healthy status, borders (dark) |
| `coin` | #F4D17A | — | Accent, gold CTA, attention status |
| `cream` | #F6EFDA | — | Background (light) |
| `alert` | #D97070 | — | Over-budget fills |
| `--danger` (text) | rgb(180 72 72) | rgb(230 138 138) | Error text, tuned for AA contrast |

Semantic tokens (`--bg`, `--surface`, `--surface-2`, `--ink`, `--ink-muted`, `--border`, `--shadow`, `--focus`…) live in `src/styles/tokens.css`. Dark mode swaps them under `[data-theme="dark"]`. Theme can be system, light or dark.

## Typography
- **Pixelify Sans** (`font-pixel`) for headings, labels, badges and the logo.
- **Inter** (`font-sans`) for body text and **all monetary amounts**. Pixel digits made 5 and S ambiguous, and money must be unambiguous.
- Amounts use `tabular-nums` (`.tabular`).

## Shape and depth
- `.pixel-box`: stepped corner notches (box-shadow) plus a hard 4px offset shadow. Variants are `-flat` and `-thin`.
- Buttons press down 3px on `:active`, like a physical key.
- There are no blurred shadows and no rounded corners.

## Components (`src/components/pixel`, `src/components/finance`)
PixelButton / PixelLinkButton / IconButton · PixelCard (tones: default, forest, gold) · Field, PixelInput, PixelTextarea, PixelSelect, **MoneyInput** (id-ID grouping, numeric keypad) · PixelBadge / StatusBadge · CategoryChip (radio) · PixelProgressBar (segmented, `role=progressbar`) · PixelSpinner, PixelSkeleton · PixelEmptyState, ErrorState · PixelTooltip · PixelModal (bottom sheet on mobile, dialog on desktop) / PixelDialog · PixelAvatar · CoinSprite, CoinCounter · SavingsChest · Mascot · FinancialHealthIndicator · TransactionCard · BudgetWarningCard · StatTile.

## Mascot "Koin"
A 16×18 original sprite with four moods:
- **happy:** healthy budget
- **concerned:** attention or warning
- **serious:** over budget
- **celebrate:** milestones and ranks

Mood is always paired with a text message.

## Status language (never color-only)
| Status | Label | Fill |
|---|---|---|
| none | Belum ada budget | neutral |
| healthy | Sehat | leaf |
| attention | Perhatian | coin |
| warning | Waspada | orange |
| limit | Batas Tercapai | orange |
| over | Melebihi Budget | alert, plus a pulse (static under reduced motion) |

## Motion
- Framer Motion handles page fades, coin bursts on save, a screen shake when crossing the budget, the chest opening at milestones, and confetti on ranks.
- `useMotionReduced()` combines the OS setting with the in-app override. Under reduced motion, animations become instant.

## Layout
- **Android (<1024px):** top bar, content, and a bottom nav with a floating "+" button. Safe-area insets. Touch targets ≥44px.
- **Windows (≥1024px):** a 240px sidebar with the "Tambah" button and an N/S shortcut hint. Max content width 1200px. Supports Window Controls Overlay.

## Accessibility checklist
Visible focus ring (`--focus`, 3px) · labels on all inputs · `aria-live` toasts · `role=alert` on form errors · keyboard shortcuts (N = new transaction, S = scan) disabled while typing · `lang="id"`.
