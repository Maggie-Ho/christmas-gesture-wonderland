// Off-line camera rig. The client-facing player needs only the resulting film.
import * as T from 'three';
import {Engine} from '/src/core/Engine.ts';
import {portals} from '/src/scenes/SceneRegistry.ts';
import {restingInput as idle} from '/src/scenes/LookAround.ts';
import {SnowGlobeScene} from '/src/scenes/SnowGlobeScene.ts';
import {GiftWorkshopScene} from '/src/scenes/GiftWorkshopScene.ts';
import {ParticleTreeScene} from '/src/scenes/ParticleTreeScene.ts';
import {AuroraNightScene} from '/src/scenes/AuroraNightScene.ts';
import {CarouselScene} from '/src/scenes/CarouselScene.ts';
const engine=new Engine(document.querySelector('#render'),true), cam=engine.camera;
const {sin,cos,PI}=Math, mix=T.MathUtils.lerp, S=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const context=i=>({group:new T.Group(),camera:cam,portal:portals[i],reducedMotion:false,openBlessing(){}});
const scene=(C,i)=>{const ctx=context(i);engine.scene.add(ctx.group);return new C(ctx)};
const shot=Number(new URL(location.href).searchParams.get('s'));
let update, t=0, origin=0, markers=[];
const vec=(...v)=>new T.Vector3(...v);
const view=(p,a,fov,roll=0)=>{
  cam.position.set(...p);cam.lookAt(...a);cam.rotateZ(roll);
  cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
};
const project=o=>{const v=o.getWorldPosition(vec()).project(cam);return [(1+v.x)*.5,(1-v.y)*.5].map(x=>+x.toFixed(5))};
const step=engine.startManual(()=>{});
function path(nodes){
 const times=nodes.map(v=>v[0]);
 const curves=nodes[0].slice(1).map((_,i)=>new T.CubicInterpolant(times,nodes.map(k=>k[i+1]),1));
 return t=>curves.map(c=>c.evaluate(t)[0]);
}
function animate(node,len){
 for(let i=0;i<Math.round(len*30);i++)node.update(1/30,idle);
}
const ready=(async()=>{
  const world=shot===1?3:1;
  await engine.preloadBackdrops([portals[world].theme.backdrop]);
  engine.theme=portals[world].theme;
  engine.bloom.strength=shot===2?.42:.44;
  engine.scene.children.filter(o=>o.isLight).forEach(o=>{o.base=o.intensity;o.intensity*=shot===1?.79:.62;});
  engine.fog.density=.017;
  if(shot===0){
    const town=scene(SnowGlobeScene,1);
    const route=path([
     // seconds, camera, optical axis, lens, roll
     [0, -2,5.4,21, 0,2.4,-1,53,0],
     [1.3,-1.2,3.7,17,0,2.35,-2,58,0],
     [2.6,.1,2.05,10, .35,2.3,-3,70,.018],
     [3.4,.65,2.65,6.8, 2.25,2.8,-6,67,-.015],
     [4.45,2.25,4.25,1.2, 2.6,3.45,-7.5,59,-.055],
     [5.25,3.6,5.45,-.7,4.85,4.48,-8,62,-.04],
     [5.92,4.4,7.5,-2, 5.9,12,-10,68,-.03],
     [6.55,4.7,9.1,-2.8, 6,18,-11,68,0]
    ]);
    animate(town,3.95);
    town.garlands.group.children[2].visible=false;
    update=(time,dt)=>{
      town.update(dt,idle);
      town.railway.update(2.12+time,4+time,1,cam,town.pixels.value);
      const k=route(time);view(k.slice(0,3),k.slice(3,6),k[6],k[7]);
      town.pixels.value=innerHeight/(2*Math.tan(cam.fov*PI/360));
      markers=[project(town.railway.group.children[0])];
    };
  }else if(shot===1){
    origin=5.48;
    const sky=scene(AuroraNightScene,3), workshop=scene(GiftWorkshopScene,2);
    const parcel=sky.gift.group.getObjectByName('Foreground Christmas gift');
    parcel.children[0].visible=false;
    parcel.children[1].position.y+=.34;
    parcel.children[1].scale.multiplyScalar(1.2);
    const box=workshop.box.group;
    parcel.add(box);workshop.context.group.visible=false;
    const key=new T.PointLight(0xffcf79,2,3);key.position.set(-.7,1,.9);parcel.add(key);
    const rim=new T.PointLight(0x6edaff,2.8,4);rim.position.set(1,1,-.6);parcel.add(rim);
    animate(sky,2.1);animate(workshop,1.3);
    const flight=path([
      [5.48,0,2,11, -2,16,-14,68,-.032],
      [6.6,0,2.1,11, -3,10,-15,63,-.012],
      [7.7,-.45,2.45,11.5, -4.75,6.8,-8,55,.015],
      [8.6,-.8,2.05,11.8, -1.95,4.87,-2,55,.033],
      [9.45,-.5,1.48,11.3, .65,4.35,2.9,67,.025],
      [10.1,.05,1.95,10.2, .45,3.35,4.2,65,-.017],
      [10.88,.88,2.5,9.1, .6,2.1,4.3,60,-.04],
      [11.67,1.65,1.55,7.94,.52,.87,4.6,52,0],
      [12.82,1.63,1.17,7.57,.52,.66,4.6,48,0],
      [13.64,1.32,1.16,7.38,.52,.76,4.6,49,0],
      [14.42,.74,1.35,6.65,.52,1,4.6,54,.022],
      [15.32,.53,1.67,5.18,.52,1.13,4.61,72,.055]
    ]);
    update=(time,dt)=>{
      sky.update(dt,idle);
      const age=1.3+Math.max(0,time-12.85)*1.08;
      workshop.update(Math.max(0,age-workshop.time),idle);
      box.position.set(0,.365,0);box.rotation.y=-.10;
      box.scale.setScalar(.34);
      workshop.light.intensity*=.12;
      const k=flight(time);view(k.slice(0,3),k.slice(3,6),k[6],k[7]);
      sky.moon.update(cam,1);
      box.updateWorldMatrix(true,true);
      workshop.core.quaternion.copy(box.getWorldQuaternion(new T.Quaternion())).invert().multiply(cam.quaternion);
      markers=[project(sky.flight.group),project(box)];
    };
  }else{
    origin=14.7;
    const town=scene(SnowGlobeScene,1), tree=scene(ParticleTreeScene,0), fair=scene(CarouselScene,5);
    const ride=new T.Group();engine.scene.add(ride);ride.position.set(-4.05,.05,4.65);ride.scale.setScalar(.52);
    ride.add(fair.ride.turntable,fair.finialHalo,fair.bounce);
    fair.context.group.visible=false;
    animate(town,4.6);animate(fair,5);
    town.garlands.group.position.z=-12;town.garlands.group.visible=false;
    town.stalls.forEach((s,i)=>s.group.position.x*=1.25);
    town.lamps[2].group.visible=false;
    town.lamps[0].group.visible=false;
    tree.tree.material.fragmentShader=tree.tree.material.fragmentShader.replace('hue*(1.4+size*1.7)','hue*vec3(3.7,.58,.63)*(0.64+size*.7)');
    const root=tree.context.group;root.position.set(0,2.39,-2.25);
    tree.lake.visible=false;tree.reflection.visible=false;
    town.tree.group.visible=false;
    const pink=new T.PointLight(0xff638f,0,9);pink.position.set(0,1.8,-1);engine.scene.add(pink);
    const move=path([
     [14.7,-.38,1.25,2.75,0,.95,-2.25,76,0],
     [15.6,-.85,1.36,4.35,0,1.23,-2.25,74,-.03],
     [17,-.87,1.76,7.32,0,3.6,-2.25,70,-.035],
     [18.6,-.92,2.28,10.4,0,4.28,-2.25,64,0],
     [20.8,-.44,3.2,10.8,0,4.24,-2.25,62,0],
     [23.4,1.94,3.91,10.4,0,4.2,-2.25,63,.016],
     [24.55,2.5,4.3,11.1,0,4.28,-2.25,64,.018],
     [26.5,2.25,5.45,16,0,5.62,-2.25,68,.008],
     [28.5,.4,6.55,20.5,0,7.55,-2.25,66,0],
     [31,-.56,6.9,22.5,0,7.85,-2.25,64,0]
    ]);
    update=(time,dt)=>{
      town.update(dt,idle);tree.update(dt,idle);fair.update(dt,idle);
      const k=move(time);view(k.slice(0,3),k.slice(3,6),k[6],k[7]);
      tree.reflection.visible=false;
      const grow=S(15.72,18.05,time);
      town.garlands.group.visible=false;
      town.tree.group.visible=grow>.001;
      town.tree.group.scale.set(grow*1.025,grow*1.145,grow*1.025);
      town.tree.group.getObjectByName('Double-layered Bethlehem star').visible=false;
      town.treeLights.material.uniforms.amount.value*=1.43;
      town.lamps[2].group.visible=false;town.lamps[0].group.visible=false;
      tree.topper.radiance.quaternion.copy(cam.quaternion);
      const shine=S(23.6,27,time);
      town.cottages.forEach((house,i)=>{house.glass.emissiveIntensity*=.1+1.42*S(23.85+i*.12,24.53+i*.12,time)});
      town.garlands.strings.forEach(g=>g.material.uniforms.amount.value*=.09+shine);
      for(const l of town.lamps){l.glass.emissiveIntensity*=.32+.93*shine;l.halo.material.uniforms.amount.value*=.25+shine}
      pink.intensity=28*S(15,18,time);
      ride.visible=true;
      ride.position.x=-3.94;
      ride.position.z=5.35;
      ride.scale.setScalar(.42);
      engine.scene.children.filter(o=>o.isLight&&o.base).forEach(o=>o.intensity=o.base*(.26+.47*shine));
      town.chapel.glass.emissiveIntensity*=.13+shine;
      town.stalls.forEach(s=>s.glass.emissiveIntensity*=.18+shine);
      tree.topper.radiance.material.uniforms.amount.value*=.75;
      fair.bounce.intensity*=.2;
      markers=[tree.topper.group,...tree.baubles].map(project);
    };
  }
  update(origin,0);for(let j=0;j<5;j++)step(.25);
  t=origin;
})();
window.boot=ready;
window.capture=(time)=>{
 const n=Math.max(1,Math.ceil((time-t)*30-.001)),dt=(time-t)/n;
 for(let i=0;i<n;i++){t+=dt;update(t,dt)}
 step(dt*n);
 return [markers,engine.renderer.domElement.toDataURL('image/jpeg',.953).split(',')[1]];
};
