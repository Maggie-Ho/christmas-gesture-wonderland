import { MathUtils, type PerspectiveCamera } from 'three';
import type { SceneInputState } from '../gesture/types';
import { smoothstep } from '../world/visualMath';
import type { Portal } from './SceneRegistry';

export const restingInput: SceneInputState = {
  gesture: 'NONE', handCount: 0, cursorNdc: null, handVelocity: { x: 0, y: 0 },
  justPinched: false, pointerDown: false
};

export class LookAround {
  private aimYaw = 0;
  private aimTilt = 0;
  private yaw = 0;
  private tilt = 0;

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly view: NonNullable<Portal['entryView']>,
    private readonly duration: number,
    private readonly bounds: { yaw: number; lowPitch: number; highPitch: number; floor: number; sway: number; lean: number }
  ) { }

  update(dt: number, time: number, input: SceneInputState, reducedMotion: boolean, lean = 0) {
    const { camera, view, bounds } = this;
    const glide = smoothstep(0, this.duration, time);
    const breath = reducedMotion ? 0 : smoothstep(this.duration, this.duration + .7, time);
    if (input.pointerDown || input.handCount > 0) {
      const speed = input.pointerDown ? 1 : .73;
      this.aimYaw = MathUtils.clamp(this.aimYaw + input.handVelocity.x * dt * speed * .92, -bounds.yaw, bounds.yaw);
      this.aimTilt = MathUtils.clamp(this.aimTilt + input.handVelocity.y * dt * speed * .65, -.35, .46);
    }
    this.yaw = MathUtils.damp(this.yaw, this.aimYaw, 7, dt);
    this.tilt = MathUtils.damp(this.tilt, this.aimTilt, 7, dt);

    const x = bounds.sway * this.yaw / bounds.yaw + Math.sin(time * .38) * .036 * breath;
    const y = Math.max(bounds.floor, MathUtils.lerp(view.start[1], view.settled[1], glide) + Math.sin(time * .91) * .026 * breath);
    const z = MathUtils.lerp(view.start[2], view.settled[2], glide) + Math.sin(time * .57) * .047 * breath
      - bounds.lean * glide * Math.max(lean, smoothstep(.03, .24, Math.abs(this.tilt)) * .6);
    const yaw = MathUtils.clamp(this.yaw + Math.sin(time * .34) * .006 * breath, -bounds.yaw, bounds.yaw);
    const pitch = MathUtils.clamp(
      Math.atan2(view.target[1] - y, z - view.target[2]) + this.tilt + Math.sin(time * .59) * .005 * breath,
      bounds.lowPitch, bounds.highPitch
    );
    camera.position.set(x, y, z);
    camera.rotation.set(pitch, -yaw, 0, 'YXZ');
    const fov = view.fov(camera.aspect);
    if (fov !== camera.fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
}
