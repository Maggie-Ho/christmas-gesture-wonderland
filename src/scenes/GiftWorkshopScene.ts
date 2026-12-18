import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { SceneInputState } from '../gesture/types';
import { makeBurst, makeFloorSeal, makeRadiance, positionSceneCamera } from '../world/SceneEffects';
import { disposeGroup, randomSource, smoothstep, TAU } from '../world/visualMath';
import type { ISceneModule, SceneContext } from './SceneRegistry';
import { makeCandyCane, makeSnowflake, makeStar } from './gift/keepsakes';
import { makeStardustRibbons, makeWorkshopGround } from './gift/workshopGround';

const HALF = 1.30;
const RIM = 0.99;
const BOX_Y = 0.25;
const KEEPSAKE_ORBITS = [
  [1.19, 3.54, 0.22], [1.86, 2.25, 0.49], [-0.45, 2.79, 0.58], [-1.71, 3.47, 0.27], [0.62, 1.97, 0.33]
];

function part(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function roundedBox(parent: THREE.Group, material: THREE.Material, w: number, h: number, d: number, bevel: number, x = 0, y = 0, z = 0) {
  return part(parent, new RoundedBoxGeometry(w, h, d, 3, bevel), material, x, y, z);
}

function roundedSquare(path: THREE.Path, radius: number, half: number, direction: number) {
  path.moveTo(-half + radius, -half * direction);
  path.lineTo(half - radius, -half * direction);
  path.quadraticCurveTo(half, -half * direction, half, (-half + radius) * direction);
  path.lineTo(half, (half - radius) * direction);
  path.quadraticCurveTo(half, half * direction, half - radius, half * direction);
  path.lineTo(-half + radius, half * direction);
  path.quadraticCurveTo(-half, half * direction, -half, (half - radius) * direction);
  path.lineTo(-half, (-half + radius) * direction);
  path.quadraticCurveTo(-half, -half * direction, -half + radius, -half * direction);
}

function squareRim(parent: THREE.Group, material: THREE.Material, half: number, width: number, height: number, y: number, bevel: number) {
  const shape = new THREE.Shape();
  const cutout = new THREE.Path();
  roundedSquare(shape, 0.16, half, 1);
  roundedSquare(cutout, 0.11, half - width, -1);
  shape.holes.push(cutout);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10
  });
  part(parent, geometry, material, 0, y).rotation.x = -Math.PI / 2;
}

function tube(parent: THREE.Group, material: THREE.Material, curve: THREE.Curve<THREE.Vector3>, thickness: number, steps = 32) {
  return part(parent, new THREE.TubeGeometry(curve, steps, thickness, 7, false), material);
}

function makeBox() {
  const group = new THREE.Group();
  const lid = new THREE.Group();
  const velvet = new THREE.MeshPhysicalMaterial({
    color: 0x730d29, roughness: 0.86, sheen: 1, sheenColor: 0xe05a72, sheenRoughness: 0.69,
    emissive: 0x42051d, emissiveIntensity: 0.21
  });
  const wine = new THREE.MeshPhysicalMaterial({ color: 0x500b25, roughness: 0.78, sheen: 0.89, sheenColor: 0xb34362 });
  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xe8b979, metalness: 0.54, roughness: 0.28, clearcoat: 0.56, clearcoatRoughness: 0.23,
    emissive: 0x8c411d, emissiveIntensity: 0.18
  });
  const liner = new THREE.MeshStandardMaterial({
    color: 0xf3bf70, metalness: 0.35, roughness: 0.39, emissive: 0xffad40, emissiveIntensity: 0.1
  });
  const lidLining = new THREE.MeshStandardMaterial({ color: 0xc99150, metalness: 0.42, roughness: 0.45, emissive: 0x2f1207 });
  const embroidery = new THREE.MeshStandardMaterial({ color: 0xa65239, metalness: 0.42, roughness: 0.57, emissive: 0x41131b });

  roundedBox(group, wine, 2.56, 0.24, 2.56, 0.106, 0, -0.89);
  squareRim(group, velvet, HALF - 0.034, 0.19, 1.84, -0.91, 0.034);
  squareRim(group, liner, HALF - 0.222, 0.037, 1.70, -0.79, 0.008);
  roundedBox(group, liner, 2.15, 0.138, 2.15, 0.064, 0, -0.73);
  for (const [y, width, height] of [[-0.91, 0.057, 0.052], [-0.781, 0.038, 0.018], [0.81, 0.042, 0.033], [0.94, 0.258, 0.05]]) {
    squareRim(group, gold, HALF - 0.003, width, height, y, 0.012);
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const posts = new THREE.CapsuleGeometry(0.037, 1.65, 4, 9);
      part(group, posts, gold, x * 1.254, 0.028, z * 1.254);
      for (const y of [-0.733, 0.753]) {
        const clasp = part(group, new THREE.OctahedronGeometry(0.083), gold, x * 1.254, y, z * 1.254);
        clasp.scale.y = 1.41;
      }
    }
  }

  // The embroidery sits above the pile, with the central band free for the ribbon.
  for (let side = 0; side < 4; side++) {
    const panel = new THREE.Group();
    panel.rotation.y = side * Math.PI / 2;
    group.add(panel);
    for (const sign of [-1, 1]) {
      for (const high of [-1, 1]) {
        const path = Array.from({ length: 24 }, (_, i) => {
          const p = i / 23;
          const a = p * TAU * 1.17;
          const r = 0.24 * (1 - p);
          return new THREE.Vector3(sign * (0.75 + Math.cos(a) * r), high * (0.43 + Math.sin(a) * r * 0.93), HALF + 0.005);
        });
        tube(panel, embroidery, new THREE.CatmullRomCurve3(path), 0.011, 23);
      }
      const stud = part(panel, new THREE.OctahedronGeometry(0.085), gold, sign * 0.76, 0.025, HALF + 0.022);
      stud.scale.set(0.64, 1.28, 0.22);
    }
  }

  roundedBox(lid, velvet, 2.74, 0.36, 2.74, 0.13, 0, 0.17);
  roundedBox(lid, lidLining, 2.29, 0.064, 2.29, 0.032, 0, -0.018);
  squareRim(lid, gold, 1.094, 0.023, 0.010, -0.054, 0.003);
  part(lid, new THREE.TorusGeometry(0.35, 0.014, 7, 42), gold, 0, -0.054).rotation.x = Math.PI / 2;
  const stamp = Array.from({ length: 17 }, (_, i) => {
    const angle = i / 16 * TAU;
    const radius = i % 2 ? 0.15 : i % 4 ? 0.25 : 0.47;
    return new THREE.Vector3(Math.cos(angle) * radius, -0.058, Math.sin(angle) * radius);
  });
  tube(lid, gold, new THREE.CatmullRomCurve3(stamp, false, 'catmullrom', 0), 0.013, 64);
  squareRim(lid, gold, 1.337, 0.081, 0.051, 0.033, 0.017);
  squareRim(lid, gold, 1.318, 0.035, 0.029, 0.282, 0.012);
  squareRim(lid, embroidery, 1.228, 0.024, 0.017, 0.341, 0.005);
  group.add(lid);
  return { group, lid, liner, gold };
}

function ribbonStrip(parent: THREE.Group, material: THREE.Material) {
  const rows = 40;
  const columns = 10;
  const positions = new Float32Array((rows + 1) * (columns + 1) * 3);
  const indices: number[] = [];
  const uvs: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      uvs.push(column / columns, row / rows);
      if (row === rows || column === columns) continue;
      const i = row * (columns + 1) + column;
      indices.push(i, i + 1, i + columns + 1, i + 1, i + columns + 2, i + columns + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attribute);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  const ribbon = part(parent, geometry, material);
  ribbon.frustumCulled = false;
  return (curve: (t: number, across: number, point: THREE.Vector3) => void) => {
    const point = new THREE.Vector3();
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        curve(row / rows, column / columns * 2 - 1, point);
        attribute.setXYZ(row * (columns + 1) + column, point.x, point.y, point.z);
      }
    }
    attribute.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}

function makeRibbons(parent: THREE.Group) {
  const satin = new THREE.MeshPhysicalMaterial({
    color: 0xf4c780, roughness: 0.31, metalness: 0.40, side: THREE.DoubleSide,
    sheen: 0.92, sheenColor: 0xffe2af, sheenRoughness: 0.32, clearcoat: 0.64,
    emissive: 0x78390d, emissiveIntensity: 0.21
  });
  satin.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nvarying vec2 ribbonUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nribbonUv = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\nvarying vec2 ribbonUv;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float edge = min(ribbonUv.x, 1.0-ribbonUv.x);
        float pinstripe = smoothstep(.016,.031,edge)*(1.0-smoothstep(.048,.069,edge));
        float weave = sin(ribbonUv.x*188.0)*sin(ribbonUv.y*521.0);
        diffuseColor.rgb *= mix(vec3(.88,.75,.57),vec3(1.06),smoothstep(.005,.18,edge));
        diffuseColor.rgb *= 1.0 + pinstripe*.31 + weave*.027;`);
  };

  const bow = new THREE.Group();
  const tails = new THREE.Group();
  parent.add(tails, bow);
  const petals = Array.from({ length: 4 }, (_, i) => {
    const petal = new THREE.Group();
    petal.rotation.y = i / 4 * TAU;
    tails.add(petal);
    return ribbonStrip(petal, satin);
  });
  function curl(open: number) {
    for (const [index, write] of petals.entries()) {
      const spread = index % 2 ? 0.92 : 1.12;
      const wrapped = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.96, 1.19), new THREE.Vector3(0, -0.72, 1.334),
        new THREE.Vector3(0, 0.90, 1.346), new THREE.Vector3(0, 1.28, 1.34),
        new THREE.Vector3(0, 1.40, 0.95), new THREE.Vector3(0, 1.40, 0.0)
      ]);
      const loose = new THREE.CubicBezierCurve3(
        new THREE.Vector3(0, -0.96, 1.19), new THREE.Vector3(-0.23, -0.99, 2.35),
        new THREE.Vector3(0.27, 0.08, 2.00 + spread), new THREE.Vector3(-0.28, 0.56 + spread * 0.23, 1.37 + spread)
      );
      const current = new THREE.Vector3();
      const opened = new THREE.Vector3();
      write((t, across, point) => {
        const twist = Math.sin(t * 3.5 + index) * t * open * 0.58;
        const notch = smoothstep(0.84, 1, t) * 0.09 * open * (1 - Math.abs(across));
        wrapped.getPointAt(t, current);
        loose.getPointAt(t - notch, opened);
        point.copy(current).lerp(opened, open);
        const width = 0.21 + Math.sin(t * Math.PI) * 0.08 * open;
        point.x += across * Math.cos(twist) * width;
        point.y += across * Math.sin(twist) * width;
        point.z += (1 - across * across) * 0.05 * Math.sin(t * Math.PI);
      });
    }
  }

  for (let i = 0; i < 8; i++) {
    const loop = new THREE.Group();
    loop.rotation.y = i * TAU / 8 + 0.14;
    bow.add(loop);
    const span = i % 2 ? 0.68 : 0.89;
    const rise = i % 2 ? 0.47 : 0.34;
    const curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0, 0.022, -0.05), new THREE.Vector3(-0.14, rise * 3.0, span * 1.65),
      new THREE.Vector3(0.14, -rise * 0.74, span * 1.48), new THREE.Vector3(0, 0.015, 0.012)
    );
    ribbonStrip(loop, satin)((t, across, point) => {
      curve.getPoint(t, point);
      const width = 0.06 + Math.sin(t * Math.PI) * 0.172;
      point.x += across * width;
      point.y += (1 - across * across) * Math.sin(t * Math.PI) * 0.06;
      point.z += across * Math.sin(t * TAU) * 0.072;
    });
  }
  roundedBox(bow, satin, 0.38, 0.22, 0.29, 0.10, 0, 0.107);
  return { bow, curl };
}

function makeBell(gold: THREE.Material) {
  const group = new THREE.Group();
  const profile = new THREE.LatheGeometry([
    [0, 0.46], [0.073, 0.45], [0.165, 0.405], [0.235, 0.32], [0.26, 0.19], [0.274, 0.023],
    [0.305, -0.135], [0.389, -0.223], [0.408, -0.256], [0.402, -0.285], [0.372, -0.292],
    [0.344, -0.263], [0.319, -0.218], [0.273, -0.153], [0.235, 0.012], [0.213, 0.195], [0.14, 0.32], [0, 0.367]
  ].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 48);
  part(group, profile, gold);
  const oldGold = new THREE.MeshStandardMaterial({ color: 0x8e4528, metalness: 0.44, roughness: 0.42 });
  for (const [r, y] of [[0.281, -0.055], [0.333, -0.175], [0.390, -0.247]]) {
    part(group, new THREE.TorusGeometry(r, 0.012, 7, 48), oldGold, 0, y).rotation.x = Math.PI / 2;
  }
  part(group, new THREE.CylinderGeometry(0.025, 0.029, 0.373, 10), oldGold, 0, -0.195);
  part(group, new THREE.SphereGeometry(0.089, 18, 12), gold, 0, -0.372);
  part(group, new THREE.TorusGeometry(0.076, 0.026, 8, 22), gold, 0, 0.507);
  const cord = new THREE.MeshStandardMaterial({ color: 0x9c1136, emissive: 0x3a1220, roughness: 0.60 });
  const ribbon = part(group, new THREE.TorusGeometry(0.10, 0.024, 9, 28), cord, 0, 0.545, 0.04);
  ribbon.rotation.z = 0.42;
  group.rotation.z = -0.32;
  return group;
}

function makeBauble(gold: THREE.Material) {
  const group = new THREE.Group();
  const ruby = new THREE.MeshPhysicalMaterial({
    color: 0xb30e34, metalness: 0.34, emissive: 0x741029, emissiveIntensity: 0.26,
    roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12
  });
  part(group, new THREE.SphereGeometry(0.418, 36, 26), ruby);
  for (const y of [-0.165, 0.165]) {
    part(group, new THREE.TorusGeometry(0.389, 0.016, 7, 54), gold, 0, y).rotation.x = Math.PI / 2;
  }
  const bead = new THREE.SphereGeometry(0.032, 9, 6);
  for (let i = 0; i < 10; i++) {
    const center = i / 10 * TAU;
    const points = Array.from({ length: 36 }, (_, j) => {
      const a = j / 35 * TAU;
      const angle = center + Math.sin(a) * 0.198;
      const y = Math.sin(a * 2) * 0.134;
      const r = Math.sqrt(0.427 ** 2 - y ** 2);
      return new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
    });
    tube(group, gold, new THREE.CatmullRomCurve3(points), 0.012, 34);
    part(group, bead, gold, Math.cos(center) * 0.422, 0, Math.sin(center) * 0.422);
  }
  part(group, new THREE.CylinderGeometry(0.097, 0.129, 0.108, 18), gold, 0, 0.435);
  part(group, new THREE.TorusGeometry(0.072, 0.018, 7, 22), gold, 0, 0.533);
  return group;
}

function makeFountain() {
  const random = randomSource(2519);
  const stardust = 6800;
  const confetti = 420;
  const samples = new Float32Array((stardust + confetti) * 3);
  const shapes = new Float32Array(stardust + confetti);
  for (let i = 0; i < shapes.length; i++) {
    samples.set([random(), random(), random()], i * 3);
    shapes[i] = i < stardust ? 0 : 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(samples, 3));
  geometry.setAttribute('ribbon', new THREE.BufferAttribute(shapes, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      clock: { value: 0 }, travel: { value: 0 }, swirl: { value: 0 }, reveal: { value: 0 },
      boost: { value: 0 }, eruption: { value: 1 }, dpr: { value: Math.min(devicePixelRatio || 1, 2) }
    },
    vertexShader: `
      uniform float clock, travel, swirl, reveal, boost, eruption, dpr;
      attribute float ribbon;
      varying float shine, seed, mode, spin;
      void main() {
        seed = position.z;
        mode = ribbon;
        float age = fract(position.x+travel*(.69+.59*position.y));
        float strand = floor(position.y*5.);
        float spread = fract(position.y*5.);
        float a = strand*1.256637+age*(5.+spread*1.5)+swirl;
        float r = .13 + age*(.64+spread*1.66)+sin(age*4.8+seed*18.)*.19*age;
        r *= 1.+boost*.53;
        float y = age*(3.0+seed*1.31)+sin(age*3.14)*(.52+boost*.69);
        a += spread*.89+seed*.27;
        vec3 p = vec3(cos(a)*r, y-.56, sin(a)*r);
        shine = reveal*smoothstep(0.,.075,age)*(1.-smoothstep(.53,1.,age))
          *(.36+.64*pow(.5+.5*sin(clock*(1.7+seed*5.)+position.x*96.),3.))
          *(.32+seed*.60+boost*.25);
        float size = 10.+seed*14.+pow(seed,14.)*42.;
        spin = clock*(3.3+seed*9.)+position.x*36.;
        if (ribbon > .5) {
          float pop = eruption;
          float angle = position.x*6.283185;
          float expand = (.6+position.y*3.9)*(1.-exp(-pop*2.8));
          float rise = (4.2+seed*7.9)*pop-(5.4+position.y*2.2)*pop*pop;
          p = vec3(cos(angle)*expand, rise, sin(angle)*expand);
          shine = smoothstep(0.,.028,pop)*(1.-smoothstep(.49+seed*.18,1.,pop))*(.47+.53*position.y);
          size = 44.+seed*83.;
        }
        vec4 eye = modelViewMatrix*vec4(p,1.);
        gl_PointSize = clamp(size/max(-eye.z,1.),1.,11.)*dpr;
        gl_Position = projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying float shine, seed, mode, spin;
      void main() {
        vec2 p = gl_PointCoord*2.-1.;
        float d = dot(p,p);
        vec3 gold = mix(vec3(1.56,.53,.10),vec3(1.72,1.18,.53),smoothstep(.15,.9,seed));
        vec3 hue = mix(gold,vec3(1.45,.12,.27),1.-smoothstep(.15,.27,seed));
        float core = exp(-d*7.);
        float rays = exp(-min(abs(p.x),abs(p.y))*16.-d*3.)*pow(seed,8.);
        float alpha = (core + rays*.7) * shine;
        if (mode > .5) {
          float c = cos(spin);
          float s = sin(spin);
          vec2 q = mat2(c,-s,s,c)*p;
          float edge = max(abs(q.x)*1.75,abs(q.y)*mix(2.6,5.8,abs(cos(spin*.72))));
          alpha = (1.-smoothstep(.83,1.,edge))*shine;
          hue *= .65+abs(sin(spin*.72))*.7;
        }
        gl_FragColor = vec4(hue*1.55,alpha);
      }`
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export class GiftWorkshopScene implements ISceneModule {
  private readonly ground;
  private readonly floor = makeFloorSeal(0xffd391, 4.12);
  private readonly stageGlow = makeRadiance(0xffb863);
  private readonly core = makeRadiance(0xffaf48);
  private readonly fountain = makeFountain();
  private readonly burst = makeBurst(350, 0xffcc83, 375, 1.52);
  private readonly bowDust = makeBurst(185, 0xffdd9f, 382, 0.68);
  private readonly box = makeBox();
  private readonly ribbons = makeRibbons(this.box.group);
  private readonly stardustRibbons = makeStardustRibbons();
  private readonly trinkets = [
    makeStar(this.box.gold), makeSnowflake(this.box.gold), makeCandyCane(this.box.gold),
    makeBell(this.box.gold), makeBauble(this.box.gold)
  ];
  private readonly light = new THREE.PointLight(0xffb66a, 0, 7, 2);
  private readonly burstOrigin = new THREE.Vector3();
  private time = 0;
  private orbit = 0;
  private dragAngle = 0;
  private height = 0;
  private parallax = 0;
  private fountainBoost = 0;
  private fountainTravel = 0;
  private fountainSwirl = 0;
  private eruptionAge = 1;
  private ribbonProgress = -1;
  private bowReleased = false;

  constructor(private readonly context: SceneContext) {
    this.ground = makeWorkshopGround(context.portal.theme.fog);
    this.stageGlow.rotation.x = -Math.PI / 2;
    this.stageGlow.position.y = -2.336;
    this.stageGlow.scale.setScalar(3.65);
    this.core.position.set(0, 0.87, 0.08);
    this.core.scale.setScalar(1.5);
    this.core.renderOrder = 1;
    this.fountain.position.y = 0.78;
    this.fountain.renderOrder = 2;
    this.light.position.y = 0.82;
    this.box.group.add(this.core, this.fountain, this.light);
    context.group.add(
      this.ground.group, this.floor.group, this.stageGlow, this.box.group, this.stardustRibbons.group,
      ...this.trinkets, this.burst.points, this.bowDust.points
    );
    this.update(0, { gesture: 'NONE', cursorNdc: null, handCount: 0, handVelocity: { x: 0, y: 0 }, justPinched: false, pointerDown: false });
  }

  update(dt: number, input: SceneInputState) {
    this.time += dt;
    const t = this.time;
    const motion = this.context.reducedMotion ? 0 : 1;
    const clock = t * motion;
    const { camera } = this.context;
    if (input.pointerDown) this.dragAngle -= input.handVelocity.x * dt * 1.25;
    this.orbit = THREE.MathUtils.damp(this.orbit, this.dragAngle, 10, dt);
    this.height = THREE.MathUtils.damp(this.height, (input.cursorNdc?.y ?? 0) * 0.47, 3, dt);
    this.parallax = THREE.MathUtils.damp(this.parallax, (input.cursorNdc?.x ?? 0) * 0.10 * motion, 5, dt);
    positionSceneCamera(camera, this.orbit + this.parallax + 0.26 + Math.sin(clock * 0.26) * 0.2, 0.87 + this.height, 0.88);

    const stage = smoothstep(0, 0.8, t);
    this.floor.group.scale.setScalar(0.35 + stage * 0.65);
    this.floor.material.opacity = stage * (0.50 + Math.sin(clock * 1.3) * 0.055);
    this.floor.group.rotation.y = clock * -0.046;
    this.stageGlow.material.uniforms.amount.value = stage * (0.67 + Math.sin(clock * 1.35) * 0.13);

    const arrive = smoothstep(0.4, 1.5, t);
    const settling = Math.sin(arrive * Math.PI) * 0.56;
    this.box.group.visible = arrive > 0;
    this.box.group.position.y = BOX_Y + (1 - arrive) * 0.91 - settling + Math.sin(clock * 1.42) * 0.115 * arrive;
    this.box.group.scale.setScalar(Math.max(0.001, arrive));
    this.box.group.rotation.y = -0.09 + Math.sin(clock * 0.48) * 0.10;

    const ribbon = smoothstep(1.3, 2.5, t);
    if (ribbon !== this.ribbonProgress) {
      this.ribbons.curl(ribbon);
      this.ribbonProgress = ribbon;
    }
    const fade = smoothstep(1.91, 2.5, t);
    this.ribbons.bow.visible = fade < 1;
    this.ribbons.bow.position.y = 1.36 + 1.22 * ribbon;
    this.ribbons.bow.rotation.set(ribbon * 0.43, ribbon * 1.3, -ribbon * 0.34);
    this.ribbons.bow.scale.setScalar(Math.max(0.001, (1 + Math.sin(ribbon * Math.PI) * 0.21) * (1 - fade)));

    this.bowDust.update(dt);
    if (!this.bowReleased && t >= 2.02) {
      this.bowReleased = true;
      this.ribbons.bow.getWorldPosition(this.burstOrigin);
      this.bowDust.trigger(this.burstOrigin);
    }

    const open = smoothstep(2.2, 3.6, t);
    this.box.lid.position.set(0, RIM + open * 1.53, -0.94 * open);
    this.box.lid.rotation.x = -THREE.MathUtils.degToRad(42) * open;
    this.box.lid.rotation.z = open * 0.13;
    const glow = smoothstep(2.27, 3.45, t);
    this.ground.update(clock, stage, glow, camera);
    const ignition = Math.exp(-(((t - 2.9) * 3.65) ** 2));
    this.core.quaternion.copy(this.box.group.quaternion).invert().multiply(camera.quaternion);
    this.core.material.uniforms.amount.value = glow * (0.86 + ignition * 0.92 + this.fountainBoost * 0.94);
    this.box.liner.emissiveIntensity = 0.1 + glow * 0.52;
    this.light.intensity = glow * (6.1 + ignition * 6 + 7.1 * this.fountainBoost);

    const eruption = input.justPinched || input.keyboardClick;
    if (eruption || (t - dt < 2.30 && t >= 2.30)) this.context.playCue?.('giftPop');
    this.burst.update(dt);
    if (eruption) {
      this.fountainBoost = 1;
      this.eruptionAge = 0;
      this.burstOrigin.set(0, this.box.group.position.y + 0.98, 0);
      this.burst.trigger(this.burstOrigin);
    }
    this.eruptionAge = Math.min(1, this.eruptionAge + dt * 0.73);
    this.fountainBoost *= Math.exp(-dt * 1.52);
    this.stardustRibbons.update(t, clock, this.fountainBoost);
    const fountainReveal = smoothstep(2.30, 3.6, t);
    this.fountainTravel += dt * (0.47 + this.fountainBoost * 1.45) * motion;
    this.fountainSwirl += dt * (0.51 + this.fountainBoost * 4.2) * motion;
    const { uniforms } = this.fountain.material;
    uniforms.clock.value = clock;
    uniforms.travel.value = this.fountainTravel;
    uniforms.swirl.value = this.fountainSwirl;
    uniforms.reveal.value = fountainReveal;
    uniforms.boost.value = this.fountainBoost;
    uniforms.eruption.value = this.eruptionAge;
    this.fountain.visible = fountainReveal > 0 || this.eruptionAge < 1;

    for (const [i, object] of this.trinkets.entries()) {
      const appear = smoothstep(3.0 + i * 0.10, 4.12 + i * 0.07, t);
      const drift = Math.max(0, clock - 3.0);
      const [phase, altitude, bob] = KEEPSAKE_ORBITS[i];
      const angle = phase + drift * 0.29;
      const radius = (2.58 + Math.sin(drift * 0.76 + i * 1.53) * 0.21) * appear;
      const y = altitude + Math.cos(drift * 0.98 + i * 2.26) * bob;
      object.visible = appear > 0;
      object.position.set(Math.cos(angle) * radius, THREE.MathUtils.lerp(1.08, y, appear), Math.sin(angle) * radius);
      object.rotation.y = drift * (0.34 + i * 0.051) + i * 0.25;
      object.rotation.x = Math.sin(drift * 0.91 + i * 1.41) * 0.23;
      object.rotation.z = Math.sin(drift * 0.78 + i * 1.51) * 0.27;
      object.scale.setScalar(Math.max(0.001, appear));
    }
  }

  dispose() { disposeGroup(this.context.group); }
}
