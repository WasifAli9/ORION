"""Shared Selenium helpers for ORION E2E."""

from __future__ import annotations

from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


def wait(driver, timeout=10):
    return WebDriverWait(driver, timeout)


def staff_login(driver, base_url: str, email: str, password: str) -> None:
    driver.get(f"{base_url}/login")
    driver.execute_script("window.localStorage.clear(); window.sessionStorage.clear();")
    driver.get(f"{base_url}/login")
    form = wait(driver, 15).until(EC.presence_of_element_located((By.CSS_SELECTOR, "form.login-form")))
    email_input = form.find_element(By.CSS_SELECTOR, 'input[type="email"]')
    password_input = form.find_element(By.CSS_SELECTOR, 'input[type="password"]')
    email_input.clear()
    email_input.send_keys(email)
    password_input.clear()
    password_input.send_keys(password)
    form.find_element(By.CSS_SELECTOR, "button.login-submit").click()
    try:
        wait(driver, 20).until(EC.url_contains("/admin"))
    except Exception as exc:
        alert = driver.find_elements(By.CSS_SELECTOR, '[role="alert"]')
        detail = alert[0].text if alert else driver.current_url
        raise TimeoutError(f"Staff login did not reach /admin ({detail})") from exc


def open_filter_panel(driver) -> None:
    trigger = wait(driver).until(EC.element_to_be_clickable((By.CSS_SELECTOR, ".filter-bar-trigger")))
    if trigger.get_attribute("aria-expanded") != "true":
        trigger.click()
    wait(driver).until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".filter-panel:not([hidden])")))
