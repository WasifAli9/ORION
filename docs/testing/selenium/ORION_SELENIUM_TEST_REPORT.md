# ORION Selenium E2E test report

**Date:** 12 December 2026  
**Runner:** pytest + Selenium 4 (Chrome, headless)  
**Result:** **13 passed** in ~2m 52s  
**Command:**

```bash
cd frontend && npm run dev
cd backend && uv run pytest tests/e2e -m e2e -v
```

Needs: frontend on `:5173`, API on `:8000`, Chrome, staff admin account in `backend/.env`.

Screenshots are stored under [`screenshots/`](screenshots/).

---

## Summary

| ID | Area | Test case | Result | Screenshot |
|----|------|-----------|--------|------------|
| TC-01 | Landing | Home page loads | Passed | [01](screenshots/01-landing-home.png) |
| TC-02 | Landing | Section nav hashes | Passed | [02](screenshots/02-landing-section-support.png) |
| TC-03 | Landing | Open Web Chat from hero | Passed | [03](screenshots/03-chat-panel-open.png) |
| TC-04 | Landing | Language → Urdu RTL | Passed | [04](screenshots/04-landing-urdu-rtl.png) |
| TC-05 | Landing | Theme toggle | Passed | [05](screenshots/05-landing-theme-toggled.png) |
| TC-06 | Landing | Admin link → login | Passed | [06](screenshots/06-staff-login-page.png) |
| TC-07 | Landing | Mobile nav open/close | Passed | [07](screenshots/07-mobile-nav-open.png) |
| TC-08 | Chat | FAB opens panel | Passed | [08](screenshots/08-chat-fab-open.png) |
| TC-09 | Chat | Instant greeting for `hi` | Passed | [09](screenshots/09-chat-instant-greeting.png) |
| TC-10 | Chat | Close returns FAB | Passed | [10](screenshots/10-chat-closed-fab.png) |
| TC-11 | Admin | Staff login → dashboard | Passed | [11](screenshots/11-admin-after-login.png) |
| TC-12 | Knowledge | Inject flow UI visible | Passed | [12](screenshots/12-knowledge-page.png) |
| TC-13 | Knowledge | Upload → Inject → Pause | Passed | [13](screenshots/13-knowledge-uploaded.png), [14](screenshots/14-knowledge-injected-active.png), [15](screenshots/15-knowledge-paused.png) |

---

## Test cases (detail)

### TC-01 — Landing loads

| | |
|---|---|
| **Steps** | Open `/` |
| **Expect** | `#hero-title` and `#main` present; title has no error |
| **Code** | `test_landing_loads` |

![Landing home](screenshots/01-landing-home.png)

### TC-02 — Section navigation

| | |
|---|---|
| **Steps** | Click desktop nav links for `#how`, `#topics`, `#trust`, `#channels`, `#support` |
| **Expect** | URL hash updates; each section id exists |
| **Code** | `test_section_nav_hashes` |

![Section support](screenshots/02-landing-section-support.png)

### TC-03 — Open Web Chat (hero)

| | |
|---|---|
| **Steps** | Click Open Web Chat |
| **Expect** | Chat panel visible |
| **Code** | `test_open_web_chat` |

![Chat panel](screenshots/03-chat-panel-open.png)

### TC-04 — Language toggle (Urdu)

| | |
|---|---|
| **Steps** | Click `ur` in language switch |
| **Expect** | `html[dir=rtl]` and `lang=ur` |
| **Code** | `test_language_toggle_sets_rtl` |

![Urdu RTL](screenshots/04-landing-urdu-rtl.png)

### TC-05 — Theme toggle

| | |
|---|---|
| **Steps** | Click theme button |
| **Expect** | `html.dark` class flips |
| **Code** | `test_theme_toggle_flips_dark_class` |

![Theme toggled](screenshots/05-landing-theme-toggled.png)

### TC-06 — Admin link

| | |
|---|---|
| **Steps** | Click Admin in nav |
| **Expect** | `/login` with login form |
| **Code** | `test_admin_link_reaches_login` |

![Staff login](screenshots/06-staff-login-page.png)

### TC-07 — Mobile navigation

| | |
|---|---|
| **Steps** | Viewport 390×844; open then close menu |
| **Expect** | Drawer opens (`aria-expanded=true`) then closes |
| **Code** | `test_mobile_nav_opens_and_closes` |

![Mobile nav](screenshots/07-mobile-nav-open.png)

### TC-08 — Chat FAB

| | |
|---|---|
| **Steps** | Click floating logo launch |
| **Expect** | Chat panel opens |
| **Code** | `test_chat_fab_opens_panel` |

![Chat FAB](screenshots/08-chat-fab-open.png)

### TC-09 — Instant greeting

| | |
|---|---|
| **Steps** | Open chat; send `hi` |
| **Expect** | Assistant bubble with fixed greeting (no LLM; `instant_reply`) |
| **Code** | `test_chat_greeting_gets_fixed_reply` |
| **Note** | Does **not** assert live banking Q&A text |

![Instant greeting](screenshots/09-chat-instant-greeting.png)

### TC-10 — Close chat

| | |
|---|---|
| **Steps** | Open chat; click close |
| **Expect** | FAB visible again |
| **Code** | `test_chat_close_returns_fab` |

![Chat closed](screenshots/10-chat-closed-fab.png)

### TC-11 — Staff login

| | |
|---|---|
| **Steps** | Sign in with admin from `.env` |
| **Expect** | URL contains `/admin` |
| **Code** | `test_staff_login_reaches_dashboard` |

![Admin after login](screenshots/11-admin-after-login.png)

### TC-12 — Knowledge page

| | |
|---|---|
| **Steps** | Open `/admin/knowledge` |
| **Expect** | Step strip and upload drop zone present |
| **Code** | `test_knowledge_page_shows_inject_flow` |

![Knowledge page](screenshots/12-knowledge-page.png)

### TC-13 — Upload → Inject → Pause

| | |
|---|---|
| **Steps** | Upload unique Markdown → Inject → wait Active → Pause (confirm) |
| **Expect** | Inject button after upload; Pause when Active; Inject again when Paused |
| **Code** | `test_knowledge_upload_inject_pause` |

![Uploaded](screenshots/13-knowledge-uploaded.png)

![Active after inject](screenshots/14-knowledge-injected-active.png)

![Paused](screenshots/15-knowledge-paused.png)

---

## Out of scope (by design)

- Live AI product answers and invented metrics  
- Phone / LiveKit  
- Playwright / Cypress  

## Files

| Path | Role |
|------|------|
| `backend/tests/e2e/test_landing_smoke.py` | TC-01 … TC-07 |
| `backend/tests/e2e/test_chat_widget.py` | TC-08 … TC-10 |
| `backend/tests/e2e/test_admin_knowledge.py` | TC-11 … TC-13 |
| `backend/tests/e2e/conftest.py` | Browser, shots, API/staff fixtures |
| `docs/testing/selenium/screenshots/` | PNG evidence |
