(()=>{
 const $=s=>document.querySelector(s),video=$('#movie'),overlay=snowfall($('canvas')),tap=$('#tap');
 const music=$('#music'),nav=$('#nav'),letter=$('#letter'),status=$('#status');
 const host=window.parent===window?null:window.parent;
 const send=(type,extra={})=>host?.postMessage({source:'sg-card',type,...extra},'*');
 const text=(s,n,alt)=>typeof s==='string'&&s.trim()?Array.from(s.trim()).slice(0,n).join(''):alt;
 const safe=s=>typeof s==='string'&&!s.includes('..')&&/^(?:assets\/|\.\/|\/uploads\/|blob:|[\w-]+\.(?:webp|png|jpe?g|gif)$)/i.test(s);
 let phase='start',identity=null,clock=0,last=0,introSent=false,endedAt=0,hiddenPlaying=false,playingSince=0;
 let waiting=0;
 function draw(){
   const time=phase==='start'?0:phase==='end'?31:video.currentTime;
   overlay.render(time,clock,phase==='end'?clock-endedAt:0);
 }
 function setPhase(next){
   phase=next;nav.hidden=next!=='end';tap.hidden=next==='end';
   tap.setAttribute('aria-label',({start:'轻触水晶球，走进小镇',gift:'轻触拆开礼物',end:'圣诞快乐'})[next]||(video.paused?'继续播放':'暂停播放'));
   tap.style.cursor=next==='gift'||next==='start'?'pointer':'default';
   status.hidden=true;
 }
 function init(d){
   const id=JSON.stringify(d);if(id===identity){send('rendered');return}
   identity=id;
   const photos=(Array.isArray(d.photos)?d.photos:[d.photos]).filter(safe).slice(0,3);
   const info={to:text(d.to,6,'朋友'),photos:photos.length?photos:sample.photos,
     sender:text(d.sender,12,'想念你的人'),blessing:text(d.blessing,24,sample.blessing)};
   overlay.prepare(info);
   $('h2').textContent='亲爱的'+info.to+'，';
   $('#prose').textContent=text(d.letter,500,info.blessing);$('#name').textContent='—— '+info.sender;
   letter.hidden=true;music.inert=nav.inert=false;introSent=false;video.pause();
   if(video.currentTime>0)video.load();
   hiddenPlaying=false;clock=last=0;setPhase('start');draw();send('rendered');
 }
 function notice(msg){status.textContent=msg;status.hidden=false}
 function finish(){
   video.pause();endedAt=clock;setPhase('end');draw();
   if(!introSent){send('intro-done',{durationMs:Math.round((clock-playingSince)*1000)});introSent=true}
 }
 async function play(){
   if(video.error){notice('影片载入失败，轻触重试');video.load()}
   try{
     const start=video.play();waiting=clock;await start;
     status.hidden=true;tap.setAttribute('aria-label','暂停播放');
   }catch(e){
     if(e.name==='AbortError')return;
     notice('轻触画面继续播放');tap.setAttribute('aria-label','继续播放');
   }
 }
 function toggle(){
   if(phase==='start'){playingSince=clock;setPhase('travel');play()}
   else if(phase==='gift'){setPhase('unwrapping');play()}
   else if(video.paused)play();
   else{video.pause();notice('轻触继续');tap.setAttribute('aria-label','继续播放')}
 }
 function loop(now){
   if(document.hidden){last=0;return}
   if(last)clock+=Math.min(.12,(now-last)/1000);
   last=now;
   if(phase==='travel'&&video.currentTime>=12.77){
     video.pause();
     setPhase('gift');
   }
   if(!video.paused&&video.readyState<3&&clock-waiting>.65)notice('正在载入冬夜…');
   if(letter.hidden)draw();
   raf=requestAnimationFrame(loop);
 }
 tap.onclick=toggle;
 video.onplaying=()=>{status.hidden=true};
 video.onwaiting=()=>{waiting=clock};
 video.onended=finish;
 video.onerror=()=>notice('影片载入失败，轻触重试');
 music.onclick=()=>{
   video.muted=!video.muted;
   music.setAttribute('aria-pressed',String(!video.muted));
   music.setAttribute('aria-label',video.muted?'开启声音':'关闭声音');
 };
 $('#again').onclick=()=>{video.load();setPhase('start');draw();tap.focus({preventScroll:true})};
 $('#read').onclick=()=>{
   letter.hidden=false;$('#sheet').scrollTop=0;$('#sheet').focus({preventScroll:true});
   $('article').animate([{opacity:0,transform:'translateY(22px) scale(.965)'},{opacity:1,transform:'none'}],{duration:520,easing:'ease-out'});
   music.inert=nav.inert=true;
 };
 $('#back').onclick=()=>{letter.hidden=true;music.inert=nav.inert=false;$('#read').focus({preventScroll:true})};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!letter.hidden)$('#back').click()});
 let raf;

 document.addEventListener('visibilitychange',()=>{
   if(document.hidden){hiddenPlaying=!video.paused;video.pause();last=0;cancelAnimationFrame(raf)}
   else{if(hiddenPlaying)play();hiddenPlaying=false;raf=requestAnimationFrame(loop)}
 });
 window.addEventListener('message',e=>{
   const m=e.data;if(host&&e.source===host&&m?.source==='sg-card-host'&&m.type==='init')init(m.payload?.data||{});
 });
 if(host)send('ready');else init(sample);
 raf=requestAnimationFrame(loop);
})();
