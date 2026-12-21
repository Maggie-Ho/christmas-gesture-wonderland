// The eight-tier tree, spiral ribbons and three-armed galaxy share one set of points.
// Positions are projected in CSS pixels. Only the texture atlas and canvas use device pixels.
function winterSky(canvas) {
  const ctx=canvas.getContext('2d'), tau=Math.PI*2, sin=Math.sin, cos=Math.cos;
  let seed=4211, w,h,u,cx,cy;
  const rand=()=> (seed=(1664525*seed+1013904223)>>>0)/4294967296;
  const smooth=v=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v)};
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;u=Math.min(w,h*.53);cx=w/2;cy=h*.526;
    const d=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);
  }
  function spark(color,star=false){
    const el=document.createElement('canvas');el.width=el.height=96;
    const c=el.getContext('2d');c.translate(48,48);
    const g=c.createRadialGradient(0,0,0,0,0,48);
    for(const [v,a] of [[0,'ff'],[.11,'f8'],[.22,'9a'],[.47,'35'],[1,'00']])g.addColorStop(v,color+a);
    c.fillStyle=g;c.fillRect(-48,-48,96,96);
    if(star){
      c.fillStyle='#fffbe0';c.beginPath();
      for(let i=0;i<16;i++){
        const a=i*tau/16, r=i%2?4:i%4?23:44;
        c.lineTo(cos(a)*r,sin(a)*r);
      }
      c.fill();
    }
    return el;
  }
  const lights=['#ffd598','#ff84a6','#ff4b86','#fff4d7','#ffbfd7'].map(c=>spark(c));
  const star=spark('#ffb964',true),pink=spark('#d42e6f');
  function draw(tex,x,y,size,alpha){
    ctx.globalAlpha=Math.min(1,Math.max(0,alpha));ctx.drawImage(tex,x-size*.5,y-size*.5,size,size);
  }
  const snow=Array.from({length:165},()=>[rand(),rand(),rand(),rand()]);
  const points=Array.from({length:3300},(_,i)=>{
    const tier=rand()**1.18, a=rand()*tau, b=rand(), v=rand();
    const ribbon=i<950;
    const r=ribbon?(1-tier)*.367+.012:(1-tier)*(.263+.122*((tier*8)%1))*(.2+.8*b**.32)+.005;
    const angle=ribbon?tier*tau*(i%2?4.2:4.65)+(i%2?0:2.43)+v*.05:a;
    const spread=.035+rand()**.82*.66;
    return {tier,angle,r,spread,arm:i%3*tau/3+spread*8.1+(b-.5)*1.12,
      y:.383-tier*.814+(v-.5)*(ribbon?.016:.037),v,b,
      tex:ribbon?lights[i%2?0:3]:lights[1+Math.floor(rand()*4)],ribbon};
  });
  function frame(time,opening){
    const m=smooth(opening),flash=sin(Math.PI*m);
    ctx.clearRect(0,0,w,h);ctx.globalCompositeOperation='lighter';
    for(const [a,b,s,k] of snow){
      const y=(b+time*(.009+.032*k))%1;
      draw(s>.95?star:lights[3],w*a+14*sin(time*.55+b*50),y*h,(.005+.02*s*s)*u,.35+.32*sin(k*65+time*1.6));
    }
    draw(pink,cx,cy,u*.95,.55);
    const base=cy+u*.4;
    ctx.save();ctx.translate(cx,base);ctx.scale(1,.175);
    draw(lights[1],0,0,u*1.24,.38*(1-m));
    for(let j=0;j<3;j++){
      ctx.globalAlpha=(.49-j*.13)*(1-m);ctx.strokeStyle='#ffad9a';ctx.lineWidth=1.3;
      ctx.beginPath();ctx.ellipse(0,0,u*(.32+j*.062+.012*sin(time+j)),u*.33,0,0,tau);ctx.stroke();
    }
    ctx.restore();
    for(const p of points){
      const t=smooth((m-p.b*.16)*1.2);
      const a=p.angle+time*.34+t*2.5;
      const z=sin(a)*p.r, depth=1+z*.22;
      const ga=p.arm+time*.16+flash*1.3;
      const spread=p.spread+flash*p.v*.23;
      const x=cos(a)*p.r*depth*(1-t)+cos(ga)*spread*t;
      const y=(p.y+z*.093+.003*sin(time+p.angle))* (1-t)
         + (sin(ga)*spread*.54+(p.v-.5)*.13-cos(ga)*spread*.16)*t;
      const glow=.62+.38*sin(time*(1.3+p.v*2)+p.b*90);
      const size=u*(.006+.012*p.v+.014*p.v**8)*(1+z*.95)*(p.ribbon?1.12:.9)*(1-.25*t);
      const alpha=(.38+glow*.62)*(.74+.69*z)*(1-.38*t);
      const X=cx+x*u,Y=cy+y*u;
      draw(p.tex,X,Y,size,alpha);
      if(p.b>.984)draw(star,X,Y,size*(1.6+glow*1.5),glow*(1-.7*m));
      if(m<.92 && p.v>.66 && p.y>.05){
        const ripple=sin((Y+time*18)*.54);
        draw(p.tex,X+ripple*5,base+Math.abs(base-Y)*.74,size*1.2,.23*alpha*(1-m));
      }
    }
    // A pair of fine luminous filaments winds around the front of the tree.
    if(m<1)for(let j=0;j<2;j++){
      ctx.beginPath();let last=false;
      for(let i=0;i<=340;i++){
        const k=i/340,a=k*tau*(j?4.2:4.65)+(j?0:2.43)+time*.34;
        const r=(1-k)*.367+.012,z=sin(a)*r;
        const x=cx+u*cos(a)*r*(1+z*.22),y=cy+u*(.383-.814*k+z*.093);
        if(last && z>0)ctx.lineTo(x,y);else ctx.moveTo(x,y);
        last=z>0;
      }
      ctx.strokeStyle=j?'#ffcc76':'#ff99ae';
      for(const [width,alpha] of [[.022,.12],[.009,.27],[.0026,.92]]){
        ctx.lineWidth=u*width;ctx.globalAlpha=alpha*(1-m)**7;ctx.stroke();
      }
    }
    if(m<1){
      const y=cy-u*.452+u*.45*m;
      draw(lights[0],cx,y,u*.42,.58*(1-m));
      draw(star,cx,y,u*(.20+.018*sin(time*2)),1-m);
      draw(lights[3],cx,y,u*.085,1-m);
    }
    if(flash>.001)draw(lights[0],cx,cy,u*(1+flash),flash**4*.85);
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  resize();return {resize,frame};
}
