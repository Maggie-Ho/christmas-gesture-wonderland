import * as THREE from 'three';
import { makeRadiance } from '../../world/SceneEffects';
import { randomSource, smoothstep } from '../../world/visualMath';
import { batch, box, place, snow, surface } from './geometry';
import { terrainHeight } from './landscape';

const route = new THREE.CatmullRomCurve3([
  [-22, 2.03, -9.67], [-16, 2.04, -8.75], [-9, 2.04, -7.78], [0, 2.10, -7.48],
  [9, 2.08, -7.95], [16, 2.07, -8.86], [22, 2.02, -9.92],
  [25, 1.9, -13.45], [22, 1.4, -19.8], [14, 0.5, -23.8], [3, 0.25, -25.7],
  [-10, .42, -24.85], [-20, .83, -20.32], [-25, 1.57, -14.55]
].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true);
route.arcLengthDivisions = 720;
const routeLength = route.getLength();
const speed = 4.7;
const entryDistance = 9.0;

function routeFrame(distance: number, point: THREE.Vector3, tangent: THREE.Vector3) {
  const phase = THREE.MathUtils.euclideanModulo(distance, routeLength) / routeLength;
  route.getPointAt(phase, point);
  route.getTangentAt(phase, tangent);
}

function rail(parent: THREE.Group, material: THREE.Material, offset: number) {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < 210; i++) {
    const u = i / 210;
    const p = route.getPointAt(u);
    const tangent = route.getTangentAt(u);
    p.x += tangent.z * offset;
    p.z -= tangent.x * offset;
    p.y += .025;
    points.push(p);
  }
  return place(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 315, .032, 5, true), material);
}

function archSpan(half: number, deck: number, bottom: number) {
  const hole = half * .76;
  const radius = Math.min(hole * .91, 1.18);
  const center = deck - radius - .20;
  const arch = new THREE.Shape();
  arch.moveTo(-half, bottom);
  arch.lineTo(-hole, bottom);
  arch.lineTo(-hole, center);
  for (let j = 12; j >= 0; j--) {
    const a = j / 12 * Math.PI;
    arch.lineTo(Math.cos(a) * hole, center + Math.sin(a) * radius);
  }
  arch.lineTo(hole, bottom);
  arch.lineTo(half, bottom);
  arch.lineTo(half, deck);
  arch.lineTo(-half, deck);
  arch.closePath();
  return { arch, hole, center, radius };
}

function makeViaduct() {
  const group = new THREE.Group();
  group.name = 'Curved stone railway viaduct';
  const wall = surface(0x666c81);
  const voussoir = surface(0x9296a8);
  const paving = surface(0x514b5e);
  const cover = surface(snow);
  const sleeper = surface(0x4a3236);
  const steel = surface(0xaca0a0, .37, .51);
  const brick = [surface(0x70798c), surface(0x858296), surface(0x585e74)];
  const random = randomSource(183);
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const deck = 1.70;
  const bay = 3.62;
  for (let i = 0; i < 12; i++) {
    routeFrame(bay * (i + .51), point, tangent);
    const span = new THREE.Group();
    span.position.copy(point);
    span.position.y -= 2.09;
    span.rotation.y = Math.atan2(-tangent.z, tangent.x);
    group.add(span);
    const bottom = Math.min(-0.64, terrainHeight(point.x, point.z) - .37);
    const { arch, hole, center, radius } = archSpan(bay * .516, deck, bottom);
    place(span, new THREE.ExtrudeGeometry(arch, { depth: 1.46, bevelEnabled: false }), wall, 0, 0, -.73);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 11; j++) {
        const a = (j + .5) / 11 * Math.PI;
        const trim = box(span, voussoir, .27, .31, .115, Math.cos(a) * (hole + .075),
          center + Math.sin(a) * (radius + .085), side * .769);
        trim.rotation.z = a - Math.PI / 2;
      }
      for (let j = 0; j < 20; j++) {
        const x = (random() - .5) * bay * .95;
        const y = bottom + random() * (deck - bottom);
        const top = center + Math.sqrt(Math.max(0, 1 - (x / hole) ** 2)) * radius;
        if (Math.abs(x) < hole + .19 && y < top + .21) continue;
        box(span, brick[j % 3], .16 + random() * .22, .09 + random() * .057, .045, x, y, side * .745);
      }
    }
  }

  const lengths = 136;
  for (let i = 0; i < lengths; i++) {
    const distance = i / lengths * routeLength;
    routeFrame(distance, point, tangent);
    if (point.y < terrainHeight(point.x, point.z) - .22) continue;
    const cap = new THREE.Group();
    cap.position.copy(point);
    cap.rotation.y = Math.atan2(tangent.x, tangent.z);
    group.add(cap);
    box(cap, paving, 1.70, .29, routeLength / lengths + .06, 0, -.235);
    box(cap, sleeper, 1.50, .054, .19, 0, -.039);
    for (const x of [-.84, .84]) {
      box(cap, wall, .155, .49, routeLength / lengths + .06, x, -.19);
      box(cap, cover, .194, .071, routeLength / lengths + .075, x, .085);
    }
  }
  rail(group, steel, .48);
  rail(group, steel, -.48);
  batch(group);
  return group;
}

function makeWheel(parent: THREE.Group, tire: THREE.Material, gild: THREE.Material, red: THREE.Material, x: number, z: number, radius: number) {
  const wheel = new THREE.Group();
  wheel.position.set(x, radius + .02, z);
  parent.add(wheel);
  place(wheel, new THREE.CylinderGeometry(radius, radius, .104, 16), tire).rotation.z = Math.PI / 2;
  const outside = Math.sign(x);
  const flange = place(wheel, new THREE.TorusGeometry(radius * .80, .026, 6, 16), gild, outside * .058);
  flange.rotation.y = Math.PI / 2;
  place(wheel, new THREE.CylinderGeometry(radius * .25, radius * .25, .139, 12), red).rotation.z = Math.PI / 2;
  for (let j = 0; j < 3; j++) {
    const spoke = box(wheel, gild, .024, radius * 1.51, .035, outside * .064);
    spoke.rotation.x = j / 3 * Math.PI;
  }
  batch(wheel);
  return { wheel, radius };
}

export function makeRailway() {
  const viaduct = makeViaduct();
  const red = surface(0x8c162f, .38, .26);
  const shade = surface(0x471d31, .60, .27);
  const gold = surface(0xcb8d46, .41, .44);
  const iron = surface(0x222530, .55, .37);
  const white = surface(0x94b1cc);
  const glass = new THREE.MeshStandardMaterial({ color: 0x936246, emissive: 0xffa147, emissiveIntensity: 1.65 });
  const head = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffcc79).multiplyScalar(4.1) });
  const cars = Array.from({ length: 3 }, (_, index) => {
    const car = new THREE.Group();
    car.name = index ? `Illuminated passenger carriage ${index}` : 'Crimson steam locomotive';
    box(car, iron, 1.19, .205, 2.73, 0, .50);
    box(car, gold, 1.22, .05, 2.70, 0, .631);
    box(car, shade, .21, .13, .35, 0, .43, -1.38);
    if (!index) {
      const boiler = place(car, new THREE.CylinderGeometry(.436, .436, 1.80, 22), red, 0, .994, .39);
      boiler.rotation.x = Math.PI / 2;
      for (const z of [-.39, .09, .58, 1.13]) {
        place(car, new THREE.TorusGeometry(.436, .034, 6, 22), gold, 0, .994, z);
      }
      place(car, new THREE.CylinderGeometry(.411, .411, .068, 20), iron, 0, .984, 1.30).rotation.x = Math.PI / 2;
      place(car, new THREE.CylinderGeometry(.17, .17, .07, 14), gold, 0, 1.09, 1.35).rotation.x = Math.PI / 2;
      place(car, new THREE.SphereGeometry(.126, 12, 9), head, 0, 1.09, 1.41);
      box(car, red, 1.14, .83, .89, 0, 1.05, -.88);
      box(car, iron, 1.30, .12, 1.03, 0, 1.50, -.88);
      box(car, white, 1.17, .055, .91, 0, 1.58, -.88);
      box(car, glass, 1.16, .30, .52, 0, 1.19, -.89);
      box(car, gold, 1.173, .30, .038, 0, 1.19, -.91);
      place(car, new THREE.CylinderGeometry(.117, .088, .39, 12), iron, 0, 1.53, .92);
      place(car, new THREE.CylinderGeometry(.169, .135, .09, 12), gold, 0, 1.74, .92);
      place(car, new THREE.CylinderGeometry(.109, .109, .025, 12), iron, 0, 1.79, .92);
      place(car, new THREE.SphereGeometry(.145, 10, 8), gold, 0, 1.42, .16);
      const pilot = box(car, red, 1.22, .16, .28, 0, .41, 1.45);
      pilot.rotation.x = -.28;
      for (let i = 0; i < 8; i++) box(car, gold, .029, .15, .043, (i - 3.5) * .14, .42, 1.584);
    } else {
      box(car, red, 1.17, .90, 2.58, 0, 1.02);
      box(car, shade, 1.19, .21, 2.61, 0, .70);
      box(car, gold, 1.22, .057, 2.63, 0, .85);
      box(car, gold, 1.21, .048, 2.65, 0, 1.42);
      const roof = place(car, new THREE.CylinderGeometry(.653, .653, 2.74, 18, 1, false, .95, 1.24), iron, 0, 1.04);
      roof.rotation.x = -Math.PI / 2;
      box(car, iron, 1.28, .13, 2.76, 0, 1.47);
      box(car, white, .97, .052, 2.72, 0, 1.61);
      for (const z of [-.99, -.49, 0, .49, .99]) {
        box(car, gold, 1.199, .43, .38, 0, 1.155, z);
        box(car, glass, 1.218, .34, .294, 0, 1.154, z);
        box(car, gold, 1.228, .357, .026, 0, 1.154, z);
      }
      for (const z of [-1.3, 1.3]) box(car, glass, .33, .38, .071, 0, 1.10, z);
    }
    batch(car);
    return car;
  });
  const wheels = cars.flatMap((car, i) =>
    [-1, 1].flatMap(side => [-.89, .88].map(z =>
      makeWheel(car, iron, gold, red, side * .53, z, i === 0 ? .268 : .225)
    ))
  );
  const engine = cars[0];
  const halo = makeRadiance(0xffb751);
  halo.position.set(0, 1.09, 1.44);
  halo.scale.setScalar(.70);
  halo.material.uniforms.amount.value = 1.02;
  engine.add(halo);
  const beam = place(engine, new THREE.ConeGeometry(1.03, 5.6, 30, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 ray;
      void main() {
        ray = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 ray;
      void main() {
        float falloff = pow(ray.y, 2.2) * smoothstep(.018, .20, 1. - ray.y);
        gl_FragColor = vec4(1.45, .71, .25, falloff * .113);
      }`
  }), 0, .86, 4.23);
  beam.rotation.x = -Math.PI / 2 - .078;
  beam.renderOrder = 3;
  const beamOrigin = { value: new THREE.Vector3() };
  const beamDirection = { value: new THREE.Vector3(0, 0, 1) };
  const beamStrength = { value: 0 };
  const lampOffset = new THREE.Vector3(0, 1.09, 1.44);
  const lampAim = new THREE.Vector3(0, -.078, 1).normalize();

  const group = new THREE.Group();
  group.name = 'Christmas train and steam';
  group.add(...cars);
  const steamCount = 43;
  const random = randomSource(829);
  const seeds = Float32Array.from({ length: steamCount }, random);
  const offsets = Float32Array.from({ length: steamCount }, random);
  const positions = new THREE.BufferAttribute(new Float32Array(steamCount * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const ages = new THREE.BufferAttribute(new Float32Array(steamCount), 1).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('age', ages);
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { reveal: { value: 0 }, pixels: { value: 1 } },
    vertexShader: `
      attribute float age, seed;
      uniform float reveal, pixels;
      varying float density, warmth;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.);
        density = reveal * smoothstep(.015, .17, age) * (1. - smoothstep(.22, 1., age)) * (.22 + seed * .26);
        warmth = (1. - age) * seed;
        gl_PointSize = clamp(pixels * (.19 + age * .92) / max(1., -eye.z), 1.5, 58.);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying float density, warmth;
      void main() {
        vec2 coord = gl_PointCoord * 2. - 1.;
        float r = dot(coord, coord);
        vec3 color = mix(vec3(.57, .74, .98), vec3(1.65, .94, .47), warmth);
        gl_FragColor = vec4(color, density * exp(-r * 4.2) * (1. - smoothstep(.72, 1., r)));
      }`
  });
  const steam = new THREE.Points(geometry, material);
  steam.frustumCulled = false;
  steam.renderOrder = 4;
  group.add(steam);
  const p = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const billboard = new THREE.Quaternion();

  return {
    viaduct, group, headlight: { beamOrigin, beamDirection, beamStrength },
    update(time: number, clock: number, motion: number, camera: THREE.PerspectiveCamera, pixels: number) {
      const elapsed = Math.max(0, time - 3.1);
      const distance = entryDistance + speed * (Math.min(elapsed, 1.7) + Math.max(0, elapsed - 1.7) * motion);
      group.visible = time >= 3.1;
      if (!group.visible) {
        beamStrength.value = 0;
        return;
      }
      const arrival = smoothstep(3.1, 3.66, time);
      for (const [index, car] of cars.entries()) {
        routeFrame(distance - index * 2.93, p, tangent);
        car.position.copy(p);
        car.rotation.set(-Math.asin(tangent.y), Math.atan2(tangent.x, tangent.z), 0, 'YXZ');
        car.visible = p.y + 1.4 > terrainHeight(p.x, p.z);
        car.scale.setScalar(.90 + arrival * .10);
      }
      for (const { wheel, radius } of wheels) wheel.rotation.x = distance / radius;
      beamOrigin.value.copy(lampOffset).multiplyScalar(engine.scale.x).applyQuaternion(engine.quaternion).add(engine.position);
      beamDirection.value.copy(lampAim).applyQuaternion(engine.quaternion);
      beamStrength.value = engine.visible ? arrival : 0;
      billboard.copy(engine.quaternion).invert().multiply(camera.quaternion);
      halo.quaternion.copy(billboard);
      halo.material.uniforms.amount.value = arrival * .96;
      material.uniforms.pixels.value = pixels;
      material.uniforms.reveal.value = arrival;
      for (let i = 0; i < steamCount; i++) {
        const age = (clock * .77 + offsets[i]) % 1;
        const emittedAt = Math.max(entryDistance, distance - age * speed * 1.18 * motion);
        routeFrame(emittedAt + .88, p, tangent);
        const swirl = seeds[i] * 31 + age * 5;
        positions.setXYZ(i, p.x + Math.sin(swirl) * age * .31 + age * age * .59,
          p.y + 1.80 + age * 1.62, p.z + Math.cos(swirl) * age * .39 + age * .20);
        ages.setX(i, age);
      }
      positions.needsUpdate = true;
      ages.needsUpdate = true;
      steam.visible = cars[0].visible;
    }
  };
}
