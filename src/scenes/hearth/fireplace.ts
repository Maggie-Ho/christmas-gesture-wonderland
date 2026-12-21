import * as THREE from 'three';
import { batch, box, place, surface, tube } from '../village/geometry';
import { randomSource, TAU } from '../../world/visualMath';
import { makeStoneMaps, makeVelvetMaps, type SurfaceMaps } from './surfaceMaps';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function makeFireplace(wood: SurfaceMaps) {
  const group = new THREE.Group();
  group.name = 'Carved stone fireplace and walnut mantel';
  const masonry = new THREE.Group();
  const walnut = new THREE.MeshStandardMaterial({
    color: 0xc49475, ...wood, bumpScale: .024, roughness: .91
  });
  const polished = new THREE.MeshStandardMaterial({ color: 0xdcaa81, ...wood, bumpScale: .016, roughness: .72 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x805b4d, ...wood, bumpScale: .017, roughness: .96 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9954d, emissive: 0x3b2008, roughness: .42, metalness: .47 });
  const iron = surface(0x21202a, .83, .17);
  const inner = surface(0x211b20, .97);
  const blocks = makeStoneMaps();
  const velvetWeave = makeVelvetMaps();
  const stone = [0xbfa897, 0xc4aa91, 0xaa9693, 0xd9b595, 0xaa8a7c, 0xcabaad].map(color =>
    new THREE.MeshStandardMaterial({ color, ...blocks, bumpScale: .065, roughness: 1 })
  );
  const mortar = new THREE.MeshStandardMaterial({ color: 0x62504b, ...blocks, bumpScale: .037, roughness: 1 });
  const hearthstone = new THREE.MeshStandardMaterial({
    color: 0xbba596, ...makeStoneMaps(true), bumpScale: .058, roughness: .76
  });
  const velvet = new THREE.MeshPhysicalMaterial({
    color: 0xb32748, ...velvetWeave, bumpScale: .023, roughness: 1, sheen: 1,
    sheenColor: 0xd45262, sheenRoughness: .65
  });
  const random = randomSource(1536);

  box(masonry, mortar, 4.32, 1.71, .56, 0, .91, -1.88);
  box(masonry, inner, 2.77, 1.49, .17, 0, .86, -1.53);
  box(masonry, mortar, 4.69, .14, 1.53, 0, .093, -1.09);
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * .514;
    box(masonry, stone[i % stone.length], .504, .08, .70, x, .153, -.54);
  }
  box(masonry, hearthstone, 4.75, .041, 1.53, 0, .206, -1.09);
  box(masonry, stone[0], 2.67, .04, .71, 0, .228, -1.42);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      const x = (col - 3.5) * .323 + (row % 2) * .093;
      if (x > 1.25) continue;
      const block = box(masonry, row % 2 ? iron : inner, .315, .151, .022, x, .32 + row * .175, -1.435);
      block.rotation.z = (random() - .5) * .09;
    }
  }
  function chiseled(material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) {
    const outline = new THREE.Shape();
    outline.moveTo(-w / 2, -h / 2 + .031);
    outline.lineTo(-w / 2 + .035, -h / 2); outline.lineTo(w / 2 - .04, -h / 2 + random() * .012);
    outline.lineTo(w / 2, -h / 2 + .044); outline.lineTo(w / 2 - .016, h / 2 - .028);
    outline.lineTo(w / 2 - .055, h / 2); outline.lineTo(-w / 2 + .027, h / 2 - .012); outline.closePath();
    return place(masonry, new THREE.ExtrudeGeometry(outline, {
      depth: d, bevelEnabled: true, bevelThickness: .019, bevelSize: .019, bevelSegments: 1, steps: 1
    }), material, x, y, z);
  }
  for (const side of [-1, 1]) for (let row = 0; row < 4; row++) {
    chiseled(stone[(row + 3) % stone.length], .59, .31, .31, side * 1.77, .371 + row * .327, -1.56);
    if (row < 3) chiseled(stone[row], .20, .29, .34, side * 1.37, .378 + row * .303, -1.53);
  }
  const spring = .97;
  for (let i = 0; i < 13; i++) {
    const start = i / 13 * Math.PI + .013, end = (i + 1) / 13 * Math.PI - .013;
    const shape = new THREE.Shape();
    shape.moveTo(1.25 * Math.cos(start), spring + .43 * Math.sin(start));
    shape.lineTo(1.48 * Math.cos(start), spring + .67 * Math.sin(start));
    shape.lineTo(1.48 * Math.cos(end), spring + .67 * Math.sin(end));
    shape.lineTo(1.25 * Math.cos(end), spring + .43 * Math.sin(end));
    shape.closePath();
    place(masonry, new THREE.ExtrudeGeometry(shape, { depth: .31, bevelSize: .013, bevelThickness: .016, bevelSegments: 2 }),
      stone[(i + 1) % stone.length], 0, 0, -1.50);
  }
  chiseled(stone[3], .243, .32, .13, 0, 1.54, -1.28);
  for (const [w, h, d, y, z, material] of [
    [4.54, .12, .78, 1.69, -1.64, dark], [4.63, .08, .86, 1.75, -1.63, polished],
    [4.87, .145, .99, 1.83, -1.62, walnut], [4.93, .045, 1.026, 1.91, -1.61, polished],
    [4.74, .024, .986, 1.867, -1.59, brass]
  ] as const) box(masonry, material, w, h, d, 0, y, z);
  for (const side of [-1, 1]) {
    box(masonry, dark, .20, 1.42, .31, side * 2.18, .92, -1.31);
    box(masonry, walnut, .22, 1.30, .38, side * 2.23, .94, -1.32);
    for (const offset of [-.061, 0, .061]) {
      const bead = place(masonry, new THREE.CylinderGeometry(.023, .013, 1.06, 9), polished, side * 2.23 + offset, .95, -1.099);
      bead.rotation.z = offset * .09;
    }
    for (const y of [.29, 1.55]) {
      box(masonry, polished, .29, .077, .40, side * 2.23, y, -1.30);
      box(masonry, brass, .23, .021, .41, side * 2.23, y + .055, -1.30);
    }
    place(masonry, new THREE.TorusGeometry(.062, .013, 7, 19), brass, side * 2.23, 1.57, -1.084);
  }
  // A low wrought-brass screen keeps the fire visible above the scrollwork.
  const z = -.87;
  const guardCurve = Array.from({ length: 34 }, (_, i) => {
    const t = i / 33;
    return v((t - .5) * 2.48, .54 + (1 - Math.pow((t - .5) * 2, 2.)) * .142, z + .098 * Math.sin(t * Math.PI));
  });
  tube(masonry, brass, guardCurve, .017, 42);
  tube(masonry, iron, [v(-1.26, .285, z), v(0, .284, z + .098), v(1.26, .285, z)], .023, 20);
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const x = (t - .5) * 2.48, depth = z + .098 * Math.sin(t * Math.PI);
    const y = .54 + (1 - Math.pow((t - .5) * 2, 2.)) * .142;
    const stem = place(masonry, new THREE.CylinderGeometry(.009, .012, y - .285, 6), i % 4 === 0 ? brass : iron, x, (y + .285) / 2, depth);
    stem.rotation.z = (t - .5) * .069;
    if (i % 4 === 0) {
      place(masonry, new THREE.SphereGeometry(.035, 9, 7), brass, x, y, depth);
      const scroll = Array.from({ length: 22 }, (_, j) => {
        const a = j / 21 * TAU * 1.2;
        const r = .12 * (1 - j / 28);
        return v(x + Math.sin(a) * r, .425 + Math.cos(a) * r, depth + .009);
      });
      tube(masonry, brass, scroll, .010, 23);
    }
  }

  const log = new THREE.MeshStandardMaterial({
    color: 0x302124, emissive: 0xfb4213, emissiveIntensity: 0, ...wood, bumpScale: .042, roughness: 1
  });
  const coal = new THREE.MeshStandardMaterial({ color: 0x481e19, emissive: 0xff5223, emissiveIntensity: 0, roughness: .92 });
  for (let i = 0; i < 8; i++) {
    const x = (random() - .5) * 1.32, y = .276 + random() * .21, z0 = -1.30 + random() * .33;
    const branch = place(masonry, new THREE.CylinderGeometry(.086 + random() * .037, .095, 1.04 + random() * .42, 9), log, x, y, z0);
    branch.rotation.set(.18 + random() * .30, .24, 1.07 + random() * .94);
  }
  for (let i = 0; i < 56; i++) {
    const p = place(masonry, new THREE.DodecahedronGeometry(.026 + random() * .062, 0), i % 3 ? coal : inner,
      (random() - .5) * 2.27, .237 + random() * .105, -1.37 + random() * .46);
    p.rotation.set(random() * TAU, random() * TAU, random() * TAU);
    p.scale.y = .56;
  }

  const decorations = new THREE.Group();
  decorations.name = 'Evergreen garland, velvet ribbon and embroidered stockings';
  const foliage = [surface(0x20352c, .85), surface(0x304736, .88), surface(0x3f4e29, .84), surface(0x182e27, .8)];
  const berry = new THREE.MeshStandardMaterial({ color: 0x9e2432, roughness: .36, emissive: 0x380916 });
  const ribbon = new THREE.MeshPhysicalMaterial({
    color: 0xa62839, ...velvetWeave, bumpScale: .023, side: THREE.DoubleSide,
    roughness: .98, sheen: 1, sheenColor: 0xe16965, sheenRoughness: .46
  });
  const garnet = new THREE.MeshStandardMaterial({ color: 0x771f37, ...velvetWeave, bumpScale: .017 });
  const floss = new THREE.MeshStandardMaterial({ color: 0xe8b679, emissive: 0x68451e, roughness: .43, metalness: .57 });
  const cuff = new THREE.MeshStandardMaterial({ color: 0xcdb093, ...velvetWeave, bumpScale: .023 });
  tube(decorations, foliage[0], [v(-2.38, 1.9, -1.05), v(-1.50, 1.74, -1.04), v(0, 1.57, -1.02),
  v(1.5, 1.74, -1.04), v(2.38, 1.9, -1.05)], .077, 49);
  for (let i = 0; i < 71; i++) {
    const x = (i / 70 - .5) * 4.73, y = 1.60 + Math.pow(Math.abs(x) / 2.36, 1.7) * .31;
    const z = -1.018 + (random() - .5) * .17;
    const needleMat = foliage[Math.floor(random() * foliage.length)];
    const length = .16 + random() * .21;
    const angle = random() * TAU;
    const bx = Math.cos(angle), by = Math.sin(angle);
    const twigEnd = v(x + bx * length, y + by * length * .49, z + .11);
    tube(decorations, needleMat, [v(x, y, z), twigEnd.lerp(v(x + bx * length, y + by * length * .49, z + .11), .5),
    v(x + bx * length, y + by * length * .49, z + .16)], .012, 5);
    for (let j = 1; j < 6; j++) {
      const px = x + bx * length * j / 6, py = y + by * length * .49 * j / 6, pz = z + .16 * j / 6;
      for (const s of [-1, 1]) {
        const needle = place(decorations, new THREE.ConeGeometry(.012, .08 + random() * .075, 4), needleMat, px, py, pz);
        needle.quaternion.setFromUnitVectors(v(0, 1, 0), v(bx * .7 + s * by, by * .65 - s * bx, .62).normalize());
      }
    }
    if (i % 3 === 1) for (let j = 0; j < 3; j++) {
      place(decorations, new THREE.SphereGeometry(.026 + random() * .015, 9, 7), berry,
        x + (random() - .5) * .103, y + (random() - .5) * .15, z + .11 + random() * .11);
    }
  }
  const bow = new THREE.Shape().moveTo(0, 0).bezierCurveTo(-.21, .22, -.52, .38, -.55, .16)
    .bezierCurveTo(-.54, -.07, -.19, -.13, 0, 0).closePath();
  for (const side of [-1, 1]) {
    const loop = place(decorations, new THREE.ExtrudeGeometry(bow, { depth: .061, bevelSize: .038, bevelThickness: .025, bevelSegments: 3 }),
      ribbon, 0, 1.64, -.747);
    loop.scale.x = side;
    const tail = new THREE.Shape().moveTo(0, 0).quadraticCurveTo(-.16, -.10, -.22, -.41)
      .lineTo(-.31, -.49).lineTo(-.17, -.47).lineTo(-.117, -.526).quadraticCurveTo(-.09, -.21, .11, -.07).closePath();
    place(decorations, new THREE.ShapeGeometry(tail), ribbon, 0, 1.62, -.735).scale.x = side;
    tube(decorations, floss, [v(0, 1.64, -.673), v(side * .18, 1.82, -.663), v(side * .41, 1.893, -.675),
    v(side * .54, 1.826, -.689), v(side * .45, 1.65, -.675), v(side * .21, 1.596, -.660), v(0, 1.64, -.673)], .010, 35);
  }
  const knot = place(decorations, new THREE.SphereGeometry(.103, 15, 10), ribbon, 0, 1.65, -.653);
  knot.scale.set(.83, 1.05, .49);
  for (const side of [-1, 1]) {
    const points = Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      return v(side * (.50 + t * 1.77), 1.80 - Math.sin(t * Math.PI) * .16 + t * .10, -.907 + Math.sin(t * Math.PI) * .048);
    });
    const swags = new THREE.Shape();
    points.forEach((point, i) => {
      if (i === 0) swags.moveTo(point.x, point.y + .047);
      else swags.lineTo(point.x, point.y + .047);
    });
    for (const point of [...points].reverse()) swags.lineTo(point.x, point.y - .047);
    swags.closePath();
    place(decorations, new THREE.ShapeGeometry(swags), ribbon, 0, 0, -.861);
    for (const edge of [-1, 1]) tube(decorations, floss, points.map(p => v(p.x, p.y + edge * .042, -.847)), .007, 31);
    for (const i of [6, 13, 20]) {
      for (let j = 0; j < 6; j++) {
        const a = j * TAU / 6;
        const p = points[i];
        tube(decorations, floss, [v(p.x, p.y, -.843), v(p.x + Math.cos(a) * .032, p.y + Math.sin(a) * .032, -.843)], .004, 4);
      }
    }
  }
  batch(decorations);
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  const stockings = [-1, 1].map(side => {
    const name = side < 0 ? 'Left stocking' : 'Right stocking';
    const stocking = new THREE.Group();
    stocking.name = name;
    stocking.position.set(side * 1.70, 1.65, -.874);
    stocking.rotation.z = side * .072;
    const outline = new THREE.Shape().moveTo(-.205, 0).lineTo(.205, 0).bezierCurveTo(.21, -.22, .10, -.41, .16, -.51)
      .bezierCurveTo(.22, -.56, .47, -.53, .46, -.69).bezierCurveTo(.44, -.88, .13, -.84, -.04, -.83)
      .bezierCurveTo(-.39, -.80, -.22, -.44, -.205, 0).closePath();
    place(stocking, new THREE.ExtrudeGeometry(outline, { depth: .092, bevelEnabled: true, bevelSize: .037, bevelThickness: .023, bevelSegments: 3 }), velvet);
    box(stocking, cuff, .47, .142, .156, 0, -.064, .055);
    box(stocking, garnet, .45, .029, .164, 0, -.013, .058);
    for (let i = 0; i < 13; i++) {
      box(stocking, floss, .014, .10, .009, (i - 6) * .034, -.068, .138).rotation.z = (i % 2 ? 1 : -1) * .24;
    }
    for (const [x, y, size] of [[-.018, -.335, .137], [.274, -.683, .071]]) {
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU;
        const to = (r: number, b = 0) => v(x + Math.cos(a + b) * r, y + Math.sin(a + b) * r, .127);
        tube(stocking, floss, [to(0), to(size)], .007, 4);
        for (const angle of [-.43, .43]) tube(stocking, floss, [to(size * .54), to(size * .91, angle)], .006, 4);
      }
    }
    tube(stocking, floss, [v(-.12, -.18, .132), v(-.135, -.45, .133), v(-.14, -.66, .135), v(-.03, -.752, .134),
    v(.20, -.762, .135), v(.362, -.721, .133)], .007, 24);
    batch(stocking);
    const rim = new THREE.MeshStandardMaterial({
      color: 0xfcbb61, emissive: 0xffae3b, emissiveIntensity: .7, roughness: .54,
      transparent: true, opacity: 0, depthWrite: false
    });
    tube(stocking, rim, outline.getPoints(12).map(p => v(p.x, p.y, .120)), .014, 70);
    tube(stocking, rim, [v(-.232, -.01, .140), v(0, .006, .147), v(.232, -.01, .140)], .013, 14);
    const colliders = [
      box(stocking, hitMaterial, .84, .94, .38, -.013, -.27, .096),
      box(stocking, hitMaterial, 1.05, .54, .38, .12, -.682, .099)
    ];
    colliders.forEach(collider => { collider.name = `${name} hitbox`; });
    const opening = new THREE.Object3D();
    opening.position.set(0, .02, .16);
    stocking.add(opening);
    decorations.add(stocking);
    return { stocking, opening, colliders, rim, rest: stocking.rotation.z, side };
  });
  batch(masonry);
  group.add(masonry, decorations);
  return { group, log, coal, stockings };
}
