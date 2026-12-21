from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,sys,time,json
root=Path(__file__).resolve().parents[1]
work=root/'output/film'
test='--test' in sys.argv
def run(p):
 b=p.chromium.launch(executable_path=str(next(Path.home().glob('Library/Caches/ms-playwright/chromium_headless_shell-1255/*/chrome-headless-shell'))),args=['--use-gl=angle','--use-angle=metal','--enable-webgl','--ignore-gpu-blocklist','--disable-gpu-vsync'])
 for i,(a,z,probes) in enumerate([(0,157,[0,1.5,2.6,3.4,4.15,4.7,5.35,5.9,6.42]),(132,368,[5.5,6.35,7.5,8.2,8.9,9.45,9.9,10.3,11,11.8,12.8,13.6,14.35,14.8,15.2]),(353,744,[14.71,15.48,16.2,17,18.2,19.3,21,23,24.6,25.5,26.5,28,30.8])]):
  if str(i) not in sys.argv and len(set(sys.argv)&set('012')):continue
  page=b.new_page(viewport={'width':720,'height':1280})
  page.on('pageerror',lambda e:print('error',e))
  page.on('console',lambda m:print('err',m.text[:180]) if m.type=='error' else None)
  page.goto('http://127.0.0.1:48971/story-lab/frame.html?s='+str(i),wait_until='networkidle')
  page.evaluate('window.boot')
  dest=work/('qa' if test else 'raw'+str(i));dest.mkdir(exist_ok=True)
  tr={};ts=time.time()
  for j,sec in enumerate(probes if test else [k/24 for k in range(a,z+1)]):
   data,jpg=page.evaluate('(time)=>capture(time)',sec)
   frame='%d-%02d'%(i,j) if test else '%04d'%round(sec*24)
   (dest/(frame+'.jpg')).write_bytes(base64.b64decode(jpg))
   tr[frame]=data
   if test or j%60==0:print(frame,round(time.time()-ts,2),sec,data[:2] if test else '')
  (dest/('track%d.json'%i)).write_text(json.dumps(tr))
  page.close()
 b.close()
with sync_playwright() as p:run(p)
