(()=>{
'use strict';
const $=s=>document.querySelector(s);
const sky=winterSky($('canvas')), tray=$('#gallery'), music=$('#music'), viewer=$('#viewer'), reader=$('#reader');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const embedded=window.parent!==window;
const post=type=>{if(embedded)window.parent.postMessage({source:'sg-card',type},'*')};
const art=[2,4,6,5,3].map(i=>'assets/card-0'+i+'.webp');
const text=(v,max)=>typeof v==='string'?Array.from(v.trim()).slice(0,max).join(''):'';
const pic=v=>typeof v==='string' && !v.includes('..') && /^(?:assets\/|\.\/|\/uploads\/|blob:|[\w-]+\.(?:png|jpg|jpeg|webp|gif)$)/i.test(v);
let data,files=[],cards=[],current=0,angle=0,target=0,drag=null,opened=false,progress=0,clock=0,last=0,muted=false,wantsMusic=false,previous,signature;
function sound(play){
  wantsMusic=play;
  if(play)music.play().catch(()=>{});else music.pause();
}
music.onplaying=music.onpause=()=>{
  $('#sound').setAttribute('aria-pressed',String(!music.paused));
  $('#sound').setAttribute('aria-label',music.paused?'播放音乐':'暂停音乐');
};
$('#sound').onclick=()=>{muted=!music.paused;sound(!muted)};
function appear(node){
  if(!reduced)node.animate([{opacity:0,transform:'translateY(12px) scale(.94)'},{opacity:1,transform:'none'}],{duration:490,easing:'ease-out'});
}
function captions(){
  const title=opened?'星光里的回忆':(data.to?data.to+'，':'')+data.title;
  const len=Array.from(title).length;
  $('h1').textContent=title;
  $('h1').style.fontSize='min('+Math.min(8.6,78/Math.min(12,len))+'cqw,4.6cqh)';
  $('header').classList.toggle('compact',len>12);
  if(len>12){
    $('h1').style.fontSize='min(5.4cqw,2.85cqh)';
    $('h1').textContent=data.to+'，';
    $('h1').append(document.createElement('br'),data.title);
  }
  $('#sub').textContent=opened?'每一张，都藏着一个闪闪发亮的瞬间。':data.blessing;
  $('#label').textContent=opened?'拆开来信':'点亮星环';
  $('#hint').textContent=opened?(files.length>1?'左右滑动星环  ·  轻触照片放大':'轻触照片放大'):'轻触圣诞树，看看藏在星光里的礼物';
}
function init(d){
  const key=JSON.stringify(d);
  if(key===signature){post('rendered');return}
  signature=key;
  data={to:text(d.to,8),title:text(d.title,10)||'圣诞快乐',blessing:text(d.blessing,30)||'愿今夜的星光，照亮你走向新年的路。'};
  $('h2').textContent='亲爱的'+(data.to||'朋友')+'，';
  $('#message').textContent=text(d.letter,300)||data.blessing;
  $('#sign').textContent=text(d.sender,16)?'—— '+text(d.sender,16):'';
  files=(Array.isArray(d.photos)?d.photos:[d.photos]).filter(pic).slice(0,5);
  if(!files.length)files=art.slice();
  tray.replaceChildren();
  cards=files.map((src,i)=>{
    const btn=document.createElement('button'),img=new Image();
    btn.className='photo';img.alt='照片 '+(i+1);img.draggable=false;
    img.onerror=()=>{
      if(!tray.contains(btn))return;
      img.onerror=()=>{img.hidden=true;btn.textContent='✦'};
      files[i]=art[i];img.src=art[i];
    };
    img.src=src;btn.append(img);tray.append(btn);
    btn.onclick=e=>{if(!e.detail)show(i)};
    return btn;
  });
  sound(false);muted=false;drag=null;reset();sky.frame(clock,0);post('rendered');
}
function reset(){
  reader.hidden=viewer.hidden=tray.hidden=true;
  opened=false;progress=angle=target=current=0;
  captions();
}
function openRing(){
  if(opened||!data)return;
  if(!muted)sound(true);
  opened=true;tray.hidden=false;tray.style.opacity=0;
  captions();appear($('header'));
}
function openLetter(){
  if(!opened)return;
  previous=document.activeElement;reader.hidden=false;$('#scroll').scrollTop=0;
  const scroll=$('#scroll');
  function cue(){
    const more=scroll.scrollHeight>scroll.clientHeight+scroll.scrollTop+3;
    $('#paper').classList.toggle('more',more);
    $('.end').textContent=more?'上滑继续阅读 ↑':'❄';
  }
  scroll.onscroll=cue;cue();
  appear($('#paper'));$('#back').focus({preventScroll:true});
}
function show(i){
  current=(i+files.length)%files.length;
  const img=$('#viewer img');
  img.onerror=()=>{img.onerror=null;img.src=art[current]};
  img.src=files[current];img.alt='第 '+(current+1)+' 张照片';
  $('#num').textContent=(current+1)+' / '+files.length;
  $('#prev').hidden=$('#next').hidden=files.length===1;
  if(viewer.hidden)previous=document.activeElement;
  viewer.hidden=false;appear(img);$('#close').focus({preventScroll:true});
}
function dismiss(){
  reader.hidden=viewer.hidden=true;
  if(previous)previous.focus({preventScroll:true});
}
$('#prev').onclick=()=>show(current-1);
$('#next').onclick=()=>show(current+1);
$('#close').onclick=$('#back').onclick=dismiss;
viewer.onclick=e=>{if(e.target===viewer)dismiss()};
$('#again').onclick=()=>{reset();music.currentTime=0;$('#action').focus({preventScroll:true})};
$('canvas').onclick=openRing;
$('#action').onclick=()=>{if(opened)openLetter();else openRing()};
tray.onpointerdown=e=>{
  if(progress<.7||!e.isPrimary)return;
  drag={x:e.clientX,a:angle,i:cards.indexOf(e.target.closest('.photo')),delta:0};
  tray.setPointerCapture(e.pointerId);
};
tray.onpointermove=e=>{
  if(!drag||!e.isPrimary)return;
  drag.delta=e.clientX-drag.x;
  if(files.length>1)angle=target=drag.a+drag.delta/tray.clientWidth*3;
};
tray.onpointerup=e=>{
  if(!drag||!e.isPrimary)return;
  if(Math.abs(drag.delta)<8){if(drag.i>=0)show(drag.i)}
  else target=drag.a+Math.sign(drag.delta)*Math.max(1,Math.round(Math.abs(angle-drag.a)));
  drag=null;
};
tray.onpointercancel=()=>{drag=null};
document.addEventListener('keydown',e=>{
  if(!viewer.hidden||!reader.hidden){
    if(e.key==='Escape')dismiss();
    if(e.key==='Tab'){
      const group=Array.from((viewer.hidden?reader:viewer).querySelectorAll('button:not([hidden])'));
      const dir=e.shiftKey?-1:1;
      group[(group.indexOf(document.activeElement)+dir+group.length)%group.length].focus();e.preventDefault();
    }
  }
  if(!reader.hidden||!opened)return;
  const dir=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
  if(dir){if(!viewer.hidden)show(current+dir);else target-=dir}
});
function frame(ms){
  const dt=last?Math.min(.08,(ms-last)/1000):0;last=ms;
  if(viewer.hidden&&reader.hidden){
    if(!reduced)clock+=dt;
    progress=opened?(reduced?1:Math.min(1,progress+dt/1.62)):0;
    sky.frame(clock,progress);
    if(opened){
      if(!drag&&progress>=1&&!reduced&&cards.length>1)target+=dt*.19;
      angle+=(target-angle)*(reduced?1:1-Math.exp(-dt*9));
      const reveal=Math.min(1,Math.max(0,(progress-.38)/.62));
      const enter=1-(1-reveal)**3;
      tray.style.opacity=String(enter);
      const rad=Math.min(tray.clientWidth,tray.clientHeight);
      const count=cards.length;
      cards.forEach((card,i)=>{
        const a=(i+angle)*2*Math.PI/count+(count>1?(1-enter)*1.6:0);
        const z=Math.cos(a),x=Math.sin(a);
        const scale=(.72+.28*z)*enter;
        card.style.zIndex=String(Math.round((z+1)*500));
        card.style.filter='brightness(' +(.8+.2*z)+')';
        card.style.transform='translate(-50%,-50%) translate('+(x*.295*rad*enter)+'px,'+((count>1?z*.206-.015:0)*rad*enter)+'px) perspective(600px) rotateY('+(-x*31)+'deg) rotate('+x*7+'deg) scale('+scale+')';
      });
    }
  }
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange',()=>{
  last=0;
  if(document.hidden)music.pause();else if(wantsMusic)sound(true);
});
window.addEventListener('resize',()=>sky.resize());
window.addEventListener('message',e=>{
  const m=e.data;
  if(embedded&&e.source===window.parent&&m&&m.source==='sg-card-host'&&m.type==='init')init(m.payload?.data||{});
});
sky.frame(0,0);requestAnimationFrame(frame);
if(embedded)post('ready');else init({"to": "小满", "title": "圣诞快乐", "blessing": "把这一年的好时光，都挂在了树上。", "photos": ["assets/card-02.webp", "assets/card-04.webp", "assets/card-06.webp", "assets/card-05.webp", "assets/card-03.webp"], "letter": "还记得那天吗？我们绕了两条街，只为了看一棵亮着灯的圣诞树。\n\n今年，我把它搬进了你的手机。每次想起那些一起走过的夜晚，就有一颗星星亮起来。\n\n明年下第一场雪的时候，我们再去走走吧。", "sender": "阿南"});
})();
