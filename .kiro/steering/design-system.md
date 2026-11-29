---
inclusion: always
---

# SVCE Exam ERP — Design System

This steering file applies to all pages and components. Follow these rules when writing any UI code.

## Palette & Tokens (defined in `src/index.css`)

| Token | Value | Usage |
|---|---|---|
| `--bg` | `#f3ebdd` | Page background (alias `--ivory`) |
| `--surface` | `#fff9f0` | Card / panel background |
| `--border` | `#d9cebf` | Borders, dividers |
| `--text` | `#292b2d` | Primary text — do NOT go lighter than `#4a4a4a` for body text |
| `--muted` | `#6b6560` | Secondary / caption text (WCAG AA: ≥4.5:1 on `--surface`) |
| `--accent` | `#e9856d` | Coral — primary action colour (alias `--coral`) |
| `--accent-hover` | `#d6705a` | Darker coral for hover states |
| `--charcoal` | `#2d2f31` | Bottom nav, dark toasts |

**Status badge tokens** (soft bg + dark text, both on `--surface`):
- Success (Paid / Ready / Eligible): bg `#d6ede2`, text `#276345`
- Warning (Pending / Medical Review): bg `#fdefd4`, text `#7a5100`
- Danger (Overdue / Not Eligible): bg `#fde0dc`, text `#8c1f13`
- Info (Generated): bg `#dde6f0`, text `#1e4d7a`
- Neutral (Pending Verification): bg `#e8e4de`, text `#4a4540`

## Typography

One font family: **Inter** (loaded via `fonts.css`).

| Role | Size | Weight | Class |
|---|---|---|---|
| Page title (`h1`) | 24px | 600 | `.ds-page-title` |
| Section title (`h2`) | 18px | 600 | `.ds-section-title` |
| Body / table text | 14px | 400 | default |
| Labels / captions | 12px | 400 | `.ds-label` |
| Stat card number | 28–32px | 700 | `.ds-stat-value` |

**Minimum font size: 12px. No exceptions.**

Numbers in stat cards: use `toLocaleString()`. No zero-padding (28 not 028).

## Spacing & Layout

- 8px grid. All margins/padding are multiples of 8.
- **Content container**: max-width 1280px, centered, horizontal padding 24px (desktop) / 16px (≤768px).
- **Bottom padding**: at least 120px on every page so floating nav never obscures content.
- **Radius**: cards/panels 16px · buttons/inputs 10px · badges full pill (`999px`) · modals 16px.
- **Shadow** (one level): `0 2px 12px rgba(41,43,45,0.10)`.

## Shared Components (in `src/components/ui/`)

Use these on EVERY page. Do not create one-off duplicates.

- `PageHeader` — coral accent bar + title + subtitle + date/academic-year slot.
- `StatCard` — label + big number + optional sub-text.
- `StatusBadge` — pill badge for Paid/Pending/Overdue/Ready/Generated/Eligible/Medical Review/Not Eligible.
- `Button` — variants: `primary`, `secondary`, `ghost`, `icon`. Sizes: `sm`, `md`.
- `DataTable` — sticky header, 48px rows, hover, optional checkboxes, horizontal scroll.
- `Toolbar` — search + filter pills + action buttons, 40px control height.
- `Pagination` — "Showing X–Y of Z" + compact pager.

## Component Rules

- Primary buttons: `--accent` background, white text, `--accent-hover` on hover, `border-radius: 10px`.
- Secondary buttons: white background, `--border` border, `--text` color.
- Ghost buttons: transparent, `--accent` text.
- Disabled state: `opacity: 0.4; cursor: not-allowed;` — always visually distinct.
- All interactive elements must have a `focus-visible` ring: `outline: 2px solid var(--accent); outline-offset: 2px`.
- Table rows: 48px height, hover bg `color-mix(in srgb, var(--accent) 7%, transparent)`.
- Table headers: sticky, 12px 600 weight, `--muted` color, `--surface` background.
- Currency values: right-aligned, `₹` prefix, comma-separated.
- Status badges: **always** use `StatusBadge` — never raw colored text.

## Page Structure

Every page must follow this exact structure inside the shell outlet:

```
<div class="page-wrapper">           ← max-width container + padding
  <PageHeader ... />                  ← consistent heading
  <div class="stats-row">             ← optional stat cards
    <StatCard ... />
  </div>
  <section class="content-panel">    ← main card, border-radius 16px
    <Toolbar ... />
    <DataTable ... />
    <Pagination ... />
  </section>
</div>
```

## Academic Year Format

Always `"2025–26"` (en-dash, 2-digit end year). Never `"2026–2027"` or `"2025-26"`.

## Navigation

Active nav item: `--accent` text + icon, `font-weight: 600`.
Hover on nav buttons: `background: rgba(255,255,255,0.08)`.
Focus ring on nav buttons: same 2px coral outline.
