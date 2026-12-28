"""Run against the local Next server. Uses only the sample cafe."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
    for width in (1366, 375, 320):
        page = browser.new_page(viewport={"width": width, "height": 768})
        page.set_default_timeout(15000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto("http://localhost:3000/demo", wait_until="domcontentloaded")
        find = page.locator
        find(".ll-history").wait_for()
        assert find(".ll-history tbody tr").count() == 7
        assert find(".ll-kpis").bounding_box()["y"] < find(".ll-hero-banner").bounding_box()["y"]
        assert find(".ll-scale span").count() == 5
        assert find(".ll-scale").inner_text().startswith("₹")
        assert find(".ll-bar-track .ll-bar-gap").count() == 1
        assert find(".ll-bar-track .ll-bar-zero").count() >= 4
        find(".ll-bar-wrap").first.press("End")
        assert "No data" in find(".ll-chart-readout").inner_text()
        find("#metric-data-revenue").press("ArrowRight")
        assert "₹" not in find(".ll-scale").inner_text()
        for days in (7, 90, 30):
            find("#range-data-"+str(days)).click()
            assert find(".ll-bar-wrap").count() == days
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert find(".ll-bar-wrap").first.bounding_box()["width"] > 0
        find(".ll-history button").first.click()
        find("dialog[open]").wait_for()
        page.keyboard.press("Escape")
        find(".ll-view-all").click()
        find('.desk[data-view="history"]').wait_for()
        assert find(".ll-history tbody tr").count() == 30
        assert not find("#range-data").is_visible()
        if width < 961:
            find(".deskTop button").click()
        find(".toolMode input").check()
        find(".rail h2 button").filter(has_text="Growth").click()
        find('.rail a[href="#reviews"]').click()
        find('.desk[data-view="reviews"]').wait_for()
        page.keyboard.press("Control+k")
        search = find(".find input")
        search.fill("Overview")
        search.press("Enter")
        find('.desk[data-view="overview"]').wait_for()
        assert find(".ll-history tbody tr").count() == 7
        assert not errors, errors
        print("Chart, keyboard, filters, edit, history and navigation passed at", width)
        page.close()
    browser.close()
