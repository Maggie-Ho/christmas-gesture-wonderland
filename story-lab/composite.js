const can=document.querySelector('canvas'), c=can.getContext('2d',{alpha:false});
const {PI,sin,cos,pow,exp,sqrt}=Math, TAU=PI*2;
const S=(a,b,t)=>{const r=Math.max(0,Math.min(1,(t-a)/(b-a))); return r*r*(3-2*r)};
let seed=17;
const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
const motes=Array.from({length:600},()=>[rnd(),rnd(),rnd(),rnd()]);
function stops(g,s){s.forEach(([pos,color])=>g.addColorStop(pos,color));return g}
function grad(x,y,X,Y,s){return stops(c.createLinearGradient(x,y,X,Y),s)}
function radial(x,y,r,s){return stops(c.createRadialGradient(x,y,0,x,y,r),s)}
function orb(x,y,r,fill,stroke,w=1,ry=r){
 c.beginPath();c.ellipse(x,y,r,ry,0,0,TAU);
 if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
}
function glow(x,y,r,color,a=1){
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=a;
 orb(x,y,r,radial(x,y,r,[[0,color],[.22,color+'66'],[1,color+'00']]));c.restore()
}
function flare(x,y,r,a=1){
 c.save();c.globalAlpha*=a;glow(x,y,r*1.45,'#ffd07c',.62);
 c.translate(x,y);c.fillStyle='#fff9e9';c.beginPath();
 for(let j=0;j<16;j++){let l=j%2?.05:j%4?.32:j%8?.93:1.2;c.lineTo(r*l*cos(j*PI/8),r*l*sin(j*PI/8))}
 c.closePath();c.fill();c.restore()
}
function metal(w){
 return grad(-w,0,w,0,[[0,'#392530'],[.038,'#b67a46'],[.09,'#49302c'],[.24,'#bb7742'],[.34,'#fff4ca'],[.42,'#c98a4d'],[.64,'#6e3b23'],[.80,'#e8b76a'],[.86,'#ffdf9b'],[.94,'#81543d'],[1,'#291827']])
}
function brass(y,w,h,d,col){
 c.beginPath();c.ellipse(0,y,w,d,0,PI,0,true);c.lineTo(w,y+h);
 c.ellipse(0,y+h,w,d,0,0,PI);c.closePath();c.fillStyle=col||metal(w);c.fill();
 c.lineWidth=1.5;c.strokeStyle='#381f18';c.stroke();
 c.beginPath();c.ellipse(0,y+2,w,d,0,0,PI);c.strokeStyle='#fff2bfd4';c.stroke()
}
function globe(t,img){
 const push=S(.08,2.23,t),z=1+push**2*2.55;
 c.fillStyle=grad(0,0,0,1280,[[0,'#030a20'],[.23,'#0a2040'],[.58,'#20486b'],[.734,'#816265'],[.755,'#314467'],[.82,'#192e51'],[1,'#060c21']]);
 c.fillRect(0,0,720,1280);
 glow(315,559,475,'#699eda',.68);
 for(const [x,y,r,l] of motes){
  if(l>.7){const Y=982+y**2*190;orb(720*x,Y,r*38,'#a7ccfb19',null,1,Math.max(.6,r*1.6));continue}
  if(l<.11){
   const Y=928-y*y*470;glow(720*x,Y,r*75+11,'#f89344',.39);orb(720*x,Y,r*22+3,'#ffc97b53','#ffd58d55');
  }else if(r>.98)flare(720*x,y*940,11,l);
  else orb(720*x,y*940,.55+r**4*2.2,'#fff1cfa0');
 }
 c.save();c.translate(360,591+49*push);c.scale(z,z);
 orb(0,384,375,radial(0,378,355,[[0,'#01061afc'],[1,'#02051c00']]),null,1,66);
 glow(0,369,360,'#fea04d',.16);
 // The glass boundary acts as a travelling aperture over the moving 3D street.
 const r=295;
 c.save();orb(0,0,r);c.clip();
 const width=612+108*S(0,.255,push);
 c.drawImage(img,-width/(2*z),(-width*8/9+43*(1-push)) /z,width/z,width*16/(9*z));
 c.fillStyle=radial(-12,-12,r+15,[[0,'#9cf2ff00'],[.65,'#91deff00'],[.81,'#c9edff16'],[.906,'#314d7947'],[.95,'#aae4ff69'],[1,'#fff3bbdd']]);
 c.fillRect(-300,-300,600,600);
 for(const [x,y,a,k] of motes.slice(0,167)){
   orb(600*x-300,((y+t*(.02+.08*k))*600)%600-300,.5+a**3*2,'#fff7dcba')
 }
 c.restore();
 orb(0,0,r,null,'#fbf0dacc',2.2);orb(0,0,r-6,null,'#c5e6ff55',1.4);
 c.save();c.globalCompositeOperation='screen';
 for(const [a,b,rd,th,al] of [[3.48,4.83,274,11,.58],[3.3,4.69,283,2,.92],[5.05,5.74,277,6,.4],[.14,.86,277,5,.53],[2.12,2.79,281,6,.52]]){
  c.beginPath();c.arc(0,0,rd,a,b);c.lineCap='round';c.strokeStyle=grad(rd*cos(a),rd*sin(a),rd*cos(b),rd*sin(b),[[0,'#ffffff00'],[.5,'#ffffff'],[1,'#ffffff00']]);c.lineWidth=th;c.globalAlpha=al;c.stroke()
 }
 c.rotate(-.62);c.globalAlpha=.72;orb(-17,-237,107,grad(0,-264,0,-208,[[0,'#fffdf697'],[1,'#ffffff00']]),null,1,26);
 c.restore();flare(-152,-251,33);flare(250,154,19);
 // Turned brass and midnight enamel plinth
 orb(0,224,205,'#654339','#f7e5ad',2,20);
 brass(219,208,13,22);brass(231,214,9,22);
 brass(241,201,77,24,grad(-200,0,200,0,[[0,'#261723'],[.26,'#4a3734'],[.5,'#172338'],[.83,'#33242c'],[1,'#1a1018']]));
 brass(244,202,4,23);brass(307,204,7,24);
 brass(315,215,12,24);brass(327,227,12,24);brass(340,234,12,24);
 for(let k=-32;k<=32;k++){
  const a=k/32*1.53,x=217*sin(a),y=335+24*cos(a);
  orb(x,y,3.1*cos(a)+.2,'#ffd394','#603312',.9,3.8)
 }
 for(let side of [-1,1]){c.save();c.scale(side,1);
  for(let k=0;k<8;k++){c.save();c.translate(117+k*10,293-.19*k*k);c.rotate(-.14*k);
   c.rotate(-.65);orb(0,-8,2.9,'#d5a55a',null,0,9);c.rotate(1.55);orb(0,8,2.2,'#d5a55a',null,0,8);c.restore()
  } c.restore()
 }
 for(let k=-1;k<=1;k+=2)flare(k*97,300,9);
 flare(-115,359,16);flare(133,252,9);
 c.restore()
}
function img(n,i){const image=new Image();image.src='../output/film/raw'+n+'/'+String(i).padStart(4,'0')+'.jpg';return image.decode().then(()=>image)}
window.composite=async i=>{
 const t=i/24;
 const layers=i<132?[0]:i<=157?[0,1]:i<353?[1]:i<=368?[1,2]:[2];
 const [base,next]=await Promise.all(layers.map(j=>img(j,i)));
 if(t<2.23)globe(t,base);else c.drawImage(base,0,0);
 if(next){c.globalAlpha=t<10?S(5.65,6.41,t):S(14.87,15.28,t);c.drawImage(next,0,0);c.globalAlpha=1}
 if(t>5.2&&t<7.3){
   const u=(t-5.2)/2.1;
   for(let i=0;i<176;i++){
    const [a,b,j,k]=motes[i],v=u-.31*j;
    const x=865-1000*v+24*b*j,y=868-555*sin(v*PI*.84)+k*j*73;
    c.globalAlpha=(1-j)*S(0,.22,u)*(1-S(.69,1,u));
    if(!i)flare(x,y,31);else orb(x,y,1+a*2.6,'#ffdf9b')
   } c.globalAlpha=1;
 }
 if(t>14.2&&t<16.4){
  const v=t-15.09,pulse=exp(-v*v*(v<0?15:6));
  c.fillStyle='rgba(255,240,201,'+pulse+')';c.fillRect(0,0,720,1280);
  glow(360,760,850,'#ffcd71',pulse*.8);
  for(let i=0;i<360;i++){
    const [a,b,k,j]=motes[i];const d=(v+.37)*810*(.15+b), x=360+d*cos(TAU*a),y=780+d*sin(TAU*a)*1.5;
    c.globalAlpha=S(-.47,-.14,v)*(1-S(.12,1.1,v))*k;
    if(j>.89)flare(x,y,9+k*14);else orb(x,y,1+k*4,'#fff3bc')
  }c.globalAlpha=1;
 }
 c.fillStyle=radial(360,593,809,[[0,'#00051a00'],[.47,'#02051b00'],[.85,'#01041867'],[1,'#010314b5']]);c.fillRect(0,0,720,1280);
 return can.toDataURL('image/jpeg',.957).split(',')[1]
};
