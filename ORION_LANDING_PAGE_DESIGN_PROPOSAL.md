# ORION Landing Page Design Proposal

**Status:** Proposal only — awaiting explicit approval before any source changes.  
**Basis:** Findings in `ORION_LANDING_PAGE_AUDIT.md` and the current `HostPage` / `ChatWidget` implementation.

---

## 1. New visual direction

Position ORION as a focused AI customer-care product: calm, credible, document-grounded — not a flashy “generic AI” landing.

**Emotional targets:** intelligence, trust, accuracy, reliability, restraint.

**Visual language:**

- Deep navy / midnight surfaces for primary frames
- Controlled ambient gradients (one soft brass bloom + one cool slate bloom max per band)
- Muted brass for accents, focus rings, and primary CTA energy
- Alabaster / soft white for primary text on dark; slate navy cards
- Subtle glass panels (existing `--lg-*` system, refined — not heavier blur)
- Professional radii (8–16px); avoid pill-everything
- Motion as entrance and feedback only; orbit remains optional spectacle

**Avoid:** neon glow stacks, metric theater, fake dashboards, second chat product, teal-gradient CTA drift unless product owners explicitly re-align to the UI kit.

---

## 2. Proposed section structure

Order optimised for “understand → trust → try”:

| # | Section | Purpose | Maps to today |
|---|---|---|---|
| 0 | Sticky nav | Wayfinding + locale/theme/tel/admin/chat | `nav-pill` header |
| 1 | Hero | Promise + primary CTAs + product preview | `#top` hero |
| 2 | Trust strip | Compact capability claims | Hero `Fact` chips |
| 3 | How it works | 3-step story (with optional expand to full 5) | `HowItWorks` `#how` |
| 4 | Capabilities | Topics + channels in one coherent grid | `#topics` + `#channels` |
| 5 | Interactive demo | Labelled sample conversation (static) | **New visual**; not live API |
| 6 | System map (optional) | Existing ModuleOrbit, demoted | `#parts` |
| 7 | Trust & reliability | Full trust cards | `#trust` |
| 8 | Support + final CTA | Human path + repeat CTAs | `#support` |
| 9 | Footer | Links, phone, admin, sample note | `#contact` |

Floating assistant stays a **sibling** of the page (`ChatWidget` FAB), not a nav item that forks logic.

---

## 3. Component hierarchy (proposed)

```
HostPage
├── LandingNav
│   ├── BrandLink (#top)
│   ├── SectionLinks (existing SECTION_LINKS)
│   ├── LangSwitch
│   ├── ThemeButton (reuse)
│   ├── TelIconButton (existing tel)
│   ├── AdminLink (/login)
│   └── MobileMenu
├── Hero
│   ├── HeroCopy (badge, H1, body, CTAs, disclosure)
│   └── HeroChatPreview (static demo UI)
├── TrustStrip
├── HowItWorks (reuse module; restyle)
├── CapabilitiesGrid (topics + channel entries)
├── DemoConversation (static; “Demonstration” badge)
├── ModuleOrbit (optional band; reuse as-is first)
├── TrustSection
├── SupportCta
└── SiteFooter
ChatWidget (unchanged open/close API)
```

**Extraction rule:** move markup out of the monolith `HostPage.jsx` only when it clarifies the redesign. Do not create parallel chat, theme, or i18n systems.

---

## 4. Design tokens

Align request palette with existing CSS variables (prefer extending tokens, not scattering hex).

| Role | Proposed hex | Existing mapping |
|---|---|---|
| Deep Navy | `#101B2B` | Close to `--c-deep` / page dark stops |
| Midnight | `#080E18` | Matches current dark page-shell base |
| Slate Navy | `#26364B` | Near `--c-slate` |
| Muted Brass | `#C8AD72` | Near `--c-brass` (`#B49A66` today) — nudge carefully |
| Alabaster | `#F4F0E7` | Near `--c-alabaster` / paper |
| Soft White | `#F8FAFC` | Primary text on dark |
| Muted Slate | `#A7B2C2` | Secondary text on dark |

**Token plan:**

1. Add semantic landing tokens on `:root` / `.dark`, e.g. `--land-bg`, `--land-surface`, `--land-text`, `--land-muted`, `--land-accent`, `--land-card`.
2. Keep Tailwind color keys (`navy`, `brass`, …) stable so admin/chat do not break.
3. Prefer semantic tokens in new landing CSS; deprecate one-off hex inside landing sections over time.
4. Preserve theme switching: light mode remains a first-class experience (mist liquid glass), not dark-only.

**Typography:** keep Poppins (display) + Inter (body) + Noto Naskh Arabic (Urdu). Do not introduce a fourth family.

---

## 5. Section design notes

### Navigation

- Glass sticky bar, subtle border, backdrop blur (already present — refine)
- Clear hover/focus; active section optional via IntersectionObserver (enhancement, not required for v1)
- Mobile drawer keeps Admin + all section links
- Preserve Admin → `/login`, tel, theme, EN/UR

### Hero

- Desktop: two columns (copy | preview)
- Mobile: stacked; preview below CTAs or simplified
- Suggested copy (starting point; keep product truths from `i18n.js`):
  - Headline direction: customer support that knows the business / answers from documents
  - Keep disclosure + Privacy link to `#trust`
  - Primary: Open Web Chat → real `onOpenChat`
  - Secondary: Call ORION → real `tel:`
- Preview: **static** chat chrome resembling `ChatWidget` (bubbles, preparing dots). Badge: “Interface preview” / “Demonstration”. No WebSocket.

### Trust strip

Four items max, only claims already in copy:

1. 24/7 AI assistance  
2. English and Urdu (RTL)  
3. Document-grounded answers  
4. Human when needed  

No percentages, no latency claims.

### How it works

Prefer a **3-step highlight** for scanning:

1. Business knowledge (PDF/Markdown uploads)  
2. Intelligent retrieval + number check  
3. Answer, abstain, or human  

Keep the existing five domain steps available (current content is accurate) either as the main grid on large screens or as an expanded detail row — do not delete the number-check or abstain story; they are product differentiators.

### Capabilities

Merge visual language of Topics + Channels:

- Web chat, Phone, Document knowledge, EN/UR, Escalation, Number checking / reliability  
- Topic cards may still open real chat; do not fake topic routing unless product adds prefill later (out of scope unless approved)

### Demo conversation

Static scripted thread with clear “Demonstration — sample wording” label.  
Do **not** show source chips as if live customer chat exposes them (F004: sources are admin-side). If a source line appears, it must be marked as illustrative only.

### Trust & support & footer

Retain honesty about sample Bank AL Habib documents, AI disclosure, PII masking, no training without consent, phone demo limitations.  
Final CTA repeats real chat + tel actions only.

---

## 6. Floating assistant

Keep `ChatWidget`’s `.logo-launch` as the single entry FAB.

Polish only:

- Spherical plate / border / soft brass rim (consistent with logo-plate language)
- Hover scale already exists; keep subtle
- Prefer logical positioning for RTL (`inset-inline-end`)
- Accessible name already via `aria-label={t.openChat}`; optional visible tooltip on hover/focus
- z-index stays above landing, below modal sheets inside chat

Do not add a second FAB in the nav.

---

## 7. Responsive strategy

| Breakpoint | Intent |
|---|---|
| ≥1280 | Full two-column hero; 3–4 capability columns; orbit full |
| 1024–1279 | Two-column hero compressed; nav still expanded at `lg` |
| 768–1023 | Stacked hero; 2-column cards; hamburger nav |
| ≤767 | Single column; compact trust strip wrap; simplified preview; orbit chips-first if kept |
| ≤360 | Guard horizontal overflow; reduce display sizes; FAB clearance from footer |

RTL: use logical properties (`ps`/`pe`, `ms`/`me`, `inset-inline-*`). Verify Urdu headline line breaks (existing `titleBreak` logic).

---

## 8. Animation strategy

**Library:** reuse `framer-motion` already in the project for HowItWorks-level motion. Do not add GSAP/Lottie/etc.

| Motion | Technique |
|---|---|
| Hero entrance | CSS or framer opacity/translate once |
| Section reveal | Existing `.reveal` + IntersectionObserver |
| Demo typing | CSS dots; respect reduced motion (show final state) |
| Card hover | transform/opacity only |
| FAB | existing scale |
| Orbit | leave current behaviour; no extra continuous glow |

Hard rule: `prefers-reduced-motion: reduce` disables continuous motion (already patterned in codebase).

---

## 9. Existing functionality mapping

| User-facing action | Remains bound to |
|---|---|
| Open Web Chat | `portal.setOpen(true)` / `onOpenChat` |
| Call ORION | `business.phoneTel` |
| Admin | `/login` |
| Language | `setLocale` |
| Theme | `onTheme` → `theme.js` |
| Section nav | same hash IDs (keep `#how` `#topics` `#trust` `#channels` `#support`; `#parts` if orbit kept) |
| Floating icon | `ChatWidget` closed state |
| Presentation mode | `?presentation=1` unchanged |

---

## 10. Technical risks

| Risk | Mitigation |
|---|---|
| Token changes break admin | Scope new tokens under `.page-shell` / landing wrappers first |
| Hero preview looks “live” | Persistent demonstration labelling |
| Orbit regressions | Ship redesign without orbit CSS changes in first pass |
| Copy drift EN/UR | Every new string added to both `i18n.js` trees |
| Scope creep into TypeScript/E2E | Separate approval gates |
| Over-claiming phone AI | Keep current honesty in `channelPhoneBody` |

---

## 11. Success criteria (design)

- First viewport explains ORION without scrolling on desktop.
- Real CTAs remain obviously primary; demo chrome never steals clicks that should open live chat.
- Dark and light both pass readable contrast for body and controls.
- Urdu RTL does not break nav or hero.
- Page still feels like ORION (navy/brass, logo, disclosure), not a generic template.
