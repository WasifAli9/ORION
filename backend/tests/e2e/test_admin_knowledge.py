"""Admin Knowledge inject/pause Selenium tests. Needs API + staff admin credentials."""

from __future__ import annotations

import time
import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import Select

from helpers import staff_login, wait

pytestmark = pytest.mark.e2e


@pytest.mark.e2e
def test_staff_login_reaches_dashboard(driver, base_url, api_url, admin_creds, shot):
    _ = api_url
    email, password = admin_creds
    staff_login(driver, base_url, email, password)
    wait(driver).until(EC.url_contains("/admin"))
    shot("11-admin-after-login")


@pytest.mark.e2e
def test_knowledge_page_shows_inject_flow(driver, base_url, api_url, admin_creds, shot):
    _ = api_url
    email, password = admin_creds
    staff_login(driver, base_url, email, password)
    driver.get(f"{base_url}/admin/knowledge")
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".kb-page")))
    steps = driver.find_element(By.CSS_SELECTOR, ".kb-steps")
    assert "Upload" in steps.text or "اپ لوڈ" in steps.text or "Inject" in steps.text
    assert driver.find_elements(By.CSS_SELECTOR, ".kb-drop")
    shot("12-knowledge-page")


@pytest.mark.e2e
def test_knowledge_upload_inject_pause(driver, base_url, api_url, admin_creds, shot, tmp_path):
    """Upload → Uploaded → Inject → Active → Pause → Paused."""
    _ = api_url
    email, password = admin_creds
    stamp = str(int(time.time()))
    sample = tmp_path / f"e2e-fee-{stamp}.md"
    body = "\n\n".join(
        f"Paragraph {i} explains the e2e-selenium-fee-{stamp} rule for every customer. " * 8 for i in range(12)
    )
    sample.write_text(f"# E2E Sample Fee {stamp}\n\n{body}\n", encoding="utf-8")

    staff_login(driver, base_url, email, password)
    driver.get(f"{base_url}/admin/knowledge")
    wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".kb-drop")))
    wait(driver, 20).until(
        lambda d: any(
            o.get_attribute("value")
            for o in d.find_elements(By.CSS_SELECTOR, ".kb-topic select option")
        )
    )

    topic = Select(driver.find_element(By.CSS_SELECTOR, ".kb-topic select"))
    values = [o.get_attribute("value") for o in topic.options if o.get_attribute("value")]
    assert values, "No knowledge topics available"
    topic.select_by_value(values[0])

    file_input = driver.find_element(By.CSS_SELECTOR, '.kb-browse input[type="file"]')
    file_input.send_keys(str(sample.resolve()))

    wait(driver, 30).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".kb-cta-inject")))
    shot("13-knowledge-uploaded")

    driver.find_element(By.CSS_SELECTOR, ".kb-cta-inject").click()

    deadline = time.time() + 90
    while time.time() < deadline:
        if driver.find_elements(By.CSS_SELECTOR, ".kb-cta-pause"):
            break
        time.sleep(2)
        driver.refresh()
        wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".kb-page")))
    else:
        shot("14-knowledge-inject-timeout")
        pytest.fail("Document did not become Active after Inject")
    shot("14-knowledge-injected-active")

    driver.find_element(By.CSS_SELECTOR, ".kb-cta-pause").click()
    confirm = wait(driver).until(
        EC.element_to_be_clickable((By.CSS_SELECTOR, ".admin-dialog .admin-btn:not(.admin-btn-ghost)"))
    )
    confirm.click()
    wait(driver, 20).until(EC.presence_of_element_located((By.CSS_SELECTOR, ".kb-cta-inject")))
    shot("15-knowledge-paused")
