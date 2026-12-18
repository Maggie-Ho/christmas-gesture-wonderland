import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TAU } from '../../world/visualMath';
import { batch, place } from '../village/geometry';

export function makeStar(gold: THREE.Material) {
  const group = new THREE.Group();
  const outline: THREE.Vector2[] = [];
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU;
    const height = i === 0 ? 0.63 : i === 8 ? 0.74 : i % 4 === 0 ? 0.49 : 0.33;
    const r = i % 2 ? 0.156 : height;
    outline.push(new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r));
  }
  const faces: number[] = [];
  for (const direction of [-1, 1]) {
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i];
      const b = outline[(i + 1) % outline.length];
      const triangle = direction > 0 ? [b, a] : [a, b];
      faces.push(0, 0, direction * 0.15, ...triangle.flatMap(p => [p.x, p.y, 0]));
    }
  }
  const facets = new THREE.BufferGeometry();
  facets.setAttribute('position', new THREE.Float32BufferAttribute(faces, 3));
  facets.computeVertexNormals();
  place(group, facets, gold);
  const gem = new THREE.MeshPhysicalMaterial({
    color: 0xffdfa0, emissive: 0xb85e23, emissiveIntensity: 0.45, metalness: 0.27, clearcoat: 0.8
  });
  place(group, new THREE.OctahedronGeometry(0.115), gem, 0, 0, 0.139);
  place(group, new THREE.OctahedronGeometry(0.115), gem, 0, 0, -0.139);
  return group;
}

export function makeSnowflake(gold: THREE.Material) {
  const group = new THREE.Group();
  const crystal = new THREE.MeshPhysicalMaterial({
    color: 0xc7edff, emissive: 0x6aafd7, emissiveIntensity: 0.25, metalness: 0.34,
    roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.1, iridescence: 0.65, flatShading: true
  });
  const arm = new THREE.Group();
  place(arm, new THREE.CylinderGeometry(0.029, 0.057, 0.43, 6), crystal, 0, 0.255);
  place(arm, new THREE.OctahedronGeometry(0.123), crystal, 0, 0.452).scale.set(0.62, 1.43, 0.67);
  for (const side of [-1, 1]) {
    for (const y of [0.234, 0.347]) {
      const fork = place(arm, new THREE.OctahedronGeometry(0.102), crystal, side * (y * 0.33), y);
      fork.scale.set(0.42, 1.47, 0.5);
      fork.rotation.z = side * -0.90;
    }
  }
  for (let i = 0; i < 6; i++) {
    const branch = i === 0 ? arm : arm.clone();
    branch.rotation.z = i * TAU / 6;
    group.add(branch);
  }
  place(group, new THREE.IcosahedronGeometry(0.154), crystal);
  place(group, new THREE.TorusGeometry(0.108, 0.018, 6, 6), gold, 0, 0, 0.099);
  return group;
}

class CaneCurve extends THREE.Curve<THREE.Vector3> {
  constructor() { super(); }

  getPoint(t: number, point = new THREE.Vector3()) {
    const arcRadius = 0.225;
    const arcLength = arcRadius * Math.PI * 1.07;
    const straightLength = 0.75;
    const distance = t * (arcLength + straightLength);
    if (distance < straightLength) return point.set(-arcRadius, distance - 0.55, 0);
    const angle = Math.PI - (distance - straightLength) / arcRadius;
    return point.set(Math.cos(angle) * arcRadius, 0.2 + Math.sin(angle) * arcRadius, 0);
  }
}

export function makeCandyCane(gold: THREE.Material) {
  const group = new THREE.Group();
  const candy = new THREE.MeshPhysicalMaterial({
    color: 0xfff0df, roughness: 0.30, clearcoat: 1, clearcoatRoughness: 0.18,
    emissive: 0x702531, emissiveIntensity: 0.20
  });
  candy.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nvarying vec2 candyUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\ncandyUv = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\nvarying vec2 candyUv;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float band = fract(candyUv.x*7.0+candyUv.y);
        float stripes = smoothstep(.055,.075,band)*(1.0-smoothstep(.39,.415,band));
        float pinstripe = smoothstep(.47,.49,band)*(1.0-smoothstep(.526,.546,band));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.58,.011,.045),max(stripes,pinstripe));`);
  };
  const curve = new CaneCurve();
  place(group, new THREE.TubeGeometry(curve, 84, 0.092, 7, false), candy);
  const ivory = new THREE.MeshPhysicalMaterial({ color: 0xfff0df, roughness: 0.3, clearcoat: 1 });
  for (const end of [0, 1]) {
    const tip = curve.getPoint(end);
    place(group, new THREE.SphereGeometry(0.090, 16, 10), ivory, tip.x, tip.y, tip.z);
  }
  const bow = place(group, new THREE.TorusGeometry(0.106, 0.018, 6, 22), gold, -0.225, -0.12);
  bow.rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    const loop = place(group, new THREE.TorusGeometry(0.085, 0.017, 6, 18), gold, -0.225 + side * 0.083, -0.114, 0.093);
    loop.scale.y = 0.60;
    loop.rotation.z = side * 0.37;
  }
  group.rotation.z = -0.28;
  return group;
}

export function makeWrappedGift(wrapping: THREE.Material, ribbon: THREE.Material) {
  const group = new THREE.Group();
  place(group, new RoundedBoxGeometry(.78, .61, .72, 2, .051), wrapping, 0, .31);
  place(group, new RoundedBoxGeometry(.84, .16, .78, 2, .035), wrapping, 0, .60);
  for (const side of [-1, 1]) {
    place(group, new THREE.BoxGeometry(.14, .53, .015), ribbon, 0, .265, side * .358);
    place(group, new THREE.BoxGeometry(.14, .15, .015), ribbon, 0, .60, side * .387);
    place(group, new THREE.BoxGeometry(.015, .53, .14), ribbon, side * .388, .265);
    place(group, new THREE.BoxGeometry(.015, .15, .14), ribbon, side * .417, .60);
    const loop = place(group, new THREE.TorusGeometry(.148, .034, 8, 24), ribbon, side * .124, .75);
    loop.scale.set(1, .55, .88);
    loop.rotation.set(.52, 0, side * .32);
  }
  place(group, new THREE.BoxGeometry(.14, .013, .77), ribbon, 0, .68);
  place(group, new THREE.BoxGeometry(.83, .013, .14), ribbon, 0, .681);
  place(group, new RoundedBoxGeometry(.14, .087, .124, 2, .03), ribbon, 0, .727);
  batch(group);
  return group;
}

export function makeSleighBell(gold: THREE.Material) {
  const group = new THREE.Group();
  const patina = new THREE.MeshStandardMaterial({ color: 0x683613, metalness: .61, roughness: .42 });
  const slit = new THREE.MeshStandardMaterial({ color: 0x24100a, roughness: .82 });
  place(group, new THREE.SphereGeometry(.34, 30, 22), gold);
  const seam = place(group, new THREE.TorusGeometry(.327, .035, 9, 40), patina, 0, -.095);
  seam.rotation.x = Math.PI / 2;
  const detail = place(group, new THREE.TorusGeometry(.348, .012, 7, 40), gold, 0, -.074);
  detail.rotation.x = Math.PI / 2;
  place(group, new THREE.CylinderGeometry(.09, .115, .074, 18), patina, 0, .322);
  place(group, new THREE.TorusGeometry(.077, .022, 8, 22), gold, 0, .406);
  for (const side of [-1, 1]) {
    const groove = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => {
      const angle = (i / 12 - .5) * 1.22;
      return new THREE.Vector3(Math.sin(angle) * .29, -.17, side * Math.cos(angle) * .292);
    }));
    place(group, new THREE.TubeGeometry(groove, 16, .017, 6, false), slit);
    for (const x of [-.165, .165]) {
      place(group, new THREE.SphereGeometry(.037, 10, 8), slit, x, -.17, side * .244).scale.z = .55;
    }
  }
  group.rotation.z = -.24;
  return group;
}
