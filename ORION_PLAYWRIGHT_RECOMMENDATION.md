# Playwright E2E recommendation (not installed)

**Status:** Recommendation only. Do **not** install until explicitly approved.

## Why Playwright

- Fits a Vite + React SPA better than adding Cypress alongside nothing today.
- One runner can cover Chromium (and later Firefox/WebKit if needed).
- Good fit for landing regression: load, hash nav, open chat, language, theme, RTL.

## Suggested first suite (after landing redesign)

1. Landing loads at `/` without page error overlay.
2. Section links scroll to `#how`, `#topics`, `#trust`, `#channels`, `#support`.
3. Open Web Chat opens the existing widget (FAB or CTA).
4. Language toggle switches `dir` / visible copy.
5. Theme toggle flips `html.dark`.
6. Admin link reaches `/login`.
7. Mobile nav opens and closes (viewport 390).

## Suggested placement

- `frontend/e2e/` with Playwright config beside Vite.
- Script: `npm run test:e2e` in `frontend/package.json` only after approval.
- CI: optional later; start local-only.

## What not to do

- Do not install Playwright during the visual redesign slices unless you approve.
- Do not add Cypress in parallel.
- Do not assert invented metrics or live AI answer text in E2E.

## Approval needed to proceed

Reply with: “Install Playwright and add the landing smoke suite” (or defer until after Slice I).
