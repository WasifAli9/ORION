# ORION Landing Page Implementation Plan

**Status:** Plan only — **no source changes until you explicitly approve.**  
**Inputs:** `ORION_LANDING_PAGE_AUDIT.md`, `ORION_LANDING_PAGE_DESIGN_PROPOSAL.md`

---

## 1. Exact files expected to change

### Primary (landing redesign)

| File | Change type |
|---|---|
| `frontend/src/components/HostPage.jsx` | Recompose section structure; wire new presentational children |
| `frontend/src/components/HowItWorks.jsx` | Visual/hierarchy restyle; keep actions and i18n keys |
| `frontend/src/i18n.js` | Add/adjust EN+UR strings for hero, demo labels, strip, CTAs |
| `frontend/src/index.css` | Landing tokens + section styles; avoid admin regressions |
| `frontend/tailwind.config.js` | Optional semantic color aliases only if needed |

### Likely touch (polish, not behaviour rewrite)

| File | Change type |
|---|---|
| `frontend/src/components/ChatWidget.jsx` | FAB visual polish only (classes); **no** socket/API changes |
| `frontend/src/components/ThemeButton.jsx` | Only if nav needs size/variant props |
| `frontend/src/components/Icons.jsx` | Only if nav needs an icon already missing |
| `frontend/src/components/ModuleOrbit.jsx` | Prefer **no change** in pass 1; optional later for spacing/CSS hooks |

### Do not change (unless a blocking bug appears)

- `frontend/src/App.jsx` route tree / portal contract (props stay stable)
- `frontend/src/chatSocket.js`, `session.js`, `config.js` phone numbers/URLs
- `frontend/src/admin/**` screens and auth
- Backend Python, Docker, env files
- `frontend/src/demoEngine.js` (leave unused; do not reconnect)

---

## 2. New components required

Propose under `frontend/src/components/landing/` to keep HostPage readable:

| Component | Responsibility |
|---|---|
| `LandingNav.jsx` | Sticky nav, mobile menu, existing actions |
| `Hero.jsx` | Two-column hero copy + CTAs + disclosure |
| `HeroChatPreview.jsx` | Static preview chrome (no API) |
| `TrustStrip.jsx` | Compact four-claim strip |
| `CapabilitiesGrid.jsx` | Topics (+ channel highlights) cards |
| `DemoConversation.jsx` | Labelled sample thread |
| `SupportCta.jsx` | Support + final CTA band |
| `SiteFooter.jsx` | Footer links and sample note |

Optional later:

- `LandingSection.jsx` — shared eyebrow/title/lead wrapper

**Reuse as-is:** `ThemeButton`, `HowItWorks` (edited), `ModuleOrbit`, `ChatWidget`, `business` from `config.js`, `copy` from `i18n.js`.

---

## 3. Existing components to reuse

| Asset | Reuse how |
|---|---|
| `onOpenChat` | All primary chat CTAs |
| `tel:${business.phoneTel}` | All call CTAs |
| `SECTION_LINKS` | Nav + footer |
| `TOPICS` | Capabilities grid |
| Trust copy keys | Trust section |
| `HowItWorks` step keys | Keep product-accurate steps |
| `.reveal` / motion-ready | Section entrance |
| `framer-motion` | HowItWorks / light hero motion only |
| Logo `/logo.webp` | Nav, FAB, footer |

---

## 4. Dependencies

| Dependency | Decision |
|---|---|
| `framer-motion` | Already present — reuse |
| `lucide-react` | Already present — reuse |
| New animation library | **Not allowed** without separate justification |
| Cypress / Playwright / Vitest | **Not installed today.** Add only if you approve a testing workstream; otherwise manual + `npm run build` |
| TypeScript migration | **Out of scope** |

---

## 5. Implementation sequence (after approval)

Work in small, reviewable slices. Run `npm run build` after each slice that touches JSX/CSS.

### Slice A — Tokens and foundation

1. Add landing semantic CSS variables under `.page-shell` / `.dark .page-shell`.
2. Normalize shared button/card classes used by landing only.
3. Confirm admin pages still look intact (spot-check `/login`, `/admin`).

### Slice B — Navigation

1. Extract `LandingNav` with identical behaviour (hashes, tel, theme, locale, `/login`, Escape).
2. Visual polish (glass, spacing, mobile drawer).
3. Manual test EN/UR + dark/light.

### Slice C — Hero + trust strip

1. Two-column hero; wire real CTAs.
2. Static `HeroChatPreview` with demonstration labelling.
3. Trust strip from existing fact claims.
4. Preserve AI disclosure + `#trust` privacy link.

### Slice D — How it works

1. Restyle `HowItWorks`; decide 3-step highlight vs keep 5-card grid (recommend: keep 5 content, improve hierarchy).
2. Keep `onOpenChat` and `#parts` / `#support` links.

### Slice E — Capabilities

1. Restyle topics; optionally visually group channels beside them without removing `#channels` id (nav must still work).
2. Topic click → still `onOpenChat` only (no fake routing).

### Slice F — Demo conversation + trust/support/footer

1. Add static demo section with clear sample labelling.
2. Restyle trust, support, final CTA, footer.
3. Keep `sampleNote` honesty.

### Slice G — FAB polish + orbit placement

1. Soften/sphere `.logo-launch` styling; RTL-aware inset.
2. Keep `ModuleOrbit` below capabilities or after demo; no canvas rewrite in pass 1.

### Slice H — Responsive / a11y / reduced motion pass

1. Check listed viewports manually.
2. Keyboard nav, focus rings, heading order.
3. `prefers-reduced-motion` verification.

### Slice I — Validation report

1. Produce `ORION_LANDING_PAGE_FINAL_REPORT.md` with real command output.
2. List known issues; do not claim unrun tests.

---

## 6. Testing plan

### Automated (available now)

```bash
cd frontend && npm run build
```

Optional style check: none dedicated for frontend beyond build.

Backend pytest is **not** a landing UI gate; run only if shared config was touched (should not be).

### Manual functional checklist

- [ ] `/` loads without console errors that block use
- [ ] Nav: How, Topics, Trust, Channels, Support scroll correctly
- [ ] Open Web Chat opens live widget; send still hits WS when backend up
- [ ] Call ORION triggers `tel:` with `+9242111000777`
- [ ] Admin → `/login`
- [ ] EN ↔ UR + RTL
- [ ] Theme toggle persists across reload
- [ ] FAB opens same chat; Esc closes
- [ ] `?presentation=1` still shows presentation banner in chat
- [ ] Demo/preview sections do not call APIs (Network tab)

### Responsive checklist

1920, 1440, 1366, 1024, 768, 390, 360 — no horizontal overflow; CTAs tappable; FAB clear of content.

### If E2E framework is approved later

Single framework only (Playwright preferred for Vite SPA). Cover: load, nav hash, open chat, language, theme. Not part of the default plan.

---

## 7. Rollback considerations

| Approach | Detail |
|---|---|
| Git | Work on a feature branch from `develop`; revert commits or restore `HostPage.jsx` / `index.css` / `i18n.js` |
| Feature flag | Not required if branch isolation is used |
| Partial rollback | Keep tokens if stable; revert section components individually |
| Avoid | Rewriting `ChatWidget` transport in the same branch as cosmetic FAB polish |

No commit/push/deploy in this engagement unless you explicitly ask (per project rules).

---

## 8. Explicit non-goals

- Rebuilding ORION or replacing the RAG/chat pipeline
- Implementing live phone AI / LiveKit on the landing page
- Showing customer-facing live sources contrary to F004
- Inventing metrics, certifications, or encryption claims
- Migrating frontend to TypeScript
- Restyling the entire admin app (already has its own dark path)
- Re-enabling `demoEngine` as a fake backend

---

## 9. Approval gate

**Stop here.**

Please review:

1. `ORION_LANDING_PAGE_AUDIT.md`
2. `ORION_LANDING_PAGE_DESIGN_PROPOSAL.md`
3. This plan

Reply with explicit approval (and any constraints), for example:

- Approve full plan as written  
- Approve with changes (e.g. “keep 5 how-steps”, “remove orbit from v1”, “no new `landing/` folder”, “add Playwright”)  
- Reject / revise direction  

**No application source code will be modified until that approval.**
