from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"))
 for w in [375,1366,320]:
  p=b.new_page(viewport={"width":w,"height":768})
  errors=[]
  p.on("pageerror",lambda e: errors.append(str(e)))
  p.set_default_timeout(9000)
  p.goto("http://localhost:3000/demo")
  p.get_by_text("Plan a Tuesday offer",exact=False).first.wait_for()
  assert "Tuesday sales" in p.locator(".ll-hero-kicker").inner_text()
  assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
  p.get_by_role("tab",name="7d").click()
  p.get_by_text("Open growth assistant",exact=False).wait_for()
  p.get_by_role("tab",name="30d").click()
  p.locator(".studioLaunch").click()
  dialog=p.locator("dialog.newCampaign[open]")
  dialog.wait_for()
  assert dialog.locator("[name=day]").evaluate("e=>new Date(e.value).getUTCDay()")==2
  dialog.locator("summary").click()
  dialog.get_by_label("Ad spend").fill("500")
  dialog.get_by_label("Regular orders").fill("10")
  dialog.get_by_text("8 extra orders",exact=False).wait_for()
  assert dialog.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
  dialog.get_by_label("Discount (%)").fill("60")
  dialog.locator(".offerRisk").wait_for()
  dialog.locator("[name=item]").fill("Other")
  assert not dialog.locator(".offerCheck").count()
  p.keyboard.press("Escape")
  p.locator(".deskAction").click()
  dialog.wait_for()
  assert dialog.locator("[name=item]").input_value()=="Coffee"
  assert not errors,errors
  print("Opportunity and discount checks passed",w)
  p.close()
 b.close()
