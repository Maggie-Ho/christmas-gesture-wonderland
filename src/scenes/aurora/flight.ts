import * as THREE from 'three';
import { batch, box, place, tube } from '../village/geometry';
import { randomSource, TAU } from '../../world/visualMath';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const FLIGHT_PERIOD = 14;
export const GIFT_RELEASE_TIME = 3.34;

const flightPath = new THREE.CatmullRomCurve3([
  v(-12, 8.5, -20), v(-6.3, 5.8, -7), v(3.4, 3.8, 5.15), v(14, 6.1, -10),
  v(11, 9.5, -22), v(3.2, 10.8, -26), v(-5, 10.5, -26), v(-12.7, 9.4, -25)
], true, 'catmullrom');

function makeSleigh(gold: THREE.Material, ivory: THREE.Material) {
  const sleigh = new THREE.Group();
  const burgundy = new THREE.MeshStandardMaterial({ color: 0x531d31, emissive: 0x380e1e, roughness: .42 });
  const shape = new THREE.Shape().moveTo(-1.12, .01).bezierCurveTo(-1.29, .30, -1.31, .67, -1.27, .81)
    .bezierCurveTo(-.94, .74, -.93, .48, -.61, .39).bezierCurveTo(-.22, .25, .40, .38, .58, .56)
    .bezierCurveTo(.83, .90, 1.1, .68, .97, .38).quadraticCurveTo(.82, .00, .61, -.07).lineTo(-1.12, .01);
  place(sleigh, new THREE.ExtrudeGeometry(shape, {
    depth: .75, bevelEnabled: true, bevelSize: .045, bevelThickness: .04, bevelSegments: 3, steps: 1
  }), burgundy, 0, 0, -.375);
  box(sleigh, gold, 1.48, .06, .80, -.11, .12, 0);
  const cushion = new THREE.MeshStandardMaterial({ color: 0x861e37, emissive: 0x350611, roughness: .75 });
  const seat = place(sleigh, new THREE.SphereGeometry(.49, 16, 12), cushion, -.48, .46);
  seat.scale.set(1.54, .33, .78);
  for (const side of [-1, 1]) {
    const z = side * .47;
    tube(sleigh, gold, [v(-1.38, -.40, z), v(-1.22, -.52, z), v(-.74, -.53, z), v(.07, -.52, z),
    v(.84, -.42, z), v(1.23, -.19, z), v(1.30, .06, z), v(1.15, .15, z), v(1.03, .04, z)], .044);
    for (const x of [-.86, .56]) tube(sleigh, ivory, [v(x, -.49, z), v(x - .08, -.24, z), v(x + .06, .02, z * .78)], .024, 8);
    tube(sleigh, ivory, shape.getPoints(27).map(p => v(p.x, p.y, z * .91)), .024, 64);
    for (let i = 0; i < 3; i++) {
      const x = -.78 + i * .55;
      const flourish = Array.from({ length: 22 }, (_, j) => {
        const a = j / 21 * TAU * 1.27;
        const r = .19 * (1 - j / 29);
        return v(x + Math.cos(a) * r, .225 + Math.sin(a) * r * .53, z * .92);
      });
      tube(sleigh, gold, flourish, .012, 24);
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = -.98 + i * .34, y = .59 + (i === 1 ? .19 : 0), z = (i - 1) * .09;
    box(sleigh, i === 1 ? cushion : gold, .30, .32, .43, x, y, z).rotation.x = i * .15;
    box(sleigh, ivory, .044, .327, .443, x, y, z);
  }
  batch(sleigh);
  return sleigh;
}

function makeDeer(body: THREE.Material, light: THREE.Material, gold: THREE.Material, hoof: THREE.Material) {
  const deer = new THREE.Group();
  const core = new THREE.Group();
  const sphere = new THREE.SphereGeometry(1, 15, 10);
  function shape(parent: THREE.Group, material: THREE.Material, at: THREE.Vector3, size: number[], turn = 0) {
    const mesh = place(parent, sphere.clone(), material, at.x, at.y, at.z);
    mesh.scale.set(size[0], size[1], size[2]);
    mesh.rotation.z = turn;
    return mesh;
  }
  shape(core, body, v(-.08, .03, 0), [.66, .26, .225], .13);
  shape(core, light, v(.32, .12, 0), [.32, .25, .221], .45);
  shape(core, body, v(.48, .37, 0), [.37, .16, .17], 1.03);
  shape(core, light, v(.66, .64, 0), [.27, .158, .139], -.12);
  shape(core, body, v(.84, .563, 0), [.19, .10, .105], -.27);
  shape(core, hoof, v(.994, .533, 0), [.056, .060, .065]);
  shape(core, light, v(-.66, .18, 0), [.205, .084, .092], .53);
  for (const sign of [-1, 1]) {
    shape(core, body, v(.52, .77, sign * .121), [.145, .048, .052], -.69);
    shape(core, hoof, v(.72, .689, sign * .125), [.028, .031, .016]);
    const z = sign * .112;
    tube(core, gold, [v(.57, .75, z), v(.48, .94, z * 1.58), v(.32, 1.12, z * 2.28), v(.16, 1.33, z * 2.81),
    v(.14, 1.54, z * 3.12), v(.23, 1.64, z * 2.91)], .024, 24);
    tube(core, gold, [v(.34, 1.08, z * 2.2), v(.53, 1.20, z * 2.75), v(.58, 1.38, z * 2.95)], .018, 14);
    tube(core, gold, [v(.21, 1.27, z * 2.7), v(.02, 1.37, z * 3.06), v(-.02, 1.55, z * 3.48)], .017, 14);
    tube(core, gold, [v(.49, .94, z * 1.58), v(.66, 1.06, z * 1.96), v(.73, 1.18, z * 2.35)], .017, 14);
  }
  tube(core, gold, Array.from({ length: 21 }, (_, i) => {
    const angle = i / 20 * TAU;
    return v(.44 + Math.sin(angle) * .125, .29 - Math.sin(angle) * .072, Math.cos(angle) * .18);
  }), .031, 26);
  batch(core);
  sphere.dispose();
  deer.add(core);
  const legs = [-1, 1].flatMap(end => [-1, 1].map(side => {
    const leg = new THREE.Group();
    leg.position.set(end * .39, -.07, side * .15);
    const kneeX = end * .30 + side * .08;
    const ankleX = end * .59 - side * .15;
    tube(leg, body, [v(0, .06, 0), v(kneeX * .52, -.15, 0), v(kneeX, -.30, 0)], .065, 14);
    tube(leg, light, [v(kneeX, -.28, 0), v((kneeX + ankleX) / 2, -.41, 0), v(ankleX, -.43, 0)], .033, 12);
    const foot = place(leg, new THREE.SphereGeometry(.062, 9, 6), hoof, ankleX, -.442);
    foot.scale.set(1.25, .64, .75);
    batch(leg);
    deer.add(leg);
    return leg;
  }));
  return { deer, legs };
}

function makeSilhouette(clock: { value: number }) {
  const random = randomSource(4115);
  const positions: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; i < 155; i++) {
    const angle = random() * TAU;
    const y = random() * 2 - 1;
    const r = Math.sqrt(1 - y * y) * (.87 + random() * .24);
    positions.push(Math.cos(angle) * r * .76, y * .32, Math.sin(angle) * r * .32);
    seeds.push(random());
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { clock, dpr: { value: Math.min(globalThis.devicePixelRatio || 1, 2) } },
    vertexShader: `
      attribute float seed;
      uniform float clock,dpr;
      varying float glow;
      void main() {
        vec3 p=position*(1.+.11*sin(seed*65.+clock*2.3));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        glow=.24+.76*pow(.5+.5*sin(seed*98.+clock*(2.+seed*4.)),3.);
        gl_PointSize=clamp((24.+seed*65.)/-eye.z,1.3,5.0)*dpr;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying float glow;
      void main() {
        vec2 p=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(1.55,.94,.31,exp(-dot(p,p)*5.)*glow*.76);
      }`
  });
  return { geo, mat };
}

export function makeFlight(clock: { value: number }) {
  const group = new THREE.Group();
  group.name = 'Gilded sleigh and four reindeer';
  const gold = new THREE.MeshBasicMaterial({ color: 0xffc15d });
  const ivory = new THREE.MeshBasicMaterial({ color: 0xffdfa2 });
  const body = new THREE.MeshStandardMaterial({ color: 0x89503b, emissive: 0x6b3618, emissiveIntensity: .66, roughness: .57 });
  const light = new THREE.MeshStandardMaterial({ color: 0xc38d50, emissive: 0x814618, emissiveIntensity: .65, roughness: .5 });
  const hoof = new THREE.MeshBasicMaterial({ color: 0x50304a });
  const silhouettes = makeSilhouette(clock);
  const sleigh = makeSleigh(gold, ivory);
  const sleighSparks = new THREE.Points(silhouettes.geo, silhouettes.mat);
  sleighSparks.scale.set(1.65, 1.5, 1.8);
  sleighSparks.position.y = .28;
  sleigh.add(sleighSparks);
  group.add(sleigh);
  const team = Array.from({ length: 4 }, (_, i) => {
    const { deer, legs } = makeDeer(body, light, gold, hoof);
    const x = 2.18 + i * 1.64;
    const y = .33 + i * .25;
    const z = i % 2 ? -.31 : .13;
    deer.scale.setScalar(.75);
    deer.position.set(x, y, z);
    deer.add(new THREE.Points(silhouettes.geo, silhouettes.mat));
    group.add(deer);
    return { deer, legs, y };
  });
  for (const side of [-1, 1]) {
    const rein = new THREE.MeshBasicMaterial({ color: side === 1 ? 0xd79550 : 0x955e38 });
    tube(group, rein, [v(.55, .55, side * .37), ...team.map(({ deer, y }) => v(deer.position.x + .28, y + .21, deer.position.z + side * .13))],
      .012, 39);
  }
  const center = new THREE.Group();
  center.name = group.name;
  group.name = 'Sleigh team rig';
  group.position.x = -2.65;
  center.scale.setScalar(.87);
  center.add(group);
  const wakeOrigin = new THREE.Vector3();
  const cargoOrigin = new THREE.Vector3();
  const heading = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const behind = new THREE.Vector3();
  return {
    group: center,
    cargoOrigin,
    update(seconds: number, motion: number) {
      const t = seconds / FLIGHT_PERIOD;
      flightPath.getPoint(t, center.position);
      flightPath.getPoint(THREE.MathUtils.euclideanModulo(t + .006, 1), ahead);
      flightPath.getPoint(THREE.MathUtils.euclideanModulo(t - .006, 1), behind);
      heading.subVectors(ahead, behind).normalize();
      const bank = Math.sin(t * TAU * 2 - .5) * .21;
      center.rotation.set(bank, -Math.atan2(heading.z, heading.x),
        Math.asin(heading.y) * .72, 'YXZ');
      for (const [i, { deer, legs, y }] of team.entries()) {
        const leap = seconds * 6.7 + i * .88;
        deer.position.y = y + Math.sin(leap) * .098 * motion;
        deer.rotation.z = Math.cos(leap) * .074 * motion;
        legs.forEach((leg, j) => {
          leg.rotation.z = Math.sin(leap + j * .58) * (j < 2 ? .29 : -.31) * motion;
        });
      }
      center.updateMatrixWorld(true);
      group.localToWorld(cargoOrigin.set(-.15, .26, .02));
      return group.localToWorld(wakeOrigin.set(-1.2, -.12, 0));
    }
  };
}
