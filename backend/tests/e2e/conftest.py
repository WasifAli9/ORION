"""Selenium fixtures for ORION E2E tests (screenshots + optional staff login)."""

from __future__ import annotations

import os
import time
import urllib.error
import urllib.request
from pathlib import Path

import pytest
from selenium import webdriver
from selenium.webdriver.chrome.options import Options

BASE_URL = os.environ.get("ORION_E2E_BASE_URL", "http://localhost:5173").rstrip("/")
API_URL = os.environ.get("ORION_E2E_API_URL", "http://localhost:8000").rstrip("/")
SHOT_DIR = Path(__file__).resolve().parents[3] / "docs" / "testing" / "selenium" / "screenshots"


def _up(url: str, attempts: int = 5) -> bool:
    for _ in range(attempts):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "orion-e2e"})
            with urllib.request.urlopen(request, timeout=5) as response:
                if 200 <= response.status < 500:
                    return True
        except (urllib.error.URLError, TimeoutError, OSError):
            pass
        time.sleep(0.4)
    return False


def _staff_from_settings() -> tuple[str, str]:
    email = os.environ.get("ORION_E2E_ADMIN_EMAIL", "").strip()
    password = os.environ.get("ORION_E2E_ADMIN_PASSWORD", "").strip()
    if email and password:
        return email, password
    from orion.config import Settings

    # Load backend/.env explicitly so pytest cwd quirks do not hide staff accounts.
    env_file = Path(__file__).resolve().parents[2] / ".env"
    settings = Settings(_env_file=env_file if env_file.is_file() else None)
    return (settings.STAFF_ADMIN_EMAIL or "").strip(), (settings.STAFF_ADMIN_PASSWORD or "").strip()


@pytest.fixture(scope="session")
def base_url():
    if not _up(BASE_URL):
        pytest.skip(f"Frontend not reachable at {BASE_URL}. Start: cd frontend && npm run dev")
    return BASE_URL


@pytest.fixture
def api_url():
    if not _up(f"{API_URL}/health"):
        pytest.skip(f"API not reachable at {API_URL}. Start: cd backend && uv run uvicorn orion.api:app --reload")
    return API_URL


@pytest.fixture
def admin_creds():
    email, password = _staff_from_settings()
    if not email or not password:
        pytest.skip("Set STAFF_ADMIN_EMAIL/PASSWORD in backend/.env or ORION_E2E_ADMIN_*")
    return email, password


@pytest.fixture(scope="session")
def shot_dir():
    SHOT_DIR.mkdir(parents=True, exist_ok=True)
    return SHOT_DIR


@pytest.fixture
def driver():
    options = Options()
    if os.environ.get("ORION_E2E_HEADED") != "1":
        options.add_argument("--headless=new")
    options.add_argument("--window-size=1280,900")
    options.add_argument("--disable-gpu")
    options.add_argument("--no-sandbox")
    browser = webdriver.Chrome(options=options)
    browser.implicitly_wait(5)
    yield browser
    browser.quit()


@pytest.fixture
def shot(driver, shot_dir):
    def _shot(name: str) -> Path:
        path = shot_dir / f"{name}.png"
        driver.save_screenshot(str(path))
        return path

    return _shot
