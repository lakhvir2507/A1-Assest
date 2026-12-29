import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
    p = browser.new_page(viewport={"width": 1366, "height": 810})
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(60000)
    p.goto(os.getenv("TEST_ORIGIN", "http://localhost:3000") + "/demo", timeout=120000, wait_until="domcontentloaded")
    loc = p.locator
    loc(".ll-history").wait_for()

    def go(name):
        p.evaluate("key=>location.hash=key", name)
        loc(f'.desk[data-view="{name}"]').wait_for()
        p.wait_for_timeout(350)

    def state():
        return p.evaluate("JSON.parse(sessionStorage.getItem('lift-demo-session-v1'))")

    go("results")
    loc(".comparison strong").first.wait_for()
    assert loc(".comparison strong").count() == 3
    first = loc(".comparison").inner_text()
    loc('[aria-label="Select a campaign"]').select_option(index=1)
    assert loc(".comparison").inner_text() != first
    print("1. Comparison and campaign switch passed")
    go("history")
    p.get_by_text("Import sales CSV").click()
    def upload(line):
        loc(".growthCard input[type=file]").set_input_files({"name":"daily.csv","mimeType":"text/csv","buffer":("date,revenue,orders,new_customers,spend\n"+line).encode()})
    day = state()["today"]
    upload(day+",500,2,5,0")
    p.get_by_text("Row 2:",exact=False).wait_for()
    upload(state()["rows"][0]["day"]+",500,2,1,0")
    p.get_by_text("already logged.",exact=False).wait_for()
    upload(day+",500.51,2,1,0")
    p.get_by_text("Confirm import").wait_for()
    assert len(state()["rows"])==30
    p.get_by_text("Confirm import").click()
    p.get_by_text("Imported 1 daily entry.").wait_for()
    assert state()["rows"][0]["revenue_paise"]==50051
    print("2. Invalid, duplicate, preview and confirmed CSV passed")
    go("overview")
    loc(".health > summary").click()
    assert "/100" in loc(".health > summary").inner_text()
    assert loc(".health .growthGrid strong").count()==3
    def advice(route):
        assert route.request.post_data_json["kind"]=="health"
        route.fulfill(json={"recommendation":"Compare redemption rates next week."})
    p.route("**/api/campaign",advice)
    p.get_by_text("Explain score with AI").click()
    p.get_by_text("Compare redemption rates next week.").wait_for()
    p.unroute("**/api/campaign",advice)
    print("3. Health score and simulated AI review passed")
    go("create")
    loc(".rationale summary").click()
    loc("#gr-headline").fill("60% off")
    assert "No positive margin" in loc(".rationale").inner_text()
    loc("#gr-headline").fill("10% off")
    assert "₹90.00" in loc(".rationale").inner_text()
    loc("#gr-audience").fill("Local students")
    assert "Local students" in loc(".rationale").inner_text()
    loc(".rationale a").click()
    loc('.desk[data-view="offers"]').wait_for()
    print("4. Draft explanation, audience and loss warnings passed")
    go("overview")
    before=state()
    p.set_viewport_size({"width":375,"height":800})
    p.get_by_text("Start tour").click()
    for i in range(5):
        loc(".tourFocus").wait_for()
        assert str(i+1)+" / 5" in loc(".demoTour").inner_text()
        assert loc(".demoTour").evaluate("el=>el.getBoundingClientRect().right<=innerWidth")
        loc(".nextStep").click()
    assert not loc(".demoTour").count() and state()==before
    p.get_by_text("Start tour").click()
    loc(".tourFocus").wait_for()
    p.keyboard.press("Escape")
    loc(".demoTour").wait_for(state="hidden")
    print("5. Mobile tour, exit and unchanged sample data passed")
    go("create")
    def translate(route):
        lang=route.request.post_data_json["language"]
        copy={"Punjabi":"ਅੱਜ ਹੀ ਆਓ","Hindi":"आज ही आएँ"}.get(lang)
        if not copy:
            route.fulfill(status=429,json={})
        else:
            route.fulfill(json={"headline":copy,"caption":copy,"cta":copy,"language":lang,"recommendation":"Review the offer."})
    p.route("**/api/campaign",translate)
    for lang,code in (("Punjabi","pa"),("Hindi","hi"),("Tamil","hi")):
        loc("#gr-language").select_option(lang)
        p.get_by_text("Get AI recommendation",exact=True).click()
        if lang=="Tamil":
            p.get_by_text("Too many AI requests",exact=False).wait_for()
        else:
            p.get_by_text("Draft updated in "+lang,exact=False).wait_for()
        assert all(loc("#gr-"+k).get_attribute("lang")==code for k in ("headline","caption","cta"))
    p.get_by_text("Save current",exact=True).click()
    p.wait_for_timeout(550)
    assert state()["campaigns"][0]["draft"]["language"]=="Hindi"
    print("6. Language changes, rate-limit protection and saved copy passed")
    assert not errors, errors
    browser.close()
