"""Browser (end-to-end) tests against a running ORION: website, API, databases and the real AI.

Start everything first (`./run.sh`), then from the repo folder:

    E2E_ADMIN_EMAIL=... E2E_ADMIN_PASSWORD=... E2E_OPERATOR_EMAIL=... E2E_OPERATOR_PASSWORD=... \\
        python -m pytest e2e -v --junitxml=e2e-results.xml

Needs `pip install pytest playwright` and `playwright install chromium`. BASE_URL defaults to the
local website. These tests call the real AI service, so each run costs a little.
"""

import importlib.util
import os
from pathlib import Path

import pytest
from playwright.sync_api import sync_playwright

# Reuse the ATC marker and summary table of the backend tests.
_spec = importlib.util.spec_from_file_location(
    "orion_atc_hooks", Path(__file__).resolve().parents[1] / "backend" / "tests" / "conftest.py"
)
_atc = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_atc)
pytest_configure = _atc.pytest_configure
pytest_collection_modifyitems = _atc.pytest_collection_modifyitems
pytest_runtest_makereport = _atc.pytest_runtest_makereport
pytest_terminal_summary = _atc.pytest_terminal_summary

BASE_URL = os.environ.get("BASE_URL", "http://localhost:5173")
SHOTS = Path(__file__).resolve().parent / "screenshots"


def staff(role: str) -> tuple[str, str]:
    email, password = os.environ.get(f"E2E_{role}_EMAIL"), os.environ.get(f"E2E_{role}_PASSWORD")
    if not email or not password:
        pytest.skip(f"set E2E_{role}_EMAIL and E2E_{role}_PASSWORD")
    return email, password


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture
def page(browser, request):
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    pg = context.new_page()
    pg.set_default_timeout(15_000)
    yield pg
    SHOTS.mkdir(exist_ok=True)
    pg.screenshot(path=str(SHOTS / f"{request.node.name}.png"))
    context.close()


def sign_in(page, role: str):
    email, password = staff(role)
    page.goto(f"{BASE_URL}/login")
    page.locator("input[type=email]").fill(email)
    page.locator("input[type=password]").fill(password)
    page.get_by_role("button", name="Sign in").click()
    page.wait_for_url(f"{BASE_URL}/admin**")
