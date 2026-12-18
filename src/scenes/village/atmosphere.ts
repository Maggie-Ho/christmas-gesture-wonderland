import * as THREE from 'three';
import { randomSource } from '../../world/visualMath';
import { batch, iron, rod, surface, tube } from './geometry';

type PixelScale = { value: number };

export function makeFairyLights(points: THREE.Vector3[], pixels: PixelScale, colors?: number[], size = 1) {
  const random = randomSource(points.length * 17);
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const tints = new Float32Array(points.length * 3);
  const color = new THREE.Color();
  const palette = colors ?? [0xffad4c, 0xffd081, 0xffbe6a, 0xffe3a0];
  for (let i = 0; i < points.length; i++) {
    color.setHex(palette[i % palette.length]).toArray(tints, i * 3);
  }
  geometry.setAttribute('tint', new THREE.BufferAttribute(tints, 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(points.map(random), 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { clock: { value: 0 }, amount: { value: 0 }, gust: { value: 0 }, pixels, size: { value: size } },
    vertexShader: `
      attribute float seed;
      attribute vec3 tint;
      uniform float clock, amount, gust, pixels, size;
      varying vec3 color;
      varying float strength;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        float twinkle = .81 + .19 * sin(clock * (1.8 + seed * 3.) + seed * 79.);
        strength = amount * (twinkle + gust * (.33 + .38 * pow(twinkle, 6.)));
        color = tint;
        gl_PointSize = clamp(pixels * size * (.27 + seed * .11) / max(1., -eye.z), 4. * size, 50. * size);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec3 color;
      varying float strength;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float r = dot(p, p);
        float bulb = exp(-r * 34.);
        float aura = exp(-r * 4.) * (1. - smoothstep(.58, 1., r));
        gl_FragColor = vec4(color * (1.8 + bulb * 2.7), (bulb * .79 + aura * .20) * strength);
      }`
  });
  const lights = new THREE.Points(geometry, material);
  lights.renderOrder = 2;
  lights.frustumCulled = false;
  return lights;
}

export function makeGarlands(pixels: PixelScale) {
  const group = new THREE.Group();
  group.name = 'Three overhead catenary garlands';
  const wire = surface(0x293d36);
  const post = surface(iron, .64, .21);
  const runs = [{ z: 5.88, height: 4.56 }, { z: 3.72, height: 5.48 }, { z: -3.9, height: 4.64 }];
  const strings = runs.map(({ z, height }) => {
    const path = (u: number) => {
      const x = (u - .5) * 9.1;
      return new THREE.Vector3(x, height + (Math.cosh(x * .166) - 1) * 2.70, z - u * .23);
    };
    const strand = new THREE.Group();
    tube(strand, wire, Array.from({ length: 27 }, (_, i) => path(i / 26)), .036, 46);
    const bulbs = Array.from({ length: 38 }, (_, i) => path((i + .5) / 38).add(new THREE.Vector3(0, -.048, .029)));
    batch(strand);
    const lights = makeFairyLights(bulbs, pixels);
    strand.add(lights);
    group.add(strand);
    return lights;
  });
  const supports = new THREE.Group();
  group.add(supports);
  for (const side of [-1, 1]) {
    const x = side * 4.55;
    const z = side < 0 ? -3.90 : -4.13;
    rod(supports, post, new THREE.Vector3(x, .03, z), new THREE.Vector3(x, 5.51, z), .082);
    tube(supports, wire, [
      new THREE.Vector3(side * 6.24, 5.1, 7.92), new THREE.Vector3(x, 5.36, 5.78),
      new THREE.Vector3(x, 6.28, 3.61), new THREE.Vector3(x, 5.44, z)
    ], .025, 26);
  }
  batch(supports);
  return { group, strings };
}

export function makeSnowfall(pixels: PixelScale, headlight: {
  beamOrigin: { value: THREE.Vector3 };
  beamDirection: { value: THREE.Vector3 };
  beamStrength: { value: number };
}) {
  const count = 4800;
  const random = randomSource(9187);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const layer = i < 520 ? 0 : i < 2760 ? 1 : 2;
    const bounds = layer === 0 ? [9, 8, 3, 19] : layer === 1 ? [17, 13, -14, 19] : [34, 23, -33, 17];
    positions.set([(random() * 2 - 1) * bounds[0], random() * bounds[1], bounds[2] + random() * (bounds[3] - bounds[2])], i * 3);
    seeds.set([random(), random(), layer], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      clock: { value: 0 }, reveal: { value: 0 }, gustAge: { value: 9 }, gustStrength: { value: 1 },
      pixels, ...headlight
    },
    vertexShader: `
      attribute vec3 seed;
      uniform float clock, reveal, gustAge, gustStrength, pixels, beamStrength;
      uniform vec3 beamOrigin, beamDirection;
      varying float opacity, gold, blur, crystal;
      void main() {
        vec3 p = position;
        float layer = seed.z;
        float ceiling = layer < .5 ? 8. : layer < 1.5 ? 13. : 23.;
        p.y = mod(p.y - clock * (.39 + seed.x * .79), ceiling) + .08;
        float start = layer < .5 ? 3. : layer < 1.5 ? -14. : -33.;
        float band = layer < .5 ? 16. : layer < 1.5 ? 33. : 50.;
        p.z = start + mod(p.z - start + clock * (.35 + seed.y * .55), band);
        float phase = clock * (.62 + seed.x * .60) + seed.y * 73.;
        p.x += sin(phase) * (.17 + seed.y * .51);
        float wave = (p.z - (13. - gustAge * 15.)) / (2.2 + gustAge * 1.13);
        float pulse = exp(-wave * wave) * smoothstep(0., .14, gustAge) *
          (1. - smoothstep(1.11, 2.95, gustAge)) * gustStrength;
        p.x += pulse * (.72 + sin(p.y * 1.2 + phase + gustAge * 10.) * 1.12);
        p.y += pulse * cos(p.x * .6 + phase + gustAge * 11.) * .76;
        p.z -= pulse * (1.25 + seed.x * 1.14);
        vec4 eye = modelViewMatrix * vec4(p, 1.);
        float depth = -eye.z;
        blur = (1. - smoothstep(1.5, 6., depth)) * (.32 + seed.y * .68);
        crystal = pow(seed.y, 9.);
        float meters = .026 + .052 * pow(seed.y, 2.) + blur * .15;
        gl_PointSize = clamp(pixels * meters / max(.23, depth), 1.25, 47.);
        float glitter = .71 + .29 * sin(phase * 2. + seed.x * 55.);
        float warm = exp(-length(vec2(abs(p.x) - 3.75, p.y - 2.2)) * 1.03);
        vec3 lampRay = p - beamOrigin;
        float along = dot(lampRay, beamDirection);
        float cone = length(lampRay - beamDirection * along) / max(.12, along * .18);
        float headlight = beamStrength * smoothstep(.05, .44, along) * (1. - smoothstep(4., 5.6, along))
          * (1. - smoothstep(.36, 1., cone));
        gold = min(1., pulse * (.73 + seed.y) + warm * .22 * reveal + headlight);
        opacity = reveal * smoothstep(.31, 1.15, depth) * (1. - smoothstep(23., 55., depth))
          * smoothstep(.0, .50, ceiling - p.y) * glitter * (.48 - blur * .23 + pulse * .37 + headlight * .88);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying float opacity, gold, blur, crystal;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float r = dot(p, p);
        float bloom = exp(-r * mix(6.3, 2.1, blur)) * (1. - smoothstep(.55, 1., r));
        float glint = exp(-min(abs(p.x), abs(p.y)) * 27. - r * 3.8) * crystal;
        vec3 tint = mix(vec3(.74, .91, 1.35), vec3(1.91, 1.13, .37), gold);
        gl_FragColor = vec4(tint, opacity * (bloom + glint * (.36 + gold)));
      }`
  });
  const snow = new THREE.Points(geometry, material);
  snow.name = '4,800 multi-depth snowflakes';
  snow.renderOrder = 6;
  snow.frustumCulled = false;
  return snow;
}

export function makeChimneySmoke(origins: THREE.Vector3[], pixels: PixelScale) {
  const random = randomSource(173);
  const geometry = new THREE.BufferGeometry();
  const centers: number[] = [];
  const seeds: number[] = [];
  for (const origin of origins) {
    for (let i = 0; i < 24; i++) {
      centers.push(origin.x, origin.y, origin.z);
      seeds.push(i / 24, random(), random());
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(centers, 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { clock: { value: 0 }, reveal: { value: 0 }, pixels },
    vertexShader: `
      uniform float clock, reveal, pixels;
      attribute vec3 seed;
      varying float mist, warmth;
      void main() {
        float age = fract(clock * (.34 + seed.y * .15) + seed.x);
        float angle = age * 5. + seed.z * 6.283;
        vec3 drift = vec3(.69 * age * age + cos(angle) * age * .39,
          age * (1.65 + seed.y * .83), sin(angle) * age * .41);
        vec4 eye = modelViewMatrix * vec4(position + drift, 1.);
        gl_PointSize = clamp(pixels * (.13 + age * .99) / max(1., -eye.z), 2., 72.);
        mist = reveal * smoothstep(0., .16, age) * (1. - smoothstep(.27, 1., age)) * .24;
        warmth = 1. - age;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying float mist, warmth;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float r = dot(p, p);
        vec3 color = mix(vec3(.33, .48, .67), vec3(.61, .45, .34), warmth * .42);
        gl_FragColor = vec4(color, exp(-r * 4.7) * (1. - smoothstep(.65, 1., r)) * mist);
      }`
  });
  const smoke = new THREE.Points(geometry, material);
  smoke.name = 'Curling chimney smoke';
  smoke.renderOrder = 5;
  smoke.frustumCulled = false;
  return smoke;
}
