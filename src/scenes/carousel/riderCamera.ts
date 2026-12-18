import * as THREE from 'three';
import type { SceneInputState } from '../../gesture/types';
import { smoothstep, TAU } from '../../world/visualMath';
import { carouselView } from '../SceneRegistry';

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, -1);
const mountDuration = 1.05;
const dismountDuration = .9;
const clearance = 5.35;
const wrapAngle = (a: number) => THREE.MathUtils.euclideanModulo(a + Math.PI, TAU) - Math.PI;

export class RiderCamera {
  private mode: 'plaza' | 'mounting' | 'riding' | 'dismounting' = 'plaza';
  private horse: THREE.Group | null = null;
  private elapsed = 0;
  private readonly start = new THREE.Vector3();
  private readonly end = new THREE.Vector3();
  private readonly origin = new THREE.Quaternion();
  private readonly destination = new THREE.Quaternion();
  private readonly horseRotation = new THREE.Quaternion();
  private readonly roll = new THREE.Quaternion();
  private readonly view = new THREE.Matrix4();
  private readonly target = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private startFov = 0;
  private aimYaw = 0;
  private aimTilt = 0;
  private riderYaw = 0;
  private riderPitch = 0;
  private headYaw = 0;
  private headPitch = 0;
  private tilt = 0;
  private yaw = 0;

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  get inPlaza() { return this.mode === 'plaza'; }

  mount(horse: THREE.Group) {
    this.capture();
    this.mode = 'mounting';
    this.horse = horse;
    this.headYaw = this.headPitch = this.riderYaw = this.riderPitch = 0;
  }

  dismount() {
    if (this.mode === 'plaza') return false;
    if (this.mode !== 'dismounting') {
      this.capture();
      this.mode = 'dismounting';
      this.horse = null;
    }
    return true;
  }

  private capture() {
    this.start.copy(this.camera.position);
    this.origin.copy(this.camera.quaternion);
    this.startFov = this.camera.fov;
    this.elapsed = 0;
  }

  private plazaPose(dt: number, time: number, clock: number, input: SceneInputState, reduced: boolean) {
    const glide = smoothstep(0, 1.5, time);
    const breath = reduced ? 0 : smoothstep(1.5, 2.5, time);
    if (this.inPlaza && (input.pointerDown || input.handCount > 0)) {
      const sensitivity = input.pointerDown ? .96 : .64;
      this.aimYaw = THREE.MathUtils.clamp(this.aimYaw + input.handVelocity.x * dt * sensitivity, -.305, .305);
      this.aimTilt = THREE.MathUtils.clamp(this.aimTilt + input.handVelocity.y * dt * sensitivity * .48, -.20, .26);
    }
    this.yaw = THREE.MathUtils.damp(this.yaw, this.aimYaw, 6.5, dt);
    this.tilt = THREE.MathUtils.damp(this.tilt, this.aimTilt, 6.5, dt);
    const distance = THREE.MathUtils.lerp(carouselView.start[2], carouselView.settled[2], glide)
      + Math.sin(clock * .63) * .044 * breath;
    const height = THREE.MathUtils.lerp(carouselView.start[1], carouselView.settled[1], glide)
      + this.tilt + Math.sin(clock * .82) * .026 * breath;
    this.end.set(Math.sin(this.yaw) * distance, height, Math.cos(this.yaw) * distance);
    this.target.set(0, carouselView.target[1] + this.tilt * 1.25 + Math.cos(clock * .51) * .041 * breath, 0);
    this.destination.setFromRotationMatrix(this.view.lookAt(this.end, this.target, UP));
    return carouselView.fov(this.camera.aspect);
  }

  private saddlePose(horse: THREE.Group, dt: number, input: SceneInputState, reduced: boolean) {
    if (input.pointerDown || input.handCount > 0) {
      const sensitivity = input.pointerDown ? 1.48 : 1.02;
      this.headYaw = THREE.MathUtils.clamp(this.headYaw + input.handVelocity.x * dt * sensitivity, -.82, .82);
      this.headPitch = THREE.MathUtils.clamp(this.headPitch + input.handVelocity.y * dt * sensitivity * .68, -.34, .43);
    }
    this.riderYaw = THREE.MathUtils.damp(this.riderYaw, this.headYaw, 8.5, dt);
    this.riderPitch = THREE.MathUtils.damp(this.riderPitch, this.headPitch, 8.5, dt);

    horse.localToWorld(this.end.set(-.65, 1.13, .22));
    horse.getWorldQuaternion(this.horseRotation);
    this.roll.setFromAxisAngle(FORWARD, horse.rotation.z * (reduced ? .88 : .56));
    const narrow = 1 - smoothstep(.47, 1.34, this.camera.aspect);
    const yaw = -.24 - narrow * .115 + this.riderYaw;
    this.direction.set(Math.cos(yaw), -.105 + this.riderPitch, Math.sin(yaw))
      .applyQuaternion(this.roll).applyQuaternion(this.horseRotation);
    this.target.copy(this.end).add(this.direction);
    this.destination.setFromRotationMatrix(this.view.lookAt(this.end, this.target, UP));
    this.destination.multiply(this.roll.setFromAxisAngle(FORWARD, horse.rotation.z * (reduced ? .10 : .24)));
    return 63 + narrow * 31;
  }

  update(dt: number, time: number, clock: number, input: SceneInputState, reduced: boolean) {
    const { camera } = this;
    const fov = this.horse
      ? this.saddlePose(this.horse, dt, input, reduced)
      : this.plazaPose(dt, time, clock, input, reduced);
    let nextFov = fov;
    if (this.mode === 'mounting' || this.mode === 'dismounting') {
      const mounting = this.mode === 'mounting';
      this.elapsed += dt;
      const progress = Math.min(1, this.elapsed / (mounting ? mountDuration : dismountDuration));
      const ease = smoothstep(0, 1, progress);
      // Turn around the outside of the carousel before crossing the line of brass poles.
      const fromAngle = Math.atan2(this.start.x, this.start.z), toAngle = Math.atan2(this.end.x, this.end.z);
      const turn = mounting ? smoothstep(0, .70, progress) : smoothstep(.28, 1, progress);
      const angle = fromAngle + wrapAngle(toAngle - fromAngle) * turn;
      const startRadius = Math.hypot(this.start.x, this.start.z);
      const endRadius = Math.hypot(this.end.x, this.end.z);
      const radius = mounting
        ? THREE.MathUtils.lerp(THREE.MathUtils.lerp(startRadius, clearance, smoothstep(0, .65, progress)),
          endRadius, smoothstep(.60, 1, progress))
        : THREE.MathUtils.lerp(THREE.MathUtils.lerp(startRadius, Math.max(clearance, startRadius), smoothstep(0, .35, progress)),
          endRadius, smoothstep(.32, 1, progress));
      camera.position.set(Math.sin(angle) * radius, THREE.MathUtils.lerp(this.start.y, this.end.y, ease), Math.cos(angle) * radius);
      camera.quaternion.copy(this.origin).slerp(this.destination, ease);
      nextFov = THREE.MathUtils.lerp(this.startFov, fov, ease);
      if (progress === 1) this.mode = mounting ? 'riding' : 'plaza';
    } else {
      camera.position.copy(this.end);
      camera.quaternion.copy(this.destination);
    }
    if (camera.fov !== nextFov) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
}
