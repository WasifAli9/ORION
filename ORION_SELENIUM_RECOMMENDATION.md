# Selenium E2E (installed)

**Decision:** ORION uses **Selenium** + **pytest** for frontend E2E (not Playwright or Cypress).

## Run

```bash
cd frontend && npm run dev
cd backend && uv run pytest tests/e2e -m e2e
```

Optional: `ORION_E2E_HEADED=1` to show Chrome. Screenshots go to `docs/testing/selenium/screenshots/`.

## Report

Full test cases + screenshots: [`docs/testing/selenium/ORION_SELENIUM_TEST_REPORT.md`](docs/testing/selenium/ORION_SELENIUM_TEST_REPORT.md)

## Coverage

1. Landing (load, sections, chat CTA, language, theme, admin link, mobile nav)
2. Chat widget (FAB, instant `hi` reply, close)
3. Staff login + Knowledge (page UI, upload → Inject → Pause)

## Do not

- Add Playwright or Cypress
- Assert live AI product answers or invented metrics in E2E
