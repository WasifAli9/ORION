# ORION Mobile — Implementation Audit

**Date:** 13 December 2026  
**Scope decisions:** Unified Expo app (customer + staff); Voice UI shell only (disabled); Blueprint = design patterns; ORION navy/brass = brand; no commit/push.

---

## 1. Workspace structure

| Path | Role |
|---|---|
| `frontend/` | React web: landing, ChatWidget, staff admin |
| `backend/` | FastAPI, PostgreSQL, Redis, Qdrant; HMAC staff auth; WS chat/operator |
| `Mobile/Inspect360-Mobile-Design-Blueprint/` | Portable RN design kit (tokens, components, examples, docs) |
| `docs/` | Architecture, API contract, design kit, testing |
| `Mobile/` | **ORION Expo app** root (alongside `Inspect360-Mobile-Design-Blueprint/`) |

---

## 2. Reference application analysis

**Package:** Inspect360 Mobile Design Blueprint (not a runnable Inspect360 product).

| Asset | Use for ORION |
|---|---|
| `tokens/*` | Structure reminted to ORION colours |
| `theme/ThemeContext.tsx` | Light/dark/auto provider |
| `components/*` | Button, Card, Input, ScreenHeader, EmptyState, Badge, LoadingSpinner, SelectSheet, FormScreen |
| `examples/*` | Dashboard / list / form / detail layout patterns |
| `SCREEN_DESIGNS.md` | Navigation model (tabs + stacks, no drawer) |
| `INTERACTION_PATTERNS.md` | Pull-to-refresh, sheets, tap opacity, headerShown false |
| Inspect360 logos / teal `#00CED1` | **Do not use** |

Stack extracted: Expo SDK 58-class, RN, React Navigation 7 (native stack + bottom tabs), lucide-react-native, StyleSheet tokens, portrait.

---

## 3. ORION web functionality inventory

See [`ORION_WEB_TO_MOBILE_MAPPING.md`](ORION_WEB_TO_MOBILE_MAPPING.md).

**Public:** ChatWidget over `WS /ws/chat` (session, message, partial, answer, escalate, callback, end).  
**Staff:** Login + Dashboard, Escalations, Operator Live, Sessions, Conversations, Knowledge, Analytics, Team, Settings, Telephony sample.  
**Sample / no API:** Evaluation, Scorecards, Confidence (frontend screens; no matching FastAPI routes found in audit).

---

## 4. Backend / API inventory

Source: [`docs/api-contract.md`](docs/api-contract.md), `backend/src/orion/staff_api.py`, `auth.py`, chat WS.

| Capability | Endpoint |
|---|---|
| Health | `GET /health` |
| Staff login | `POST /api/staff/login` → token, role, email, name |
| Staff CRUD | `GET/POST/PATCH /api/staff`, reset-password |
| Conversations | `GET /api/conversations`, `GET /api/conversations/{id}` |
| Active sessions | `GET /api/sessions/active` |
| Escalations | list, accept, resolve, attempts |
| Metrics | `GET /api/metrics?from=&to=` |
| Documents / KB | list, upload, inject, pause, chunks, rollback, delete, search |
| Settings | `GET/POST /api/settings` |
| Customer WS | `/ws/chat` |
| Operator WS | `/ws/operator?token=` |

**Auth:** PBKDF2 passwords + HMAC bearer tokens (`backend/src/orion/auth.py`). Not PyJWT/bcrypt.  
**Voice:** No LiveKit/SIP modules in backend — blocked for real calls.

---

## 5. Authentication and authorization

| Concern | Web | Mobile plan |
|---|---|---|
| Staff session | `sessionStorage` | SecureStore |
| API | `Authorization: Bearer` | Same |
| Roles | `administrator`, `operator` | Same nav matrix as `nav.js` |
| Guest chat | UUID conversation | Persist conversation_id securely |
| Enforcement | Server | Server (UI hide ≠ auth) |

---

## 6. Reference → ORION design mapping

| Blueprint | ORION |
|---|---|
| `primary.DEFAULT` teal | Royal Navy `#17263D` (primary CTA) / Brass `#B49A66` (accent) |
| Background white/black | Soft White `#F8F7F2` / Dark Navy `#111C2D` |
| Status greens/ambers | ORION `#2E8B75`, `#F2B84B`, `#D94F4F`, `#3378B3` |
| Layout patterns | Keep (ScreenHeader, cards, sheets, tabs) |
| Brand assets | ORION logo from `frontend` public assets if present |

---

## 7. Web → mobile feature mapping

Full table: [`ORION_WEB_TO_MOBILE_MAPPING.md`](ORION_WEB_TO_MOBILE_MAPPING.md).

---

## 8. Reusable code and assets

- Blueprint components (adapt imports to `mobile/src/theme`).
- API shapes from `docs/api-contract.md` and web `admin/api.js` / `chatSocket.js`.
- Copy patterns from `frontend/src/admin/copy.js` / `i18n.js` (subset for mobile).
- Status colours and navy/brass from `docs/design/`.

---

## 9. Missing dependencies (to install in Expo)

- `expo`, `react-native`, TypeScript
- `@react-navigation/native`, native-stack, bottom-tabs
- `react-native-safe-area-context`, `react-native-screens`, `react-native-svg`
- `lucide-react-native`
- `expo-secure-store`, `@react-native-async-storage/async-storage`
- `expo-document-picker` (KB upload)
- Chart lib for Analytics (e.g. `react-native-gifted-charts` or Victory Native — choose at implement time)

---

## 10. Technical risks

1. Blueprint is patterns-only — “exact design” = components/layout, not Inspect360 domain screens.  
2. Voice cannot connect without new backend.  
3. Multipart upload + inject polling on mobile.  
4. WebSocket reconnect and backgrounding.  
5. Evaluation screens have no API — N/A.  
6. Expo SDK version pin must match installable toolchain on this machine.

---

## 11. Implementation plan

Stages 2–6 per plan: scaffold → ORION theme → core nav/auth/chat → feature migration → validation docs. Progress: `ORION_MOBILE_IMPLEMENTATION_PROGRESS.md`. Tests: `ORION_MOBILE_TEST_REPORT.md`.

---

## 12. Testing strategy

- Manual + Expo Go / Android emulator against local API (`EXPO_PUBLIC_API_URL`).  
- Functional parity checks vs web for each mapped Implemented feature.  
- Visual checks vs blueprint patterns + ORION tokens.  
- Document iOS gap if no Mac/simulator.  
- No Playwright; optional Maestro later.

---

## Uncertainties (not invented)

1. Exact Expo SDK version available on this Windows host at scaffold time.  
2. Whether Poppins/Inter can be bundled offline without license issues — fallback system fonts if needed.  
3. Guest “Home” thickness — **resolved for build:** Chat-first + thin About.  
4. Evaluation APIs — **resolved:** Not Applicable until backend exists.
