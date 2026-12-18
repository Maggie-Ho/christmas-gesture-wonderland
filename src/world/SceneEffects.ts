import * as THREE from 'three';
import { randomSource, smoothstep, TAU } from './visualMath';

export function positionSceneCamera(
  camera: THREE.PerspectiveCamera, yaw = 0, vertical = 0, distance = 1
) {
  const framing = Math.max(1, 0.78 / camera.aspect);
  const radius = 14.9 * framing * distance;
  camera.position.set(Math.sin(yaw) * radius, 2.0 + vertical, Math.cos(yaw) * radius);
  camera.lookAt(0, 1.47, 0);
  camera.updateMatrixWorld();
}

export function makeFloorSeal(color: THREE.ColorRepresentation, radius = 4.18) {
  const group = new THREE.Group();
  const coords: THREE.Vector3[] = [];
  function line(a: number, r: number, b: number, s: number) {
    coords.push(new THREE.Vector3(Math.sin(a) * r, 0, Math.cos(a) * r));
    coords.push(new THREE.Vector3(Math.sin(b) * s, 0, Math.cos(b) * s));
  }
  for (const r of [0.33, 0.57, 0.82, 0.94, 0.975, 1]) {
    for (let i = 0; i < 144; i++) line(i / 144 * TAU, r * radius, (i + 1) / 144 * TAU, r * radius);
  }
  for (let i = 0; i < 120; i++) {
    const a = i / 120 * TAU;
    line(a, radius * (i % 10 ? 0.918 : 0.86), a, radius * 0.945);
  }
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU;
    line(a, radius * 0.82, a + TAU / 24, radius * 0.43);
    line(a + TAU / 24, radius * 0.43, a + TAU / 12, radius * 0.82);
  }
  const material = new THREE.LineBasicMaterial({
    color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending
  });
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(coords), material));
  group.position.y = -2.35;
  return { group, material };
}

export function makeBurst(count: number, color: THREE.ColorRepresentation, seed: number, speed = 1) {
  const random = randomSource(seed);
  const directions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = TAU * random();
    const z = random() * 2 - 1;
    const r = 0.4 + random() * 2.5;
    const cross = Math.sqrt(1 - z * z);
    directions.set([Math.cos(a) * cross * r, z * r, Math.sin(a) * cross * r], i * 3);
    seeds[i] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(directions, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    uniforms: {
      age: { value: 1 }, tint: { value: new THREE.Color(color) }, speed: { value: speed },
      dpr: { value: Math.min(globalThis.devicePixelRatio || 1, 2) }
    },
    vertexShader: `
      attribute float seed;
      varying float life;
      uniform float age, speed, dpr;
      void main() {
        life = (1.-smoothstep(.07+.23*seed,1.,age)) * smoothstep(0.,.07,age);
        vec3 p = position * (1.-exp(-age*2.2)) * speed * (1.+seed);
        p.y -= age*age*.73;
        vec4 eye = modelViewMatrix * vec4(p,1.);
        gl_PointSize = clamp((22.+seed*36.)/max(1.,-eye.z),1.4,9.) * dpr;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float life;
      void main() {
        vec2 p = gl_PointCoord*2.-1.;
        gl_FragColor = vec4(mix(tint,vec3(1.),.26)*3.7,exp(-dot(p,p)*5.)*life);
      }`
  });
  const points = new THREE.Points(geometry, material);
  points.visible = false;
  points.frustumCulled = false;
  let age = 1;
  return {
    points,
    trigger(at: THREE.Vector3) {
      points.position.copy(at);
      points.visible = true;
      age = 0;
      material.uniforms.age.value = age;
    },
    update(dt: number) {
      if (!points.visible) return;
      age = Math.min(1, age + dt);
      material.uniforms.age.value = age;
      points.visible = age < 1;
    },
    setProgress(progress: number) {
      points.visible = progress > 0 && progress < 1;
      material.uniforms.age.value = smoothstep(0, 1, progress);
    }
  };
}

export function makeRadiance(tint: THREE.ColorRepresentation) {
  return new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { tint: { value: new THREE.Color(tint) }, amount: { value: 0 } },
    vertexShader: `
      varying vec2 coord;
      void main() { coord = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      varying vec2 coord;
      uniform vec3 tint;
      uniform float amount;
      void main() {
        float r = length(coord);
        float core = exp(-r*9.);
        float haze = exp(-r*r*5.) * (1.-smoothstep(.6,1.,r));
        vec2 diagonal = vec2(coord.x+coord.y,coord.x-coord.y)*.707;
        float rays = (exp(-min(abs(coord.x),abs(coord.y))*48.) +
                      exp(-min(abs(diagonal.x),abs(diagonal.y))*64.)*.4)*exp(-r*3.8);
        gl_FragColor = vec4(tint*2.6, (core + haze*.22 + rays*.65)*amount);
      }`
  }));
}

export function bethlehemShape(rays: readonly number[], waist: number) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    const r = i % 2 ? waist : rays[i / 2];
    const x = Math.sin(a) * r, y = Math.cos(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  return shape.closePath();
}

export function makeLuminousRibbon(
  path: (height: number) => THREE.Vector3, width: number, phase: number,
  satin: THREE.ColorRepresentation, highlight: THREE.ColorRepresentation
) {
  const geometry = new THREE.PlaneGeometry(1, 1, 8, 420);
  const vertices = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < vertices.count; i++) {
    const h = uv.getY(i), edge = uv.getX(i) - .5;
    const center = path(h);
    const radius = Math.hypot(center.x, center.z);
    const band = width * (.95 - .37 * h) * (1 + .11 * Math.sin(h * 43 + phase));
    const curl = edge * band * Math.sin(h * 37 + phase) * .46 + edge * edge * band * .42;
    vertices.setXYZ(i, center.x * (1 + curl / radius), center.y + edge * band, center.z * (1 + curl / radius));
  }
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      clock: { value: 0 }, amount: { value: 0 }, reveal: { value: 1 }, phase: { value: phase },
      satin: { value: new THREE.Color(satin) }, highlight: { value: new THREE.Color(highlight) }
    },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float clock, amount, reveal, phase;
      uniform vec3 satin, highlight;
      varying vec2 coord;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main() {
        float r = abs(coord.x * 2. - 1.);
        float hem = exp(-pow((r-.87)*21., 2.));
        float fold = .42+.58*pow(.5+.5*sin(coord.y*94.+coord.x*6.+phase), 2.);
        float wave = pow(.5+.5*cos((coord.y-clock*.123)*54.+coord.x*2.+phase), 5.);
        vec2 grid = vec2(coord.x*9., (coord.y-clock*.154)*320.);
        vec2 cell = floor(grid);
        float seed = hash(cell);
        vec2 p = fract(grid)-vec2(.25+.5*seed, .25+.5*hash(cell+13.));
        float dust = exp(-dot(p,p)*34.)*smoothstep(.44,.96,seed)*(.35+.65*wave);
        float end = smoothstep(0.,.025,coord.y)*(1.-smoothstep(.972,1.,coord.y));
        end *= 1.-smoothstep(reveal-.04,reveal,coord.y);
        vec3 tint = mix(satin*1.38,highlight*2.35,clamp(hem+wave*.33+dust,0.,1.));
        float alpha = (.16*fold+.34*hem+.20*wave+.88*dust)*(1.-smoothstep(.94,1.,r));
        gl_FragColor = vec4(tint, alpha*end*amount);
      }`
  });
  return new THREE.Mesh(geometry, material);
}
