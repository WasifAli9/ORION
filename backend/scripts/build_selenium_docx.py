"""Build a plain FYP-style Word report for Selenium E2E results."""

from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Inches, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[2]
SHOT = ROOT / "docs" / "testing" / "selenium" / "screenshots"
OUT = ROOT / "docs" / "testing" / "selenium" / "ORION_Selenium_Test_Report.docx"
OUT_FALLBACK = ROOT / "docs" / "testing" / "selenium" / "ORION_Selenium_Test_Report_25.docx"


def set_run_font(run, name="Times New Roman", size=12, bold=False, italic=False):
    run.font.name = name
    run._element.rPr.rFonts.set(qn("w:eastAsia"), name)
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = RGBColor(0, 0, 0)


def add_para(
    doc,
    text,
    *,
    size=12,
    bold=False,
    italic=False,
    align="left",
    space_after=8,
    space_before=0,
    first_line=False,
):
    p = doc.add_paragraph()
    if align == "center":
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    elif align == "justify":
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    pf = p.paragraph_format
    pf.space_after = Pt(space_after)
    pf.space_before = Pt(space_before)
    pf.line_spacing_rule = WD_LINE_SPACING.ONE_POINT_FIVE
    if first_line:
        pf.first_line_indent = Cm(1.25)
    run = p.add_run(text)
    set_run_font(run, size=size, bold=bold, italic=italic)
    return p


def add_heading_plain(doc, text, level=1):
    size = 14 if level == 1 else 13
    return add_para(doc, text, size=size, bold=True, space_before=14, space_after=6)


def set_cell_text(cell, text, bold=False, size=10):
    cell.text = ""
    p = cell.paragraphs[0]
    run = p.add_run(text)
    set_run_font(run, size=size, bold=bold)


def shade_cell(cell, fill="D9E2F3"):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    shd.set(qn("w:val"), "clear")
    tcPr.append(shd)


def add_figure(doc, path: Path, caption: str, width=5.6):
    if not path.is_file():
        add_para(doc, f"[Screenshot missing: {path.name}]", italic=True, size=11)
        return
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(2)
    run = p.add_run()
    run.add_picture(str(path), width=Inches(width))
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_after = Pt(10)
    r = cap.add_run(caption)
    set_run_font(r, size=10, italic=True)


def main() -> None:
    doc = Document()
    for section in doc.sections:
        section.top_margin = Cm(2.54)
        section.bottom_margin = Cm(2.54)
        section.left_margin = Cm(2.54)
        section.right_margin = Cm(2.54)

    add_para(doc, "COMSATS University Islamabad", size=12, bold=True, align="center", space_after=2)
    add_para(doc, "Department of Software Engineering", size=12, align="center", space_after=2)
    add_para(doc, "Final Year Project - ORION", size=12, align="center", space_after=14)
    add_para(doc, "Selenium End-to-End Testing Report", size=16, bold=True, align="center", space_after=6)
    add_para(
        doc,
        "(Landing / Chat / Admin portal / Knowledge / Team)",
        size=12,
        italic=True,
        align="center",
        space_after=16,
    )

    meta = [
        ("Project", "ORION - AI customer-care agent"),
        ("Team", "Muhammad Hassam Raza (FA23-BSE-106), Wasif Ali (FA23-BSE-100)"),
        ("Supervisor", "Mr. Muzaffar Iqbal"),
        ("Test date", "12 December 2026"),
        ("Tool", "Selenium 4 with pytest (Google Chrome, headless)"),
        ("Environment", "Local - frontend http://localhost:5173, API http://localhost:8000"),
        ("Overall result", "25 test cases passed (approx. 11 min 36 sec)"),
    ]
    for label, value in meta:
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.15
        r1 = p.add_run(f"{label}: ")
        set_run_font(r1, size=12, bold=True)
        r2 = p.add_run(value)
        set_run_font(r2, size=12)

    add_para(doc, "", space_after=4)
    add_heading_plain(doc, "1. Purpose")
    add_para(
        doc,
        "This document records the browser-level (end-to-end) checks we ran on ORION using "
        "Selenium. The aim was to confirm that the main screens and flows we have already built "
        "behave correctly in a real browser: the landing page, the chat widget, staff login and "
        "rejection of a bad password, Knowledge Base upload / Inject / Pause, and the wider admin "
        "portal (Dashboard, Escalations, Live Sessions, Conversations, Analytics, Team, Settings, "
        "Telephony) including the shared Filters & Sort control. Screenshots were taken during the "
        "same automated run.",
        align="justify",
        first_line=True,
    )

    add_heading_plain(doc, "2. How the tests were run")
    add_para(doc, "1. Start the website (Vite) on port 5173.", space_after=2)
    add_para(doc, "2. Keep the API running on port 8000 (with Redis / Qdrant as usual).", space_after=2)
    add_para(doc, "3. From the backend folder, run:", space_after=4)
    add_para(doc, "uv run pytest tests/e2e -m e2e -v", size=11, italic=True, space_after=6)
    add_para(
        doc,
        "Staff login tests use the administrator account from backend/.env. We did not check live "
        "AI product answers in these cases (only UI and the fixed greeting for hi).",
        align="justify",
        first_line=True,
    )

    add_heading_plain(doc, "3. Summary of results")
    rows = [
        ("TC-01", "Landing", "Home page loads", "Passed"),
        ("TC-02", "Landing", "Section navigation (hash links)", "Passed"),
        ("TC-03", "Landing", "Open Web Chat from hero", "Passed"),
        ("TC-04", "Landing", "Language switch to Urdu (RTL)", "Passed"),
        ("TC-05", "Landing", "Theme toggle", "Passed"),
        ("TC-06", "Landing", "Admin link opens login", "Passed"),
        ("TC-07", "Landing", "Mobile menu open / close", "Passed"),
        ("TC-08", "Chat", "Floating button opens chat", "Passed"),
        ("TC-09", "Chat", "Sending hi shows fixed greeting", "Passed"),
        ("TC-10", "Chat", "Closing chat restores FAB", "Passed"),
        ("TC-11", "Admin", "Staff login reaches admin area", "Passed"),
        ("TC-12", "Knowledge", "Knowledge page + FilterBar + upload area", "Passed"),
        ("TC-13", "Knowledge", "Upload -> Inject -> Pause", "Passed"),
        ("TC-14", "Auth", "Bad password rejected", "Passed"),
        ("TC-15", "Dashboard", "Ops workspace loads", "Passed"),
        ("TC-16", "Escalations", "Page + Filters & Sort panel", "Passed"),
        ("TC-17", "Live chat", "Operator live page loads", "Passed"),
        ("TC-18", "Sessions", "Live Sessions monitor loads", "Passed"),
        ("TC-19", "Conversations", "Log page + filter panel", "Passed"),
        ("TC-20", "Analytics", "Page + filter panel", "Passed"),
        ("TC-21", "Team", "Add form + FilterBar", "Passed"),
        ("TC-22", "Team", "Create staff account", "Passed"),
        ("TC-23", "Settings", "Settings page loads", "Passed"),
        ("TC-24", "Telephony", "Telephony page loads", "Passed"),
        ("TC-25", "Chat", "Talk-to-human chip visible", "Passed"),
    ]
    table = doc.add_table(rows=1 + len(rows), cols=4)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, h in enumerate(("ID", "Area", "Test case", "Result")):
        set_cell_text(table.rows[0].cells[i], h, bold=True, size=10)
        shade_cell(table.rows[0].cells[i], "D9E2F3")
    for r_i, row in enumerate(rows, start=1):
        for c_i, val in enumerate(row):
            set_cell_text(table.rows[r_i].cells[c_i], val, size=10)
    add_para(
        doc,
        "Table 1: Selenium test cases and results",
        size=10,
        italic=True,
        align="center",
        space_before=4,
        space_after=10,
    )

    add_heading_plain(doc, "4. Detailed test cases and screenshots")
    cases = [
        (
            "TC-01 - Landing page loads",
            "Open the site home page (/).",
            "The hero title and main content are present. The browser title does not show an error.",
            ["01-landing-home.png"],
            "Figure 1: Landing page home screen",
        ),
        (
            "TC-02 - Section navigation",
            "From the desktop nav, click How it works, Topics, Trust, Channels and Support.",
            "The URL hash updates for each section and the matching section is on the page.",
            ["02-landing-section-support.png"],
            "Figure 2: After navigating to a landing section",
        ),
        (
            "TC-03 - Open Web Chat (hero)",
            "Click the Open Web Chat button on the hero.",
            "The chat panel becomes visible.",
            ["03-chat-panel-open.png"],
            "Figure 3: Chat panel opened from the hero",
        ),
        (
            "TC-04 - Language toggle (Urdu)",
            "Click UR in the language switch.",
            "The page direction becomes RTL and the language attribute is Urdu.",
            ["04-landing-urdu-rtl.png"],
            "Figure 4: Landing page in Urdu (right-to-left)",
        ),
        (
            "TC-05 - Theme toggle",
            "Click the theme button in the top bar.",
            "The dark class on the page is toggled.",
            ["05-landing-theme-toggled.png"],
            "Figure 5: Theme changed on the landing page",
        ),
        (
            "TC-06 - Admin link",
            "Click Admin in the navigation.",
            "The staff login page opens at /login.",
            ["06-staff-login-page.png"],
            "Figure 6: Staff login page",
        ),
        (
            "TC-07 - Mobile navigation",
            "Set the window to a phone size (390x844). Open the menu, then close it.",
            "The drawer opens and then closes again.",
            ["07-mobile-nav-open.png"],
            "Figure 7: Mobile navigation drawer open",
        ),
        (
            "TC-08 - Chat floating button",
            "Click the floating chat launcher.",
            "The chat panel opens.",
            ["08-chat-fab-open.png"],
            "Figure 8: Chat opened from the floating button",
        ),
        (
            "TC-09 - Instant greeting",
            "Open chat and send the message hi.",
            "An assistant reply appears (fixed greeting path; not a live bank Q&A check).",
            ["09-chat-instant-greeting.png"],
            "Figure 9: Fixed greeting after sending hi",
        ),
        (
            "TC-10 - Close chat",
            "Open the chat panel, then click close.",
            "The floating launcher is shown again.",
            ["10-chat-closed-fab.png"],
            "Figure 10: Chat closed; launcher visible again",
        ),
        (
            "TC-11 - Staff login",
            "Sign in with the administrator account from the project .env file.",
            "The browser moves into the /admin area.",
            ["11-admin-after-login.png"],
            "Figure 11: Admin area after successful login",
        ),
        (
            "TC-12 - Knowledge page",
            "Open Admin -> Knowledge.",
            "The upload area and FilterBar are visible.",
            ["12-knowledge-page.png"],
            "Figure 12: Knowledge Base page",
        ),
        (
            "TC-13 - Upload, Inject and Pause",
            "Upload a new Markdown file, press Inject, wait until the document is Active, then Pause it.",
            "After upload Inject is available; after Inject Pause appears; after Pause Inject is available again.",
            [
                "13-knowledge-uploaded.png",
                "14-knowledge-injected-active.png",
                "15-knowledge-paused.png",
            ],
            None,
        ),
        (
            "TC-14 - Bad password rejected",
            "On /login, submit the admin email with a wrong password.",
            "An alert is shown and the browser stays on /login.",
            ["16-staff-login-rejected.png"],
            "Figure 16: Failed staff login",
        ),
        (
            "TC-15 - Dashboard",
            "Open /admin after login.",
            "The operations dashboard chrome is present.",
            ["17-admin-dashboard.png"],
            "Figure 17: Admin dashboard",
        ),
        (
            "TC-16 - Escalations and FilterBar",
            "Open Escalations and open Add Filter.",
            "The Filters & Sort panel is visible.",
            ["18-escalations-filters.png"],
            "Figure 18: Escalations with Filters & Sort",
        ),
        (
            "TC-17 - Operator live page",
            "Open /admin/live.",
            "The operator live page chrome is present.",
            ["19-operator-live.png"],
            "Figure 19: Operator live page",
        ),
        (
            "TC-18 - Live Sessions",
            "Open /admin/sessions.",
            "The Live Sessions strip/page is present.",
            ["20-live-sessions.png"],
            "Figure 20: Live Sessions monitor",
        ),
        (
            "TC-19 - Conversation log filters",
            "Open Conversations and open Add Filter.",
            "Filter fields appear in the panel.",
            ["21-conversations-filters.png"],
            "Figure 21: Conversation log filters",
        ),
        (
            "TC-20 - Analytics filters",
            "Open Analytics and open Add Filter.",
            "The filter bar/panel is present.",
            ["22-analytics-filters.png"],
            "Figure 22: Analytics filters",
        ),
        (
            "TC-21 - Team form and FilterBar",
            "Open Team, open Add Staff, open filters.",
            "The team form and filter panel are present.",
            ["23-team-page.png"],
            "Figure 23: Team page",
        ),
        (
            "TC-22 - Create staff",
            "Create a throwaway operator through the Team form.",
            "The new name or email appears on the page.",
            ["24-team-created.png"],
            "Figure 24: New staff account created",
        ),
        (
            "TC-23 - Settings",
            "Open /admin/settings.",
            "Settings tabs or cards are present.",
            ["25-settings-page.png"],
            "Figure 25: Settings page",
        ),
        (
            "TC-24 - Telephony",
            "Open /admin/telephony.",
            "The telephony page chrome is present.",
            ["26-telephony-page.png"],
            "Figure 26: Telephony page",
        ),
        (
            "TC-25 - Talk-to-human chip",
            "Open the chat panel.",
            "The talk-to-human chip button is visible (no live operator wait).",
            ["27-chat-human-chip.png"],
            "Figure 27: Talk-to-human chip in chat",
        ),
    ]

    for title, steps, expect, shots, caption in cases:
        add_heading_plain(doc, title, level=2)
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(2)
        r = p.add_run("Steps: ")
        set_run_font(r, bold=True, size=12)
        r2 = p.add_run(steps)
        set_run_font(r2, size=12)
        p2 = doc.add_paragraph()
        p2.paragraph_format.space_after = Pt(6)
        r3 = p2.add_run("Expected result: ")
        set_run_font(r3, bold=True, size=12)
        r4 = p2.add_run(expect)
        set_run_font(r4, size=12)

        if title.startswith("TC-13"):
            captions = [
                "Figure 13: Document uploaded (waiting for Inject)",
                "Figure 14: Document Active after Inject",
                "Figure 15: Document Paused (removed from search)",
            ]
            for shot_name, cap in zip(shots, captions):
                add_figure(doc, SHOT / shot_name, cap)
        else:
            for shot_name in shots:
                add_figure(doc, SHOT / shot_name, caption)

    add_heading_plain(doc, "5. What we did not cover here")
    add_para(
        doc,
        "- Live AI answers about bank products (those are checked in other pytest / eval work).",
        space_after=2,
    )
    add_para(doc, "- Phone calling / LiveKit.", space_after=2)
    add_para(doc, "- Full operator takeover of a live escalated chat.", space_after=2)
    add_para(doc, "- Playwright or Cypress (the team chose Selenium for E2E).", space_after=8)

    add_heading_plain(doc, "6. Conclusion")
    add_para(
        doc,
        "All twenty-five Selenium cases passed on 12 December 2026. The landing page, chat widget "
        "basics, staff auth, Knowledge upload / Inject / Pause, and the wider admin portal "
        "(including Filters & Sort and Team create) worked as expected in Chrome under automation. "
        "Screenshots from the same run are included above for the report.",
        align="justify",
        first_line=True,
    )
    add_para(doc, "", space_after=16)
    add_para(doc, "Prepared for FYP documentation.", size=11, italic=True, space_after=2)
    add_para(doc, "ORION team - December 2026", size=11, space_after=2)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    target = OUT
    try:
        doc.save(target)
    except PermissionError:
        target = OUT_FALLBACK
        doc.save(target)
        print(f"Primary report locked; wrote {target.name} instead")
    print(target)
    print("bytes", target.stat().st_size)


if __name__ == "__main__":
    main()
