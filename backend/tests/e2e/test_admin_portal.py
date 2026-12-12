"""Admin portal Selenium tests beyond Knowledge (UI flows only — no live AI asserts)."""

from __future__ import annotations

import time

import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC

from helpers import open_filter_panel, staff_login, wait

pytestmark = pytest.mark.e2e


@pytest.mark.e2e
def test_staff_login_rejects_bad_password(driver, base_url, api_url, admin_creds, shot):
    _ = api_url
    email, _password = admin_creds
    driver.get(f"{base_url}/login")
    driver.execute_script("window.localStorage.clear(); window.sessionStorage.clear();")
    driver.get(f"{base_url}/login")
    form = wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, "form.login-form")))
    form.find_element(By.CSS_SELECTOR, 'input[type="email"]').send_keys(email)
    form.find_element(By.CSS_SELECTOR, 'input[type="password"]').send_keys("definitely-wrong-password")
    form.find_element(By.CSS_SELECTOR, "button.login-submit").click()
    alert = wait(driver, 15).until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[role="alert"]')))
    assert alert.text.strip()
    assert "/login" in driver.current_url
    shot("16-staff-login-rejected")


@pytest.mark.e2e
def test_dashboard_shows_ops_workspace(driver, base_url, api_url, admin_creds, shot):
    _ = api_url
    email, password = admin_creds
    staff_login(driver, base_url, email, password)
    driver.get(f"{base_url}/admin")
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".ops-dash, .admin-root")))
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".ops-head, .admin-page-head")))
    assert driver.find_elements(By.CSS_SELECTOR, ".filter-bar-trigger, .ops-kpis, .ops-head-tools")
    shot("17-admin-dashboard")


@pytest.mark.e2e
def test_escalations_page_loads_with_filter_bar(driver, base_url, api_url, admin_creds, shot):
    _ = api_url
    email, password = admin_creds
    staff_login(driver, base_url, email, password)
    driver.get(f"{base_url}/admin/escalations")
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".esc-filters, .admin-stack")))
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".filter-bar-trigger")))
    open_filter_panel(driver)
    panel = driver.find_element(By.CSS_SELECTOR, ".filter-panel")
    assert "Filter" in panel.text or "فلٹر" in panel.text or "Sort" in panel.text or "ترتیب" in panel.text
    shot("18-escalations-filters")


@pytest.mark.e2e
def test_live_operator_page_loads(driver, base_url, api_url, admin_creds, shot):
    _ = api_url
    email, password = admin_creds
    staff_login(driver, base_url, email, password)
    driver.get(f"{base_url}/admin/live")
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".live-page, .admin-page-head, .admin-stack")))
    shot("19-operator-live")


@pytest.mark.e2e
def test_live_sessions_page_loads(driver, base_url, api_url, admin_creds, shot):
    _ = api_url
    email, password = admin_creds
    staff_login(driver, base_url, email, password)
    driver.get(f"{base_url}/admin/sessions")
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".sessions-page")))
    assert driver.find_elements(By.CSS_SELECTOR, ".sessions-strip")
    shot("20-live-sessions")


@pytest.mark.e2e
def test_conversation_log_filter_panel(driver, base_url, api_url, admin_creds, shot):
    _ = api_url
    email, password = admin_creds
    staff_login(driver, base_url, email, password)
    driver.get(f"{base_url}/admin/logs")
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".conv-page")))
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".filter-bar-trigger")))
    open_filter_panel(driver)
    assert driver.find_elements(By.CSS_SELECTOR, ".filter-panel .filter-field")
    shot("21-conversations-filters")


@pytest.mark.e2e
def test_analytics_page_loads_with_filters(driver, base_url, api_url, admin_creds, shot):
    _ = api_url
    email, password = admin_creds
    staff_login(driver, base_url, email, password)
    driver.get(f"{base_url}/admin/analytics")
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".admin-page-head")))
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".filter-bar-trigger")))
    open_filter_panel(driver)
    shot("22-analytics-filters")


@pytest.mark.e2e
def test_team_page_add_form_and_filter(driver, base_url, api_url, admin_creds, shot):
    _ = api_url
    email, password = admin_creds
    staff_login(driver, base_url, email, password)
    driver.get(f"{base_url}/admin/team")
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".team-page")))
    wait(driver).until(EC.element_to_be_clickable((By.CSS_SELECTOR, ".team-head-actions .admin-btn"))).click()
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, "form.team-form")))
    open_filter_panel(driver)
    shot("23-team-page")


@pytest.mark.e2e
def test_team_create_staff_account(driver, base_url, api_url, admin_creds, shot):
    """Create a throwaway operator via the Team form (UI + API), then confirm the card appears."""
    _ = api_url
    email, password = admin_creds
    stamp = str(int(time.time()))
    new_email = f"e2e.op.{stamp}@orion.test"
    new_name = f"E2E Operator {stamp}"

    staff_login(driver, base_url, email, password)
    driver.get(f"{base_url}/admin/team")
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".team-page")))
    wait(driver).until(EC.element_to_be_clickable((By.CSS_SELECTOR, ".team-head-actions .admin-btn"))).click()
    form = wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, "form.team-form")))
    fields = form.find_elements(By.CSS_SELECTOR, "input.admin-input")
    assert len(fields) >= 2
    fields[0].clear()
    fields[0].send_keys(new_name)
    form.find_element(By.CSS_SELECTOR, 'input[type="email"]').clear()
    form.find_element(By.CSS_SELECTOR, 'input[type="email"]').send_keys(new_email)
    pwd = form.find_element(By.CSS_SELECTOR, 'input[type="password"]')
    pwd.clear()
    pwd.send_keys("E2eTestPass1!")
    form.find_element(By.CSS_SELECTOR, 'button[type="submit"]').click()
    wait(driver, 20).until(lambda d: new_email.lower() in d.page_source.lower() or new_name in d.page_source)
    shot("24-team-created")


@pytest.mark.e2e
def test_settings_page_loads(driver, base_url, api_url, admin_creds, shot):
    _ = api_url
    email, password = admin_creds
    staff_login(driver, base_url, email, password)
    driver.get(f"{base_url}/admin/settings")
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".admin-stack")))
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".admin-tabs, .admin-card")))
    shot("25-settings-page")


@pytest.mark.e2e
def test_telephony_page_loads(driver, base_url, api_url, admin_creds, shot):
    _ = api_url
    email, password = admin_creds
    staff_login(driver, base_url, email, password)
    driver.get(f"{base_url}/admin/telephony")
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".admin-page-head, .tele-page, .admin-stack, .admin-card")))
    shot("26-telephony-page")
