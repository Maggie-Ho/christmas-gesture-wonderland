import * as THREE from 'three';
import type { SceneInputState } from '../gesture/types';
import { makeBurst, makeFloorSeal, makeRadiance, positionSceneCamera } from '../world/SceneEffects';
import { disposeGroup, randomSource, smoothstep, TAU } from '../world/visualMath';
import type { ISceneModule, SceneContext } from './SceneRegistry';

export class PlaceholderPreviewScene implements ISceneModule {
  private readonly cloud: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly emblem = new THREE.Group();
  private readonly floor;
  private readonly burst;
  private readonly aura;
  private readonly hit = new THREE.Vector3();
  private readonly viewNormal = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private time = 0;
  private orbit = 0;
  private dragAngle = 0;
  private height = 0;

  constructor(private readonly context: SceneContext, index: number) {
    const { theme } = context.portal;
    const random = randomSource(2914 + index * 107);
    const count = 5600;
    const positions = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = random() * TAU;
      const r = 0.48 + Math.pow(random(), 0.62) * 7.15;
      const h = (random() - 0.5) * (1.3 + r * 0.46);
      positions.set([Math.cos(a) * r, h + Math.sin(a * 2) * r * 0.26, Math.sin(a) * r], i * 3);
      seed[i] = random();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        clock: { value: 0 }, bloom: { value: 0 }, glow: { value: new THREE.Color(theme.glow) },
        accent: { value: new THREE.Color(theme.accent) }, dpr: { value: Math.min(devicePixelRatio || 1, 2) }
      },
      vertexShader: `
        uniform float clock, bloom, dpr;
        attribute float seed;
        varying float glitter, tone;
        void main() {
          vec3 p = position;
          float r = length(p.xz);
          float a = atan(p.z,p.x)+clock*(.17+.15/(r+.6))+seed*.13;
          p.xz = vec2(cos(a),sin(a))*r*(.58+bloom*.42);
          p.y += 1.25 + sin(clock*.64+a*2.+seed*6.)*.31;
          vec4 eye = modelViewMatrix*vec4(p,1.);
          gl_PointSize = clamp((18.+seed*48.)/max(1.,-eye.z),1.4,8.)*dpr;
          glitter = (.28+.72*pow(.5+.5*sin(clock*(1.+seed*2.)+seed*89.),2.))*bloom;
          tone = seed;
          gl_Position = projectionMatrix*eye;
        }`,
      fragmentShader: `
        uniform vec3 glow, accent;
        varying float glitter, tone;
        void main() {
          vec2 p = gl_PointCoord*2.-1.;
          gl_FragColor = vec4(mix(glow,accent,smoothstep(.25,.75,tone))*2.1, exp(-dot(p,p)*6.)*glitter);
        }`
    });
    this.cloud = new THREE.Points(geometry, material);
    this.cloud.frustumCulled = false;
    this.floor = makeFloorSeal(theme.glow, 4.6);
    this.burst = makeBurst(240, theme.glow, index * 81, 1.35);
    this.aura = makeRadiance(theme.glow);
    this.aura.scale.setScalar(2.65);
    this.aura.material.uniforms.amount.value = 0.68;
    this.aura.position.y = 1.42;
    this.emblem.position.y = 1.42;

    const crystal = [
      new THREE.IcosahedronGeometry(1.13, 0), new THREE.BoxGeometry(1.45, 1.45, 1.45),
      new THREE.OctahedronGeometry(1.47), new THREE.DodecahedronGeometry(1.16),
      new THREE.TorusKnotGeometry(0.77, 0.2, 112, 14, 2, 3)
    ];
    const core = crystal[index - 1];
    for (const geometry of crystal) if (geometry !== core) geometry.dispose();
    const polygon = new THREE.Mesh(core, new THREE.MeshPhysicalMaterial({
      color: theme.accent, emissive: theme.glow, emissiveIntensity: 0.34, transparent: true,
      opacity: 0.7, metalness: 0.43, roughness: 0.27, clearcoat: 1, flatShading: index !== 5
    }));
    polygon.rotation.z = index === 2 ? Math.PI / 4 : 0.15;
    this.emblem.add(polygon);
    const gold = new THREE.MeshStandardMaterial({
      color: theme.glow, emissive: theme.glow, emissiveIntensity: 0.74, roughness: 0.25, metalness: 0.45
    });
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.78 + 0.31 * i, i ? 0.012 : 0.027, 10, 112), gold);
      ring.rotation.set(0.38 + i * 0.64, i * 0.88, 0);
      this.emblem.add(ring);
    }
    context.group.add(this.cloud, this.floor.group, this.emblem, this.aura, this.burst.points);
  }

  update(dt: number, input: SceneInputState) {
    this.time += dt;
    const motion = this.context.reducedMotion ? 0 : 1;
    const time = this.time * motion;
    const reveal = smoothstep(0, 2.1, this.time);
    this.cloud.material.uniforms.clock.value = time;
    this.cloud.material.uniforms.bloom.value = reveal;
    this.floor.material.opacity = reveal * 0.33;
    this.floor.group.rotation.y = -time * 0.08;
    this.emblem.rotation.set(time * 0.15, time * 0.36, Math.sin(time * 0.42) * 0.24);
    this.emblem.position.y = 1.42 + Math.sin(time * 1.2) * 0.24;
    this.emblem.scale.setScalar(Math.max(0.001, reveal));
    this.aura.position.copy(this.emblem.position);
    this.aura.material.uniforms.amount.value = reveal * (0.55 + Math.sin(time * 1.4) * 0.2);

    if (input.pointerDown) this.dragAngle -= input.handVelocity.x * dt * 0.88;
    this.orbit = THREE.MathUtils.damp(this.orbit, this.dragAngle, 10, dt);
    this.height = THREE.MathUtils.damp(this.height, (input.cursorNdc?.y ?? 0) * 0.48, 3, dt);
    positionSceneCamera(this.context.camera, this.orbit + Math.sin(time * 0.28) * 0.16, this.height);
    this.aura.quaternion.copy(this.context.camera.quaternion);
    this.burst.update(dt);
    if (input.justPinched) {
      this.hit.copy(this.emblem.position);
      if (input.cursorNdc) {
        this.ndc.set(input.cursorNdc.x, input.cursorNdc.y);
        this.ray.setFromCamera(this.ndc, this.context.camera);
        this.viewNormal.set(0, 0, 1).applyQuaternion(this.context.camera.quaternion);
        this.plane.setFromNormalAndCoplanarPoint(this.viewNormal, this.emblem.position);
        this.ray.ray.intersectPlane(this.plane, this.hit);
      }
      this.burst.trigger(this.hit);
    }
  }

  dispose() { disposeGroup(this.context.group); }
}
