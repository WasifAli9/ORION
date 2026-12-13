"""Automated test case IDs: `@pytest.mark.atc("ATC-01", "FR2.1")` links a test to the SDS (Chapter 5)
and to the requirement it verifies. Every run ends with a table of ATC results."""

import pytest

RESULTS: list[tuple[str, str, str, str]] = []


def pytest_configure(config):
    config.addinivalue_line("markers", "atc(case_id, requirement): automated test case ID and its requirement")


def pytest_collection_modifyitems(items):
    for item in items:
        if marker := item.get_closest_marker("atc"):
            item.user_properties += [("atc", marker.args[0]), ("requirement", marker.args[1])]


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    report = (yield).get_result()
    marker = item.get_closest_marker("atc")
    if marker and (report.when == "call" or report.outcome != "passed"):
        RESULTS.append((marker.args[0], marker.args[1], report.outcome.upper(), item.nodeid))


def pytest_terminal_summary(terminalreporter):
    if not RESULTS:
        return
    terminalreporter.section("Automated test cases (ATC)")
    for case_id, requirement, outcome, nodeid in sorted(RESULTS):
        terminalreporter.write_line(f"{case_id:<7} {requirement:<20} {outcome:<7} {nodeid}")
    passed = sum(1 for r in RESULTS if r[2] == "PASSED")
    terminalreporter.write_line(f"ATC runs: {len(RESULTS)}, passed: {passed}, failed: {len(RESULTS) - passed}")
