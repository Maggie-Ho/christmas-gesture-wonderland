import * as THREE from 'three';
import { portals } from '../scenes/SceneRegistry';
import { makeCardTexture } from './CardTextureFactory';
import { isFrontCardAngle, pickFrontCardNdc } from './cardPicking';
import { disposeGroup, randomSource, TAU } from './visualMath';

const radius = 6.2;
const spacing = TAU / 6;
const width = 2.46;
const height = width * 1120 / 768;

interface Card {
  group: THREE.Group;
  materials: THREE.Material[];
  gold: THREE.MeshStandardMaterial;
  aura: THREE.ShaderMaterial;
}

function roundedShape(w: number, h: number, r: number) {
  const x = w / 2;
  const y = h / 2;
  return new THREE.Shape()
    .moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r)
    .lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y)
    .lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r)
    .lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
}

export class CardCarousel {
  readonly group = new THREE.Group();
  private readonly cards: Card[] = [];
  private readonly ray = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly projected = new THREE.Vector3();
  private readonly colliders: THREE.Mesh[] = [];
  private readonly rings = new THREE.Group();
  private readonly sparkles: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private rotation = 0;
  private speed = 0;
  private time = 0;
  private snapIndex: number | null = null;

  constructor(scene: THREE.Scene) {
    const shape = roundedShape(width, height, 0.16);
    const frame = new THREE.ExtrudeGeometry(shape, {
      depth: 0.065, bevelEnabled: true, bevelSize: 0.061, bevelThickness: 0.063, bevelSegments: 3, steps: 1
    });
    frame.translate(0, 0, -0.0325);
    const face = new THREE.ShapeGeometry(shape, 12);
    const uv = face.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / width + 0.5, uv.getY(i) / height + 0.5);
    const auraGeometry = new THREE.PlaneGeometry(width + 1.2, height + 1.2);

    for (let index = 0; index < portals.length; index++) {
      const group = new THREE.Group();
      const gold = new THREE.MeshStandardMaterial({
        color: 0xd5a65c, metalness: 0.64, roughness: 0.28, emissive: 0xc99148, emissiveIntensity: 0.28
      });
      const aura = new THREE.ShaderMaterial({
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        uniforms: {
          halfCard: { value: new THREE.Vector2(width / 2, height / 2) },
          strength: { value: 0.045 }, fade: { value: 1 }
        },
        vertexShader: `
          varying vec2 cardPosition;
          void main() {
            cardPosition = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        fragmentShader: `
          varying vec2 cardPosition;
          uniform vec2 halfCard;
          uniform float strength, fade;
          void main() {
            vec2 edge = abs(cardPosition) - halfCard + .16;
            float distanceToRim = length(max(edge, 0.)) + min(max(edge.x, edge.y), 0.) - .16;
            float halo = exp(-max(0., distanceToRim) * 9.) * smoothstep(-.03, .07, distanceToRim);
            halo *= 1. - smoothstep(.32, .58, distanceToRim);
            gl_FragColor = vec4(1.7, .86, .29, halo * strength * fade);
          }`
      });
      const front = new THREE.MeshBasicMaterial({ map: makeCardTexture(index), fog: false });
      const back = new THREE.MeshBasicMaterial({ map: makeCardTexture(index, true), fog: false });
      const frontMesh = new THREE.Mesh(face, front);
      frontMesh.position.z = 0.1;
      const backMesh = new THREE.Mesh(face, back);
      backMesh.position.z = -0.1;
      backMesh.rotation.y = Math.PI;
      group.add(new THREE.Mesh(frame, gold), frontMesh, backMesh, new THREE.Mesh(auraGeometry, aura));
      const collider = new THREE.Mesh(
        new THREE.PlaneGeometry(width + 0.4, height + 0.36),
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
      );
      collider.position.z = 0.08;
      collider.userData.index = index;
      group.add(collider);
      this.group.add(group);
      this.cards.push({ group, materials: [gold, front, back], gold, aura });
      this.colliders.push(collider);
    }

    for (const [r, alpha] of [[4.5, 0.13], [5.58, 0.23], [6.2, 0.46], [6.39, 0.32], [7.02, 0.18], [8.6, 0.12], [11.5, 0.07]]) {
      const points = Array.from({ length: 160 }, (_, i) => {
        const a = i / 160 * TAU;
        return new THREE.Vector3(Math.sin(a) * r, -2.13, Math.cos(a) * r);
      });
      this.rings.add(new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({ color: 0xe3bc83, transparent: true, opacity: alpha, depthWrite: false })
      ));
    }

    const spokes: THREE.Vector3[] = [];
    for (let i = 0; i < 144; i++) {
      const a = i / 144 * TAU;
      const n = i % 12 === 0 ? 0.58 : i % 3 === 0 ? 0.29 : 0.13;
      for (const r of [6.45, 6.45 + n]) spokes.push(new THREE.Vector3(Math.sin(a) * r, -2.12, Math.cos(a) * r));
    }
    this.rings.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(spokes),
      new THREE.LineBasicMaterial({ color: 0xe2bd88, transparent: true, opacity: 0.29, depthWrite: false })
    ));
    this.group.add(this.rings);
    const random = randomSource(79);
    const positions = new Float32Array(720 * 3);
    const seeds = new Float32Array(720);
    for (let i = 0; i < seeds.length; i++) {
      const a = random() * TAU;
      const r = 4.2 + random() * 4.8;
      positions.set([Math.sin(a) * r, -2.2 + random() * 1.05, Math.cos(a) * r], i * 3);
      seeds[i] = random();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { clock: { value: 0 }, strength: { value: 1 } },
      vertexShader: `
        attribute float seed;
        uniform float clock;
        varying float flicker;
        void main() {
          vec3 p = position;
          p.y += sin(seed*50.+clock*.85) * .44;
          vec4 eye = modelViewMatrix * vec4(p,1.);
          gl_PointSize = clamp((28.+seed*41.)/-eye.z,1.4,7.);
          flicker = .35 + .65*pow(.5+.5*sin(clock*(1.+seed*1.8)+seed*68.),2.);
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: `
        uniform float strength;
        varying float flicker;
        void main() {
          vec2 p = gl_PointCoord*2.-1.;
          gl_FragColor = vec4(2.8,1.45,.58,exp(-dot(p,p)*5.)*strength*flicker);
        }`
    });
    this.sparkles = new THREE.Points(geometry, material);
    this.group.add(this.sparkles);
    scene.add(this.group);
    this.update(0, 0, null, 0);
  }

  get frontIndex() {
    return ((Math.round(-this.rotation / spacing) % this.cards.length) + this.cards.length) % this.cards.length;
  }

  get currentRotation() { return this.rotation; }

  setRotationImmediate(angle: number, speed = 0) {
    this.rotation = THREE.MathUtils.euclideanModulo(angle, TAU);
    this.speed = speed;
    this.snapIndex = null;
  }

  snapTo(index: number) {
    this.snapIndex = index;
  }

  cancelSnap() { this.snapIndex = null; }

  private isFrontCard(index: number) {
    return isFrontCardAngle(index * spacing + this.rotation);
  }

  pick(point: { x: number; y: number } | null, camera: THREE.Camera): number | null {
    if (!point || !this.group.visible) return null;
    this.ndc.set(point.x, point.y);
    this.ray.setFromCamera(this.ndc, camera);
    const frontColliders = this.colliders.filter((_, i) => this.isFrontCard(i));
    return this.ray.intersectObjects(frontColliders, false)[0]?.object.userData.index ?? null;
  }

  pickHand(point: { x: number; y: number } | null, camera: THREE.Camera, currentFocus: number | null): number | null {
    if (!point || !this.group.visible) return null;
    const direct = this.pick(point, camera);
    if (direct !== null) return direct;
    const candidates: Array<{ index: number; x: number; y: number }> = [];
    for (let i = 0; i < this.cards.length; i++) {
      if (!this.isFrontCard(i)) continue;
      this.projected.copy(this.cards[i].group.position).project(camera);
      candidates.push({ index: i, x: this.projected.x, y: this.projected.y });
    }
    return pickFrontCardNdc(point, candidates, currentFocus);
  }

  update(
    dt: number, orbitSpeed: number | null, focus: number | null, motion: number,
    braking = false, dampingOverride?: number, dwellProgress = 0
  ) {
    this.time += dt * motion;
    if (orbitSpeed !== null && Math.abs(orbitSpeed) > 0.001) this.snapIndex = null;
    let target = orbitSpeed ?? 0;
    let damping = dampingOverride ?? (target === 0 ? (braking ? 22 : 4.7) : 8);
    if (this.snapIndex !== null) {
      const angle = -this.snapIndex * spacing - this.rotation;
      const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
      target = THREE.MathUtils.clamp(delta * 6, -3.8, 3.8);
    } else if (orbitSpeed === null && !braking && Math.abs(this.speed) < 0.35 && motion > 0) {
      const nearestAngle = -this.frontIndex * spacing;
      const delta = Math.atan2(Math.sin(nearestAngle - this.rotation), Math.cos(nearestAngle - this.rotation));
      target = Math.abs(delta) < 0.002 ? 0 : THREE.MathUtils.clamp(delta * 4.5, -1.4, 1.4);
      if (dampingOverride === undefined) damping = 6.5;
    }
    this.speed = THREE.MathUtils.damp(this.speed, target, damping, dt);
    this.rotation = (this.rotation + this.speed * dt) % TAU;

    for (const [index, card] of this.cards.entries()) {
      const angle = index * spacing + this.rotation;
      const selected = index === focus;
      const hover = Math.sin(this.time * 1.1 + index * 0.9) * 0.055;
      const scale = THREE.MathUtils.damp(card.group.scale.x, selected ? 1.15 + dwellProgress * 0.07 : 1, 10, dt);
      const near = (scale - 1) * 1.6;
      card.group.position.set(Math.sin(angle) * (radius + near), hover + near * 0.38, Math.cos(angle) * (radius + near));
      card.group.rotation.set(-0.035, angle, Math.sin(this.time * 0.75 + index) * 0.014);
      card.group.scale.setScalar(scale);
      const strength = card.aura.uniforms.strength;
      strength.value = THREE.MathUtils.damp(strength.value, selected ? 0.56 + dwellProgress * 0.34 : 0.045, 8, dt);
      card.gold.emissiveIntensity = THREE.MathUtils.damp(card.gold.emissiveIntensity, selected ? 0.53 : 0.28, 8, dt);
    }
    this.sparkles.material.uniforms.clock.value = this.time;
    this.group.updateMatrixWorld(true);
  }

  cardPose(index: number) {
    const card = this.cards[index].group;
    return { position: card.position.clone(), rotation: card.quaternion.clone(), scale: card.scale.x };
  }

  transition(index: number, center: THREE.Vector3, orientation: THREE.Quaternion, zoom: number, fade: number, other: number) {
    for (const [i, card] of this.cards.entries()) {
      if (i === index) {
        card.group.position.copy(center);
        card.group.quaternion.copy(orientation);
        card.group.scale.setScalar(zoom);
      } else {
        card.group.position.multiplyScalar(1 - other * 0.21);
        card.group.position.y -= other * 0.7;
      }
      this.setOpacity(card, i === index ? fade : 1 - other);
    }
    this.sparkles.material.uniforms.strength.value = 1 - other;
    this.rings.visible = other < 0.78;
    for (const line of this.rings.children as THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>[]) {
      const material = line.material;
      material.userData.opacity ??= material.opacity;
      material.opacity = material.userData.opacity * (1 - other);
    }
  }

  private setOpacity(card: Card, opacity: number) {
    card.group.visible = opacity > 0.005;
    card.aura.uniforms.fade.value = opacity;
    for (const material of card.materials) {
      material.opacity = opacity;
      material.transparent = opacity < 0.999;
      material.depthWrite = opacity > 0.62;
    }
  }

  restore(index: number) {
    this.rotation = -index * spacing;
    this.speed = 0;
    this.snapIndex = null;
    this.group.visible = true;
    this.rings.visible = true;
    this.sparkles.material.uniforms.strength.value = 1;
    for (const card of this.cards) {
      this.setOpacity(card, 1);
      card.aura.uniforms.strength.value = 0.045;
      card.gold.emissiveIntensity = 0.28;
    }
    for (const line of this.rings.children as THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>[]) {
      if (line.material.userData.opacity !== undefined) line.material.opacity = line.material.userData.opacity;
    }
  }

  dispose() { disposeGroup(this.group); }
}
