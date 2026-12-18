import * as THREE from 'three';
import { bethlehemShape, makeRadiance } from '../../world/SceneEffects';
import { randomSource, TAU } from '../../world/visualMath';
import { amber, batch, box, brass, iron, place, rod, snow, surface, tube, wood } from './geometry';
import { terrainHeight } from './landscape';
import { makePlazaBoughs } from './plazaFoliage';

export interface CottageSite {
  x: number;
  z: number;
  angle: number;
  size: number;
  color: number;
  roof: number;
  sign?: string;
  y?: number;
}

export const cottageSites: CottageSite[] = [
  { x: -6.57, z: 8.04, angle: 0.86, size: 1.04, color: 0xb17455, roof: 0x40405a, sign: 'BÄCKEREI' },
  { x: 6.56, z: 7.55, angle: -0.86, size: 1.03, color: 0x817f9e, roof: 0x49313f, sign: 'SPIELZEUG' },
  { x: -6.54, z: 4.3, angle: 0.64, size: 0.99, color: 0xa45c59, roof: 0x453043, sign: 'LEBKUCHEN' },
  { x: 6.57, z: 3.78, angle: -0.66, size: 0.98, color: 0x758f80, roof: 0x414755, sign: 'ATELIER' },
  { x: -8.35, z: -2.2, angle: 0.35, size: 0.83, color: 0xa48166, roof: 0x4b3d58 },
  { x: 10.25, z: -3.7, angle: -0.34, size: 0.89, color: 0x9e665b, roof: 0x414655 },
  { x: -5.4, z: -12.55, angle: 0.22, size: 1.10, color: 0xa38a7c, roof: 0x4c4e63, y: 0.48 },
  { x: -9.15, z: -13.8, angle: 0.35, size: 0.92, color: 0xad766b, roof: 0x44405b, y: 0.64 },
  { x: -0.2, z: -16.7, angle: -0.24, size: 0.86, color: 0x736c8b, roof: 0x494156, y: 0.83 },
  { x: 10.2, z: -14.8, angle: -0.35, size: 1.01, color: 0x85958f, roof: 0x474758, y: 0.81 }
];

function arch(width: number, height: number, pointed = false) {
  const half = width / 2;
  const shoulder = height - (pointed ? half * 1.5 : half);
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  shape.lineTo(half, shoulder);
  if (pointed) {
    shape.quadraticCurveTo(half, height - half * 0.45, 0, height);
    shape.quadraticCurveTo(-half, height - half * 0.45, -half, shoulder);
  } else {
    shape.absarc(0, shoulder, half, 0, Math.PI, false);
  }
  shape.closePath();
  return shape;
}

function shapeMesh(group: THREE.Group, shape: THREE.Shape, material: THREE.Material, x: number, y: number, z: number) {
  return place(group, new THREE.ShapeGeometry(shape, 12), material, x, y, z);
}

function wreath(group: THREE.Group, pine: THREE.Material, berry: THREE.Material, x: number, y: number, z: number, radius: number) {
  place(group, new THREE.TorusGeometry(radius, radius * 0.22, 6, 24), pine, x, y, z);
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9;
    place(group, new THREE.IcosahedronGeometry(radius * (i % 2 ? 0.23 : 0.16)),
      i % 3 ? pine : berry, x + Math.cos(a) * radius, y + Math.sin(a) * radius, z + radius * 0.15);
  }
  for (const side of [-1, 1]) {
    const bow = place(group, new THREE.SphereGeometry(1, 8, 6), berry, x + side * radius * 0.23, y - radius * 0.84, z + 0.03);
    bow.scale.set(radius * 0.29, radius * 0.14, radius * 0.13);
    bow.rotation.z = side * 0.38;
  }
}

function enamelSign(group: THREE.Group, label: string, z: number) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#2b2630';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#ac7440';
  ctx.lineWidth = 3;
  ctx.strokeRect(9, 9, 494, 110);
  ctx.font = 'bold 50px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffcf89';
  ctx.fillText(label, 256, 67, 434);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({ map, emissive: 0x7e5839, emissiveMap: map, emissiveIntensity: 0.31 });
  place(group, new THREE.PlaneGeometry(1.60, 0.40), material, 0, 2.54, z);
}

function cottageRoof(group: THREE.Group, roof: THREE.Material, white: THREE.Material, trim: THREE.Material, base: number, ridge: number, depth: number, seed: number) {
  const random = randomSource(seed);
  const half = 1.88;
  const pitch = ridge - base;
  const slope = Math.atan2(pitch, half);
  for (const side of [-1, 1]) {
    const slab = new THREE.Group();
    slab.position.set(side * half / 2, (ridge + base) / 2, 0);
    slab.rotation.z = -side * slope;
    group.add(slab);
    const length = Math.hypot(half, pitch);
    box(slab, roof, length + 0.07, 0.14, depth + 0.52);
    box(slab, white, length + 0.10, 0.13, depth + 0.56, 0, 0.11);
    for (const z of [-(depth + 0.53) / 2, (depth + 0.53) / 2]) {
      box(slab, trim, length + 0.16, 0.13, 0.073, 0, -0.032, z);
    }
    for (let j = 0; j < 13; j++) {
      const along = -depth / 2 - 0.21 + (depth + 0.42) * (j + 0.5) / 13;
      const spill = place(slab, new THREE.SphereGeometry(1, 8, 5), white, side * (length / 2 + 0.012), 0.084, along);
      spill.scale.set(0.12 + random() * 0.07, 0.094 + random() * 0.082, 0.13 + random() * 0.065);
      if (j % 3 !== 1) {
        const lengthOfIce = 0.10 + random() * 0.20;
        const icicle = place(slab, new THREE.ConeGeometry(0.018 + random() * 0.012, lengthOfIce, 5), white,
          side * (length / 2 + 0.07), -lengthOfIce * 0.41, along);
        icicle.rotation.z = Math.PI + side * slope;
      }
    }
  }
  const ridgeCap = place(group, new THREE.CylinderGeometry(0.11, 0.11, depth + 0.61, 10), white, 0, ridge + 0.105);
  ridgeCap.rotation.x = Math.PI / 2;
}

export function makeCottage(site: CottageSite, index: number) {
  const group = new THREE.Group();
  group.name = site.sign ?? `Alpine cottage ${index - 3}`;
  const plaster = surface(site.color);
  const timber = surface(wood);
  const carved = surface(0x79514a);
  const masonry = surface(0x6c677d);
  const roof = surface(site.roof);
  const white = surface(snow);
  const pine = surface(0x234a3a);
  const cranberry = surface(0xa12a42);
  const metal = surface(brass, 0.41, 0.26);
  const glass = amber(0x442826, index % 3 === 1 ? 0xffbd64 : 0xff983b);
  const fire = amber(0x5a3221, 0xffb452);
  const eaves = 3.01 + (index % 3) * 0.15;
  const roofTop = eaves + 1.82 + (index % 2) * 0.20;
  const half = 1.56;
  const depth = 2.5 + (index % 3) * 0.13;
  const front = depth / 2;
  box(group, masonry, 3.19, 0.34, depth + 0.06, 0, 0.16);
  box(group, plaster, 3.12, eaves - 0.27, depth, 0, (eaves + 0.27) * 0.5);
  const gable = new THREE.Shape();
  gable.moveTo(-half, 0);
  gable.lineTo(half, 0);
  gable.lineTo(0, roofTop - eaves - 0.10);
  gable.closePath();
  place(group, new THREE.ExtrudeGeometry(gable, { depth, bevelEnabled: false }), plaster, 0, eaves - 0.02, -front);
  cottageRoof(group, roof, white, carved, eaves - 0.03, roofTop, depth, index + 731);

  for (const z of [-front, front]) {
    for (const x of [-half, half]) box(group, timber, 0.149, eaves, 0.145, x, eaves / 2, z);
    for (const y of [0.32, site.sign ? 2.23 : 1.73, eaves - 0.08]) box(group, timber, 3.19, 0.144, 0.135, 0, y, z);
    box(group, timber, 0.15, roofTop - eaves, 0.16, 0, (eaves + roofTop) * 0.5 - 0.10, z);
    for (const side of [-1, 1]) {
      rod(group, timber, new THREE.Vector3(side * 1.55, eaves - .025, z),
        new THREE.Vector3(0, roofTop - .12, z), 0.14);
      rod(group, timber, new THREE.Vector3(side * 1.42, eaves - 0.14, z),
        new THREE.Vector3(side * 0.89, eaves - 0.87, z), 0.13);
    }
  }

  function window(x: number, y: number, width: number, height: number, z: number, sash = true) {
    box(group, timber, width + 0.19, height + 0.17, 0.142, x, y, z);
    box(group, glass, width, height, 0.065, x, y, z + 0.081);
    box(group, carved, 0.041, height, 0.040, x, y, z + 0.119);
    box(group, carved, width, 0.041, 0.04, x, y + height * 0.11, z + 0.119);
    box(group, timber, width + 0.28, 0.12, 0.24, x, y - height * .5 - .057, z + .075);
    box(group, white, width + 0.27, 0.042, 0.24, x, y - height * .5 + .005, z + .09);
    if (sash) {
      for (const side of [-1, 1]) {
        box(group, carved, 0.15, height * 0.52, 0.03, x + side * (width * 0.5 - 0.11), y + height * 0.24, z + 0.119);
      }
    }
  }
  window(-0.98, 1.33, 0.68, 0.93, front);
  window(0.98, 1.33, 0.68, 0.93, front);
  window(0, eaves + 0.57, 0.60, 0.65, front, false);
  if (site.sign) {
    enamelSign(group, site.sign, front + 0.114);
    box(group, timber, 1.7, 0.45, 0.12, 0, 2.54, front + 0.04);
  } else {
    window(-0.70, 2.43, 0.46, 0.43, front);
    window(0.70, 2.43, 0.46, 0.43, front);
  }

  for (const side of [-1, 1]) {
    const wall = new THREE.Group();
    wall.rotation.y = side * Math.PI / 2;
    wall.position.x = side * half;
    group.add(wall);
    box(wall, timber, depth, 0.12, 0.11, 0, 2.17);
    box(wall, timber, 0.14, eaves, 0.13, 0, eaves / 2);
    for (const x of [-0.62, 0.62]) {
      box(wall, timber, 0.60, 0.92, 0.12, x, 1.38);
      box(wall, glass, 0.46, 0.77, 0.046, x, 1.38, 0.074);
      box(wall, carved, 0.038, 0.77, 0.034, x, 1.38, 0.104);
      box(wall, carved, 0.47, 0.033, 0.034, x, 1.44, 0.104);
      box(wall, white, 0.64, 0.055, 0.18, x, 0.91, 0.086);
    }
  }

  shapeMesh(group, arch(0.94, 1.95), timber, 0, 0.18, front + 0.065);
  shapeMesh(group, arch(0.73, 1.82), carved, 0, 0.19, front + 0.071);
  for (const x of [-0.19, 0, 0.19]) box(group, timber, 0.023, 1.60, 0.033, x, 1.02, front + 0.077);
  box(group, masonry, 1.06, 0.17, 0.42, 0, 0.087, front + 0.17);
  place(group, new THREE.SphereGeometry(0.043, 8, 6), metal, 0.24, 1.02, front + 0.14);
  wreath(group, pine, cranberry, 0, 1.58, front + 0.14, 0.23);
  for (const x of [-0.66, 0.66]) {
    const y = 1.91;
    box(group, fire, 0.113, 0.205, 0.13, x, y, front + 0.15);
    place(group, new THREE.ConeGeometry(0.124, 0.105, 4), timber, x, y + 0.14, front + 0.15).rotation.y = Math.PI / 4;
  }
  const chimneyX = index % 2 ? 0.78 : -0.78;
  const chimneyZ = -0.46;
  const chimneyY = roofTop + 0.27;
  box(group, masonry, 0.46, 1.34, 0.51, chimneyX, chimneyY - 0.57, chimneyZ);
  for (let i = 1; i <= 5; i++) box(group, carved, 0.474, 0.026, 0.522, chimneyX, chimneyY - i * 0.145, chimneyZ);
  box(group, white, 0.572, 0.134, 0.59, chimneyX, chimneyY + 0.10, chimneyZ);
  box(group, timber, 0.29, 0.036, 0.32, chimneyX, chimneyY + 0.176, chimneyZ);
  batch(group);
  group.rotation.y = site.angle;
  group.scale.setScalar(site.size);
  group.position.set(site.x, site.y ?? terrainHeight(site.x, site.z) - 0.04, site.z);
  const chimney = group.localToWorld(new THREE.Vector3(chimneyX, chimneyY + 0.22, chimneyZ));
  return { group, glass, fire, chimney };
}

function lantern(group: THREE.Group, frame: THREE.Material, glass: THREE.Material, white: THREE.Material, y: number, size = 1) {
  place(group, new THREE.CylinderGeometry(0.16 * size, 0.126 * size, 0.33 * size, 6), glass, 0, y);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU;
    rod(group, frame, new THREE.Vector3(Math.cos(a) * .125 * size, y - .17 * size, Math.sin(a) * .125 * size),
      new THREE.Vector3(Math.cos(a) * .165 * size, y + .17 * size, Math.sin(a) * .165 * size), .021 * size);
  }
  place(group, new THREE.CylinderGeometry(.16 * size, .098 * size, .08 * size, 6), frame, 0, y - .195 * size);
  place(group, new THREE.ConeGeometry(.225 * size, .20 * size, 6), frame, 0, y + .262 * size);
  place(group, new THREE.ConeGeometry(.154 * size, .135 * size, 6), white, 0, y + .313 * size);
  place(group, new THREE.SphereGeometry(.044 * size, 8, 6), frame, 0, y + .385 * size);
}

export function makeLamp(x: number, z: number, y = 0, height = 2.95) {
  const group = new THREE.Group();
  group.name = height < 2 ? 'Bridge lantern' : 'Wrought-iron streetlamp';
  const frame = surface(iron, 0.49, 0.36);
  const gild = surface(0x9a6136, 0.39, 0.39);
  const glass = amber(0x543220, 0xffb153);
  const white = surface(snow);
  const size = height < 2 ? 0.70 : 1;
  const stem = height - 0.29 * size;
  place(group, new THREE.CylinderGeometry(.15 * size, .23 * size, .23 * size, 12), frame, 0, .115 * size);
  place(group, new THREE.CylinderGeometry(.086 * size, .14 * size, .48 * size, 10), frame, 0, .32 * size);
  place(group, new THREE.CylinderGeometry(.045 * size, .07 * size, stem, 10), frame, 0, stem / 2);
  for (const at of [stem * 0.24, stem * .82, stem]) {
    place(group, new THREE.SphereGeometry(.090 * size, 10, 7), gild, 0, at);
  }
  for (const side of [-1, 1]) {
    const curl = Array.from({ length: 12 }, (_, i) => {
      const a = i * 0.36;
      return new THREE.Vector3(side * (0.1 + Math.sin(a) * 0.10) * size, stem - (1 - Math.cos(a)) * .14 * size, 0);
    });
    tube(group, frame, curl, .017 * size, 13);
  }
  lantern(group, frame, glass, white, height, size);
  batch(group);
  group.position.set(x, y, z);
  const halo = makeRadiance(0xffad55);
  halo.position.y = height;
  halo.scale.setScalar(0.58 * size);
  group.add(halo);
  return { group, glass, halo };
}

export function makeStall(side: number) {
  const group = new THREE.Group();
  group.name = side < 0 ? 'Crimson market stall' : 'Evergreen market stall';
  const timber = surface(0x673e36);
  const boards = surface(0x9d6449);
  const red = surface(side < 0 ? 0xa22c44 : 0x2d6968);
  const linen = surface(0xd8b596);
  const white = surface(snow);
  const greenery = surface(0x29483c);
  const glass = amber(0x60361f);
  const gold = surface(0xd8a466);
  box(group, timber, 2.38, 0.18, 1.5, 0, .15);
  box(group, boards, 2.31, .66, 1.32, 0, .48);
  box(group, timber, 2.53, .13, 1.55, 0, .86);
  for (let i = 0; i < 9; i++) box(group, timber, .024, .58, .018, -1.02 + i * .255, .5, .66);
  for (const x of [-1.08, 1.08]) for (const z of [-.6, .6]) box(group, timber, .13, 2.04, .13, x, 1.12, z);
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * .215;
    const cloth = i % 2 ? red : linen;
    box(group, cloth, .218, .067, 1.68, x, 2.11).rotation.x = .175;
    box(group, cloth, .218, .21, .039, x, 1.90, .828);
  }
  box(group, white, 2.60, .095, .44, 0, 2.28, -.64).rotation.x = .175;
  const lights: THREE.Vector3[] = [];
  const swag = Array.from({ length: 19 }, (_, i) => {
    const u = i / 18;
    const p = new THREE.Vector3((u - .5) * 2.32, 1.70 + .185 * (u * 2 - 1) ** 2, .86);
    if (i % 2 === 0) lights.push(p.clone().add(new THREE.Vector3(0, -.025, .035)));
    return p;
  });
  tube(group, greenery, swag, .053);
  for (const x of [-.82, .82]) {
    const hanging = new THREE.Group();
    hanging.position.set(x, 0, .63);
    group.add(hanging);
    lantern(hanging, timber, glass, white, 1.44, .47);
  }
  for (let i = 0; i < 8; i++) {
    const x = -.86 + i * .235;
    const parcel = i % 3 ? red : gold;
    const h = .13 + .058 * (i % 4);
    box(group, parcel, .17, h, .19, x, .92 + h / 2, .51 - i % 3 * .18);
    box(group, linen, .043, h + .008, .20, x, .924 + h / 2, .51 - i % 3 * .18);
  }
  batch(group);
  const z = side < 0 ? -1.95 : -2.85;
  group.position.set(side * 3.65, 0.01, z);
  group.rotation.y = -side * .19;
  return { group, glass, lights };
}

export function makeChapel() {
  const group = new THREE.Group();
  group.name = 'Gothic bell-tower chapel';
  const ashlar = surface(0x797489);
  const trim = surface(0x9a91a0);
  const recess = surface(0x33283b);
  const lead = surface(0x574245);
  const slate = surface(0x343a56);
  const white = surface(snow);
  const metal = surface(brass, .40, .43);
  const glass = amber(0x59312c, 0xff9c3c);
  const stained = amber(0x63414c, 0xff6e40);
  const crown = 6.03;
  box(group, ashlar, 2.21, crown, 2.14, 0, crown / 2);
  box(group, ashlar, 3.06, 3.03, 3.10, -.34, 1.5, -1.63);
  const naveRoof = new THREE.Group();
  naveRoof.position.set(-.34, 0, -1.63);
  group.add(naveRoof);
  const naveGable = new THREE.Shape();
  naveGable.moveTo(-1.53, 0);
  naveGable.lineTo(1.53, 0);
  naveGable.lineTo(0, 1.67);
  naveGable.closePath();
  place(naveRoof, new THREE.ExtrudeGeometry(naveGable, { depth: 3.10, bevelEnabled: false }), ashlar, 0, 2.99, -1.55);
  cottageRoof(naveRoof, slate, white, trim, 2.96, 4.75, 3.10, 412);
  for (const y of [.24, 2.98, 4.77, 5.98]) box(group, trim, 2.36, .14, 2.29, 0, y);
  for (const x of [-1.02, 1.02]) for (const z of [-1, 1]) {
    box(group, trim, .23, 5.74, .22, x, 2.86, z);
    box(group, ashlar, .36, 2.12, .33, x, 1.10, z);
    place(group, new THREE.ConeGeometry(.26, 1.28, 4), slate, x, 6.21, z).rotation.y = Math.PI / 4;
    place(group, new THREE.SphereGeometry(.075, 8, 6), metal, x, 6.86, z);
  }
  for (const angle of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const face = new THREE.Group();
    face.rotation.y = angle;
    group.add(face);
    for (const [y, w, h] of [[1.4, .79, 1.47], [3.23, 1.16, 1.46], [5.04, .74, .79]]) {
      shapeMesh(face, arch(w + .18, h + .15, true), trim, 0, y - .04, 1.109);
      shapeMesh(face, arch(w + .075, h + .045, true), recess, 0, y, 1.114);
      shapeMesh(face, arch(w, h, true), glass, 0, y + .01, 1.122);
      if (w > .8) {
        for (const x of [-.30, .30]) shapeMesh(face, arch(.26, h * .69, true), stained, x, y + .035, 1.128);
        box(face, lead, .037, h * .95, .018, 0, y + h * .48, 1.139);
        box(face, lead, w - .04, .042, .017, 0, y + h * .42, 1.139);
        const tracery = place(face, new THREE.TorusGeometry(.14, .023, 6, 18), lead, 0, y + h * .70, 1.14);
        tracery.scale.x = .88;
      }
    }
  }
  shapeMesh(group, arch(.89, 1.82, true), recess, 0, .02, 1.16);
  for (let i = 0; i < 3; i++) box(group, i === 0 ? white : trim, 1.38 + .24 * i, .12, .25, 0, .33 - i * .115, 1.27 + i * .18);
  const spire = place(group, new THREE.CylinderGeometry(.021, 1.14, 3.79, 8), slate, 0, 7.91);
  spire.rotation.y = Math.PI / 8;
  place(group, new THREE.CylinderGeometry(.94, 1.22, .22, 8), white, 0, 6.11).rotation.y = Math.PI / 8;
  place(group, new THREE.SphereGeometry(.11, 10, 8), metal, 0, 9.86);
  box(group, metal, .05, .49, .05, 0, 10.13);
  box(group, metal, .31, .053, .052, 0, 10.18);
  batch(group);
  group.position.set(4.62, .30, -10.75);
  group.rotation.y = -.13;
  return { group, glass, stained };
}

function addOrnament(group: THREE.Group, index: number, a: number, at: THREE.Vector3,
  gold: THREE.MeshStandardMaterial, ruby: THREE.MeshPhysicalMaterial, interior: THREE.MeshStandardMaterial
) {
  const jewel = new THREE.Group();
  jewel.position.copy(at);
  jewel.rotation.y = Math.PI / 2 - a;
  const scale = 1.1 - at.y * .066;
  jewel.scale.setScalar(scale);
  group.add(jewel);
  tube(jewel, gold, [new THREE.Vector3(0, .13, -.055), new THREE.Vector3(0, .05, .014),
    new THREE.Vector3(0, -.06, 0)], .010, 7);
  place(jewel, new THREE.TorusGeometry(.037, .009, 5, 13), gold, 0, -.043, 0);

  if (index % 3 === 0) {
    const profile = [[0, -.42], [.092, -.35], [.153, -.23], [.119, -.15], [.042, -.070], [0, -.067]];
    place(jewel, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 7), ruby);
    place(jewel, new THREE.CylinderGeometry(.044, .059, .042, 10), gold, 0, -.079);
    return;
  }
  if (index % 3 === 1) {
    const r = .171;
    place(jewel, new THREE.SphereGeometry(r * .935, 16, 12), interior, 0, -.258);
    place(jewel, new THREE.CylinderGeometry(.049, .064, .045, 12), gold, 0, -.077);
    for (let i = 0; i < 4; i++) {
      for (const direction of [-1, 1]) {
        const filigree = Array.from({ length: 25 }, (_, j) => {
          const polar = j / 24 * Math.PI;
          const radial = Math.sin(polar) * r;
          const longitude = i * TAU / 4 + direction * (.83 * Math.sin(polar * 2) + .45 * polar);
          return new THREE.Vector3(Math.cos(longitude) * radial, Math.cos(polar) * r - .258, Math.sin(longitude) * radial);
        });
        tube(jewel, gold, filigree, .009, 24);
      }
    }
    place(jewel, new THREE.TorusGeometry(r, .009, 5, 25), gold, 0, -.258).rotation.x = Math.PI / 2;
    return;
  }

  const flake = bethlehemShape([.20, .137, .19, .137, .20, .137, .19, .137], .048);
  place(jewel, new THREE.ExtrudeGeometry(flake, {
    depth: .026, bevelSize: .009, bevelThickness: .007, bevelSegments: 1
  }), gold, 0, -.254);
  place(jewel, new THREE.TorusGeometry(.113, .011, 5, 24), gold, 0, -.254, .017);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    const shard = place(jewel, new THREE.OctahedronGeometry(.030), gold,
      Math.sin(a) * .117, -.254 + Math.cos(a) * .117, .022);
    shard.scale.set(.72, 1.36, .44);
    shard.rotation.z = -a;
  }
}

export function makePlazaTree() {
  const group = new THREE.Group();
  group.name = 'Village Christmas tree';
  group.position.set(0, .016, -2.25);
  const crown = makePlazaBoughs();
  group.add(crown.boughs);

  const decoration = new THREE.Group();
  place(decoration, new THREE.CylinderGeometry(.13, .25, 1.54, 11), surface(0x4b3021), 0, .77);
  const gold = new THREE.MeshStandardMaterial({
    color: 0xeab967, emissive: 0x9c551c, emissiveIntensity: 0, metalness: .64, roughness: .28
  });
  const ruby = new THREE.MeshPhysicalMaterial({
    color: 0xa41839, emissive: 0xec264c, emissiveIntensity: 0, flatShading: true, metalness: .17,
    roughness: .16, clearcoat: .88, clearcoatRoughness: .11
  });
  const antique = surface(0x694118, .43, .48);
  crown.ornaments.forEach(({ angle, position }, index) => addOrnament(decoration, index, angle, position, gold, ruby, antique));

  const random = randomSource(176);
  const wrapping = [surface(0x98415a), surface(0x38656a), surface(0x9d765b)];
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9 - .5) * TAU * .85;
    const parcel = new THREE.Group();
    parcel.position.set(Math.sin(angle) * (1.22 + random() * .46), .016, Math.cos(angle) * 1.47);
    parcel.rotation.y = angle + random() * .51;
    decoration.add(parcel);
    const width = .22 + random() * .38;
    const height = .24 + random() * .34;
    const depth = .23 + random() * .26;
    box(parcel, wrapping[i % wrapping.length], width, height, depth, 0, height / 2);
    box(parcel, gold, width + .013, .057, depth + .015, 0, height * .79);
    box(parcel, gold, .056, height + .013, depth + .016, 0, height / 2);
  }
  batch(decoration);
  group.add(decoration);

  const topper = new THREE.Group();
  topper.name = 'Double-layered Bethlehem star';
  topper.position.y = 6.96;
  const star = bethlehemShape([.73, .34, .51, .31, .59, .31, .51, .34], .132);
  const starMaterial = amber(0xffd07a, 0xffb343);
  starMaterial.metalness = .48;
  const inset = amber(0xffefc5, 0xffdd95);
  for (const a of [0, Math.PI / 2]) {
    const face = new THREE.Group();
    face.rotation.y = a;
    place(face, new THREE.ExtrudeGeometry(star, {
      depth: .063, bevelSegments: 2, bevelSize: .033, bevelThickness: .032
    }), starMaterial, 0, 0, -.031);
    for (const side of [-1, 1]) {
      const center = place(face, new THREE.ExtrudeGeometry(star, {
        depth: .023, bevelSegments: 1, bevelSize: .021, bevelThickness: .016
      }), inset, 0, 0, side * .071);
      center.rotation.y = side < 0 ? Math.PI : 0;
      center.scale.setScalar(.64);
    }
    topper.add(face);
  }
  group.add(topper);
  const halo = makeRadiance(0xffd291);
  halo.position.copy(topper.position);
  halo.scale.setScalar(1.43);
  const lantern = new THREE.PointLight(0xffae52, 0, 4.9, 2);
  lantern.position.set(.44, 2.15, 1.87);
  group.add(halo, lantern);
  return { group, lights: crown.lights, update(amount: number, camera: THREE.Camera) {
    ruby.emissiveIntensity = amount * .33;
    gold.emissiveIntensity = amount * .60;
    starMaterial.emissiveIntensity = amount * 1.8;
    inset.emissiveIntensity = amount * 3.20;
    halo.material.uniforms.amount.value = amount * .72;
    halo.quaternion.copy(camera.quaternion);
    lantern.intensity = amount * 4.6;
  } };
}
