from playwright.sync_api import sync_playwright
from pathlib import Path
import os
# Run against the local Next server. No AI requests reach providers.

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME_PATH'),headless=True)
 errors=[];writes=[]
 def start(w):
  p=b.new_page(viewport={'width':w,'height':860})
  p.set_default_timeout(12000)
  p.on("pageerror",lambda e:errors.append(str(e)[:130]))
  p.on("request",lambda r:writes.append(r.url.split('?')[0]) if r.method!='GET' else None)
  p.goto("http://localhost:3000/",wait_until='domcontentloaded')
  p.locator('a[href="/demo"]').first.click()
  p.get_by_text('Interactive demo',exact=True).wait_for()
  assert "Tuesday" in p.locator('body').inner_text()
  return p
 p=start(1360)
 q=start(390)
 def nav(p,key):
  p.evaluate("k=>location.hash=k",key)
  p.locator('.desk[data-view="'+key+'"]').wait_for()
  p.wait_for_timeout(240)
 def state(p):return p.evaluate("JSON.parse(sessionStorage.getItem('lift-demo-session-v1'))")
 assert len(state(p)['rows'])==30
 p.get_by_text('Log day',exact=False).first.click()
 p.fill('#ll-de-orders','41')
 p.fill('#ll-de-revenue','7900')
 p.locator('dialog[open] button[type=submit]').click()
 p.wait_for_timeout(400)
 assert len(state(p)['rows'])==31 and len(state(q)['rows'])==30
 print("visitor isolation and daily log passed")
 p.locator('.deskAction').click()
 p.fill('dialog[open] [name=offer]','Demo espresso deal')
 p.locator('dialog[open] button[type=submit]').click()
 p.get_by_text("Save current",exact=True).click()
 p.wait_for_timeout(350)
 assert len(state(p)['campaigns'])==4 and len(state(q)['campaigns'])==3
 nav(p,"library")
 assert "Demo espresso deal" in p.locator('.pl-lib').inner_text()
 p.reload()
 p.locator('.pl-lib').wait_for()
 assert len(state(p)['campaigns'])==4
 print('campaign and reload passed')
 for page in [p,q]:
  for key in 'overview history trends create posters reels publish library offers results calendar research reviews marketing festivals competitors google customers budget brand clients'.split():
   nav(page,key)
   if page.evaluate("document.documentElement.scrollWidth>innerWidth+2"):print('overflow',key,page.viewport_size)
   assert len(page.locator('.deskContent').inner_text())>100
  assert page.locator('a[href*="wa.me"]:visible').count()==0
 print('views checked',errors,writes)
 assert not writes and not errors
 p.on('dialog',lambda d:d.accept())
 p.get_by_text("Reset",exact=True).click()
 p.wait_for_timeout(1900)
 assert len(state(p)['campaigns'])==3
 print("reset passed")
 p.goto('http://localhost:3000/demo')
 p.locator('.demoBar').wait_for()

 def nav(k):
  p.evaluate("k=>location.hash=k",k)
  p.locator('.desk[data-view="'+k+'"]').wait_for()
  p.wait_for_timeout(400)
 def click(txt):p.get_by_text(txt,exact=True).first.click()
 def state():return p.evaluate("JSON.parse(sessionStorage.getItem('lift-demo-session-v1'))")
 nav('offers')
 lab=p.locator('.offerlab')
 lab.wait_for()
 def fill(n,v):lab.locator('input').nth(n).fill(str(v))
 for i,v in enumerate(['Coffee',200,120,40,5,10]):fill(i,v)
 click("Start A/B test")
 for side in ['A','B']:
  with p.expect_download() as dl:click('Download QR '+side)
  assert dl.value.path().stat().st_size>100
 for i,v in enumerate([100,10,100,10]):fill(i,v)
 click('Save reach & spend')
 fill(4,'QA1');click("Redeem A")
 fill(4,'QA2');click("Redeem B")
 click("Use A/B totals below")
 click("Save results")
 p.wait_for_timeout(300)
 print('results',state()['campaigns'][0]['draft']['results'])
 assert state()['campaigns'][0]['draft']['results']['revenue']==370
 click("Preview PDF report")
 p.keyboard.press("Escape")
 p.reload()
 p.locator(".demoBar").wait_for()
 nav("brand")
 p.locator("input[type=color]").first.evaluate("""el=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'#119944');el.dispatchEvent(new Event('input',{bubbles:true}))}""")
 click("Save client")
 p.wait_for_timeout(500)
 assert state()['client_workspaces'][0]['data']['brand']['base']=='#119944'
 assert not errors,errors
 assert not writes,writes
 p.route("**/api/*",lambda route:route.fulfill(status=429,json={}) if route.request.method=='POST' else route.continue_())
 nav('research')
 click('Research trends')
 p.get_by_text("Practice example").wait_for()
 nav('posters');click("Generate AI image")
 p.get_by_text('Sample artwork',exact=False).first.wait_for()
 nav('reels');p.locator('.lift-reel summary').filter(has_text='Voiceover').click()
 click('Generate voice')
 p.get_by_text('Sample voiceover',exact=False).first.wait_for()
 print("fallbacks passed",errors)
 b.close()
