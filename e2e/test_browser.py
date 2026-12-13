"""End-to-end checks in a real browser: the customer chat and the staff pages."""

import re

import pytest
from conftest import BASE_URL, sign_in, staff
from playwright.sync_api import expect


def open_chat(page):
    page.goto(BASE_URL)
    page.get_by_role("button", name="Open web chat").first.click()
    expect(page.locator("#orion-draft")).to_be_visible()


def ask(page, text):
    page.locator("#orion-draft").fill(text)
    page.get_by_role("button", name="Send").click()


@pytest.mark.atc("ATC-47", "FR1.1, FR1.4, BR-18")
def test_chat_opens_with_the_ai_disclosure_and_greeting(page):
    open_chat(page)
    expect(page.get_by_text("You are chatting with ORION, an AI assistant").first).to_be_visible()
    expect(page.get_by_text("Hello! I am ORION.").first).to_be_visible()


@pytest.mark.atc("ATC-48", "FR2.1, FR2.3, FR16.4, FR16.7")
def test_a_fee_question_gets_a_checked_answer(page):
    open_chat(page)
    ask(page, "What is the annual fee of the AL Habib Visa Gold debit card?")
    expect(page.get_by_text(re.compile(r"claims? checked")).first).to_be_visible(timeout=60_000)
    expect(page.get_by_text(re.compile(r"PKR\s?[\d,]+")).first).to_be_visible()


@pytest.mark.atc("ATC-49", "FR2.6, FR17.1, FR8.1")
def test_asking_for_a_person_opens_a_case_staff_can_see(page, browser):
    open_chat(page)
    ask(page, "I want to talk to a human agent")
    expect(page.get_by_text("Waiting for a support agent").first).to_be_visible(timeout=30_000)
    desk = browser.new_context(viewport={"width": 1440, "height": 900}).new_page()
    sign_in(desk, "ADMIN")
    desk.goto(f"{BASE_URL}/admin/escalations")
    expect(desk.get_by_text("Escalation panel")).to_be_visible()
    expect(desk.get_by_text(re.compile(r"Asked for a person")).first).to_be_visible()
    desk.context.close()


@pytest.mark.atc("ATC-50", "FR4.1, FR4.3")
def test_staff_login_refuses_a_wrong_password_and_accepts_the_right_one(page):
    email, password = staff("ADMIN")
    page.goto(f"{BASE_URL}/login")
    page.locator("input[type=email]").fill(email)
    page.locator("input[type=password]").fill(password + "-wrong")
    page.get_by_role("button", name="Sign in").click()
    expect(page.get_by_text("Email or password is not correct.")).to_be_visible()
    sign_in(page, "ADMIN")
    expect(page.get_by_text("Operations dashboard")).to_be_visible()


@pytest.mark.atc("ATC-51", "FR4.2, FR5.6")
def test_an_operator_sees_only_operator_pages(page):
    sign_in(page, "OPERATOR")
    expect(page.locator('a[href="/admin/escalations"]').first).to_be_visible()
    expect(page.locator('a[href="/admin/knowledge"]')).to_have_count(0)
    expect(page.locator('a[href="/admin/settings"]')).to_have_count(0)
    page.goto(f"{BASE_URL}/admin/settings")
    expect(page).not_to_have_url(re.compile(r"/admin/settings$"))
