import * as THREE from 'three';
import { randomSource, TAU } from '../../world/visualMath';
import { makeRadiance } from '../../world/SceneEffects';

export interface HearthState {
  clock: { value: number };
  firelight: { value: number };
  gust: { value: number };
  melody: { value: number };
  noteAge: { value: number };
}

export function makeHearthFire(state: HearthState) {
  const group = new THREE.Group();
  group.name = 'Layered fire, sparks and reflected hearth light';

  for (let i = 0; i < 4; i++) {
    const fire = new THREE.Mesh(new THREE.PlaneGeometry(2.75 - i * .11, 1.36 - i * .06), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { ...state, layer: { value: i } },
      vertexShader: `
        varying vec2 p;
        void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader: `
        varying vec2 p;
        uniform float clock,firelight,gust,layer;
        float hash(vec2 q){return fract(sin(dot(q,vec2(51.42,127.73)))*43758.54);}
        float noise(vec2 q){
          vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
        }
        void main(){
          float y=p.y*.5+.5;
          float x=p.x;
          float t=clock*(1.55+layer*.23);
          float fire=0., internal=0.;
          for(int i=0;i<6;i++){
            float j=float(i);
            float center=(j-2.5)*.276 + .07*sin(layer*6.+j*8.);
            float height=(.42 + .46*noise(vec2(j*1.73+layer,t*.93)) + gust*.13) * (1.-abs(center)*.35);
            float bend=(noise(vec2(j*2.1+layer+3.,y*3.6-t))-.5)*.47*y;
            float local=abs(x-center-bend);
            float width=(.19+.035*sin(j*6.9+t))*(1.-min(y/height,.96)*.84);
            float flame=(1.-smoothstep(width*.30,width,local))*(1.-smoothstep(height*.70,height,y));
            float folds=noise(vec2(x*12.+j*.7,y*6.4-t*1.95))*.60+noise(vec2(x*24.,y*12.-t*2.58))*.23;
            fire=max(fire,flame*(.52+folds*.54));
            internal=max(internal,flame*(1.-smoothstep(0.,width*.67,local))*(1.-smoothstep(.05,height*.65,y)));
          }
          float root=smoothstep(.0,.10,y)*(1.-smoothstep(.65,1.,y));
          float luminance=fire*root*firelight*(.35-layer*.062)*mix(.61,1.,smoothstep(.07,.24,y));
          vec3 col=mix(vec3(1.01,.095,.015),vec3(1.73,.56,.102),internal);
          col=mix(col,vec3(2.10,1.12,.36),smoothstep(.53,.89,internal)*.61);
          col+=vec3(.023,.068,.17)*exp(-pow((y-.085)*19.,2.));
          if(luminance<.003) discard;
          gl_FragColor=vec4(col,luminance);
        }
      `
    }));
    fire.position.set((i - 1.5) * .06, .87, -.925 - i * .114);
    fire.rotation.y = (i - 1.5) * .14;
    fire.renderOrder = 3 + i;
    group.add(fire);
  }

  const haze = makeRadiance(0xff7d29);
  haze.position.set(0, .75, -1.00);
  haze.scale.set(1.35, .86, 1);
  haze.renderOrder = 7;
  group.add(haze);
  const light = new THREE.PointLight(0xff8e39, 0, 5.1, 2);
  light.position.set(0, .80, -.30);
  const hearthBounce = new THREE.PointLight(0xffb464, 0, 5.4, 2);
  hearthBounce.position.set(0, 1.34, .87);
  const mantelLight = new THREE.PointLight(0xffc68a, 0, 4.4, 1.8);
  mantelLight.position.set(0, 2.81, -.50);
  const rugLight = new THREE.SpotLight(0xffb569, 0, 8.5, .62, .89, 2);
  rugLight.position.set(-.85, 2.73, -.66);
  rugLight.target.position.set(.72, .026, 2.38);
  group.add(light, hearthBounce, mantelLight, rugLight, rugLight.target, makeEmbers(state), makeCabinDust(state), makeNotes(state));
  return { group, haze, light, hearthBounce, mantelLight, rugLight };
}

function particleField(
  count: number, seed: number, coords: (r: () => number) => number[], parameters: THREE.ShaderMaterialParameters
) {
  const random = randomSource(seed);
  const positions: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; i < count; i++) {
    positions.push(...coords(random));
    seeds.push(random());
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1));
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...parameters,
    uniforms: { ...parameters.uniforms, dpr: { value: Math.min(globalThis.devicePixelRatio || 1, 2) } }
  }));
  points.frustumCulled = false;
  return points;
}

function makeEmbers(state: HearthState) {
  const embers = particleField(470, 5349, r => [(r() - .5) * 2.04, r(), -1.34 + r() * .39], {
    uniforms: { ...state },
    vertexShader: `
      attribute float seed;
      uniform float clock, firelight, gust, dpr;
      varying float glow,warmth;
      void main(){
        float t=fract(position.y+clock*(.29+seed*.39));
        vec3 p=position;
        p.y=.24+t*(.73+seed*.77)*(1.+gust*.4);
        p.x=p.x*(1.-.41*t)+sin(t*6.+seed*43.+clock*.65)*t*.40;
        p.z+=t*t*(.39+seed*.39);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        warmth=seed;
        glow=firelight*(1.-smoothstep(.30,1.,t))*smoothstep(0.,.16,t)*(.46+.38*sin(seed*86.+clock*5.))*(.59+gust*.28);
        gl_PointSize=clamp((12.+seed*44.)/max(1.,-eye.z),1.1,8.)*dpr*(1.+gust*.27);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying float glow,warmth;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);
        vec3 c=mix(vec3(1.8,.22,.03),vec3(2.1,1.2,.49),warmth);
        gl_FragColor=vec4(c,exp(-r*4.8)*glow);
      }`
  });
  embers.renderOrder = 8;
  return embers;
}

function makeCabinDust(state: HearthState) {
  return particleField(640, 9311, r => [(r() - .5) * 12, r() * 4.6, -2.82 + r() * 12], {
    uniforms: { ...state },
    vertexShader: `
      attribute float seed;
      uniform float clock, firelight, dpr;
      varying float glow;
      void main(){
        vec3 p=position;
        p.x+=sin(clock*.42+seed*40.)*.16;
        p.y=mod(p.y+clock*(.035+seed*.082),4.6);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float d=-eye.z;
        float pool=exp(-length(p-vec3(0.,1.86,-.2))*.46);
        glow=(.04+firelight*.58)*pool*smoothstep(.95,3.4,d)*(.63+.37*sin(clock*1.4+seed*52.));
        gl_PointSize=clamp((10.+seed*56.)/max(1.,d),1.15,8.)*dpr;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying float glow;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(1.32,.77,.28,exp(-dot(p,p)*4.9)*glow);
      }`
  });
}

export function makeNotes(state: HearthState) {
  const notes = particleField(46, 65044, r => [r() * TAU, r(), r()], {
    uniforms: { ...state },
    vertexShader: `
      attribute float seed;
      uniform float clock,melody,noteAge,dpr;
      varying float glow,glyph;
      void main(){
        float burstStep=seed*.85;
        bool burst=position.z>.36;
        float age=burst ? (noteAge-burstStep)*.43 : fract(position.y+clock*(.28+.13*seed));
        float t=clamp(age,0.,1.);
        float angle=position.x + t*2.7;
        float r=(.11+t*.88)*(burst ? 1.55 : .75);
        vec3 p=vec3(.20+cos(angle)*r,2.36+t*(1.43+.52*seed),-1.12+sin(angle)*r*.52);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        glow=smoothstep(0.,.115,age)*(1.-smoothstep(.65,1.,age))*(burst ? .96 : melody*.63);
        glyph=seed;
        gl_PointSize=clamp((100.+seed*86.)/max(1.,-eye.z),11.,30.)*dpr;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying float glow,glyph;
      float noteHead(vec2 p){
        p=vec2(p.x*.89+p.y*.456,-p.x*.456+p.y*.89);
        return 1.-smoothstep(.77,1.13,length(p*vec2(4.7,7.0)));
      }
      float rect(vec2 p,vec2 size){
        return 1.-smoothstep(0.,.052,max(abs(p.x)-size.x,abs(p.y)-size.y));
      }
      void main(){
        vec2 p=(gl_PointCoord*2.-1.)*vec2(1.,-1.);
        p.x+=p.y*(glyph-.5)*.66;
        float paired=step(.55,glyph);
        float d=noteHead(p-vec2(mix(-.14,-.48,paired),-.49));
        d=max(d,rect(p-vec2(mix(.032,-.31,paired),-.035),vec2(.027,.418)));
        float note=noteHead(p-vec2(.27,-.37));
        note=max(note,rect(p-vec2(.438,.074),vec2(.028,.415)));
        note=max(note,rect(vec2(p.x,p.y-p.x*.14)-vec2(.062,.439),vec2(.391,.056)));
        d=max(d,mix(rect(vec2(p.x,p.y+p.x*.87)-vec2(.251,.42),vec2(.225,.039)),note,paired));
        float haze=exp(-dot(p,p)*3.8)*.078;
        gl_FragColor=vec4(2.08,1.29,.49,(d*.91+haze)*glow);
      }`
  });
  notes.name = 'Floating golden musical notes';
  notes.renderOrder = 9;
  return notes;
}
