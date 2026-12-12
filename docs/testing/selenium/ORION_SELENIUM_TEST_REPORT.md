# ORION Selenium E2E test report

**Date:** 12 December 2026 (expanded suite)  
**Runner:** pytest + Selenium 4 (Chrome, headless)  
**Result:** **25 passed** in ~11m 36s  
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
| TC-12 | Knowledge | Page + FilterBar + upload area | Passed | [12](screenshots/12-knowledge-page.png) |
| TC-13 | Knowledge | Upload → Inject → Pause | Passed | [13](screenshots/13-knowledge-uploaded.png), [14](screenshots/14-knowledge-injected-active.png), [15](screenshots/15-knowledge-paused.png) |
| TC-14 | Auth | Bad password rejected | Passed | [16](screenshots/16-staff-login-rejected.png) |
| TC-15 | Dashboard | Ops workspace loads | Passed | [17](screenshots/17-admin-dashboard.png) |
| TC-16 | Escalations | Page + Filters & Sort panel | Passed | [18](screenshots/18-escalations-filters.png) |
| TC-17 | Live chat | Operator live page loads | Passed | [19](screenshots/19-operator-live.png) |
| TC-18 | Sessions | Live Sessions monitor loads | Passed | [20](screenshots/20-live-sessions.png) |
| TC-19 | Conversations | Log page + filter panel | Passed | [21](screenshots/21-conversations-filters.png) |
| TC-20 | Analytics | Page + filter panel | Passed | [22](screenshots/22-analytics-filters.png) |
| TC-21 | Team | Add form + FilterBar | Passed | [23](screenshots/23-team-page.png) |
| TC-22 | Team | Create staff account | Passed | [24](screenshots/24-team-created.png) |
| TC-23 | Settings | Settings page loads | Passed | [25](screenshots/25-settings-page.png) |
| TC-24 | Telephony | Telephony page loads | Passed | [26](screenshots/26-telephony-page.png) |
| TC-25 | Chat | Talk-to-human chip visible | Passed | [27](screenshots/27-chat-human-chip.png) |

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
| **Steps** | Click desktop nav hashes for how, topics, trust, channels, support |
| **Expect** | URL hash and section id match |
| **Code** | `test_section_nav_hashes` |

![Section nav](screenshots/02-landing-section-support.png)

### TC-03 — Open Web Chat (hero)

| | |
|---|---|
| **Steps** | Click Open Web Chat |
| **Expect** | Chat panel visible |
| **Code** | `test_open_web_chat` |

![Chat from hero](screenshots/03-chat-panel-open.png)

### TC-04 — Language toggle (Urdu)

| | |
|---|---|
| **Steps** | Click UR |
| **Expect** | `dir=rtl`, `lang=ur` |
| **Code** | `test_language_toggle_sets_rtl` |

![Urdu RTL](screenshots/04-landing-urdu-rtl.png)

### TC-05 — Theme toggle

| | |
|---|---|
| **Steps** | Click theme toggle |
| **Expect** | `dark` class flips on `html` |
| **Code** | `test_theme_toggle_flips_dark_class` |

![Theme](screenshots/05-landing-theme-toggled.png)

### TC-06 — Admin link

| | |
|---|---|
| **Steps** | Click Admin |
| **Expect** | `/login` with login form |
| **Code** | `test_admin_link_reaches_login` |

![Login](screenshots/06-staff-login-page.png)

### TC-07 — Mobile navigation

| | |
|---|---|
| **Steps** | 390×844 window; open then close menu |
| **Expect** | Drawer opens and closes |
| **Code** | `test_mobile_nav_opens_and_closes` |

![Mobile nav](screenshots/07-mobile-nav-open.png)

### TC-08 — Chat FAB

| | |
|---|---|
| **Steps** | Click floating launcher |
| **Expect** | Chat panel opens |
| **Code** | `test_chat_fab_opens_panel` |

![FAB chat](screenshots/08-chat-fab-open.png)

### TC-09 — Instant greeting

| | |
|---|---|
| **Steps** | Send `hi` |
| **Expect** | Fixed greeting reply (not a live bank Q&A assert) |
| **Code** | `test_chat_greeting_gets_fixed_reply` |

![Greeting](screenshots/09-chat-instant-greeting.png)

### TC-10 — Close chat

| | |
|---|---|
| **Steps** | Open chat, close |
| **Expect** | FAB visible again |
| **Code** | `test_chat_close_returns_fab` |

![Closed](screenshots/10-chat-closed-fab.png)

### TC-11 — Staff login

| | |
|---|---|
| **Steps** | Sign in with admin from `.env` |
| **Expect** | Browser reaches `/admin` |
| **Code** | `test_staff_login_reaches_dashboard` |

![Admin](screenshots/11-admin-after-login.png)

### TC-12 — Knowledge page

| | |
|---|---|
| **Steps** | Open `/admin/knowledge` |
| **Expect** | Upload drop zone and FilterBar present |
| **Code** | `test_knowledge_page_shows_inject_flow` |

![Knowledge](screenshots/12-knowledge-page.png)

### TC-13 — Upload, Inject, Pause

| | |
|---|---|
| **Steps** | Upload markdown sample → Inject → Pause (confirm) |
| **Expect** | Document reaches Active then Paused |
| **Code** | `test_knowledge_upload_inject_pause` |

![Uploaded](screenshots/13-knowledge-uploaded.png)
![Active](screenshots/14-knowledge-injected-active.png)
![Paused](screenshots/15-knowledge-paused.png)

### TC-14 — Bad password rejected

| | |
|---|---|
| **Steps** | Submit wrong password for admin email |
| **Expect** | Alert shown; stay on `/login` |
| **Code** | `test_staff_login_rejects_bad_password` |

![Rejected](screenshots/16-staff-login-rejected.png)

### TC-15 — Dashboard

| | |
|---|---|
| **Steps** | Open `/admin` |
| **Expect** | Ops dashboard chrome present |
| **Code** | `test_dashboard_shows_ops_workspace` |

![Dashboard](screenshots/17-admin-dashboard.png)

### TC-16 — Escalations + FilterBar

| | |
|---|---|
| **Steps** | Open Escalations; open Add Filter |
| **Expect** | Filters & Sort panel visible |
| **Code** | `test_escalations_page_loads_with_filter_bar` |

![Escalations](screenshots/18-escalations-filters.png)

### TC-17 — Operator live page

| | |
|---|---|
| **Steps** | Open `/admin/live` |
| **Expect** | Live / operator page chrome present |
| **Code** | `test_live_operator_page_loads` |

![Operator live](screenshots/19-operator-live.png)

### TC-18 — Live Sessions

| | |
|---|---|
| **Steps** | Open `/admin/sessions` |
| **Expect** | Sessions strip / page present |
| **Code** | `test_live_sessions_page_loads` |

![Sessions](screenshots/20-live-sessions.png)

### TC-19 — Conversation log filters

| | |
|---|---|
| **Steps** | Open Conversations; open Add Filter |
| **Expect** | Filter fields in panel |
| **Code** | `test_conversation_log_filter_panel` |

![Conversations](screenshots/21-conversations-filters.png)

### TC-20 — Analytics filters

| | |
|---|---|
| **Steps** | Open Analytics; open Add Filter |
| **Expect** | Filter bar / panel present |
| **Code** | `test_analytics_page_loads_with_filters` |

![Analytics](screenshots/22-analytics-filters.png)

### TC-21 — Team form + FilterBar

| | |
|---|---|
| **Steps** | Open Team; open Add Staff; open filters |
| **Expect** | Team form and filter panel |
| **Code** | `test_team_page_add_form_and_filter` |

![Team](screenshots/23-team-page.png)

### TC-22 — Create staff

| | |
|---|---|
| **Steps** | Create a throwaway operator via Team form |
| **Expect** | New email/name appears on the page |
| **Code** | `test_team_create_staff_account` |

![Created](screenshots/24-team-created.png)

### TC-23 — Settings

| | |
|---|---|
| **Steps** | Open `/admin/settings` |
| **Expect** | Settings tabs/cards present |
| **Code** | `test_settings_page_loads` |

![Settings](screenshots/25-settings-page.png)

### TC-24 — Telephony

| | |
|---|---|
| **Steps** | Open `/admin/telephony` |
| **Expect** | Page chrome present |
| **Code** | `test_telephony_page_loads` |

![Telephony](screenshots/26-telephony-page.png)

### TC-25 — Talk-to-human chip

| | |
|---|---|
| **Steps** | Open chat panel |
| **Expect** | Talk-to-human chip button visible (no live operator wait) |
| **Code** | `test_chat_human_chip_visible` |

![Human chip](screenshots/27-chat-human-chip.png)

---

## Source files

| File | Cases |
|---|---|
| `backend/tests/e2e/test_landing_smoke.py` | TC-01 … TC-07 |
| `backend/tests/e2e/test_chat_widget.py` | TC-08 … TC-10, TC-25 |
| `backend/tests/e2e/test_admin_knowledge.py` | TC-11 … TC-13 |
| `backend/tests/e2e/test_admin_portal.py` | TC-14 … TC-24 |
| `backend/tests/e2e/conftest.py` | Browser, shots, API/staff fixtures |
| `backend/tests/e2e/helpers.py` | Login + FilterBar helpers |
| `docs/testing/selenium/screenshots/` | PNG evidence |

## Notes

- No Playwright or Cypress.
- No asserts on live AI product answers or invented metrics.
- Knowledge TC-12 no longer depends on the removed Upload → Inject → Live step strip; it checks the drop zone and FilterBar instead.
