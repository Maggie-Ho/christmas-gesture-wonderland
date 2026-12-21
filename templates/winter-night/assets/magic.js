function snowfall(canvas){
 const c=canvas.getContext('2d'), {PI,cos,sin,exp}=Math, TAU=PI*2;
 const S=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
 const span=(t,a,b,d)=>S(a,a+d,t)*(1-S(b-d,b,t)),mix=(a,b,p)=>a+(b-a)*p;
 const serif='"Songti SC","STSong","Noto Serif CJK SC",serif';
 const cream='#fff4d3',gold='#f8d489',white='#fff9ea';
 function resize(){
   const ratio=Math.min(1.5,Math.max(.8,(canvas.clientWidth||720)*(window.devicePixelRatio||1)/720));
   canvas.width=Math.round(720*ratio);canvas.height=Math.round(1280*ratio);
   c.setTransform(canvas.width/720,0,0,canvas.height/1280,0,0);
 }
 resize();
 if(canvas.isConnected)window.addEventListener('resize',resize);
 let data,images=[],letters=[],seed=5271;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 const dots=Array.from({length:650},()=>[rand(),rand(),rand(),rand()]);
 const sprite=document.createElement('canvas');sprite.width=sprite.height=96;
 const s=sprite.getContext('2d'),p=s.createRadialGradient(48,48,0,48,48,48);
 [[0,'#fff7d8'],[.13,'#ffd77cad'],[.44,'#ffa1342a'],[1,'#ffc97900']].forEach(([x,v])=>p.addColorStop(x,v));
 s.fillStyle=p;s.fillRect(0,0,96,96);
 function spark(x,y,r,alpha=1){
  c.save();c.globalAlpha*=alpha;c.translate(x,y);c.drawImage(sprite,-2*r,-2*r,4*r,4*r);
  c.fillStyle='#ffffeb';c.beginPath();
  for(let i=0;i<8;i++){
   const l=i%2?.105*r:i%4?r*1.28:r;
   c.lineTo(l*cos(i*PI/4),l*sin(i*PI/4))
  }
  c.fill();c.restore()
 }
 function face(g,px,spacing,font=serif){
  g.font=px+'px '+font;g.textAlign='center';g.textBaseline='middle';
  if('letterSpacing' in g)g.letterSpacing=spacing+'px';
 }
 function type(msg,y,size,space,color=white,width=614,font=serif){
  c.save();face(c,size,space,font);c.shadowColor='#060e27eb';c.shadowBlur=13;c.shadowOffsetY=2;
  c.fillStyle=color;c.fillText(msg,360+space/2,y,width);c.restore()
 }
 function pass(a,fn){if(a<=0)return;c.save();c.globalAlpha*=a;fn();c.restore()}
 function skyShade(top,bottom){
  const g=c.createLinearGradient(0,0,0,1280);
  g.addColorStop(0,'rgba(2,8,25,'+top+')');g.addColorStop(.41,'#00041b00');
  g.addColorStop(.61,'#00041b00');g.addColorStop(1,'rgba(2,6,23,'+bottom+')');
  c.fillStyle=g;c.fillRect(0,0,720,1280)
 }
 function prepare(d){
  data=d;
  images=d.photos.map((src,i)=>{
    const img=new Image();img.onerror=()=>{img.onerror=null;img.src=sample.photos[i]};img.src=src;return img;
  });
  const stencil=document.createElement('canvas');stencil.width=720;stencil.height=152;
  const ink=stencil.getContext('2d');face(ink,103,12);ink.fillText(data.to,366,79,528);
  const pixels=ink.getImageData(0,0,720,152).data;letters=[];
  for(let y=0;y<152;y+=3)for(let x=0;x<720;x+=3){
   if(pixels[(y*720+x)*4+3]>35)letters.push([x,y,rand(),rand(),rand()]);
  }
 }
 function invitation(msg,y,clock){
  const k=.62+.28*sin(clock*2.8);spark(360,y-62,14+k*8,.9);
  type(msg,y,29,6,cream);
  c.strokeStyle='#ffdb9499';c.lineWidth=1.3;
  for(const side of [-1,1]){
   c.beginPath();c.moveTo(360+side*31,y-62);c.lineTo(360+side*81,y-62);c.stroke();
  }
 }
 function ornament(img,x,y,r,k,tm){
  c.save();c.translate(x,y);c.rotate(.076*sin(1.7*tm)*(1-k));
  const metal=c.createLinearGradient(-r,0,r,0);
  ['#99532d','#ffd885','#fff2cc','#b67125','#ffefa3','#cc8034'].forEach((t,i)=>metal.addColorStop(i/5,t));
  c.lineWidth=1.7;c.strokeStyle='#ffe3ae';c.beginPath();c.moveTo(0,-r-6);c.lineTo(-sin(tm)*7,-r-40-k*730);c.stroke();
  c.beginPath();c.arc(0,-r*1.1,r*.056+2,0,TAU);c.stroke();
  c.fillStyle=metal;c.fillRect(-r*.105,-r*1.094,r*.21,.142*r);
  c.beginPath();c.arc(0,0,r,0,TAU);c.shadowColor='#331129aa';c.shadowBlur=22;c.fill();c.shadowBlur=0;
  c.beginPath();c.arc(0,0,r*.96,0,TAU);c.clip();
  const L=Math.min(img.naturalWidth,img.naturalHeight);
  if(L)c.drawImage(img,(img.naturalWidth-L)/2,(img.naturalHeight-L)/2,L,L,-r,-r,2*r,2*r);
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,'#ffffff00');g.addColorStop(.73,'#ffffff00');g.addColorStop(.915,'#45112f49');g.addColorStop(1,'#fff6d990');
  c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);
  c.strokeStyle='#fff6da96';c.lineWidth=r*.022;c.lineCap='round';
  c.beginPath();c.arc(0,0,r*.835,3.67,4.2);c.stroke();
  c.restore();spark(x-.67*r,y-.74*r,6+15*k);
 }
 function memories(t){
  const n=images.length, gap=6.15/n;
  const f=Math.min(positions.length-1.001,Math.max(0,(t-18)*6)),j=Math.floor(f);
  const items=images.map((img,i)=>{
    const age=(t-18.98-i*gap)/gap;
    const k=span(age,0,1,.245);
    const [x,y]=positions[j][i].map((v,k)=>mix(v,positions[j+1][i][k],f-j));
    return {img,k,i,x:mix(x,360+9*sin(age*PI*2),k),y:mix(y,642+8*cos(age*PI*2),k)};
  }).sort((a,b)=>a.k-b.k);
  for(const {img,k,i,x,y} of items){
   if(k>0){
    c.fillStyle='rgba(5,6,29,'+(.45*k)+')';c.fillRect(0,0,720,1280);
    for(let l=0;l<58;l++){
     const [a,b,v]=dots[l],angle=TAU*a+t*.33,R=234+v*86;
     spark(x+R*cos(angle),y+R*sin(angle),2+6*b,k*(.48+.47*sin(l*8+t*3)))
    }
   }
   const scale=span(t,18.26+i*.12,26,.48);
   if(scale>.01)ornament(img,x,y,(32+192*k)*scale,k,t+i)
  }
 }
 function fire(x,y,start,time,r,colors){
  const t=time-start;
  if(t<-.76||t>2.38)return;
  c.save();c.globalCompositeOperation='lighter';
  if(t<0){
   const Y=y+705*t*t;
   const line=c.createLinearGradient(0,Y,0,Y+105);
   line.addColorStop(0,'#fff4b4');line.addColorStop(1,'#fff2c400');
   c.fillStyle=line;c.fillRect(x,Y,2,105);spark(x,Y,8);c.restore();return
  }
  const v=1-exp(-t*2.63),fall=t*t*38;
  for(let i=0;i<170;i++){
    const [u,a,b,j]=dots[i],theta=u*TAU;
    const radius=r*(.31+.69*Math.sqrt(a));
    const X=radius*cos(theta),Y=radius*sin(theta);
    const opacity=Math.min(1,1-S(.6,1.5+b*.84,t))*(.76+.23*sin(j*33+t*16));
    const tail=Math.max(0,t-.27-j*.18);
    const end=1-exp(-tail*2.63);
    c.strokeStyle=colors[i%3];c.lineWidth=1.6+b*2.3;
    c.globalAlpha=opacity*.89;c.beginPath();c.moveTo(x+X*end,y+Y*end+tail*tail*38);c.lineTo(x+X*v,y+Y*v+fall);c.stroke();
    c.globalAlpha=opacity;
    c.fillStyle=cream;c.fillRect(x+X*v,y+Y*v+fall,2.6,2.6)
  }
  spark(x,y,81,exp(-7*t));c.restore()
 }
 function render(t,clock,after=0){
  c.clearRect(0,0,720,1280);c.globalAlpha=1;
  const beginning=1-S(0,.52,t);
  if(t<2.23){
   pass(beginning,()=>{
    type('A CHRISTMAS WISH',103,20,6,gold,475,'Georgia,serif');
    type('今夜，整个世界',169,49,4);
    type('为你亮起',235,55,8,cream);
    invitation('轻触水晶球',1122,clock);
    spark(208,338,19+sin(clock*2)*8);spark(603,753,13+sin(clock*3)*6)
   });
   const zoom=1+S(.08,2.23,t)**2*2.55;
   type(data.to,591+49*S(.08,2.23,t)+300*zoom,34*zoom,5,cream,163*zoom)
  }
  pass(span(t,2.05,5.75,.61),()=>{
    skyShade(0,.82);type('有一趟列车，正驶向你的冬天。',1089,31,3)
  });
  pass(span(t,6.55,10.04,.62),()=>{
    skyShade(0,.76);type('捎上星光，也捎上我的想念。',1089,31,3)
  });
  pass(span(t,11.7,13.45,.49),()=>{
    skyShade(.24,.8);type('一份给'+data.to+'的礼物',264,40,4,white,538);
    invitation('轻触拆开',1082,clock);spark(349,535,13+sin(clock*4)*6)
  });
  if(t>=18.25&&t<26)memories(t);
  pass(span(t,17.4,25.46,.72),()=>{
    skyShade(.35,.85);type('这一年，最想珍藏的是这些瞬间。',1092,31,3)
  });
  if(t>=24.5){
   const peach=['#ffac80','#e98a75','#f8d993'],blue=['#6ec6ff','#aec9f4','#ffbde1'];
   const T=t-25.4;
   const elapsed=after;
   const showTime=T+elapsed;
   for(let loop=Math.max(0,Math.floor(showTime/6)-1);loop<=Math.floor((showTime+.76)/6);loop++){
    const n=showTime-6*loop;
    fire(167,318,.12,n,205,peach);fire(563,292,1.56,n,198,blue);
    fire(85,172,3.3,n,171,peach);fire(627,448,4.51,n,193,peach)
   }
   pass(S(25.78,27.02,t),()=>skyShade(.27,.84));
   const gathered=S(25.68,28.12,t);
   if(gathered>0){
    c.save();c.fillStyle='#ffefb4';c.globalCompositeOperation='lighter';
    for(const [x,y,a,b,k] of letters){
      const f=S(.01+.42*b,.88+.12*b,gathered);
      const px=mix(360+sin(a*41)*380*k,x,f),py=mix(566+b*183,203+y,f);
      c.globalAlpha=gathered*(.4+.46*sin(a*50+clock*2)**2)*(1-f*.54);
      c.fillRect(px,py,2.4,2.4)
    }c.restore()
   }
   pass(S(27.1,28.15,t),()=>{
    type(data.to,282,103,12,cream,528);type('MERRY CHRISTMAS',151,24,6,gold,530,'Georgia,serif')
   });
   pass(S(27.75,28.85,t),()=>{
    const a=Array.from(data.blessing);
    const lines=a.length<=17?[data.blessing]:[a.slice(0,Math.ceil(a.length/2)).join(''),a.slice(Math.ceil(a.length/2)).join('')];
    lines.forEach((line,i)=>type(line,409+i*52,32,2.4,white,582));
    type('—  '+data.sender+'  —',990,32,5,cream,468)
   });
  }
  c.save();c.globalCompositeOperation='lighter';
  for(let i=0;i<96;i++){
    const [a,b,r,v]=dots[i];const x=a*750-15+12*sin(1.7*clock+a*40),y=(b*1280+clock*(24+v*36))%1280;
    c.globalAlpha=(.3+sin(2*clock+b*35)*.24)*(.55+.45*v);c.fillStyle=white;
    c.beginPath();c.arc(x,y,.7+r**3*3.7,0,TAU);c.fill()
  }c.restore()
 }
 return {prepare,render};
}
