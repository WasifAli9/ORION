"""Chat widget Selenium tests. Instant greeting only (no live AI answer asserts)."""

from __future__ import annotations

import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as EC

from helpers import wait

pytestmark = pytest.mark.e2e


@pytest.mark.e2e
def test_chat_fab_opens_panel(driver, base_url, shot):
    driver.get(f"{base_url}/")
    wait(driver).until(EC.element_to_be_clickable((By.CSS_SELECTOR, "button.logo-launch"))).click()
    panel = wait(driver).until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="chat-panel"]')))
    assert panel.is_displayed()
    shot("08-chat-fab-open")


@pytest.mark.e2e
def test_chat_greeting_gets_fixed_reply(driver, base_url, api_url, shot):
    """'hi' uses instant_reply on the server — no LLM. Needs API up."""
    _ = api_url
    driver.get(f"{base_url}/")
    wait(driver).until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="open-web-chat"]'))).click()
    wait(driver).until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="chat-panel"]')))
    draft = wait(driver).until(EC.element_to_be_clickable((By.ID, "orion-draft")))
    draft.clear()
    draft.send_keys("hi")
    draft.send_keys(Keys.ENTER)
    # Fixed greeting from instant_reply — look in assistant bubbles only
    reply = wait(driver, 20).until(
        EC.presence_of_element_located((By.CSS_SELECTOR, ".chat-msg.is-theirs .chat-msg-body"))
    )
    text = reply.text.lower()
    assert "bank" in text or "assist" in text or "hello" in text or "orion" in text
    shot("09-chat-instant-greeting")


@pytest.mark.e2e
def test_chat_close_returns_fab(driver, base_url, shot):
    driver.get(f"{base_url}/")
    wait(driver).until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="open-web-chat"]'))).click()
    wait(driver).until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="chat-panel"]')))
    close_btns = driver.find_elements(By.CSS_SELECTOR, ".chat-head-tools .icon-btn")
    assert close_btns
    close_btns[-1].click()
    wait(driver).until(EC.visibility_of_element_located((By.CSS_SELECTOR, "button.logo-launch")))
    shot("10-chat-closed-fab")


@pytest.mark.e2e
def test_chat_human_chip_visible(driver, base_url, shot):
    """Talk-to-human control is present; do not wait for a live operator."""
    driver.get(f"{base_url}/")
    wait(driver).until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="open-web-chat"]'))).click()
    wait(driver).until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="chat-panel"]')))
    chip = wait(driver).until(EC.presence_of_element_located((By.CSS_SELECTOR, "button.chat-chip")))
    assert chip.is_displayed()
    shot("27-chat-human-chip")
