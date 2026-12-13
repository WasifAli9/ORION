# Testing Reports

Golden-set test reports, one per batch of questions or documents, with a summary table: questions, routed right, correct, report link.

## Index

| Document | Title |
|----------|-------|
| [2026-12-07](2026-12-07-first-real-questions.md) | First real questions: 7 of 9 answers with a source in the first run; P50 5.1 seconds after the F004 speed fix |
| [2026-12-09](2026-12-09-answer-length-and-speed.md) | Answers and speed: 40 of 40 fee answers right; P50 5.1 seconds, against 8.4 for the live Orion-3 |
| [Selenium E2E report (Word)](selenium/ORION_Selenium_Test_Report_25.docx) | Browser tests (landing, chat, admin portal, Knowledge, Team, FilterBar) with screenshots — **25 passed** (~11m 36s, 12 Dec 2026). Prefer this file if the older `.docx` is open/locked. |
| [Selenium E2E report (Markdown)](selenium/ORION_SELENIUM_TEST_REPORT.md) | Same content in Markdown |
| [Playwright browser tests](../../e2e/) | 5 checks against a running ORION with the real AI (ATC-47 to ATC-51): AI disclosure and greeting, a checked fee answer, asking for a person opens a case, staff login, operator sees only operator pages. Run: `python -m pytest e2e -v` from the repo folder |

## Test case IDs

Automatic tests carry an SDS test case ID and the requirement they check: `@pytest.mark.atc("ATC-27", "BR-05, FR17.1")`.
Every `uv run pytest` ends with a table of ATC results. On 2026-12-13: 287 tests pass, 122 of them tagged with an ATC ID.
