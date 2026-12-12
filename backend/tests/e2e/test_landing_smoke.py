"""Landing page Selenium smoke tests. Run: uv run pytest tests/e2e -m e2e"""

from __future__ import annotations

import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC

from helpers import wait

pytestmark = pytest.mark.e2e

SECTIONS = ("how", "topics", "trust", "channels", "support")


@pytest.mark.e2e
def test_landing_loads(driver, base_url, shot):
    driver.get(f"{base_url}/")
    wait(driver).until(EC.presence_of_element_located((By.ID, "hero-title")))
    wait(driver).until(EC.presence_of_element_located((By.ID, "main")))
    assert "error" not in driver.title.lower()
    shot("01-landing-home")


@pytest.mark.e2e
def test_section_nav_hashes(driver, base_url, shot):
    driver.get(f"{base_url}/")
    wait(driver).until(EC.presence_of_element_located((By.ID, "hero-title")))
    for section in SECTIONS:
        link = driver.find_element(By.CSS_SELECTOR, f'.land-nav-desktop a[href="#{section}"]')
        driver.execute_script("arguments[0].click();", link)
        wait(driver).until(lambda d: section in d.current_url)
        target = driver.find_element(By.ID, section)
        driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", target)
        assert target.get_attribute("id") == section
    shot("02-landing-section-support")


@pytest.mark.e2e
def test_open_web_chat(driver, base_url, shot):
    driver.get(f"{base_url}/")
    wait(driver).until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="open-web-chat"]'))).click()
    panel = wait(driver).until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="chat-panel"]')))
    assert panel.is_displayed()
    shot("03-chat-panel-open")


@pytest.mark.e2e
def test_language_toggle_sets_rtl(driver, base_url, shot):
    driver.get(f"{base_url}/")
    wait(driver).until(EC.presence_of_element_located((By.ID, "hero-title")))
    assert driver.find_element(By.TAG_NAME, "html").get_attribute("dir") in (None, "", "ltr")
    ur = driver.find_element(By.CSS_SELECTOR, '.land-lang button[aria-pressed="false"]')
    for btn in driver.find_elements(By.CSS_SELECTOR, ".land-lang button"):
        if btn.text.strip().lower() == "ur":
            ur = btn
            break
    ur.click()
    wait(driver).until(lambda d: d.find_element(By.TAG_NAME, "html").get_attribute("dir") == "rtl")
    assert driver.find_element(By.TAG_NAME, "html").get_attribute("lang") == "ur"
    shot("04-landing-urdu-rtl")


@pytest.mark.e2e
def test_theme_toggle_flips_dark_class(driver, base_url, shot):
    driver.get(f"{base_url}/")
    wait(driver).until(EC.presence_of_element_located((By.ID, "hero-title")))
    html = driver.find_element(By.TAG_NAME, "html")
    before = "dark" in (html.get_attribute("class") or "").split()
    driver.find_element(By.CSS_SELECTOR, '[data-testid="theme-toggle"]').click()
    wait(driver).until(
        lambda d: ("dark" in (d.find_element(By.TAG_NAME, "html").get_attribute("class") or "").split()) != before
    )
    shot("05-landing-theme-toggled")


@pytest.mark.e2e
def test_admin_link_reaches_login(driver, base_url, shot):
    driver.get(f"{base_url}/")
    wait(driver).until(EC.presence_of_element_located((By.ID, "hero-title")))
    driver.find_element(By.CSS_SELECTOR, ".land-nav-tools a.nav-admin").click()
    wait(driver).until(EC.url_contains("/login"))
    form = wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, "form.login-form")))
    assert form.is_displayed()
    shot("06-staff-login-page")


@pytest.mark.e2e
def test_mobile_nav_opens_and_closes(driver, base_url, shot):
    driver.set_window_size(390, 844)
    driver.get(f"{base_url}/")
    wait(driver).until(EC.presence_of_element_located((By.ID, "hero-title")))
    menu = wait(driver).until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="mobile-menu"]')))
    assert menu.get_attribute("aria-expanded") == "false"
    menu.click()
    wait(driver).until(
        lambda d: d.find_element(By.CSS_SELECTOR, '[data-testid="mobile-menu"]').get_attribute("aria-expanded")
        == "true"
    )
    drawer = driver.find_element(By.CSS_SELECTOR, ".land-nav-drawer")
    assert drawer.is_displayed()
    shot("07-mobile-nav-open")
    menu.click()
    wait(driver).until(
        lambda d: d.find_element(By.CSS_SELECTOR, '[data-testid="mobile-menu"]').get_attribute("aria-expanded")
        == "false"
    )
