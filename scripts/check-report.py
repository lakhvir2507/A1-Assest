# Run from project root with Chrome, Playwright, PyMuPDF, OpenCV and NumPy. Uses simulated campaign storage.
from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess
js="""const fs=require('fs'),ts=require('typescript');for(let p of ['components/dashboard/BrandKit','components/dashboard/Report','components/dashboard/Offers','components/dashboard/Results'])console.log('window.modules["'+p.split('/').pop()+'"]=(()=>{let exports={};'+ts.transpileModule(fs.readFileSync(p+'.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText+';return exports})()')"""
code=subprocess.check_output(['node','-e',js]).decode()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe',headless=True)
 p=b.new_page(viewport={'width':390,'height':830})
 p.set_default_timeout(4000)
 p.on('pageerror',lambda e:print('error',str(e)[:130]))
 p.route('**/*',lambda r:r.fulfill(path='public/images/hero-neighborhood.png') if 'neighborhood' in r.request.url else r.fulfill(content_type="text/html",body='<div id="root"></div>'))
 p.goto('http://localhost:5111')
 for f in ['react','react-dom']:p.add_script_tag(path='node_modules/'+f+'/umd/'+f+'.development.js')
 p.add_script_tag(content="""window.modules={Desk:{usePage:()=>"results"},react:React,'react-dom':ReactDOM};window.require=x=>window.modules[x.split('/').pop()];
 window.record={id:'c0ffee12-1000',draft:{headline:"Coffee",pack:{message:"hello"}},status:"Active"};
 modules.client={createClient:()=>({from:()=>({select(){return this},eq(k,v){if(k.includes('revision'))this.rev=v;return this},is(){return this},order(){return {data:[record]}},update(v){this.val=v;return this},single(){if(this.rev!==record.draft.revision)return {error:true};Object.assign(record,this.val);return {data:{id:record.id}}}})})};
 modules["qrcode.react"]=(()=>{const module={exports:{}};"""+Path("node_modules/qrcode.react/lib/index.js").read_text(encoding="utf8")+";return module.exports})()"+';'+code)
 p.evaluate("ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(modules.Results.default,{owner:'test',name:'Flora Cafe'}))")
 def click(txt): p.get_by_text(txt,exact=True).first.click()

 lab=p.locator('.offerlab')
 lab.wait_for()
 def fill(n,v):lab.locator('input').nth(n).fill(str(v))
 for i,v in enumerate(['Coffee',200,120,40,5,21]):fill(i,v)
 assert lab.locator('button').first.is_disabled()
 fill(5,20)
 click("Start A/B test")
 import cv2,numpy as np
 for s in ['A','B']:
  with p.expect_download() as down:click('Download QR '+s)
  img=cv2.imdecode(np.frombuffer(down.value.path().read_bytes(),np.uint8),1)
  data=cv2.QRCodeDetector().detectAndDecode(img)[0]
  print(data[:20])
  assert 'LL-C0FFEE12-'+s in data
 for i,v in enumerate([100,10,100,10]):fill(i,v)
 click('Save reach & spend')
 fill(4,'T1')
 click('Redeem A')
 fill(4,'t1')
 click('Redeem B')
 assert 'already been counted' in lab.inner_text()
 fill(4,'T2')
 click('Redeem B')
 print(lab.locator('p').all_text_contents()[:3])
 assert 'Offer A leads' in lab.inner_text()
 p.on("dialog",lambda d:d.accept())
 click('Use A/B totals below')
 assert p.locator('#rs2-revenue').input_value()=='350'
 assert p.locator('#rs2-costs').input_value()=='240'
 click('Save results')
 click('Refresh')
 lab.wait_for()
 assert 'Receipt history (2)' in lab.inner_text()
 assert p.evaluate("record.draft.pack.message")=='hello'
 print('mobile width',lab.evaluate('e=>[e.clientWidth,e.scrollWidth]'))
 click("Preview PDF report")
 p.locator("dialog").wait_for()
 import pymupdf
 doc=pymupdf.open(stream=p.pdf(format="A4",print_background=True),filetype="pdf")
 text=" ".join(page.get_text() for page in doc)
 print(len(doc),ascii(text[:440]))
 assert "90.00" in text and "450.0%" in text and "Redeem A" not in text
 click('Close')
 p.evaluate("record={...record,draft:{...record.draft,revision:'external'}}")
 fill(4,'T3')
 click('Redeem A')
 assert 'Couldn' in lab.inner_text()
 print('passed')
 b.close()
