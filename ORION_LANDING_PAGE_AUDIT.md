# ORION Landing Page Audit

**Date:** 2026-03-10  
**Scope:** Public landing page and its direct dependencies only. Admin screens audited only for shared theme/routing coupling.  
**Rule followed:** Inspect-only. No application source files were modified for this audit.

---

## 1. Existing application architecture

| Layer | Reality in this repo |
|---|---|
| App type | Single Vite SPA (`frontend/`) plus FastAPI backend (`backend/`) |
| Frontend stack | React **18.3.1**, Vite **6**, Tailwind **3.4**, PostCSS, `react-router-dom` **6.30** |
| Language | JavaScript JSX only. **No TypeScript** in `frontend/` |
| Animation | `framer-motion` **15** (used by `HowItWorks.jsx`); CSS IntersectionObserver reveals elsewhere |
| Icons | `lucide-react` on the landing page; custom SVG icons in `Icons.jsx` for chat/nav chrome |
| Public entry | `frontend/src/main.jsx` → `App.jsx` → `PublicSite` = `HostPage` + `ChatWidget` |
| Theme | `html.dark` class via `theme.js` + Tailwind `darkMode: 'class'` |
| Locale | In-memory `locale` state in `App.jsx` (`en` / `ur`); sets `documentElement.lang` and `dir` |
| Chat transport | WebSocket `CHAT_WS_URL` from `config.js` → `chatSocket.js` → live backend |
| Phone | **Not in-browser calling.** `tel:+9242111000777` / display `042 111 000 777` |

Key files:

- `frontend/package.json` — dependencies and scripts (`dev`, `build`, `preview` only)
- `frontend/vite.config.js` — port 5173, ngrok hosts allowed
- `frontend/tailwind.config.js` — brand color tokens mapped to CSS variables
- `frontend/src/App.jsx` — routes, portal context, theme/locale ownership
- `frontend/src/config.js` — business phone, API/WS URLs
- `frontend/src/i18n.js` — all public EN/UR copy (plus nested `admin` copy)
- `frontend/src/index.css` — large design surface (landing + admin + chat)

Architecture note from docs: `docs/architecture/current-state.md` still says the landing has a sea video (F006). In the **current** code, `HostPage` no longer mounts sea video; `.page-shell > .hero-sea` / `.scene-layer` are `display: none`. Liquid/starry CSS backgrounds replaced that path.

---

## 2. Current landing page component hierarchy

```
PublicSite (App.jsx)
├── HostPage.jsx                          # entire marketing page
│   ├── header.nav-pill
│   │   ├── brand logo (/logo.webp)
│   │   ├── SECTION_LINKS nav (#how #topics #trust #channels #support)
│   │   ├── LangSwitch (local)
│   │   ├── ThemeButton
│   │   ├── tel: icon
│   │   ├── Link /login (Admin)
│   │   └── mobile menu (Escape closes)
│   ├── hero (#top)                       # centered, not two-column
│   ├── HowItWorks.jsx (#how)             # 5 steps, framer-motion
│   ├── topics (#topics)                  # 6 topic cards → onOpenChat
│   ├── ModuleOrbit.jsx (#parts)          # canvas “galaxy” product map
│   ├── trust (#trust)                    # 6 TrustItem cards
│   ├── channels (#channels)              # web + phone cards
│   ├── support (#support)                # human support CTA
│   └── footer (#contact)
└── ChatWidget.jsx                        # sibling, not inside HostPage
    ├── closed: .logo-launch FAB
    └── open: full-screen / right drawer panel + live WS chat
```

Supporting modules the landing depends on:

| Path | Role |
|---|---|
| `frontend/src/components/ThemeButton.jsx` | Toggles light/dark (stores mode via parent) |
| `frontend/src/components/Icons.jsx` | Menu, close, phone, send, mic SVGs |
| `frontend/src/theme.js` | `readTheme` / `applyTheme` / `storeTheme` (`orion.theme`) |
| `frontend/src/session.js` | Chat session persistence in localStorage |
| `frontend/src/chatSocket.js` | WebSocket client |
| `frontend/src/chatText.jsx` | Markdown rendering for chat messages |
| `frontend/src/id.js` | UUID helper safe on HTTP |
| `frontend/public/logo.webp` | Brand mark used in nav, FAB, chat, footer plate |

Dead / unused for landing (do not wire back casually):

- `frontend/src/demoEngine.js` — **not imported anywhere**; old ISP-style local Q&A simulator
- `frontend/public/hero-sea.*` assets — present on disk; not mounted by current `HostPage`

---

## 3. Routes and navigation behaviour

| Route | Element | Notes |
|---|---|---|
| `/` | `PublicSite` | Landing + chat widget |
| `/login` | `StaffLogin` (lazy) | Staff JWT login |
| `/admin/*` | `RequireStaff` → `AdminShell` | Role-gated nested routes |
| `*` | redirect `/` | |

Landing navigation is **hash-section** navigation inside one page, not React Router routes:

- `#top`, `#how`, `#topics`, `#trust`, `#channels`, `#support`, `#parts` (orbit), `#contact` (footer)
- Admin: `<Link to="/login">` (not direct `/admin`)
- Mobile: hamburger toggles `#site-menu`; Escape closes; link click closes

Preserve: all `SECTION_LINKS` destinations, Admin → `/login`, tel links, `onOpenChat` CTAs.

---

## 4. Reusable components (landing-relevant)

| Component | Reuse recommendation |
|---|---|
| `ThemeButton` | Keep; already shared with chat + admin |
| `LangSwitch` (inline in HostPage) | Extract only if redesign needs it in multiple places |
| `HowItWorks` | Redesign visually; keep props `{ t, onOpenChat }` and step semantics |
| `ModuleOrbit` | High regression risk; treat as optional showcase, not core conversion path |
| `ChatWidget` | **Do not duplicate.** Open via existing `portal.setOpen(true)` |
| `Fact` / `TrustItem` | Local presentational helpers; fine to restyle or replace |
| Admin UI kit (`admin/ui.jsx`) | Do **not** import into landing; different domain |

---

## 5. Styles and theme tokens

### Token sources

1. **CSS variables** in `frontend/src/index.css` `:root` / `.dark`
   - Brand: `--c-navy`, `--c-deep`, `--c-slate`, `--c-brass`, `--c-alabaster`, …
   - Liquid glass: `--lg-fill`, `--lg-border`, `--lg-blur`, …
2. **Tailwind theme** in `tailwind.config.js` maps those RGB channels to utilities (`text-navy`, `bg-brass`, …)
3. **Hard-coded hex** scattered through `index.css` for landing/admin dark overrides

### Theme behaviour

- Modes: `light` | `dark` | `system` (stored as `orion.theme`)
- UI toggle currently flips between resolved light/dark (does not expose “system” as a third button)
- Landing light: cool liquid-mist blues
- Landing dark: near-black starfield via `.dark .page-shell::before/::after`
- Fonts (Google): Inter, Poppins, Noto Naskh Arabic (`index.html`)

### Brand conflict to document

Workspace SRS/UI kit emphasises teal (`#04C6BD`) for CTAs. The **shipping landing** and recent polish use **navy + brass/gold**. Redesign direction in the request (muted brass, deep navy) aligns with the **current landing**, not a silent return to teal. Call this out before implementation so SRS UI-1 / kit conflicts are explicit.

---

## 6. Integrations and functional dependencies

### Must keep working

| Action | Implementation | Dependency |
|---|---|---|
| Open Web Chat | `onOpenChat` → `portal.setOpen(true)` | `ChatWidget` + WS |
| Call ORION | `<a href="tel:…">` | Device dialler; demo number in `config.js` |
| Admin | `Link` → `/login` | Staff auth; no change |
| Language | `onLocale('en'\|'ur')` | `i18n.js` + `dir`/`lang` |
| Theme | `onTheme` + `theme.js` | `html.dark` |
| Floating assistant | `.logo-launch` in `ChatWidget` when `!open` | Same chat system |
| Topic cards | `onClick={onOpenChat}` | Opens real chat (no topic prefill today) |
| Orbit CTAs | chat / tel / hash links | Same as above |
| Presentation mode | `?presentation=1` | Banner + extra labels in chat only |

### Backend coupling from landing

Landing itself does **not** call REST. Chat widget does:

- WebSocket chat (`/ws/chat`)
- Session resume, escalation, callback consent flows inside the widget

Do not mock those for hero CTAs.

### Phone reality (critical honesty)

- Live voice AI / LiveKit SIP: **not built** for public landing (see `docs/architecture/current-state.md` Modules 2–4 at 0%).
- Copy already states phone demo number + callbacks; redesign must not imply full voice AI is live.

---

## 7. Current responsive behaviour

Observed structure:

- Nav links: `hidden lg:flex`; hamburger below `lg`
- Admin link: `max-sm:!hidden` in header (still in mobile drawer)
- Hero: single column, `max-w-4xl`, centered
- Topics: 1 → 2 → 3 columns
- How-it-works: 1 → 3 → 5 columns (`md` / `xl`)
- Channels: 1 → 2 columns
- Orbit/galaxy: custom CSS + canvas; historically sensitive on small viewports
- Chat: full viewport on small screens; fixed 480px drawer on `md+`
- FAB: `fixed bottom-5 right-5` (no RTL-aware `inset-inline-end` today)

Known issue: F006 phone/Firefox sea video testing still open in `docs/known-issues.md`, even though sea may no longer be active.

---

## 8. UI/UX weaknesses (evidence-based)

1. **Hero is text-only and centered** — does not show product behaviour above the fold; conversion relies on imagining the chat.
2. **Value hierarchy is long** — How (5 cards) → Topics (6) → Orbit (heavy canvas) → Trust (6) → Channels → Support. Cognitive load before final CTA.
3. **Orbit is visually dominant** but secondary to conversion; expensive (rAF canvas) and hard to keep contrast-correct in both themes.
4. **Duplicate CTAs** without a single narrative arc; many equal-weight sections.
5. **Topic cards open chat with no topic context** — UX promise (“ask about Accounts”) is not wired as a prefills/query.
6. **FAB / footer logo plates** vs nav wordmark — inconsistent brand treatment.
7. **Light vs dark polish uneven** — recent dark work improved contrast, but many hard-coded colors remain fragile.
8. **Architecture docs drift** — sea video documented as present; code path removed/hidden.
9. **No frontend automated tests** — redesign regressions will be manual unless tests are added carefully.
10. **`demoEngine.js` leftover** — risk of someone reconnecting mock answers during a “demo chat” redesign.

---

## 9. Technical limitations

| Limitation | Impact on redesign |
|---|---|
| No TypeScript | Keep JSX; do not force a TS migration as part of landing work |
| No Vitest/Selenium in frontend | Add **Selenium** for E2E only if approved (see `ORION_SELENIUM_RECOMMENDATION.md`) |
| Giant `index.css` | Prefer scoped landing classes / tokens; avoid rewriting admin CSS |
| Canvas orbit | Optional; high cost to restyle; isolate changes |
| Chat is full product surface | Hero “preview” must be visual demo, not a second live client |
| Sources hidden from customers (F004 product decision) | Demo UI must not show customer-facing source chips as if live chat shows them, unless labelled demonstration |
| Locale not persisted | Optional improvement; out of scope unless requested |
| React Router 6 audit warnings | Do not upgrade router as a side effect of landing redesign |

---

## 10. Potential regression risks

| Risk | Why |
|---|---|
| Breaking `onOpenChat` / portal open state | Easy if CTAs are restyled as dead links |
| Breaking EN/UR + RTL | Layout that assumes `left`/`right` instead of logical properties |
| Breaking theme persistence | Replacing ThemeButton or bypassing `theme.js` |
| Double chat systems | Building a second WebSocket chat for the hero |
| Implying live voice AI | Stronger phone visuals without accurate copy |
| Orbit performance | Extra motion + canvas = jank on mid phones |
| Admin theme bleed | Shared `index.css` / `:root` token changes affect `/admin` |
| Footer `#trust` used for Privacy | Privacy is an anchor to trust section, not a separate page |
| `?presentation=1` | Must keep working for demos |
| Claiming metrics | SRS/workspace rules forbid invented WER/latency/CSAT |

---

## 11. Recommended redesign architecture

**Principle:** Restyle and recompose `HostPage` section tree; keep `ChatWidget`, routing, theme, i18n, and tel/chat actions intact.

Suggested composition after approval:

```
HostPage
├── LandingNav (extract from current header; same links/actions)
├── Hero (two-column: copy + DemoChatPreview)
├── TrustStrip (compact facts — reuse fact copy keys)
├── HowItWorks (reduce visual noise; preferably 3 highlighted steps or keep 5 with clearer hierarchy)
├── Capabilities (merge Topics + Channels into one card grid OR keep both with clearer roles)
├── DemoConversation (static labelled sample thread — no API)
├── TrustSection (existing trust content)
├── SupportSection + FinalCTA
├── Footer
└── (optional, below fold) ModuleOrbit — keep behind a lighter “Explore the system” band
ChatWidget (unchanged sibling)
```

**New files expected (names provisional):** only presentational landing pieces under `frontend/src/components/landing/` to avoid polluting admin. No new chat transport.

**Do not rebuild:** `App.jsx` route tree, `chatSocket.js`, staff auth, admin shell (except shared tokens if carefully versioned).

---

## 12. Accessibility and states (current)

| Area | Current behaviour |
|---|---|
| Focus | Global `:focus-visible`; brass on many shells |
| Motion | `prefers-reduced-motion` in HostPage reveals, HowItWorks, ModuleOrbit, CSS |
| Chat states | ready / reconnecting / offline banners; pending dots; escalation; rating; callback form |
| Landing empty/error | Mostly static; no data fetch on landing |
| Disclosure | Hero + chat header note that user talks to AI |
| Keyboard | Esc closes mobile menu and chat |

Gaps: FAB lacks rich tooltip beyond `aria-label`; some decorative orbit HUD is `aria-hidden` (good) but planet hit targets are small on mobile.

---

## 13. Testing infrastructure (landing)

| Kind | Exists? |
|---|---|
| Frontend unit/component tests | **No** |
| Frontend E2E (Selenium) | **Yes** — `backend/tests/e2e` smoke suite |
| Backend pytest | Yes (`backend/`) — unrelated to landing UI |
| Manual commands | `cd frontend && npm run build`; `npm run dev` |

Any E2E addition is a **new** dependency decision and needs explicit approval in the implementation plan.

---

## 14. Preserve checklist (acceptance baseline)

- [ ] Open Web Chat opens existing `ChatWidget` and live WS path
- [ ] Call ORION uses existing `business.phoneTel`
- [ ] Admin still goes to `/login`
- [ ] EN ↔ UR switches copy and RTL
- [ ] Light ↔ dark persists via `orion.theme`
- [ ] Floating `.logo-launch` still opens the same chat
- [ ] Section anchors `#how` `#topics` `#trust` `#channels` `#support` still resolve
- [ ] Sample-business honesty + AI disclosure remain visible
- [ ] No second chat backend; no mock answers behind real CTAs
- [ ] No invented performance or accuracy metrics
