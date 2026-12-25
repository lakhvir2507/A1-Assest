from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess
js="""const fs=require('fs'),ts=require('typescript');for(let p of ['components/dashboard/CheckSetup','app/workspace/Team','app/workspace/Schedule','components/dashboard/VideoGenerator','components/dashboard/Social','components/dashboard/BrandKit','components/dashboard/Reel','components/dashboard/Poster','components/dashboard/Publish','app/workspace/Workspace'])console.log('window.modules["'+p.split('/').pop()+'"]=(()=>{let exports={};'+ts.transpileModule(fs.readFileSync(p+'.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText+';return exports})()')"""
code=subprocess.check_output(['node','-e',js]).decode()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe',headless=True)
 p=b.new_page(viewport={'width':390,'height':830})
 p.set_default_timeout(4000)
 p.on('pageerror',lambda e:print('error',str(e)[:130]))
 p.route('**/*',lambda r:r.fulfill(path='public/images/hero-neighborhood.png') if 'neighborhood' in r.request.url else r.fulfill(content_type="text/html",body='<div id="root"></div>'))
 p.goto('http://localhost:5111')
 for f in ['react','react-dom']:p.add_script_tag(path='node_modules/'+f+'/umd/'+f+'.development.js')
 p.add_style_tag(path='app/workspace/work.css')
 p.add_script_tag(content="window.modules={Desk:{usePage:()=>null,workTabs:[]},react:React,client:{inDemo:()=>false,createClient:()=>({from:()=>({select(){return this},eq(){return {data:[]}}})})}};window.require=x=>window.modules[x.split('/').pop()];"+code)
 render="ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(modules.Workspace.default,{owner:'test',instagram:{id:'test',username:'demo',account:'1234'},automation:{id:'test',sender:'12345',language:'en_US',template:'demo'},name:'Flora Cafe',city:'Banga',item:'Coffee'}))"
 p.evaluate(render)
 print('rendered')
 def click(t):p.get_by_text(t,exact=True).first.click()
 import tempfile
 p.on("dialog",lambda d:d.accept())
 click("Team")
 p.get_by_text("Calendar access").wait_for()
 click("Instagram")
 p.locator('textarea').fill('QA')
 p.locator('[name=url]').fill("https://example.com/media.mp4")
 p.locator('[name=when]').fill("2035-01-01T10:00")
 click("Review schedule")
 click("Cancel schedule")
 assert 'cancelled' in p.locator('body').inner_text()
 p.get_by_label("Delivery").select_option("manual")
 caption="\u0a15\u0a3e\u0a2b\u0a40, "+"coffee "*25
 p.locator('textarea').fill(caption)
 p.locator('[name=when]').fill("2035-01-02T10:00")
 click("Add reminder")
 with p.expect_download() as cal:click("Download calendar")
 text=cal.value.path().read_bytes().decode().replace("\r\n ","")
 assert caption.replace(",","\\,") in text and "TRIGGER:-PT10M" in text
 click("Mark posted")
 assert 'posted manually' in p.locator('body').inner_text()
 print("Queue and calendar passed")
 click("Calendar")
 click("Create week")
 click("AI video · Wan 2.1")
 import json,base64,re
 prompt='Coffee "sunrise"\n%print 1'
 p.get_by_label("Video prompt").fill(prompt)
 with p.expect_download() as notebook:click("Download AI notebook")
 nb=json.loads(notebook.value.path().read_bytes())
 assert nb['metadata']['accelerator']=='GPU'
 cell=nb['cells'][-1]['source']
 compile(cell,'notebook','exec')
 assert base64.b64decode(re.search(r'b64decode\("([^"]+)"',cell)[1]).decode()==prompt
 with p.expect_file_chooser() as chooser:click("Import generated MP4")
 print("Notebook, prompt and clip import passed")
 with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as work:
  clip=str(Path(work)/'sample.mp4')
  subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i','testsrc2=size=432x768:rate=16','-t','5','-c:v','libx264','-pix_fmt','yuv420p',clip],check=True)
  chooser.value.set_files({'name':'sample.mp4','mimeType':'video/mp4','buffer':Path(clip).read_bytes()})
  p.wait_for_timeout(600)
 p.wait_for_timeout(800)
 click("Create 15s reel")
 with p.expect_download(timeout=33000) as dl:p.get_by_text("Download reel").click(timeout=30000)
 print(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=width,height,duration,codec_name',str(dl.value.path())]).decode())
 b.close()
