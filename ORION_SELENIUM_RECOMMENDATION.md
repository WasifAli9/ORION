# Selenium E2E (installed)

**Decision:** ORION uses **Selenium** + **pytest** for frontend E2E (not Playwright or Cypress).

## Run

```bash
cd frontend && npm run dev
cd backend && uv run pytest tests/e2e -m e2e
```

Optional: `ORION_E2E_HEADED=1` to show Chrome. Screenshots go to `docs/testing/selenium/screenshots/`.

Rebuild the Word report after a run:

```bash
cd backend && uv run python scripts/build_selenium_docx.py
```

## Report

Full test cases + screenshots: [`docs/testing/selenium/ORION_SELENIUM_TEST_REPORT.md`](docs/testing/selenium/ORION_SELENIUM_TEST_REPORT.md)

Latest result: **25 passed** (~11m 36s, 12 Dec 2026).

## Coverage

1. Landing (load, sections, chat CTA, language, theme, admin link, mobile nav)
2. Chat widget (FAB, instant `hi` reply, close, talk-to-human chip)
3. Staff auth (login success, bad password rejected)
4. Knowledge (page UI + FilterBar, upload → Inject → Pause)
5. Admin portal pages (Dashboard, Escalations + FilterBar, Operator Live, Live Sessions, Conversations + FilterBar, Analytics + FilterBar, Team form/create, Settings, Telephony)

## Do not

- Add Playwright or Cypress
- Assert live AI product answers or invented metrics in E2E
