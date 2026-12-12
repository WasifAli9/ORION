# ORION UI Kit — as shipped

**Audited:** 2026-12-12  
**Scope:** Live landing (`.page-shell`) and admin portal (`.admin-root`) in `frontend/`  
**Tokens:** [`design-tokens.json`](./design-tokens.json)  
**Preview:** [`design-preview.html`](./design-preview.html)

## Verdict

ORION does **not** ship one Inspect360 teal kit end-to-end. It ships **two surfaces** plus a third FilterBar island:

| Surface | What you actually see | Primary action colour |
|---|---|---|
| Landing | Navy + brass + alabaster glass | Navy `#101B2B` |
| Admin | Cool mist glass + brass buttons | Brass `#B49A66` |
| FilterBar | Inspect360-style popover | Teal `#04C6BD` focus |

Status colours (`#2E8B75`, `#F2B84B`, `#D94F4F`, `#3378B3`) are shared and consistent. Typography (Poppins / Inter / Urdu) is shared.

```mermaid
flowchart TB
  subgraph landing [Landing .page-shell]
    LN[Navy CTA]
    LB[Brass accent]
    LG[Glass cards]
  end
  subgraph admin [Admin .admin-root]
    AB[Brass primary button]
    AG[Glass cards / inputs]
    AF[FilterBar teal focus]
  end
  S[Shared status + Poppins/Inter] --> landing
  S --> admin
```

## Audit scores (0–10)

| Dimension | Score | Evidence |
|---|---:|---|
| Colour consistency | **4** | Top hexes are `#17263D`, `#F8F7F2`, `#6E5428`, `#C8AD72` — brass-heavy. Teal and SRS navy appear but do not own admin CTAs. |
| Typography hierarchy | **7** | Tailwind `font-display` / `font-sans` / `font-urdu` used; admin titles Poppins-ish. |
| Spacing rhythm | **5** | Mix of 4/8/12 and one-offs; landing cards use 18px radius while admin buttons use 11px. |
| Component consistency | **5** | Shared `IconButton` / `StatusPill` / `FilterBar`, but landing CTAs ≠ admin CTAs ≠ FilterBar. |
| Responsive behaviour | **7** | Landing sections and admin grids wrap; chat/widget constraints exist. |
| Dark mode | **7** | `.dark .page-shell` and `.dark .admin-root` both remapped; some screens need contrast patches. |
| Animation | **6** | Reveal IO on landing; FilterBar enter; reduced-motion respected in places. |
| Accessibility | **6** | Focus rings exist but **three colours** (navy/brass/teal). FilterBar a11y improved (`aria-modal`, focus trap). |
| Information density | **6** | Admin dashboards dense but structured; landing clearer after recent cuts. |
| Polish | **6** | Hover/glass/empty states present; visual language still split. |
| **Average** | **5.9** | Dual system is intentional drift + incomplete Inspect360 adoption. |

### Highest-impact drift

1. **Admin primary button is brass**, not teal gradient (`index.css` `.admin-btn` → `#B49A66`).
2. **Landing primary button is navy**, not teal (`--land-btn-primary-bg: #101B2B`).
3. **FilterBar alone** uses Inspect360 teal focus / white popover (`FilterBar.jsx` + `.filter-*` CSS).
4. **Focus rings disagree:** admin `#B49A66`, FilterBar teal, landing navy/brass by region.
5. **Radii disagree:** landing card 18px vs Tailwind `card` 12px vs FilterBar 8–12px.

## Landing tokens (shipped)

From `.page-shell` and `--land-*` in `index.css` / `tailwind.config.js`:

| Role | Token / value |
|---|---|
| Structure | `--land-navy` `#101B2B`, `--land-midnight` `#080E18` |
| Accent | `--land-brass` `#C8AD72` |
| Soft text surface | `--land-alabaster` `#F4F0E7` |
| Body text | `--land-text` `#17263D` (light) |
| Muted | `--land-muted` `#647184` |
| Card radius | `--land-radius-card` **18px** |
| Control radius | `--land-radius-control` **12px** |
| Motion | `--land-ease` `cubic-bezier(0.22, 1, 0.36, 1)`, `--land-duration` `220ms` |
| Cards | Glass via `--lg-*` + `--land-card-*` |

**Components:** `LandingNav`, `Hero`, `HowItWorks`, `CapabilitiesGrid`, `DemoConversation`, `ModuleOrbit`, `TrustSection`, `SupportCta`, `SiteFooter`, `ChatWidget`.

## Admin tokens (shipped)

From `.admin-root` and admin component CSS:

| Role | Value |
|---|---|
| Page ink | `#17263D` / dark `#F8F7F2` |
| Primary button | `#B49A66` on `#17263D` text, radius **11px** |
| Ghost button | glass `--lg-fill-soft` + `--lg-border-soft` |
| Danger | `#B93A3A` |
| Focus ring | `#B49A66` |
| Inputs | glass fill, soft border, radius **11px** |
| Page background | cool blue mist gradients (light); near-black navy (dark) |
| Status pills | `.badge-success|warning|critical|info` |

**Shared pieces:** `AdminShell`, `PageHeader`, `EmptyState`, `IconButton`, `StatusPill`, `Drawer`, `ConfirmDialog`, `FilterBar`, charts.

### FilterBar island (Inspect360 pattern)

Search left · **Add Filter** funnel · **Filters & Sort** popover · teal focus `#04C6BD` · panel radius 12px · control height 40px.  
Implementation: `frontend/src/admin/FilterBar.jsx`.

## Shared type

| Role | Stack |
|---|---|
| Body | Inter, Noto Naskh Arabic, system-ui |
| Display / headings | Poppins, Inter, Urdu fallbacks |
| Urdu | Noto Nastaliq Urdu / Noto Naskh Arabic (`--font-urdu`) |

## Aspirational Inspect360 (SRS kit — not dominant)

| Token | Hex |
|---|---|
| Navy | `#013765` |
| Deep navy | `#021F36` |
| Teal | `#04C6BD` |
| CTA gradient | `#2DE0C5` → `#04C6BD` → `#00A89A` |
| Mist | `#F2F7F8` |
| Radii | 8 / 11 / 12 |

Partially present in FilterBar and scattered CSS. **Do not pretend the whole app already uses this.**

## How to use this kit

1. Open `design-preview.html` — switch **Landing** / **Admin** / **FilterBar**.
2. Match the **surface you are editing**. Do not mix navy landing CTAs into admin without a decision.
3. Prefer existing shared components over new one-offs.
4. If you intentionally move admin toward Inspect360 teal, treat it as a product decision (and update tokens + screens together).

## Recommended next alignments (optional)

1. Pick one primary CTA system for admin (keep brass **or** adopt teal gradient).
2. Unify focus ring colour per surface.
3. Collapse radius scale to documented values only.
4. Wire CSS variables for admin primary instead of raw `#B49A66` literals.
