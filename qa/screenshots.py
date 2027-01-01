"""Capture the two README views from a fresh, offline copy of the Hebrew demo."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist" / "preview"


def capture(page, name):
    page.mouse.move(0, 0)
    page.evaluate("document.fonts.ready")
    height = page.evaluate("document.documentElement.scrollHeight")
    page.set_viewport_size({"width": 1350, "height": height})
    page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.evaluate("document.documentElement.scrollHeight <= innerHeight")
    page.screenshot(path=OUT / name, animations="disabled")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("BROWSER"))
        page = browser.new_page(
            viewport={"width": 1350, "height": 1156},
            locale="he-IL",
            timezone_id="Asia/Jerusalem",
            reduced_motion="reduce",
            offline=True,
        )
        page.clock.install(time="2026-11-15T08:23:00Z")
        page.goto((ROOT / "Makor-Demo-HE.html").as_uri())
        page.locator(".fact").filter(has_text="בחדר 204").click()
        assert page.locator("#citation mark").inner_text() == "בחדר 204"
        capture(page, "triage.png")

        page.set_viewport_size({"width": 1350, "height": 950})
        page.locator('button[data-act="page"][data-id="book"]').first.click()
        page.locator('[data-act="example"]').filter(has_text="תחנת האיסוף").click()
        page.locator("#ask [type=submit]").click()
        citation = page.locator(".evidence button")
        assert "סעיף 1 · גרסה 1.0" in citation.inner_text()
        capture(page, "policy.png")
        citation.click()
        assert "רכזת ההסעות" in page.locator("dialog .hit").inner_text()
        browser.close()
    print(OUT)


if __name__ == "__main__":
    main()
