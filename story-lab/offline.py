from pathlib import Path
import base64
from check import root,work,browser,pageOf,sync_playwright
pkg=root/'templates/winter-night'
def uri(f,mime):return 'data:'+mime+';base64,'+base64.b64encode((pkg/f).read_bytes()).decode()
s=(pkg/'render.html').read_text()
s=s.replace('<link rel="stylesheet" href="assets/style.css">','<style>'+(pkg/'assets/style.css').read_text()+'</style>')
for script in ['track','magic','play']:
 js=(pkg/f'assets/{script}.js').read_text()
 if script=='magic':
  js='const embeddedArt={'+','.join('"'+x+'":"'+uri(x,'image/webp')+'"' for x in ['assets/card-02.webp','assets/card-04.webp','assets/card-06.webp'])+'};\n'+js.replace('img.src=src','img.src=embeddedArt[src]||src').replace('img.src=sample.photos[i]','img.src=embeddedArt[sample.photos[i]]')
 s=s.replace(f'<script src="assets/{script}.js"></script>','<script>'+js+'</script>')
s=s.replace('assets/cover.jpg',uri('assets/cover.jpg','image/jpeg')).replace('assets/journey.mp4',uri('assets/journey.mp4','video/mp4'))
f=work/'星环圣诞-点击体验.html';f.write_text(s)
with sync_playwright() as p:
 b=browser(p);page=pageOf(b,390,844);page.goto(f.as_uri(),wait_until='networkidle')
 print('File loaded',page.evaluate('[movie.duration,movie.readyState]'))
 page.locator('#tap').tap();page.wait_for_timeout(240)
 page.evaluate('movie.currentTime=12.78')
 page.wait_for_function('tap.ariaLabel==="轻触拆开礼物"',timeout=5000)
 page.locator('#tap').tap()
 page.evaluate('movie.currentTime=19.74')
 page.wait_for_timeout(330)
 page.screenshot(path=str(work/'qa/standalone.png'))
 page.evaluate('movie.currentTime=30.78')
 page.wait_for_timeout(700)
 assert page.locator('#read').is_visible()
 b.close()
