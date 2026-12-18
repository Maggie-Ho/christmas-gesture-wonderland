import * as THREE from 'three';
import { randomSource, smoothstep, TAU } from '../../world/visualMath';

export interface AuroraState {
  clock: { value: number };
  awaken: { value: number };
  ripple: { value: THREE.Vector3 };
}

export const giftLanding: readonly [number, number, number] = [.52, .235, 4.6];

interface GiftLight {
  illumination: { value: number };
  sheen: { value: THREE.Color };
}

const layers = [
  { z: -18, width: 45, height: 9.4, base: 6.0, seed: .9, color: 0x5effc2 },
  { z: -10, width: 39, height: 8.6, base: 7.1, seed: 2.6, color: 0x5ad8ff },
  { z: -24, width: 55, height: 9.7, base: 6.3, seed: 4.4, color: 0xb47aff }
];

const folds = `
  float curtainFold(float x, float clock, float seed) {
    return sin(x*.235 + seed + clock*.29)*2.25 + sin(x*.54 - seed - clock*.19)*.52;
  }
  float curtainBase(float x, float clock, float seed) {
    return sin(x*.15+seed)*1.32 + sin(x*.27 - clock*.37)*.43;
  }
  float pulse(vec2 p, vec3 ripple, float clock) {
    float age = clock - ripple.z;
    float wave = length(p-ripple.xy) - age*9.;
    return exp(-wave*wave*.38)*exp(-max(0.,age)*1.5);
  }`;

export function makeCurtains(state: AuroraState) {
  return layers.map(({ z, width, height, base, seed, color }, index) => {
    const reveal = { value: 0 };
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { ...state, reveal, seed: { value: seed }, tint: { value: new THREE.Color(color) } },
      vertexShader: `
        varying vec2 coord;
        varying vec3 world;
        uniform float clock, seed;
        uniform vec3 ripple;
        ${folds}
        void main() {
          vec3 p = position;
          p.z += curtainFold(p.x,clock,seed) + sin(p.x*.29 + uv.y*2.+clock*.37)*uv.y*1.05;
          p.y += curtainBase(p.x,clock,seed) + pulse((modelMatrix*vec4(p,1.)).xy,ripple,clock)*.48;
          coord = uv;
          world = (modelMatrix*vec4(p,1.)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
        }`,
      fragmentShader: `
        varying vec2 coord;
        varying vec3 world;
        uniform float clock, reveal, seed;
        uniform vec3 tint, ripple;
        ${folds}
        float filament(float f, float p) { return pow(.5+.5*sin(f+p),3.); }
        void main() {
          float x = coord.x, y = coord.y;
          float phase = x*395. + sin(x*90. + seed)*1.2 - y*(1.2+sin(x*26.)) + clock*.66;
          float rays = .27 + .36*filament(phase,0.) + .20*filament(phase*.58,1.6)
            + .17*filament(phase*1.81,clock*.36);
          float slow = .50 + .29*sin(x*36.+clock*.75+seed)+.19*sin(x*71.-clock*.55);
          float edge = exp(-pow((y-.105)*11.,2.));
          float veil = smoothstep(0.,.13,y)*pow(1.-y,2.35);
          float border = smoothstep(0.,.11,x)*(1.-smoothstep(.87,1.,x));
          float appear = (1.-smoothstep(reveal-.15,reveal,x))*smoothstep(0.,.15,reveal);
          float shimmer = pulse(world.xy,ripple,clock);
          vec3 color = mix(tint,vec3(1.,.77,.43),.43*edge);
          color = mix(color, tint.b>tint.g ? vec3(.29,.095,.8) : vec3(.09,.37,.83), smoothstep(.21,.83,y)*.66);
          float opacity = border * appear * ((veil*1.14+edge*.24)*(slow*.76+.24)*rays+shimmer*.17*veil);
          gl_FragColor = vec4(color*(1.04+.27*edge), opacity);
        }`
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 210, 12), material);
    mesh.name = `Aurora curtain ${index + 1}`;
    mesh.position.set(0, base + height / 2, z);
    mesh.frustumCulled = false;
    return { mesh, reveal };
  });
}

function makeLake(state: AuroraState, curtains: ReturnType<typeof makeCurtains>, gift: GiftLight) {
  const tints = layers.map(layer => new THREE.Color(layer.color));
  const uniforms = {
    ...state, illumination: gift.illumination, sheen: gift.sheen, tint: { value: tints },
    curtainReveal: { value: new THREE.Vector3() }
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(190, 128), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: true,
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 world;
      uniform float clock, awaken, illumination;
      uniform vec3 sheen;
      uniform vec3 tint[3], curtainReveal, ripple;
      ${folds}
      float hash(vec2 p) { return fract(sin(dot(p,vec2(91.7,241.9)))*43758.5); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      vec3 reflection(vec3 ray, float depth, float width, float base, float height, float seed, vec3 color, float reveal) {
        float t = (depth-world.z)/min(-.025,ray.z);
        float x = world.x + t * ray.x;
        t = (depth+curtainFold(x,clock,seed)-world.z)/min(-.025,ray.z);
        x = world.x + t * ray.x;
        float u = .5 + x/width;
        float y = (max(t,0.)*ray.y-base-curtainBase(x,clock,seed))/height;
        float band = smoothstep(-.1,.13,y)*pow(max(0.,1.-y),2.35);
        float open = 1.-smoothstep(reveal-.15,reveal,u);
        float rays = .53 + .23*sin(x*2.+seed)+.20*sin(x*5.5 - clock*.43);
        return color*band*rays*open*smoothstep(0.,.27,reveal)*smoothstep(0.,.12,u)*(1.-smoothstep(.89,1.,u))*step(0.,t);
      }
      void main() {
        vec3 view = normalize(cameraPosition-world);
        float fresnel = pow(1.-max(0.,view.y),3.3);
        vec2 p = world.xz;
        float streak = noise(p*vec2(.41,5.7)+vec2(clock*.08,-clock*.11));
        float fine = noise(p*vec2(2.4,15.));
        float frost = noise(p*vec2(.53,1.65)) * noise(p*vec2(.17,.46));
        vec3 ray = reflect(-view,normalize(vec3((streak-.5)*.034,1.,(fine-.5)*.046)));
        vec3 reflected = reflection(ray,-18.,45.,6.,9.4,.9,tint[0],curtainReveal.x)
          + reflection(ray,-10.,39.,7.1,8.6,2.6,tint[1],curtainReveal.y)
          + reflection(ray,-24.,55.,6.3,9.7,4.4,tint[2],curtainReveal.z);
        float vein = pow(max(0.,1.-abs(sin(p.x*.43+p.y*.87+noise(p*.31)*5.))),21.)*frost;
        float moon = exp(-abs(ray.x-.53)*22.) * exp(-abs(ray.y-.37)*8.) * (.32+.68*streak);
        vec3 ice = mix(vec3(.012,.036,.068),vec3(.069,.15,.236),fresnel*.60+frost*.35);
        ice += vec3(.039,.086,.13)*(vein*.95+fine*.18);
        ice += reflected * fresnel*(.83+streak*.49) + vec3(.35,.56,.83)*moon*.16;
        vec2 fromGift = p-vec2(${giftLanding[0]},${giftLanding[2]});
        float spill = exp(-dot(fromGift*vec2(.51,.27),fromGift*vec2(.51,.27)));
        float shimmer = pow(.36+.64*streak,2.)*(.63+.37*fine);
        ice += sheen*illumination*spill*(.11+.40*fresnel*shimmer);
        ice *= .62 + awaken*.38;
        float farShore = 1.-smoothstep(32.,94.,distance(cameraPosition,world));
        gl_FragColor = vec4(ice,farShore);
      }`
  }));
  mesh.name = 'Fresnel mirror lake';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0, -46);
  mesh.renderOrder = 0;
  return {
    mesh,
    update() {
      uniforms.curtainReveal.value.set(curtains[0].reveal.value, curtains[1].reveal.value, curtains[2].reveal.value);
    }
  };
}

function ridgeHeight(x: number, z: number) {
  const lip = 8.4 + Math.sin(x * .48) * .83 + Math.cos(x * .19) * .62;
  const bank = 7 + Math.sin(z * .25) * 1.15 + Math.sin(z * .13) * .55;
  const front = smoothstep(lip - 3.3, lip + 2.8, z);
  const side = smoothstep(bank - .9, bank + 4.6, Math.abs(x)) * (1 - smoothstep(-39, -51, z));
  const terrain = Math.max(front * .83, side * .92);
  const [landingX, landingY, landingZ] = giftLanding;
  const shoreX = (x - landingX - Math.max(0, z - landingZ) * .21) / 2.35;
  const shoreZ = Math.max(0, landingZ - z) / 1.85;
  const snowbank = -.25 + (landingY + .25) * Math.exp(-shoreX * shoreX - shoreZ * shoreZ);
  return Math.max(snowbank, -.25 + terrain * (1.05 + .22 * Math.sin(x * .74 + z * .24) + .14 * Math.sin(z * 1.03)));
}

function makeRidge(state: AuroraState, gift: GiftLight) {
  const geometry = new THREE.PlaneGeometry(89, 75, 170, 142);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, -17);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) vertices.setY(i, ridgeHeight(vertices.getX(i), vertices.getZ(i)));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { ...state, illumination: gift.illumination, sheen: gift.sheen },
    vertexShader: `
      varying vec3 p,n;
      void main() {
        p=position; n=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float awaken,clock,illumination;
      uniform vec3 sheen;
      varying vec3 p,n;
      float hash(vec2 v) { return fract(sin(dot(v,vec2(128.3,17.23)))*43758.5); }
      void main() {
        float shade = .55+.45*dot(normalize(n),normalize(vec3(-.42,.69,-.38)));
        float drifts = .5+.5*sin(p.z*2.5+sin(p.x*.7)*1.8+sin(p.x*.21)*4.);
        float grain = hash(floor(p.xz*68.));
        float twinkle = pow(grain,130.)*(.3+.7*pow(.5+.5*sin(grain*7900.+clock*.95),8.));
        vec3 snow = vec3(.101,.181,.302)*shade*(.82+.16*drifts) + twinkle*vec3(.18,.36,.48)*awaken;
        snow += exp(-abs(p.y)*8.)*vec3(.015,.046,.074);
        vec3 toGift = vec3(${giftLanding[0]},${giftLanding[1] + 1.17},${giftLanding[2]})-p;
        float bounce = max(0.,dot(normalize(n),normalize(toGift)))/(1.+dot(toGift,toGift)*1.15);
        snow += sheen*illumination*bounce*(.39+twinkle*.32);
        vec3 mist = vec3(.024,.055,.104);
        gl_FragColor = vec4(mix(snow*(.70+awaken*.30),mist,smoothstep(13.,61.,length(cameraPosition-p))),1.);
      }`
  }));
  mesh.name = 'Snowy polar ridge';
  return mesh;
}

// Drooping, irregular boughs with separate ice-blue caps built into the same instanced geometry.
function branchGeometry() {
  const random = randomSource(3775);
  const positions: number[] = [];
  const colors: number[] = [];
  const color = new THREE.Color();
  function triangle(a: number[], b: number[], c: number[], tint: number) {
    positions.push(...a, ...b, ...c);
    color.setHex(tint).multiplyScalar(.8 + random() * .26);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }
  for (let tier = 0; tier < 8; tier++) {
    const y = .38 + tier * .29;
    const width = .88 * (1 - tier / 8);
    for (let branch = 0; branch < 11; branch++) {
      const angle = branch / 11 * TAU + tier * .72 + random() * .25;
      const reach = width * (.68 + random() * .41);
      const apex = [0, y + .43, 0];
      const tip = [Math.cos(angle) * reach, y - random() * .18, Math.sin(angle) * reach];
      const left = [Math.cos(angle - .61) * reach * .59, y + .05, Math.sin(angle - .61) * reach * .59];
      const right = [Math.cos(angle + .59) * reach * .60, y + .05, Math.sin(angle + .59) * reach * .60];
      const fold = [tip[0] * .43, y + .28, tip[2] * .43];
      triangle(apex, right, fold, 0x698ca7);
      triangle(left, apex, fold, 0x9ebccc);
      triangle(fold, tip, left, 0x274a5a);
      triangle(right, tip, fold, 0x3d6376);
      triangle(left, tip, right, 0x133243);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function makePolarLandscape(state: AuroraState, curtains: ReturnType<typeof makeCurtains>, gift: GiftLight) {
  const group = new THREE.Group();
  const lake = makeLake(state, curtains, gift);
  group.add(makeRidge(state, gift), lake.mesh);
  const random = randomSource(39571);
  const count = 68;
  const needles = new THREE.InstancedMesh(branchGeometry(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .94, side: THREE.DoubleSide }), count);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.033, .073, 2.28, 6),
    new THREE.MeshStandardMaterial({ color: 0x233340, roughness: .9 }), count);
  needles.name = '68 snow-dusted arctic pines';
  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1;
    const z = 7.85 - (i >> 1) * 1.36 + random() * 1.25;
    const x = side * (7.65 + random() * (i < 14 ? 4.9 : 14.1));
    const ground = Math.max(.06, ridgeHeight(x, z));
    const size = .68 + random() * .82 + (i < 6 ? .34 : 0);
    pose.rotation.set((random() - .5) * .08, random() * TAU, (random() - .5) * .12);
    pose.scale.set(size, size * (1.20 + random() * .31), size);
    pose.position.set(x, ground, z);
    pose.updateMatrix();
    needles.setMatrixAt(i, pose.matrix);
    tint.setRGB(.51 + random() * .19, .66 + random() * .20, .78 + random() * .22);
    needles.setColorAt(i, tint);
    pose.position.y += 1.12 * pose.scale.y;
    pose.updateMatrix();
    trunks.setMatrixAt(i, pose.matrix);
  }
  group.add(needles, trunks);
  return { group, update: lake.update };
}
