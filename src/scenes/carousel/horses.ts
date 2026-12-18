import * as THREE from 'three';
import { TAU } from '../../world/visualMath';
import { batch, place, surface, tube } from '../village/geometry';

type Point = readonly [number, number, number];

function oval(parent: THREE.Group, material: THREE.Material, center: Point, size: Point, tilt = 0) {
  const shape = place(parent, new THREE.SphereGeometry(1, 16, 10), material, ...center);
  shape.scale.set(...size);
  shape.rotation.z = tilt;
  return shape;
}

// Elliptical sections along the side profile give the neck, legs and tail distinct silhouettes.
function sculpt(parent: THREE.Group, material: THREE.Material, sections: readonly (readonly [number, number, number, number, number])[]) {
  const profile = new THREE.CatmullRomCurve3(sections.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const widths = new THREE.CatmullRomCurve3(sections.map(([, , , side, depth], i) => new THREE.Vector3(side, depth, i)));
  const positions = [];
  const uv = [];
  const indices = [];
  const steps = (sections.length - 1) * 5;
  const sides = 12;
  for (let row = 0; row <= steps; row++) {
    const t = row / steps;
    const center = profile.getPoint(t);
    const direction = profile.getTangent(t).normalize();
    const across = new THREE.Vector3(-direction.y, direction.x, 0).normalize();
    const depth = new THREE.Vector3().crossVectors(direction, across).normalize();
    const size = widths.getPoint(t);
    for (let i = 0; i < sides; i++) {
      const angle = i / sides * TAU;
      const p = center.clone().addScaledVector(across, Math.max(.003, size.x) * Math.cos(angle))
        .addScaledVector(depth, Math.max(.003, size.y) * Math.sin(angle));
      positions.push(p.x, p.y, p.z);
      uv.push(i / sides, t);
      if (row > 0) {
        const a = (row - 1) * sides + i;
        const b = (row - 1) * sides + (i + 1) % sides;
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  place(parent, geometry, material);
}

export function makeHorse(gold: THREE.Material, darkGold: THREE.Material, environment: THREE.Texture, alternate: boolean) {
  const model = new THREE.Group();
  const porcelain = new THREE.MeshPhysicalMaterial({
    color: alternate ? 0xf0decc : 0xf4e7d5, roughness: .29, clearcoat: 1, clearcoatRoughness: .12,
    envMap: environment, envMapIntensity: .68, emissive: 0xffd7a0, emissiveIntensity: .04
  });
  const muzzle = surface(0xe8c9b7, .39);
  const mane = new THREE.MeshStandardMaterial({
    color: alternate ? 0xe3ad6b : 0xf2c989, roughness: .32, metalness: .53,
    envMap: environment, envMapIntensity: 1, emissive: 0xde842e, emissiveIntensity: .19
  });
  const saddle = new THREE.MeshPhysicalMaterial({
    color: alternate ? 0x9b5668 : 0xb47567, roughness: .43, metalness: .28, clearcoat: .44,
    sheen: .7, sheenColor: new THREE.Color(0xffbb9e), envMap: environment, envMapIntensity: .65
  });
  const leather = surface(0x85505a, .45, .22);
  const eye = surface(0x28151c, .24);
  const trace = (material: THREE.Material, coords: Point[], radius: number, segments = 18) =>
    tube(model, material, coords.map(p => new THREE.Vector3(...p)), radius, segments);

  sculpt(model, porcelain, [
    [-.81, .035, 0, .005, .005], [-.62, .025, 0, .257, .21], [-.43, -.013, 0, .294, .241],
    [-.14, .004, 0, .265, .221], [.17, .019, 0, .295, .236],
    [.37, .028, 0, .24, .21], [.55, -.01, 0, .007, .007]
  ]);
  sculpt(model, porcelain, [
    [.26, -.17, 0, .13, .112], [.35, .04, 0, .245, .211], [.425, .32, 0, .205, .152],
    [.50, .57, 0, .145, .124], [.642, .726, 0, .112, .102], [.72, .70, 0, .055, .067]
  ]);
  oval(model, porcelain, [.73, .645, 0], [.215, .133, .12], -.62);
  oval(model, porcelain, [.84, .546, 0], [.178, .095, .104], -.66);
  oval(model, muzzle, [.956, .465, 0], [.080, .065, .09], -.49);
  for (const side of [-1, 1]) {
    sculpt(model, porcelain, [[.64, .731, side * .074, .027, .029], [.626, .822, side * .089, .038, .030],
      [.591, .911, side * .109, .023, .022], [.577, .961, side * .118, .004, .004]]);
    oval(model, muzzle, [.648, .854, side * .096], [.012, .071, .023], .34);
    oval(model, eye, [.764, .660, side * .112], [.022, .017, .009], -.2);
    oval(model, eye, [.966, .487, side * .072], [.019, .012, .009], .15);
    const z = side * .14;
    const lift = (side === 1) === alternate ? .05 : .24;
    const reach = (side === 1) === alternate ? .32 : .10;
    for (const [hip, knee, ankle] of [
      [[.31, -.075, z], [.51 + reach, -.39 + lift, z * 1.44], [.62 + reach, -.72 + lift, z * 1.55]],
      [[-.505, -.075, z], [-.55 - reach * .46, -.54, z * 1.32], [-.73 - reach * .53, -.88 + lift * .29, z * 1.55]]
    ] as const) {
      sculpt(model, porcelain, [
        [...hip, .118, .100],
        [THREE.MathUtils.lerp(hip[0], knee[0], .59), THREE.MathUtils.lerp(hip[1], knee[1], .59), z * 1.29, .078, .068],
        [knee[0], knee[1], knee[2], .058, .051],
        [ankle[0], ankle[1], ankle[2], .043, .044]
      ]);
      oval(model, darkGold, [ankle[0] + .019, ankle[1] - .017, ankle[2]], [.074, .052, .058], -.15);
    }

    oval(model, saddle, [-.09, .105, side * .198], [.335, .172, .052], .045);
    trace(gold, [
      [-.394, .150, side * .205], [-.30, .025, side * .230], [-.08, -.054, side * .252],
      [.13, .005, side * .224], [.222, .139, side * .205]
    ], .017);
    oval(model, gold, [-.18, .070, side * .252], [.055, .055, .014]);
    oval(model, darkGold, [-.18, .070, side * .265], [.028, .028, .012]);
    for (const curl of [-1, 1]) {
      trace(gold, Array.from({ length: 22 }, (_, i) => {
        const t = i / 21;
        const a = t * TAU * 1.25;
        const r = .073 * (1 - t * .78);
        return [-.094 + curl * (.058 + Math.cos(a) * r), .086 + Math.sin(a) * r * .73, side * (.248 - t * .005)];
      }), .008, 23);
    }
    trace(leather, [[-.12, .137, side * .251], [-.06, -.03, side * .271], [-.03, -.184, side * .249]], .017);
    const stirrup = place(model, new THREE.TorusGeometry(.058, .010, 7, 16), gold, -.025, -.206, side * .249);
    stirrup.scale.set(.88, 1.14, 1);
    trace(gold, [[.20, .212, side * .171], [.35, .105, side * .217], [.439, -.105, side * .138]], .025);
    trace(leather, [[.658, .722, side * .07], [.729, .594, side * .111], [.893, .485, side * .098]], .018);
    trace(gold, [[.687, .736, side * .079], [.760, .701, side * .115], [.800, .639, side * .122]], .010);
    oval(model, gold, [.755, .580, side * .128], [.028, .028, .012]);
    trace(gold, [[.877, .520, side * .105], [.79, .428, side * .164], [.48, .336, side * .222], [.185, .319, side * .137]], .013);
  }
  oval(model, saddle, [-.08, .270, 0], [.323, .083, .168], -.03);
  oval(model, gold, [.193, .281, 0], [.068, .072, .145], -.3);
  sculpt(model, mane, [[.704, .763, 0, .029, .047], [.531, .749, 0, .072, .101], [.345, .573, 0, .081, .151],
    [.237, .371, .021, .080, .166], [.055, .238, .048, .043, .161], [-.107, .202, .095, .006, .031]]);
  sculpt(model, mane, [[-.636, .13, 0, .06, .067], [-.861, .174, .02, .095, .101], [-1.054, .024, .04, .089, .114],
    [-1.217, -.255, .10, .084, .086], [-1.265, -.473, .142, .061, .058], [-1.397, -.548, .17, .004, .014]]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const offset = i * .035;
      trace(gold, [[.564 + offset, .787 - offset, side * .040], [.449 + offset, .691 - offset, side * .106],
        [.300 + offset, .556 - offset, side * .147], [.196 + offset, .363 - offset, side * .171],
        [.026 + offset, .260 - offset, side * .179]], .011);
      trace(gold, [[-.708, .171 - offset, side * .054], [-.907, .168 - offset, .032 + side * .084],
        [-1.113, -.055 - offset, .061 + side * .093], [-1.225, -.317 - offset, .106 + side * .076],
        [-1.341, -.507 - offset, .155 + side * .035]], .010);
    }
  }
  oval(model, mane, [.712, .754, .026], [.103, .035, .082], -.39);
  batch(model);
  return { model, porcelain };
}
