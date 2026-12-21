from check import *
import base64,subprocess as sp
pkg=root/'templates/winter-night'
movie=pkg/'assets/journey.mp4'
raw=work/'decoded'
raw.mkdir(exist_ok=True)
sp.run(['ffmpeg','-y','-v','error','-i',str(movie),'-start_number','0','-q:v','1',str(raw/'%04d.jpg')],check=True)
# Two pauses in the demo correspond to the opening touch and the touch to unwrap.
# The interactive template waits indefinitely at these points.
with sync_playwright() as p:
 b=browser(p)
 page=b.new_page(viewport={'width':720,'height':1280})
 page.goto('http://127.0.0.1:48784/story-lab/composite.html',wait_until='networkidle')
 for script in ['track','magic']:page.add_script_tag(path=str(pkg/('assets/'+script+'.js')))
 page.evaluate("""()=>{
 const display=document.createElement('canvas');const overlay=snowfall(display);overlay.prepare({...sample,photos:sample.photos.map(x=>"../templates/winter-night/"+x)});
 const img=new Image(), screen=document.querySelector('canvas'), ctx=screen.getContext('2d');let prev=-1;
 window.frame=async(i,k)=>{
   if(k!==prev){img.src='../output/film/decoded/'+String(k).padStart(4,'0')+'.jpg';await img.decode();prev=k}
   const t=k/24;
   ctx.drawImage(img,0,0);overlay.render(t,i/24,Math.max(0,(i-845)/24));ctx.drawImage(display,0,0);
   for(const [tap,x,y] of [[54,360,666],[408,356,697]]){
    const z=(i-tap)/24;
    if(z<-.35||z>.48)continue;
    ctx.save();ctx.globalAlpha=z<0?1+z/.35:1-z/.48;
    ctx.beginPath();ctx.arc(x,y,Math.max(0,24+z*104),0,Math.PI*2);
    ctx.strokeStyle='#fff7da';ctx.lineWidth=2.5;ctx.stroke();ctx.fillStyle='#fff9ec46';ctx.fill();
    ctx.beginPath();ctx.arc(x,y,16,0,Math.PI*2);ctx.fillStyle='#fffcf1bf';ctx.fill();ctx.restore();
   }
   if(i>844){
    ctx.save();ctx.globalAlpha=Math.min(1,(i-844)/9);
    for(const [x,txt,fill,ink] of [[230,'再看一次','#030c22b0','#fff1cd'],[490,'拆开来信','#f8d597','#471e1c']]){
     ctx.beginPath();ctx.roundRect(x-111,1099,222,80,40);
     ctx.strokeStyle='#ffe6ad';ctx.lineWidth=1.5;ctx.fillStyle=fill;ctx.fill();ctx.stroke();
     ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle=ink;ctx.font='28px "Songti SC",serif';ctx.fillText(txt,x,1139)
    }ctx.restore()
   }
   return screen.toDataURL('image/jpeg',.965).split(',')[1]
 }
}""")
 # At 24fps, hold 54 frames at the start, then 48 between 12.792 and 12.833.
 audio='[1:a]asplit=2[a][b];[a]atrim=end=12.791667,asetpts=PTS-STARTPTS,adelay=2250:all=1[first];[b]atrim=start=12.791667,asetpts=PTS-STARTPTS,adelay=17042:all=1[second];[first][second]amix=inputs=2:normalize=0,apad=whole_dur=38[aud]'
 proc=sp.Popen(['ffmpeg','-y','-v','error','-f','image2pipe','-vcodec','mjpeg','-framerate','24','-i','-','-i',str(movie),'-filter_complex',audio,'-map','0:v','-map','[aud]','-c:v','libx264','-crf','16','-preset','fast','-vf','scale=out_range=limited:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','160k','-t','38','-movflags','+faststart',str(work/'今夜整个世界为你亮起.mp4')],stdin=sp.PIPE)
 for i in range(912):
  k=max(0,min(743,i-54 if i<361 else max(307,i-102)))
  jpeg=base64.b64decode(page.evaluate('([i,k])=>frame(i,k)',[i,k]))
  proc.stdin.write(jpeg)
  if i%120==0:print(i)
  if i in [0,85,192,255,388,495,537,588,634,683,772,810,852,889]:(work/('qa/d-%03d.jpg'%i)).write_bytes(jpeg)
 proc.stdin.close();assert proc.wait()==0
 b.close()
