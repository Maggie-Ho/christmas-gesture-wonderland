import * as THREE from 'three';
import { randomSource, TAU } from '../../world/visualMath';

export const plazaCrownBase = .68;
export const plazaCrownHeight = 5.97;
export const plazaCrownRadius = (h: number) => .12 + 2.39 * (1 - h) ** .94;

export function makePlazaBoughs() {
  const random = randomSource(636021);
  const pine = [0x0c2d22, 0x164231, 0x1f533b, 0x286147, 0x33684e].map(hex => new THREE.Color(hex));
  const snow = new THREE.Color(0xa9c8bd);
  const green = new THREE.Color();
  const root = new THREE.Vector3();
  const needle = new THREE.Vector3();
  const across = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const acrossTip = new THREE.Vector3();
  const positions: number[] = [];
  const colors: number[] = [];
  const lights: THREE.Vector3[] = [];
  const ornaments: { angle: number; position: THREE.Vector3 }[] = [];

  function vertex(p: THREE.Vector3, color: THREE.Color) {
    positions.push(p.x, p.y, p.z);
    colors.push(color.r, color.g, color.b);
  }

  function blade(base: THREE.Vector3, angle: number, length: number, width: number, rise: number, frost: number) {
    needle.set(Math.cos(angle), rise, Math.sin(angle));
    across.set(-needle.z * width, 0, needle.x * width);
    tip.copy(base).addScaledVector(needle, length);
    acrossTip.copy(base).addScaledVector(needle, length * .42).addScaledVector(across, frost ? .27 : -.20);
    acrossTip.y += width * .43;
    const tint = pine[Math.floor(random() * pine.length)];
    green.copy(tint).lerp(snow, frost);
    // Two joined faces give each tapered needle a raised spine for the highlights.
    vertex(root.copy(base).add(across), tint);
    vertex(tip, green);
    vertex(acrossTip, green);
    vertex(acrossTip, green);
    vertex(tip, green);
    vertex(root.copy(base).sub(across), tint);
  }

  function crownSpray(a: number, r: number, y: number, lift: number, width: number) {
    const rings = [.04, .26, .53, .76, .92, 1];
    const fullness = [.25, .81, 1, .86, .45, .025];
    const segments = 9;
    const points = rings.map((t, ring) => Array.from({ length: segments }, (_, i) => {
      const angle = i * TAU / segments;
      const swell = fullness[ring] * (.80 + random() * .39);
      const lateral = Math.cos(angle) * width * swell;
      return new THREE.Vector3(
        Math.cos(a) * r * t - Math.sin(a) * lateral,
        y + lift * (1 - t * t) + Math.sin(angle) * swell * (.13 + r * .16),
        Math.sin(a) * r * t + Math.cos(a) * lateral
      );
    }));
    for (let ring = 1; ring < points.length; ring++) {
      for (let i = 0; i < segments; i++) {
        const next = (i + 1) % segments;
        const color = pine[Math.floor(random() * pine.length * .73)];
        const edge = pine[Math.min(pine.length - 1, ring - 1)];
        vertex(points[ring - 1][i], color);
        vertex(points[ring][i], edge);
        vertex(points[ring - 1][next], color);
        vertex(points[ring][i], edge);
        vertex(points[ring][next], edge);
        vertex(points[ring - 1][next], color);
      }
    }
  }

  for (let tier = 0; tier < 11; tier++) {
    const h = tier / 10 * .94;
    const around = Math.round(20 - tier * 1.22);
    for (let b = 0; b < around; b++) {
      const a = (b / around) * TAU + tier * 2.399 + (random() - .5) * .17;
      const r = plazaCrownRadius(h) * (.88 + random() * .19);
      const y = plazaCrownBase + h * plazaCrownHeight + (random() - .5) * (.34 - h * .22);
      const lift = (.58 - h * .31) * (.72 + random() * .56);
      const forward = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const base = new THREE.Vector3(), twig = new THREE.Vector3();
      const frosted = random() > .56;
      crownSpray(a, r * .92, y + .042, lift, .10 + r * .19);
      crownSpray(a + .11, r * .66, y + .25, lift, .12 + r * .16);
      for (let j = 1; j <= 9; j++) {
        const k = j / 10;
        base.copy(forward).multiplyScalar(k * r);
        base.y = y + lift * (1 - k * k) + .12 * Math.sin(k * Math.PI);
        const side = j % 2 ? 1 : -1;
        const branchAngle = a + side * (.98 - k * .62);
        const reach = r * (.17 + .14 * Math.sin(k * Math.PI)) * (.74 + .40 * random());
        const up = .22 + .15 * random() - k * .32;
        blade(base, branchAngle, reach * 1.1, reach * .11, up, 0);
        for (let n = 0; n < 17; n++) {
          const t = n / 17;
          twig.copy(base);
          twig.x += Math.cos(branchAngle) * reach * t;
          twig.z += Math.sin(branchAngle) * reach * t;
          twig.y += reach * up * t;
          const spread = (n % 2 ? 1 : -1) * (1.28 - t * .79);
          const length = (.043 + reach * (.44 - t * .31)) * (.70 + random() * .60);
          const frost = frosted && j > 4 && t > .33 && n % 3 !== 0 ? .30 + random() * .57 : 0;
          blade(twig, branchAngle + spread, length, .009 + length * .12, random() * .68 - .02, frost);
        }
      }
      base.copy(forward).multiplyScalar(r * .89);
      base.y = y + .055;
      for (let i = 0; i < 9; i++) {
        blade(base, a + (i - 4) * .16, r * (.1 + random() * .11), .022 + r * .012,
          -.23 + random() * .53, frosted && i % 2 ? .59 : 0);
      }
      for (let i = 0; i < 3; i++) {
        const angle = a + (random() - .5) * .30;
        const bulbRadius = r * (.87 + random() * .20) + .088;
        lights.push(new THREE.Vector3(Math.cos(angle) * bulbRadius, y + (random() - .47) * .36, Math.sin(angle) * bulbRadius));
      }
      if ((b + tier) % 3 === 0 && tier < 10) {
        const ornament = forward.multiplyScalar(r * .94 + .13);
        ornament.y = y - .10;
        ornaments.push({ angle: a, position: ornament });
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const boughs = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: .86,
    emissive: 0x123321, emissiveIntensity: .38
  }));
  boughs.name = 'Scalloped emerald boughs and frosted needles';
  return { boughs, lights, ornaments };
}
