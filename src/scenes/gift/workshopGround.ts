import * as THREE from 'three';
import { makeRadiance } from '../../world/SceneEffects';
import { smoothstep } from '../../world/visualMath';
import { place, shadow } from '../village/geometry';
import { makeWrappedGift } from './keepsakes';

const floorY = -2.38;
const parcels = [
  [-3.22, 1.02, .98, .31, 0], [3.27, .72, .82, -.31, 2], [-4.58, -.90, .75, .47, 1],
  [5.04, -2.31, 1.12, .17, 0], [-2.59, -4.18, .74, .60, 2], [2.51, -5.09, .88, -.36, 1],
  [.15, -5.94, .67, .14, 0]
];
const candleLayout = [
  [-3.24, 2.42, .43, .15], [3.58, 2.03, .55, .17], [-4.89, 1.56, .23, .18],
  [4.58, -.68, .38, .15], [-3.73, -3.09, .57, .16], [2.93, -3.70, .30, .17]
];

function velvetFloor(color: string, flames: THREE.Vector3[], flicker: number[]) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      glow: { value: 0 }, fogColor: { value: new THREE.Color(color) },
      flames: { value: flames }, flicker: { value: flicker }
    },
    vertexShader: `
      varying vec2 floorPoint;
      varying vec3 world;
      void main() {
        floorPoint = vec2(position.x,-position.y);
        world = (modelMatrix*vec4(position,1.)).xyz;
        gl_Position = projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec2 floorPoint;
      varying vec3 world;
      uniform vec3 fogColor,flames[6];
      uniform float glow,flicker[6];
      float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec2 p = floorPoint;
        float radius = length(p);
        if (radius >= 30.) discard;
        float fibers = noise(p*vec2(83.,18.));
        float drifts = noise(p*.65)*.64+noise(p*1.93+3.5)*.26+noise(p*6.1)*.10;
        float frost = smoothstep(.42,.72,drifts+smoothstep(3.,14.,radius)*.13)
          *(.64+.36*noise(p*22.));
        vec3 viewDir = normalize(cameraPosition-world);
        vec3 velvet = mix(vec3(.075,.007,.022),vec3(.23,.026,.067),.32+fibers*.35);
        velvet += vec3(.066,.018,.038)*pow(1.-max(0.,viewDir.y),2.);
        vec3 snow = mix(vec3(.27,.14,.19),vec3(.58,.43,.47),fibers);
        vec3 color = mix(velvet,snow,frost*.79);

        float center = exp(-dot(p,p)*.082)*(1.-frost*.22);
        color += center*vec3(.20,.072,.044)*(.29+glow*.71);
        float pool = 0., reflections = 0.;
        for (int i=0;i<6;i++) {
          vec2 offset = p-flames[i].xz;
          float reach = dot(offset,offset);
          pool += exp(-reach*1.48)*flicker[i]*(.73+.27*frost);
          vec3 toFlame = normalize(vec3(-offset.x,flames[i].y,-offset.y));
          float glint = max(0.,normalize(toFlame+viewDir).y);
          reflections += pow(glint,mix(64.,19.,frost))*flicker[i]/(1.+reach*1.6);
        }
        color += pool*vec3(.32,.133,.038)+reflections*vec3(.27,.13,.052)*(.31+fibers*.69);
        float speck = pow(hash(floor(p*74.)),19.);
        color += speck*frost*(center+pool+reflections+.13)*vec3(.35,.29,.31)
          *(1.-smoothstep(.17,.67,max(fwidth(p.x),fwidth(p.y))));
        float distanceFog = smoothstep(13.,42.,length(cameraPosition-world));
        color = mix(color,fogColor,distanceFog*.88);
        float edge = 1.-smoothstep(18.,30.,radius);
        gl_FragColor = vec4(color,edge);
      }`
  }));
  mesh.name = 'Crimson velvet and reflective frost floor';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = floorY;
  mesh.renderOrder = -5;
  return mesh;
}

export function makeWorkshopGround(fog: string) {
  const group = new THREE.Group();
  group.name = 'Snow-dusted gift workshop ground';
  const display = new THREE.Group();
  const paper = [0x9a1639, 0xc69449, 0x11694e].map((color, i) => new THREE.MeshPhysicalMaterial({
    color, roughness: .48 + i * .04,
    sheen: .78, sheenColor: [0xdf697f, 0xffd490, 0x54ad89][i],
    emissive: [0x53091f, 0x643316, 0x063b2d][i], emissiveIntensity: .27
  }));
  const ribbons = [0xf1c179, 0xaa2343, 0xeec37a].map(color => new THREE.MeshPhysicalMaterial({
    color, metalness: .28, roughness: .28, clearcoat: .55, sheen: .82,
    sheenColor: 0xffdfa6, emissive: 0x542110, emissiveIntensity: .22
  }));
  for (const [i, [x, z, size, angle, color]] of parcels.entries()) {
    const wrapped = makeWrappedGift(paper[color], ribbons[color]);
    wrapped.name = `Workshop parcel ${i + 1}`;
    wrapped.position.set(x, floorY + .016, z);
    wrapped.rotation.y = angle;
    wrapped.scale.set(size, size * (i % 3 === 0 ? 1.17 : .82), size);
    display.add(wrapped);
    shadow(group, x, z, size * 1.29, size * 1.19, .40).position.y = floorY + .008;
  }

  const wax = new THREE.MeshStandardMaterial({
    color: 0xf3d8b5, roughness: .77, emissive: 0xa94f22, emissiveIntensity: .16
  });
  const brass = new THREE.MeshPhysicalMaterial({
    color: 0xba8152, emissive: 0x4b230d, metalness: .61, roughness: .34, clearcoat: .30
  });
  const wick = new THREE.MeshStandardMaterial({ color: 0x3b1d23, roughness: .9 });
  const flameMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, .88, .28) });
  const flameGeometry = new THREE.SphereGeometry(1, 16, 12);
  const candles = candleLayout.map(([x, z, height, radius], i) => {
    const candle = new THREE.Group();
    candle.name = `Workshop candle ${i + 1}`;
    candle.position.set(x, floorY + .012, z);
    place(candle, new THREE.CylinderGeometry(radius * 1.28, radius * 1.19, .052, 22), brass, 0, .034);
    place(candle, new THREE.LatheGeometry([
      [0, .054], [radius * .92, .054], [radius, .078], [radius * .96, height - .027],
      [radius * .86, height], [radius * .50, height + .009], [radius * .27, height - .02], [0, height - .02]
    ].map(([r, y]) => new THREE.Vector2(r, y)), 22), wax);
    place(candle, new THREE.SphereGeometry(.026, 9, 7), wax, radius * .95, height - .053, .027).scale.y = 2.45;
    place(candle, new THREE.CylinderGeometry(.009, .012, .055, 7), wick, 0, height + .012);
    const flame = place(candle, flameGeometry, flameMaterial, 0, height + .115);
    const halo = makeRadiance(0xffb552);
    halo.position.copy(flame.position);
    halo.scale.setScalar(.37);
    halo.renderOrder = 3;
    candle.add(halo);
    display.add(candle);
    return { flame, halo, source: new THREE.Vector3(x, height + .115, z) };
  });
  const flicker = candles.map(() => 0);
  const floor = velvetFloor(fog, candles.map(candle => candle.source), flicker);
  group.add(floor, display);

  return {
    group,
    update(clock: number, stage: number, glow: number, camera: THREE.PerspectiveCamera) {
      floor.material.uniforms.glow.value = glow;
      for (const [i, { flame, halo }] of candles.entries()) {
        const offset = i * 1.73;
        const light = .86 + Math.sin(clock * 7.3 + offset) * .10 + Math.sin(clock * 13.2 + offset) * .04;
        flicker[i] = light * stage;
        flame.scale.set(.033 + light * .009, .073 + light * .019, .036);
        flame.rotation.z = Math.sin(clock * 6.2 + offset) * .18;
        flame.visible = stage > .01;
        halo.quaternion.copy(camera.quaternion);
        halo.material.uniforms.amount.value = flicker[i] * .52;
      }
    }
  };
}

export function makeStardustRibbons() {
  const group = new THREE.Group();
  group.name = 'Orbiting satin stardust ribbons';
  const clock = { value: 0 };
  const shimmer = { value: 0 };
  for (let i = 0; i < 3; i++) {
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 90, 9), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { clock, shimmer, phase: { value: i * 2.094 }, tint: { value: i === 1 ? new THREE.Color(0xf089a4) : new THREE.Color(0xffcc81) } },
      vertexShader: `
        uniform float clock,phase;
        varying vec2 ribbonUv;
        void main() {
          ribbonUv=uv;
          float a=phase+clock*.42+uv.x*(2.72+.15*sin(phase));
          float across=uv.y*2.-1.;
          float r=2.25+phase*.25+sin(a*1.53+phase)*.17;
          float width=(.094+.053*sin(uv.x*3.14159))*across;
          vec3 p=vec3(cos(a)*(r+width), .48+phase*.31+uv.x*.93+sin(a*1.7+phase)*.26+
            width*sin(a*2.+phase)*1.5, sin(a)*(r+width));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        uniform float clock,shimmer;
        uniform vec3 tint;
        varying vec2 ribbonUv;
        float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        void main() {
          float along=ribbonUv.x, across=abs(ribbonUv.y*2.-1.);
          float ends=sin(along*3.14159);
          float piping=exp(-pow(abs(across-.80)*11.,2.));
          vec2 beads=vec2(along*145.,ribbonUv.y*6.);
          float seed=hash(floor(beads));
          float glitter=exp(-dot(fract(beads)-.5,fract(beads)-.5)*19.)
            *pow(seed,6.)*pow(.5+.5*sin(clock*(3.+4.*seed)+seed*74.),2.);
          float weave=.64+.36*sin(along*25.+ribbonUv.y*6.-clock*2.);
          float satin=(1.-smoothstep(.10,1.,across))*.13*weave;
          gl_FragColor=vec4(tint*(.85+glitter*1.2),shimmer*ends*(satin+piping*.12+glitter*.93));
        }`
    }));
    ribbon.frustumCulled = false;
    ribbon.renderOrder = 1;
    group.add(ribbon);
  }
  return {
    group,
    update(time: number, motionClock: number, boost: number) {
      clock.value = motionClock;
      shimmer.value = smoothstep(1.9, 3.63, time) * (.83 + boost * .22);
      group.visible = shimmer.value > 0;
    }
  };
}
