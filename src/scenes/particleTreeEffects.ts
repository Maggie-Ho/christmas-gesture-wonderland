import * as THREE from 'three';
import { randomSource, TAU } from '../world/visualMath';

export function makeStarLake() {
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { clock: { value: 0 }, amount: { value: 0 } },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float clock, amount;
      varying vec2 coord;
      void main() {
        float r = length(coord);
        float ripple = sin(r*15.-clock*1.8+sin(coord.x*3.)*.55);
        float pool = exp(-r*r*.068);
        float shore = 1.-smoothstep(6.,11.4,r);
        vec3 ink = mix(vec3(.082,.017,.056),vec3(.24,.075,.136),pool);
        gl_FragColor = vec4(ink, amount * (.20+pool*.28+pow(.5+.5*ripple,8.)*.20)*shore);
      }`
  }));
  lake.name = 'Star lake';
  lake.rotation.x = -Math.PI / 2;
  lake.position.y = -2.36;
  return lake;
}

export function makeShootingStars() {
  const random = randomSource(65002);
  const geometry = new THREE.BufferGeometry();
  const trails: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; i < 11; i++) {
    const seed = [i / 11, random(), random(), random()];
    for (let j = 0; j < 26; j++) {
      trails.push(j / 25, 0, 0, (j + 1) / 25, 0, 0);
      seeds.push(...seed, ...seed);
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(trails, 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { clock: { value: 0 }, amount: { value: 0 } },
    vertexShader: `
      attribute vec4 seed;
      uniform float clock, amount;
      varying float shine, tip;
      void main() {
        float cycle = fract(clock*.155+seed.x);
        float head = min(1.24, cycle*4.1);
        float progress = clamp(head-position.x*.24,0.,1.);
        float a = seed.y*${TAU} + progress*(.64+seed.z*.96);
        float radius = progress*(1.7+seed.w*2.3);
        vec3 p = vec3(radius*cos(a), -progress*(.64+progress*(2.3+seed.z*2.55)), radius*sin(a));
        tip = 1.-smoothstep(.0,.33,position.x);
        shine = amount * smoothstep(.02,.13,head) * (1.-smoothstep(.84,1.09,head))
          * pow(1.-clamp(position.x,0.,1.),1.9);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      varying float shine, tip;
      void main() { gl_FragColor = vec4(mix(vec3(2.2,.90,1.15),vec3(2.75,2.28,2.57),tip),shine); }`
  });
  const arcs = new THREE.LineSegments(geometry, material);
  arcs.name = 'Topper shooting stars';
  arcs.frustumCulled = false;
  return arcs;
}

export function makeStarThread() {
  const geometry = new THREE.BufferGeometry();
  const vertices = new THREE.BufferAttribute(new Float32Array(48 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', vertices);
  geometry.setAttribute('progress', new THREE.Float32BufferAttribute(Array.from({ length: 48 }, (_, i) => i / 47), 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { clock: { value: 0 }, amount: { value: 0 } },
    vertexShader: `
      attribute float progress;
      varying float h;
      void main() {
        h = progress;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform float clock, amount;
      varying float h;
      void main() {
        float bead = pow(.5+.5*cos((h-clock*.36)*34.), 13.);
        gl_FragColor = vec4(mix(vec3(1.54,.47,.82),vec3(2.2,1.52,1.42),bead), amount*(.29+.61*bead));
      }`
  });
  const line = new THREE.Line(geometry, material);
  line.name = 'Ornament star thread';
  line.frustumCulled = false;
  line.visible = false;
  return { line, setEnds(from: THREE.Vector3, to: THREE.Vector3) {
    for (let i = 0; i < vertices.count; i++) {
      const h = i / (vertices.count - 1);
      vertices.setXYZ(i, THREE.MathUtils.lerp(from.x, to.x, h) + Math.sin(h * Math.PI) * .13,
        THREE.MathUtils.lerp(from.y, to.y, h), THREE.MathUtils.lerp(from.z, to.z, h) + Math.sin(h * Math.PI) * .19);
    }
    vertices.needsUpdate = true;
  } };
}
