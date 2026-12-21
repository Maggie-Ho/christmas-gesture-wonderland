from pathlib import Path
from playwright.sync_api import sync_playwright
import time
root=Path(__file__).resolve().parents[1]
work=root/'output/film'
url='http://127.0.0.1:48785/'
def browser(p):return p.chromium.launch(executable_path=str(next(Path.home().glob('Library/Caches/ms-playwright/chromium_headless_shell-1255/*/chrome-headless-shell'))))
def pageOf(b,w,h):
 page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=True,is_mobile=True)
 page.on('pageerror',lambda e:print('err',e))
 page.on('console',lambda m:print(m.text[:200]) if m.type=='error' else None)
 return page
if __name__=='__main__':
 with sync_playwright() as p:
  b=browser(p)
  page=pageOf(b,390,844)
  page.add_init_script("""window.received=[];addEventListener('message',e=>{if(e.data?.source==='sg-card')received.push([e.data.type,performance.now()])});""")
  page.goto(url)
  page.wait_for_timeout(1300);print('host',page.evaluate('received'))
  frame=page.frames[1];print('file',frame.evaluate('[movie.videoWidth,movie.duration,movie.readyState]'))
  page.screenshot(path=str(work/'qa/host.png'),full_page=True)
  frame.locator('#tap').tap()
  time.sleep(1)
  print('playing',frame.evaluate('[movie.currentTime,movie.paused]'))
  frame.evaluate('movie.currentTime=12.8')
  page.wait_for_timeout(600)
  print('gate',frame.evaluate('[movie.currentTime,movie.paused,tap.ariaLabel]'))
  frame.locator('#tap').tap()
  page.wait_for_timeout(400)
  frame.evaluate('movie.currentTime=30.6')
  page.wait_for_timeout(1300)
  print('messages',page.evaluate('received'))
  page.screenshot(path=str(work/'qa/hostend.png'),full_page=True)
  page.goto((root/'templates/winter-night/render.html').as_uri(),wait_until='networkidle')
  print('local',page.evaluate('[movie.duration,movie.readyState]'))
  def snap(n):page.screenshot(path=str(work/f'qa/p-{n}.jpg'),quality=95)
  snap('00')
  page.locator('#tap').tap()
  for i,t in enumerate([1.3,4.5,8.6,12.78,14.32,17.7,19.91,22.1,24.11,26.38,28.95,30.92]):
   page.evaluate('(t)=>{movie.pause();movie.currentTime=t}',t)
   page.wait_for_timeout(150)
   snap('%02d'%(i+1))
   if i==3:page.locator('#tap').tap()
  page.evaluate('movie.play()')
  page.wait_for_timeout(600);snap('13')
  page.locator('#read').tap(timeout=2000);page.wait_for_timeout(600);snap('14')
  b.close()
