import * as THREE from 'three';
import { randomSource, smoothstep, TAU } from '../../world/visualMath';
import { batch, box, place, snow, stone, surface } from './geometry';

export const lampSites = [
  [-3.95, 9.15], [3.95, 8.45], [-3.95, 5.45], [3.95, 4.7], [-3.42, 0.95], [3.45, 0.78]
] as const;

export function streamCenter(z: number) {
  return 7 + Math.sin(z * 0.26 + 0.66) * 1.2 + z * 0.095 - (1 - smoothstep(-1, 2.85, z));
}

export function terrainHeight(x: number, z: number) {
  const radius = Math.hypot(x, z);
  const flank = smoothstep(9.4, 23, Math.abs(x));
  const far = smoothstep(12, 26, -z);
  const edge = Math.max(flank, far, smoothstep(19, 32, radius) * 0.75);
  const wave = 0.5 + 0.24 * Math.sin(x * 0.33 + z * 0.26) + 0.19 * Math.cos(z * 0.43 - x * 0.28);
  const hills = edge * (2.3 + wave * 2.25);
  const drift = smoothstep(3.4, 5, Math.abs(x)) * (0.05 + 0.07 * Math.sin(x * 0.9 + z * 0.6) ** 2);
  const channel = (1 - smoothstep(0.92, 1.72, Math.abs(x - streamCenter(z)))) *
    smoothstep(-24, -16, z) * (1 - smoothstep(0.8, 7, z));
  return (hills + drift) * (1 - channel * 0.75) - channel * 0.65;
}

export function makeLandscape(fog: string) {
  const group = new THREE.Group();
  group.name = 'Snow terrain, cobbles and frozen stream';
  const clock = { value: 0 };
  const reveal = { value: 0 };
  const fogColor = { value: new THREE.Color(fog) };
  const pools = lampSites.map(([x, z]) => new THREE.Vector3(x * 0.90, z, 0));
  const terrain = new THREE.PlaneGeometry(74, 74, 184, 184).rotateX(-Math.PI / 2);
  const points = terrain.attributes.position;
  for (let i = 0; i < points.count; i++) points.setY(i, terrainHeight(points.getX(i), points.getZ(i)));
  terrain.computeVertexNormals();
  const ground = place(group, terrain, new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { clock, reveal, fogColor, pools: { value: pools } },
    vertexShader: `
      varying vec3 ground, slope;
      varying float depth;
      void main() {
        ground = position;
        slope = normal;
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        depth = -eye.z;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform float clock, reveal;
      uniform vec3 fogColor, pools[6];
      varying vec3 ground, slope;
      varying float depth;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 p = ground.xz;
        float radius = length(p);
        float boundary = 1. - smoothstep(27., 36.5, radius);
        if (boundary < .006) discard;
        float plaza = 1. - smoothstep(.91, 1.04, length((p - vec2(0., -1.6)) / vec2(5.3, 4.1)));
        float street = (1. - smoothstep(2.83, 3.32, abs(p.x))) * smoothstep(-3., -1., p.y);
        float walks = (1. - smoothstep(.33, .62, abs(abs(p.x) - 3.75))) * smoothstep(.9, 3., p.y);
        float broad = sin(p.x * .81 + p.y * .49) * cos(p.y * .66 - p.x * .27);
        float fine = hash(floor(p * 72.));
        float path = max(max(street, plaza), walks * .69);
        float scatter = smoothstep(-.29, .74, broad + (fine - .5) * .24);
        vec2 tile = p * vec2(3.35, 4.7);
        tile.x += mod(floor(tile.y), 2.) * .5;
        vec2 cell = floor(tile);
        float tint = hash(cell);
        vec2 f = abs(fract(tile) - .5) * 2.;
        float edge = length(pow(f, vec2(3.)));
        float aa = max(.034, fwidth(edge) * .75);
        float grout = smoothstep(.76 - aa, .94 + aa, edge);
        float bevel = smoothstep(.58, .89, edge);
        float relief = (fract(tile.y) - .52) * (1. - grout) * .037;
        float light = clamp(dot(normalize(slope), normalize(vec3(-.48, .83, .29))), 0., 1.);
        vec3 iceBlue = mix(vec3(.19, .29, .44), vec3(.32, .46, .64), .62 * light + .25 * scatter);
        vec3 fresh = iceBlue + fine * .019;
        vec3 flagstone = mix(vec3(.067, .087, .125), vec3(.17, .205, .26), .45 * tint + .30 * scatter);
        flagstone += relief - bevel * .018 + fine * .014;
        flagstone = mix(flagstone, iceBlue * .64, grout * .8);
        flagstone = mix(flagstone, fresh * .81, scatter * (.37 + tint * .39));
        vec3 color = mix(fresh, flagstone, path * (.94 - scatter * .13));
        float warm = 0.;
        for (int i = 0; i < 6; i++) {
          vec2 delta = (p - pools[i].xy) * vec2(.93, 1.23);
          warm += exp(-dot(delta, delta) * .54) * pools[i].z;
        }
        color += vec3(.67, .27, .07) * warm * (.40 + .29 * (1. - grout * path));
        color += vec3(.34, .155, .048) * exp(-length((p - vec2(0., -2.1)) * vec2(.65, .79))) * pools[5].z * .61;
        float fog = 1. - exp(-pow(max(0., depth) * .025, 2.));
        float frost = exp(-pow((p.y - mix(16., -25., reveal)) * .31, 2.)) * sin(reveal * 3.14159);
        color += vec3(.34, .61, 1.) * frost * (.23 + fine * .43);
        float emergence = smoothstep(0., .58, reveal + (p.y - 1.) * .011);
        gl_FragColor = vec4(mix(color, fogColor, fog * .87), boundary * emergence);
      }`
  }));
  ground.renderOrder = -7;

  const vertices: number[] = [];
  const coords: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= 92; i++) {
    const z = THREE.MathUtils.lerp(-19, 5.4, i / 92);
    const width = 1.22 * smoothstep(-19, -16, z) * (1 - smoothstep(2.9, 5.4, z));
    for (const side of [-1, 1]) {
      vertices.push(streamCenter(z) + side * width, -0.33, z);
      coords.push(side, z);
    }
    const a = i * 2;
    if (i) indices.push(a - 2, a, a - 1, a - 1, a, a + 1);
  }
  const ribbon = new THREE.BufferGeometry();
  ribbon.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  ribbon.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
  ribbon.setIndex(indices);
  const ice = place(group, ribbon, new THREE.ShaderMaterial({
    uniforms: { clock, reveal, fogColor },
    transparent: true,
    vertexShader: `
      varying vec2 river;
      varying float depth;
      void main() {
        river = uv;
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        depth = -eye.z;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform float clock, reveal;
      uniform vec3 fogColor;
      varying vec2 river;
      varying float depth;
      void main() {
        float rim = smoothstep(.46, 1., abs(river.x));
        float crack = 1. - smoothstep(.009, .044, abs(sin(river.y * 4.5 + river.x * 1.8 + sin(river.x * 7.))));
        float strata = .5 + .5 * sin(river.x * 29. + sin(river.y * 2.) * 1.7);
        float shimmer = pow(.5 + .5 * sin(river.y * .95 - clock * .87 + river.x * 3.), 11.);
        vec3 blue = mix(vec3(.048, .142, .238), vec3(.258, .419, .58), rim);
        blue += vec3(.08, .17, .235) * (crack * .57 + strata * .18 + shimmer * .44);
        blue += vec3(.23, .117, .045) * exp(-abs(river.y + 1.) * .61) * shimmer;
        float fog = 1. - exp(-pow(depth * .024, 2.));
        gl_FragColor = vec4(mix(blue, fogColor, fog), smoothstep(.13, .78, reveal));
      }`
  }));
  ice.renderOrder = -8;
  return { group, clock, reveal, pools };
}

function pineSilhouette(tier: number, cap: boolean) {
  const radius = 1.02 - tier * 0.183;
  const height = 1.57 - tier * 0.13;
  const base = 0.43 + tier * 0.63;
  const profile = cap
    ? [[0.05, 0.75], [0.75, 0.205], [0.93, 0.137], [0.91, 0.095]]
    : [[0.035, 0.80], [0.42, 0.48], [0.77, 0.23], [1, 0], [0.73, -0.027], [0.025, 0.11]];
  const rings = 20;
  const points: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (const [r, y] of profile) {
    for (let i = 0; i < rings; i++) {
      const a = i / rings * TAU + tier * 1.18;
      const scallop = 0.83 + 0.16 * Math.cos(i * Math.PI) + 0.08 * Math.sin(a * 7);
      const wide = radius * r * scallop;
      points.push(Math.cos(a) * wide, base + y * height + r * Math.sin(a * 4 + tier) * 0.073, Math.sin(a) * wide);
      uv.push(i / rings, y);
    }
  }
  for (let j = 0; j < profile.length - 1; j++) {
    for (let i = 0; i < rings; i++) {
      const a = j * rings + i;
      const b = j * rings + (i + 1) % rings;
      indices.push(a, b, a + rings, b, b + rings, a + rings);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function makePine(snowColor = snow, needleColor = 0x173c3f) {
  const pine = new THREE.Group();
  const needle = surface(needleColor);
  const frost = surface(snowColor);
  // Each skirt has uneven lobes to preserve a branch silhouette even at a distance.
  for (let tier = 0; tier < 5; tier++) {
    place(pine, pineSilhouette(tier, false), needle);
    place(pine, pineSilhouette(tier, true), frost);
  }
  place(pine, new THREE.CylinderGeometry(0.094, 0.19, 0.91, 8), surface(0x523430), 0, 0.44);
  return pine;
}

export function makeForest() {
  const model = makePine(0x9ebcdb, 0x203b47);
  batch(model);
  const random = randomSource(4517);
  const sites: { x: number; z: number; y: number; size: number; yaw: number; start: number }[] = [];
  for (let i = 0; i < 118; i++) {
    const side = i % 2 ? -1 : 1;
    const far = i >= 50;
    const z = far ? -16.5 - random() * 13 : -16 + random() * 25;
    const x = side * (far ? 1.1 + random() * 26 : 10.9 + random() * 15);
    if (Math.hypot(x, z) > 33 || Math.abs(x) < 13.2 && z > -19.6) continue;
    sites.push({
      x, z, y: terrainHeight(x, z) - 0.06, size: 0.50 + random() * (far ? 0.83 : 1.06),
      yaw: random() * TAU, start: 1.15 + smoothstep(7, 30, Math.hypot(x, z)) * 0.72
    });
  }
  const group = new THREE.Group();
  group.name = 'Instanced snow-laden alpine forest';
  const instances = model.children.map(object => {
    const part = object as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    const mesh = new THREE.InstancedMesh(part.geometry, part.material, sites.length);
    const color = new THREE.Color();
    for (let i = 0; i < sites.length; i++) {
      const tint = 0.65 + random() * 0.35;
      mesh.setColorAt(i, color.setRGB(tint * 0.91, tint * 0.97, tint));
    }
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const pose = new THREE.Object3D();
  return {
    group, instances,
    rise(time: number) {
      for (const [i, site] of sites.entries()) {
        const height = smoothstep(site.start, site.start + 0.63, time);
        pose.position.set(site.x, site.y - (1 - height) * 0.42, site.z);
        pose.rotation.y = site.yaw;
        pose.scale.set(site.size, Math.max(0.001, height * site.size), site.size);
        pose.updateMatrix();
        for (const mesh of instances) mesh.setMatrixAt(i, pose.matrix);
      }
      for (const mesh of instances) mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

export function makeFootbridge() {
  const bridge = new THREE.Group();
  bridge.name = 'Snow-capped stone footbridge';
  const masonry = surface(stone);
  const cap = surface(snow);
  const facing = surface(0x9a9aab);
  const half = 2.13;
  const rise = (x: number) => 0.64 * (1 - (x / half) ** 2);
  for (let i = 0; i < 14; i++) {
    const x = -half + (i + 0.5) * half / 7;
    const y = rise(x);
    const angle = Math.atan(-1.28 * x / (half * half));
    box(bridge, masonry, 0.34, 0.20, 1.58, x, y - 0.108).rotation.z = angle;
    box(bridge, cap, 0.33, 0.041, 1.49, x, y + 0.015).rotation.z = angle;
    for (const side of [-1, 1]) {
      box(bridge, facing, 0.31, 0.25, 0.135, x, y + 0.11, side * 0.72).rotation.z = angle;
      box(bridge, cap, 0.344, 0.061, 0.205, x, y + 0.265, side * 0.72).rotation.z = angle;
    }
  }
  for (const x of [-1.77, 1.77]) box(bridge, masonry, 0.58, 0.68, 1.65, x, -0.2);
  batch(bridge);
  const z = 0.42;
  bridge.position.set(streamCenter(z), 0.02, z);
  bridge.rotation.y = -0.14;
  return bridge;
}
