import * as THREE from 'three';
import { randomSource, TAU } from '../../world/visualMath';
import { eavesHeight, eavesRadius } from './ride';

interface CarouselLightState {
  clock: { value: number };
  pixels: { value: number };
  chaseAge: { value: number };
  chaseStart: { value: number };
  chaseStrength: { value: number };
}

export function makePearls(positions: THREE.Vector3[], state: CarouselLightState, size: number) {
  const random = randomSource(291 + positions.length);
  const geometry = new THREE.BufferGeometry().setFromPoints(positions);
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(positions.map(random), 1));
  geometry.setAttribute('phase', new THREE.Float32BufferAttribute(positions.map((_, i) => 1 - (i + .5) / positions.length), 1));
  const ignition = { value: 0 };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...state, ignition, size: { value: size } },
    vertexShader: `
      attribute float seed, phase;
      uniform float clock, pixels, ignition, chaseAge, chaseStart, chaseStrength, size;
      varying float warmth, intensity, pulse;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        float lit = smoothstep(phase * .80, phase * .80 + .20, ignition);
        float ripple = (fract(phase - chaseStart - chaseAge * .89 + .5) - .5) * 12.;
        pulse = exp(-ripple * ripple) * (1. - smoothstep(.65, 1.52, chaseAge)) * chaseStrength;
        float twinkle = .87 + .13 * sin(clock * (2.2 + seed * 2.9) + seed * 57.);
        intensity = lit * twinkle * (1. + pulse * .91);
        warmth = seed;
        gl_PointSize = clamp(pixels * size / max(1., -eye.z), 2., 45.) * (1. + .24 * pulse);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying float warmth, intensity, pulse;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float r = dot(p, p);
        float core = exp(-r * 25.);
        float halo = exp(-r * 4.5) * (1. - smoothstep(.64, 1., r));
        float rays = exp(-min(abs(p.x), abs(p.y)) * 42. - r * 5.) * pulse;
        vec3 tint = mix(vec3(1., .56, .30), vec3(1., .86, .66), warmth);
        tint = mix(tint, vec3(1., .41, .53), pulse * .67);
        gl_FragColor = vec4(tint * (2. + 1.9 * core), (core * .88 + halo * .22 + rays * .31) * intensity);
      }`
  }));
  points.renderOrder = 3;
  points.frustumCulled = false;
  return { points, ignition };
}

export function makeEavesSnow(state: CarouselLightState) {
  const random = randomSource(47388);
  const seeds = [];
  const positions = [];
  for (let i = 0; i < 860; i++) {
    const a = TAU * random();
    positions.push(Math.sin(a), 0, Math.cos(a));
    seeds.push(random(), random(), random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 3));
  const reveal = { value: 0 };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    uniforms: { ...state, reveal, rim: { value: eavesRadius }, height: { value: eavesHeight } },
    vertexShader: `
      attribute vec3 seed;
      uniform float clock, pixels, chaseAge, chaseStrength, reveal, rim, height;
      varying float glimmer, colorPhase, crystal;
      void main() {
        float life = fract(seed.x + clock * (.096 + seed.y * .103));
        float burst = smoothstep(0., .17, chaseAge) * (1. - smoothstep(.42, 2.05, chaseAge)) * chaseStrength;
        float radius = rim + .17 + life * (.52 + seed.x * 1.36 + burst * 1.03);
        float curl = clock * .13 + life * (seed.z - .5) * .96;
        float s = sin(curl), c = cos(curl);
        vec2 around = mat2(c, -s, s, c) * position.xz;
        vec3 p = vec3(around.x * radius, height - life * (height - .10), around.y * radius);
        p.x += life * .29 * sin(clock + seed.z * 61.);
        vec4 eye = modelViewMatrix * vec4(p, 1.);
        colorPhase = seed.y;
        crystal = pow(seed.z, 9.);
        float fleck = .43 + .57 * pow(.5 + .5 * sin(seed.x * 270. + clock * (2. + seed.y * 4.)), 2.);
        glimmer = (reveal * .72 + burst * .63) * fleck * smoothstep(0., .15, life) * (1. - smoothstep(.63, 1., life));
        gl_PointSize = clamp(pixels * (.034 + crystal * .076) / max(1., -eye.z), 1.3, 11.);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying float glimmer, colorPhase, crystal;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float r = dot(p, p);
        float flake = exp(-r * 5.) + crystal * exp(-min(abs(p.x), abs(p.y)) * 22. - r * 3.);
        vec3 tint = mix(vec3(1.80, 1.04, .50), vec3(1.96, .61, .85), colorPhase);
        gl_FragColor = vec4(tint, glimmer * flake);
      }`
  }));
  points.name = 'Champagne and rose-gold stardust';
  points.renderOrder = 4;
  points.frustumCulled = false;
  return { points, reveal };
}
