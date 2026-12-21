from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,base64,subprocess,time
root=Path(__file__).resolve().parents[1]
dest=root/'output/film'
out=root/'templates/winter-night/assets'
test='--test' in sys.argv
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=str(next(Path.home().glob('Library/Caches/ms-playwright/chromium_headless_shell-1255/*/chrome-headless-shell'))))
 page=b.new_page()
 page.goto('http://127.0.0.1:48784/story-lab/composite.html')
 def grab(n):return base64.b64decode(page.evaluate('i=>composite(i)',n))
 if test:
  for k in [0,19,26,32,42,52,134,143,148,155,311,356,360,365,373,398,441,518,619,742]:
   (dest/'qa'/('c-%03d.jpg'%k)).write_bytes(grab(k))
 else:
  cmd=['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','-','-vf','scale=out_color_matrix=bt709:out_range=limited,format=yuv420p,eq=contrast=1.055:saturation=1.14:brightness=-0.008','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-preset','fast','-crf','17','-maxrate','4300k','-bufsize','5800k','-g','48','-movflags','+faststart',str(dest/'silent.mp4')]
  pipe=subprocess.Popen(cmd,stdin=subprocess.PIPE)
  for k in range(744):
   data=grab(k);pipe.stdin.write(data)
   if not k%120:print(k)
  pipe.stdin.close();assert pipe.wait()==0
  subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(dest/'silent.mp4'),'-frames:v','1','-q:v','1',str(out/'cover.jpg')],check=True)
 b.close()
