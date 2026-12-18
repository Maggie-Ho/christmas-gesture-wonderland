import * as THREE from 'three';
import { TAU } from '../../world/visualMath';
import { batch, place, surface, tube } from '../village/geometry';
import { makeHorse } from './horses';
import { coutureMaps } from './ornamentMaps';

export const deckRadius = 4.35;
export const eavesRadius = 4.30;
export const eavesHeight = 4.42;
const roofPeak = 5.98;
const sections = 16;

const polar = (angle: number, radius: number, y: number) =>
  new THREE.Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius);

function ring(parent: THREE.Group, material: THREE.Material, radius: number, bevel: number, y: number) {
  const mesh = place(parent, new THREE.TorusGeometry(radius, bevel, 8, 120), material, 0, y);
  mesh.rotation.x = -Math.PI / 2;
}

function lathe(parent: THREE.Group, material: THREE.Material, profile: [number, number][], segments = 128) {
  place(parent, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments), material);
}

function makeFairgroundEnvironment() {
  // Bake the soft reflection bands into Three.js's CubeUV layout so one scene-owned
  // texture supplies the roughness levels without a renderer-side prefilter pass.
  const faceSize = 32;
  const minTile = 16;
  const width = 3 * 7 * minTile, height = 4 * faceSize;
  const colors = new Uint8Array(width * height * 4);
  const dusk = new THREE.Color(0x695675);
  const hearth = new THREE.Color(0xf1b47c);
  const pearl = new THREE.Color(0xffeed7);
  const color = new THREE.Color();
  const direction = new THREE.Vector3();
  const faces = [
    (u: number, v: number) => direction.set(1, v, u), (u: number, v: number) => direction.set(-u, 1, -v),
    (u: number, v: number) => direction.set(-u, v, 1), (u: number, v: number) => direction.set(-1, v, -u),
    (u: number, v: number) => direction.set(-u, -1, v), (u: number, v: number) => direction.set(u, v, -1)
  ];
  for (let level = 0; level < 8; level++) {
    const size = level === 0 ? faceSize : minTile;
    const left = Math.max(0, level - 1) * 3 * minTile;
    const bottom = 4 * (faceSize - size);
    const blur = level / 7;
    for (const [face, orient] of faces.entries()) {
      const ox = left + (face % 3) * size;
      const oy = bottom + Math.floor(face / 3) * size;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const u = 2 * (x - .5) / (size - 2) - 1;
          const v = 2 * (y - .5) / (size - 2) - 1;
          orient(u, v).normalize();
          const azimuth = Math.atan2(direction.z, direction.x);
          const altitude = direction.y + .075;
          const horizon = Math.exp(-altitude * altitude * THREE.MathUtils.lerp(8.7, 1.8, blur));
          const stripe = Math.max(0, Math.cos(azimuth * 3 + .6)) ** THREE.MathUtils.lerp(24, 1.6, blur);
          color.copy(dusk).lerp(hearth, horizon * .61).lerp(pearl, stripe * horizon * (1 - blur * .87) * .95);
          colors.set([255 * color.r, 255 * color.g, 255 * color.b, 255], ((oy + y) * width + ox + x) * 4);
        }
      }
    }
  }
  const environment = new THREE.DataTexture(colors, width, height);
  environment.mapping = THREE.CubeUVReflectionMapping;
  environment.magFilter = THREE.LinearFilter;
  environment.minFilter = THREE.LinearFilter;
  environment.needsUpdate = true;
  return environment;
}

function fairgroundMetals() {
  const environment = makeFairgroundEnvironment();
  const metal = (color: number, roughness: number, metalness: number, intensity: number) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: environment, envMapIntensity: intensity });
  return {
    gold: metal(0xe9b067, .29, .64, 1.08),
    rose: metal(0xbf745b, .31, .56, .95),
    darkGold: metal(0x8e4f36, .38, .64, 1),
    mirror: metal(0xf5c57c, .13, .88, 1.75),
    poleBrass: metal(0xcb9656, .27, .71, 1.14),
    environment
  };
}

function makeTrimmings(gold: THREE.Material, rose: THREE.Material) {
  const green = surface(0x294638, .82);
  const holly = surface(0x395945, .58);
  const berries = surface(0x8f2537, .38);
  const ribbon = surface(0xb85566, .39, .25);

  function hollySprig(parent: THREE.Group, x: number, y: number, z: number, scale = 1) {
    for (let i = 0; i < 4; i++) {
      const leaf = place(parent, new THREE.SphereGeometry(1, 7, 5), i % 2 ? green : holly,
        x + (i - 1.5) * .056 * scale, y + (i % 2 - .5) * .061 * scale, z);
      leaf.scale.set(.092 * scale, .034 * scale, .023 * scale);
      leaf.rotation.z = (i % 2 ? -.62 : .64) + i * .1;
    }
    for (let i = 0; i < 3; i++) {
      place(parent, new THREE.SphereGeometry(.026 * scale, 7, 5), berries,
        x + (i - 1) * .035 * scale, y - i % 2 * .026 * scale, z + .032 * scale);
    }
  }

  function bow(parent: THREE.Group, y: number, z: number, scale: number) {
    for (const side of [-1, 1]) {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.bezierCurveTo(.09 * side, .081, .24 * side, .163, .246 * side, .076);
      shape.bezierCurveTo(.259 * side, -.058, .191 * side, -.083, 0, -.025);
      shape.closePath();
      const loop = place(parent, new THREE.ExtrudeGeometry(shape, {
        depth: .023, bevelThickness: .014, bevelSize: .014, bevelSegments: 2, steps: 1, curveSegments: 6
      }), ribbon, 0, y, z);
      loop.scale.setScalar(scale);
      const tail = new THREE.Shape();
      tail.moveTo(0, .006);
      tail.quadraticCurveTo(.073 * side, -.076, .14 * side, -.157);
      tail.lineTo(.084 * side, -.144);
      tail.lineTo(.065 * side, -.187);
      tail.quadraticCurveTo(.011 * side, -.10, -.019 * side, -.008);
      const streamer = place(parent, new THREE.ShapeGeometry(tail, 7), ribbon, 0, y, z + .017 * scale);
      streamer.scale.setScalar(scale);
    }
    const clasp = place(parent, new THREE.SphereGeometry(.036 * scale, 8, 6), gold, 0, y, z + .043 * scale);
    clasp.scale.y = 1.18;
  }

  function wreath(parent: THREE.Group, y: number, z: number) {
    place(parent, new THREE.TorusGeometry(.177, .034, 7, 24), green, 0, y, z);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU;
      const leaf = place(parent, new THREE.SphereGeometry(1, 7, 5), i % 2 ? holly : green,
        Math.cos(a) * .172, y + Math.sin(a) * .172, z + .027);
      leaf.scale.set(.060, .026, .026);
      leaf.rotation.z = a + 1.1;
    }
    hollySprig(parent, 0, y - .096, z + .043, .63);
    bow(parent, y + .142, z + .056, .48);
  }

  function medallion(parent: THREE.Group, y: number, z: number) {
    const rim = place(parent, new THREE.TorusGeometry(.163, .021, 7, 28), gold, 0, y, z);
    rim.scale.x = 1.37;
    const inset = place(parent, new THREE.CircleGeometry(.160, 32), rose, 0, y, z - .012);
    inset.scale.x = 1.35;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU;
      const ray = place(parent, new THREE.SphereGeometry(1, 7, 5), gold, .067 * Math.cos(a), y + .067 * Math.sin(a), z + .008);
      ray.scale.set(.060, .011, .014);
      ray.rotation.z = a;
    }
    place(parent, new THREE.SphereGeometry(.035, 8, 6), gold, 0, y, z + .016);
  }

  return { green, hollySprig, bow, wreath, medallion };
}

export function makeCarousel() {
  const { gold, rose, darkGold, mirror, poleBrass, environment } = fairgroundMetals();
  const ornaments = makeTrimmings(gold, rose);
  const ivory = surface(0xf5d9b9, .43, .07);
  const cream = surface(0xffebcd, .44, .04);
  const shadowRose = surface(0x823f52, .51, .17);
  const mulberry = surface(0x59293b, .55, .14);
  const floor = surface(0x95605b, .52, .11);
  const champagne = new THREE.MeshStandardMaterial({ color: 0xffd5a1, emissive: 0xffa45a, emissiveIntensity: 0, roughness: .37 });
  const starGold = new THREE.MeshStandardMaterial({ color: 0xffe3b0, emissive: 0xffba62, emissiveIntensity: 0, roughness: .34 });
  const frieze = new THREE.MeshPhysicalMaterial({
    ...coutureMaps('ivory'), envMap: environment, envMapIntensity: .65,
    roughness: .73, metalness: .18, clearcoat: .55
  });

  const turntable = new THREE.Group();
  turntable.name = 'Carousel turntable';
  const platform = new THREE.Group();
  platform.name = 'Two-tier carved deck';
  lathe(platform, ivory, [[0, .017], [4.12, .017], [4.28, .048], [deckRadius, .105], [deckRadius, .233],
    [4.25, .292], [4.05, .313], [0, .313]]);
  lathe(platform, shadowRose, [[0, .298], [4.08, .298], [4.14, .346], [4.14, .524], [4.08, .576], [3.99, .606], [0, .606]]);
  place(platform, new THREE.CylinderGeometry(4.151, 4.151, .183, 128, 1, true), frieze, 0, .435);
  lathe(platform, floor, [[0, .601], [4.01, .601], [4.01, .620], [0, .620]]);
  for (const [r, y, width, mat] of [
    [4.32, .094, .036, rose], [4.35, .195, .026, gold], [4.29, .261, .025, gold],
    [4.131, .346, .031, rose], [4.125, .510, .031, gold], [4.033, .587, .039, cream],
    [3.936, .616, .014, gold], [3.49, .622, .009, rose], [1.23, .624, .013, gold]
  ] as const) ring(platform, mat, r, width, y);
  for (let i = 0; i < sections; i++) {
    const angle = i / sections * TAU;
    const trim = new THREE.Group();
    trim.rotation.y = angle;
    platform.add(trim);
    ornaments.bow(trim, .390, 4.27, .60);
    const points = Array.from({ length: 11 }, (_, n) => {
      const t = n / 10;
      return polar(t * TAU / sections, 4.245, .388 - .18 * Math.sin(t * Math.PI));
    });
    tube(trim, ornaments.green, points, .047, 20);
    for (let j = 2; j < 9; j += 2) {
      const p = points[j];
      ornaments.hollySprig(trim, p.x, p.y, p.z + .032, .79);
    }
    place(trim, new THREE.BoxGeometry(.013, .006, 2.53), darkGold, 0, .624, 2.33);
  }
  batch(platform);

  const columns = new THREE.Group();
  columns.name = 'Mirrored core and eight spiral brass poles';
  lathe(columns, darkGold, [[0, .62], [1.05, .62], [1.05, .75], [.92, .79], [.83, .91], [.68, .96], [.58, 1.08]]);
  lathe(columns, mirror, [[.67, .94], [.58, 1.09], [.59, 4.43], [.76, 4.50], [.87, 4.60], [.91, 4.73]], 12);
  lathe(columns, rose, [[.91, 4.71], [.91, 4.76], [.70, 4.82], [.47, 4.92], [.39, 5.11], [.39, 5.53], [.49, 5.64], [.49, 5.80]]);
  for (const [r, y, w] of [[.91, .79, .030], [.70, .972, .023], [.589, 1.12, .036], [.598, 2.19, .021],
    [.598, 3.29, .021], [.603, 4.37, .039], [.854, 4.56, .030], [.904, 4.75, .032],
    [.40, 5.14, .046], [.49, 5.69, .039]]) ring(columns, gold, r, w, y);
  for (let i = 0; i < 12; i++) {
    const facet = new THREE.Group();
    facet.rotation.y = (i + .5) / 12 * TAU;
    columns.add(facet);
    place(facet, new THREE.BoxGeometry(.031, 3.1, .035), gold, -.142, 2.74, .574);
    place(facet, new THREE.BoxGeometry(.045, 3.10, .023), champagne, .118, 2.74, .582);
    place(facet, new THREE.BoxGeometry(.018, 3.02, .021), champagne, -.151, 2.74, .581);
  }

  const horses = [];
  const horseModels = [makeHorse(gold, darkGold, environment, false), makeHorse(gold, darkGold, environment, true)];
  const colliderGeometry = new THREE.BoxGeometry(2.57, 1.89, 1.05);
  const colliderMaterial = new THREE.MeshBasicMaterial({ visible: false });
  for (let i = 0; i < 8; i++) {
    const angle = (i + .25) / 8 * TAU;
    const anchor = new THREE.Group();
    anchor.position.copy(polar(angle, i % 2 ? 2.86 : 3.02, 0));
    anchor.rotation.y = angle;
    const pole = new THREE.Group();
    pole.position.set(.25, 0, -.19);
    anchor.add(pole);
    columns.add(anchor);
    place(pole, new THREE.CylinderGeometry(.040, .047, 4.47, 12), poleBrass, 0, 2.90);
    const helix = Array.from({ length: 121 }, (_, j) => polar(j / 120 * TAU * 18, .046, .76 + j / 120 * 4.22));
    tube(pole, darkGold, helix, .009, 204);
    for (const y of [.712, .805, 4.96, 5.05]) {
      place(pole, new THREE.CylinderGeometry(.095, .095, .046, 16), gold, 0, y);
    }
    const { model, porcelain } = horseModels[i % 2];
    const rider = model.clone();
    const glaze = i < 2 ? porcelain : porcelain.clone();
    rider.traverse(object => {
      if (object instanceof THREE.Mesh && object.material === porcelain) object.material = glaze;
    });
    rider.name = `Prancing porcelain horse ${i + 1}`;
    rider.position.copy(anchor.position);
    rider.rotation.y = angle;
    const collider = place(rider, colliderGeometry, colliderMaterial, -.105, .05);
    collider.userData.horseIndex = i;
    collider.name = 'Horse raycast collider';
    turntable.add(rider);
    horses.push({ model: rider, collider, glaze });
  }
  batch(columns);

  const canopy = new THREE.Group();
  canopy.name = 'Scalloped striped canopy and star finial';
  const roofRose = new THREE.MeshPhysicalMaterial({
    ...coutureMaps('rose'), roughness: .83, metalness: .19, clearcoat: .24,
    sheen: .85, sheenColor: new THREE.Color(0xf2a9a6), envMap: environment, envMapIntensity: .68
  });
  const roofPearl = new THREE.MeshPhysicalMaterial({
    ...coutureMaps('champagne'), roughness: .81, metalness: .22, clearcoat: .24,
    sheen: .82, sheenColor: new THREE.Color(0xffd7a0), envMap: environment, envMapIntensity: .68
  });
  const roofInset = roofPearl.clone();
  roofInset.color.setHex(0xcbbbaf);
  const roseInset = roofRose.clone();
  roseInset.color.setHex(0xcfb4be);
  mulberry.side = shadowRose.side = THREE.DoubleSide;
  const scallop = (angle: number) => .068 * (Math.cos(angle * sections) - 1);
  function roofY(fraction: number, angle: number) {
    return 4.60 + (roofPeak - 4.60) * (1 - fraction ** 1.54) + scallop(angle) * fraction ** 4;
  }
  const eaves: THREE.Vector3[] = [];
  const innerLights: THREE.Vector3[] = [];
  for (let i = 0; i < sections; i++) {
    const from = i / sections * TAU;
    const span = TAU / sections;
    const faces = [];
    const vertices = [];
    const insetVertices = [];
    const roofUv = [];
    const valance = [];
    const valanceFaces = [];
    const valanceUv = [];
    for (let u = 0; u <= 10; u++) {
      const fraction = .023 + .977 * u / 10;
      for (let j = 0; j <= 8; j++) {
        const angle = from + j / 8 * span;
        const p = polar(angle, fraction * eavesRadius, roofY(fraction, angle));
        vertices.push(p.x, p.y + .025 * Math.sin(j / 8 * Math.PI) * fraction, p.z);
        insetVertices.push(p.x, p.y - .12, p.z);
        roofUv.push(j / 8, u / 10);
        if (u > 0 && j > 0) {
          const a = (u - 1) * 9 + j - 1;
          faces.push(a, a + 9, a + 1, a + 1, a + 9, a + 10);
        }
      }
    }
    for (let j = 0; j <= 12; j++) {
      const a = from + span * j / 12;
      const top = polar(a, eavesRadius, roofY(1, a));
      const bottom = polar(a, eavesRadius + .009, 4.105 + scallop(a));
      valance.push(top.x, top.y, top.z, bottom.x, bottom.y, bottom.z);
      valanceUv.push(j / 12, 1, j / 12, 0);
      if (j > 0) {
        const index = (j - 1) * 2;
        valanceFaces.push(index, index + 1, index + 2, index + 2, index + 1, index + 3);
      }
    }
    for (const [positions, indices, uv, material] of [
      [vertices, faces, roofUv, i % 2 ? roofRose : roofPearl],
      [insetVertices, faces.slice().reverse(), roofUv, i % 2 ? roseInset : roofInset],
      [valance, valanceFaces, valanceUv, i % 2 ? shadowRose : mulberry]
    ] as const) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      place(canopy, geometry, material);
    }
    tube(canopy, gold, Array.from({ length: 15 }, (_, j) => {
      const t = .035 + .965 * j / 14;
      return polar(from, t * eavesRadius, roofY(t, from) + .019);
    }), .021, 18);
    for (const [height, width, material] of [[4.592, .036, gold], [4.405, .012, rose], [4.107, .029, gold]] as const) {
      tube(canopy, material, Array.from({ length: 13 }, (_, j) => {
        const a = from + j / 12 * span;
        return polar(a, eavesRadius + .018, height + scallop(a));
      }), width, 16);
    }
    const crest = new THREE.Group();
    crest.rotation.y = from + span / 2;
    canopy.add(crest);
    if (i % 2) ornaments.wreath(crest, 4.21, 4.32);
    else ornaments.medallion(crest, 4.22, 4.328);
    for (let j = 0; j < 6; j++) {
      const angle = from + (j + .5) / 6 * span;
      eaves.push(polar(angle, eavesRadius + .065, eavesHeight + scallop(angle) * .49));
    }
    for (let j = 0; j < 11; j++) {
      const angle = from + j / 11 * span;
      const long = j === 0 || j === 5 || j === 6;
      const p = polar(angle, eavesRadius + .022, 4.098 + scallop(angle));
      const length = long ? .134 : .060;
      place(canopy, new THREE.CylinderGeometry(.012, .008, length, 6), gold, p.x, p.y - length * .43, p.z);
      const tassel = place(canopy, new THREE.SphereGeometry(1, 8, 6), long ? gold : champagne, p.x, p.y - length, p.z);
      tassel.scale.set(long ? .025 : .014, long ? .049 : .025, long ? .025 : .014);
    }
    for (let j = 0; j < 4; j++) {
      innerLights.push(polar(from + (j + .5) / 4 * span, 3.99, 4.53));
    }
  }
  ring(canopy, rose, 4.11, .039, 4.51);
  ring(canopy, gold, 3.99, .031, 4.55);
  ring(canopy, gold, 1.13, .041, 5.68);
  lathe(canopy, gold, [[0, 5.93], [.28, 5.93], [.29, 6.04], [.19, 6.13], [.126, 6.28], [.117, 6.47],
    [.148, 6.51], [.139, 6.58], [.071, 6.68], [.047, 6.88], [0, 6.93]], 48);
  place(canopy, new THREE.SphereGeometry(.095, 12, 8), rose, 0, 6.55);
  const starY = 6.99;
  const star = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const angle = i / 16 * TAU;
    const radius = i % 2 ? .098 : i % 4 ? .171 : .245;
    const x = Math.sin(angle) * radius, y = Math.cos(angle) * radius;
    if (i === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  star.closePath();
  for (const angle of [0, Math.PI / 2]) {
    const finial = place(canopy, new THREE.ExtrudeGeometry(star, {
      depth: .030, bevelEnabled: true, bevelSize: .017, bevelThickness: .024, bevelSegments: 2, steps: 1
    }), starGold, 0, starY, 0);
    finial.rotation.y = angle;
  }
  batch(canopy);

  const deckLights = Array.from({ length: 64 }, (_, i) => polar((i + .5) / 64 * TAU, 4.197, .445));
  turntable.add(platform, columns, canopy);
  return { turntable, platform, columns, canopy, horses, champagne, mirror, starGold, starY, eaves, innerLights, deckLights };
}
