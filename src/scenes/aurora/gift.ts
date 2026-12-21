import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeBurst, makeRadiance } from '../../world/SceneEffects';
import { randomSource, smoothstep, TAU } from '../../world/visualMath';
import { place, tube } from '../village/geometry';
import { makeCrystalTree } from './crystalTree';
import { giftLanding } from './landscape';

const descentDuration = 2.15;
const landing = new THREE.Vector3(...giftLanding);

function makeFountain() {
  const random = randomSource(4359);
  const velocities = [];
  const seeds = [];
  for (let i = 0; i < 235; i++) {
    const a = random() * TAU, r = .18 + random() * 1.25;
    velocities.push(Math.cos(a) * r, 1.4 + random() * 2.8, Math.sin(a) * r);
    seeds.push(random(), random(), random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(velocities, 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 3));
  const age = { value: 0 }, fade = { value: 1 };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { age, fade, dpr: { value: Math.min(globalThis.devicePixelRatio || 1, 2) } },
    vertexShader: `
      attribute vec3 seed;
      uniform float age, fade, dpr;
      varying vec3 style;
      varying float opacity, angle;
      void main() {
        style = seed;
        float t = max(0., age - seed.y * .66);
        float star = step(.69, seed.z);
        vec3 p = position * (1.-exp(-t*.91));
        p.y -= t*t * mix(.63,.13,star);
        p.x += sin(t*2.+seed.x*63.) * .17*t;
        vec4 eye = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp((22. + seed.x * 52.) / max(1.,-eye.z), 2., 12.) * dpr;
        angle = seed.x*20.+t*(2.+3.*seed.z);
        opacity = smoothstep(.0,.11,t) * (1.-smoothstep(1.1+star,2.15+star,t)) * fade;
      }`,
    fragmentShader: `
      varying vec3 style;
      varying float opacity, angle;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        float edge = 1.-smoothstep(.62,1.,length(p));
        vec2 q = abs(mat2(cos(angle),-sin(angle),sin(angle),cos(angle)) * p);
        float foil = 1.-smoothstep(.17,.33,max(q.x*(.75+1.2*abs(sin(angle))),q.y*.64));
        float star = exp(-min(q.x,q.y)*28.-dot(p,p)*3.)+exp(-dot(p,p)*9.);
        vec3 color = mix(vec3(.12, 1.85, .82), vec3(.38, 2.2, 1.55), style.x);
        color = mix(color, vec3(1.55, 2.45, 2.15), star * .52);
        gl_FragColor = vec4(color,opacity*edge*mix(foil, star, step(.69,style.z)));
      }`
  }));
  points.name = 'Aurora crystal stardust fountain';
  points.position.copy(landing).y += .52;
  points.frustumCulled = false;
  points.renderOrder = 7;
  return { points, age, fade };
}

export function makeForegroundGift() {
  const group = new THREE.Group();
  group.name = 'Foreground Christmas gift';
  const shell = new THREE.Group();
  const lid = new THREE.Group();
  lid.name = 'Gift lid';
  lid.position.y = .50;
  shell.add(lid);
  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xf5bc58, metalness: .38, roughness: .29, sheen: 1, sheenColor: new THREE.Color(0xffdfa5),
    emissive: 0xffa93f, emissiveIntensity: .24
  });
  const red = new THREE.MeshPhysicalMaterial({
    color: 0x821033, roughness: .42, sheen: .85, sheenColor: new THREE.Color(0xe85273), clearcoat: .34
  });
  const lining = new THREE.MeshStandardMaterial({ color: 0x59112b, roughness: .82 });
  const wrap = (parent: THREE.Group, material: THREE.Material, w: number, h: number, d: number,
    y: number, x = 0, z = 0, edge = .025) =>
    place(parent, new RoundedBoxGeometry(w, h, d, 3, edge), material, x, y, z);

  wrap(shell, red, .87, .49, .78, .245, 0, 0, .055);
  // Recess the interior into the rim so the lid reveals a lined cavity.
  const cavity = new THREE.Group();
  shell.add(cavity);
  wrap(cavity, lining, .77, .038, .68, .471);
  const thick = .062;
  for (const side of [-1, 1]) {
    wrap(cavity, red, .88, .109, thick, .521, 0, side * .36);
    wrap(cavity, red, thick, .109, .72, .521, side * .409, 0);
    wrap(shell, gold, .126, .52, .019, .289, 0, side * .399, .008);
    wrap(shell, gold, .019, .52, .126, .289, side * .444, 0, .008);
  }
  wrap(lid, red, .94, .147, .85, .102, 0, 0, .049);
  wrap(lid, gold, .954, .027, .86, .057, 0, 0, .012);
  wrap(lid, gold, .139, .034, .817, .176);
  wrap(lid, gold, .902, .034, .139, .176);
  for (const side of [-1, 1]) {
    const loop = new THREE.Shape().moveTo(0, 0)
      .bezierCurveTo(side * .16, .22, side * .43, .27, side * .38, .12)
      .bezierCurveTo(side * .33, .013, side * .14, .028, 0, 0).closePath();
    const cut = new THREE.Path().moveTo(side * .083, .043)
      .bezierCurveTo(side * .18, .17, side * .37, .22, side * .344, .119)
      .bezierCurveTo(side * .30, .057, side * .166, .056, side * .083, .043).closePath();
    loop.holes.push(cut);
    const bow = place(lid, new THREE.ExtrudeGeometry(loop, {
      depth: .068, bevelSize: .016, bevelThickness: .013, bevelSegments: 2, curveSegments: 18
    }), gold, 0, .185, -.034);
    bow.rotation.y = side * .41;
  }
  wrap(lid, gold, .14, .11, .132, .215, 0, 0, .045);
  const collider = place(shell, new THREE.BoxGeometry(1.78, 1.48, 1.54), new THREE.MeshBasicMaterial({ visible: false }), 0, .56);
  collider.name = 'Gift raycast collider';
  group.add(shell);

  const parachute = new THREE.Group();
  parachute.position.y = 1.13;
  const silk = new THREE.MeshPhysicalMaterial({
    color: 0xffcb77, emissive: 0xf99e33, emissiveIntensity: .66, roughness: .48,
    side: THREE.DoubleSide, transparent: true, opacity: .64, depthWrite: false
  });
  const dome = place(parachute, new THREE.SphereGeometry(.51, 32, 12, 0, TAU, 0, Math.PI / 2), silk);
  dome.scale.y = .55;
  const canopyRim = place(parachute, new THREE.TorusGeometry(.51, .012, 7, 40), gold);
  canopyRim.rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU;
    const x = Math.cos(a), z = Math.sin(a);
    tube(parachute, gold, [
      new THREE.Vector3(x * .51, 0, z * .51), new THREE.Vector3(x * .26, -.29, z * .26),
      new THREE.Vector3(x * .07, -.48, z * .07)
    ], .008, 6);
  }
  group.add(parachute);

  const halo = makeRadiance(0xffba55);
  halo.position.set(0, .57, .12);
  halo.scale.setScalar(.78);
  halo.renderOrder = 6;
  group.add(halo);

  const root = new THREE.Group();
  const tree = makeCrystalTree();
  tree.group.position.set(landing.x, landing.y + .55, landing.z);
  const treeCollider = place(tree.group, new THREE.ConeGeometry(1.52, 3.64, 12), collider.material, 0, 1.69);
  treeCollider.name = 'Ice-prism tree hitbox';
  treeCollider.material.side = THREE.DoubleSide;
  const sheen = { value: new THREE.Color(0x73dbff) };
  const illumination = { value: 0 };
  const light = new THREE.PointLight(0x2ee88d, 0, 8, 2);
  light.name = 'Crystal tree emerald-mint light';
  light.position.set(landing.x, landing.y + 1.17, landing.z);
  const glimmer = makeBurst(145, 0x78ffd0, 14735, .66);
  glimmer.points.name = 'Icy sparkle burst';
  glimmer.points.renderOrder = 7;
  const revealBurst = makeBurst(208, 0x28d984, 12425, .92);
  revealBurst.points.renderOrder = 7;
  const flash = makeBurst(155, 0xffce79, 7743, .78);
  flash.points.renderOrder = 7;
  const fountain = makeFountain();
  const rippleAge = { value: 1 };
  const ripple = place(root, new THREE.PlaneGeometry(3.3, 3.3), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { age: rippleAge },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv*2.-1.;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float age;
      varying vec2 coord;
      void main() {
        float r = length(coord);
        float d = r - (.12 + age*.79);
        float ring = exp(-d*d*580.) + exp(-d*d*54.)*.38;
        gl_FragColor = vec4(1.8, .91, .34, ring*pow(1.-age,1.35)*(1.-smoothstep(.8,1.,r)));
      }`
  }), landing.x, landing.y + .016, landing.z);
  ripple.rotation.x = -Math.PI / 2;
  ripple.renderOrder = 3;
  root.add(group, tree.group, light, flash.points, fountain.points, glimmer.points, revealBurst.points);
  group.visible = fountain.points.visible = ripple.visible = false;

  const release = new THREE.Vector3();
  const sparkle = new THREE.Vector3();
  const drift = new THREE.Vector3();
  const hitPoint = new THREE.Vector3();
  const emerald = new THREE.Color(0x20dc82), mint = new THREE.Color(0x78ffd4);
  let state: 'hidden' | 'falling' | 'landed' | 'open' | 'dissolving' = 'hidden';
  let fall = 0, open = 0, dissolve = 0, glow = 0;

  return {
    group: root, illumination, sheen,
    drop(at: THREE.Vector3) {
      release.copy(at);
      group.position.copy(at);
      flash.trigger(at);
      state = 'falling';
      fall = open = dissolve = glow = 0;
      lid.position.set(0, .50, 0);
      lid.rotation.set(0, 0, 0);
      group.rotation.set(0, -.16, 0);
      group.scale.setScalar(1);
      group.visible = true;
      ripple.visible = fountain.points.visible = tree.group.visible = false;
      illumination.value = light.intensity = 0;
    },
    dissolve() {
      if (state === 'open') {
        fountain.points.position.copy(tree.group.position).y += 1.18;
        fountain.age.value = .02;
        fountain.points.visible = true;
        glimmer.trigger(fountain.points.position);
      }
      if (state === 'open' || state === 'landed') state = 'dissolving';
    },
    pick(ray: THREE.Raycaster) {
      if (state !== 'landed' && state !== 'open') return false;
      collider.updateWorldMatrix(true, false);
      const targets = [collider];
      if (state === 'open' && open > .61) {
        treeCollider.updateWorldMatrix(true, false);
        targets.push(treeCollider);
      }
      const hit = ray.intersectObjects(targets, false)[0];
      if (!hit) return false;
      hitPoint.copy(hit.point);
      root.worldToLocal(hitPoint);
      return true;
    },
    interact() {
      if (state === 'open') {
        glimmer.trigger(hitPoint);
        return 'bell';
      }
      if (state !== 'landed') return null;
      open = 0;
      tree.group.visible = fountain.points.visible = true;
      fountain.points.position.copy(landing).y += .54;
      fountain.age.value = 0;
      fountain.fade.value = 1;
      revealBurst.trigger(fountain.points.position);
      state = 'open';
      return 'giftPop';
    },
    update(dt: number, clock: number, hovered: boolean, camera: THREE.Camera,
      emit: (at: THREE.Vector3, drift: THREE.Vector3, amount: number, spread: number) => void, reduced: boolean) {
      flash.update(dt);
      glimmer.update(dt);
      revealBurst.update(dt);
      if (state === 'hidden') return;
      if (state === 'falling') {
        fall = Math.min(1, fall + dt / descentDuration);
        const swing = Math.sin(fall * TAU * 1.24) * Math.sin(fall * Math.PI) * (reduced ? .10 : .28);
        group.position.copy(release).lerp(landing, smoothstep(0, 1, fall));
        group.position.y = THREE.MathUtils.lerp(release.y, landing.y, fall ** .84);
        group.position.x += swing;
        group.rotation.z = -swing * .62;
        parachute.visible = fall < .94;
        parachute.scale.setScalar(.48 + .52 * smoothstep(0, .17, fall) - .88 * smoothstep(.76, .96, fall));
        sparkle.copy(group.position).y += 1.10;
        drift.set(-swing, .26, .09);
        if (dt > 0) emit(sparkle, drift, reduced ? 1 : 4, .20);
        if (fall === 1) {
          state = 'landed';
          rippleAge.value = 0;
          ripple.visible = true;
        }
      }
      if (ripple.visible) {
        rippleAge.value = Math.min(1, rippleAge.value + dt * .87);
        ripple.visible = rippleAge.value < 1;
      }
      if (tree.group.visible) {
        open += dt;
        const spring = 1 - Math.exp(-open * 5.7) * Math.cos(open * (reduced ? 8 : 13));
        lid.position.set(-.20 * spring, .50 + .79 * spring, -.36 * spring);
        lid.rotation.set(-1.05 * spring, -.22 * spring, .36 * spring);
      }
      if (state === 'dissolving') {
        dissolve = Math.min(1, dissolve + dt / 1.05);
        group.scale.setScalar(1 - smoothstep(0, 1, dissolve) * .96);
        sparkle.copy(group.position).y += .56 * group.scale.y;
        drift.set(.16, .61, .04);
        if (dt > 0) emit(sparkle, drift, reduced ? 2 : 7, .48);
        if (dissolve === 1) {
          fountain.points.visible = tree.group.visible = group.visible = false;
          state = 'hidden';
        }
      }
      const fade = 1 - smoothstep(0, 1, dissolve);
      if (fountain.points.visible) {
        fountain.age.value += dt;
        fountain.fade.value = fade;
        fountain.points.visible = fountain.age.value < 3.9;
      }
      if (tree.group.visible) {
        tree.update(open, clock, fade, reduced, camera);
        illumination.value = smoothstep(.09, .81, open) * fade * (.88 + .12 * Math.sin(clock * 3.9));
        sheen.value.copy(emerald).lerp(mint, .48 + .37 * Math.sin(clock * 1.8));
        light.color.copy(sheen.value);
        light.intensity = 3.8 * illumination.value;
      } else {
        illumination.value = light.intensity = 0;
      }

      glow = THREE.MathUtils.damp(glow, hovered ? 1 : 0, 9, dt);
      const pulse = .82 + Math.sin(clock * 4.6) * .18;
      gold.emissiveIntensity = .23 + glow * pulse * .61;
      halo.quaternion.copy(camera.quaternion);
      halo.material.uniforms.amount.value = (.12 + .48 * glow * pulse
        + (state === 'open' ? .93 * Math.exp(-open * 2) : 0)) * (1 - dissolve);
    }
  };
}
