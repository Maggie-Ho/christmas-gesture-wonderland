import * as THREE from 'three';
import type { SceneInputState } from '../gesture/types';
import { makeBurst, makeRadiance } from '../world/SceneEffects';
import { disposeGroup, smoothstep, TAU } from '../world/visualMath';
import { restingInput } from './LookAround';
import type { ISceneModule, SceneContext } from './SceneRegistry';
import { makeEavesSnow, makePearls } from './carousel/lights';
import { makePlaza } from './carousel/plaza';
import { eavesHeight, eavesRadius, makeCarousel } from './carousel/ride';
import { RiderCamera } from './carousel/riderCamera';

const ENTRANCE_DURATION = 4.6;
const IDLE_SPEED = .24;

export class CarouselScene implements ISceneModule {
  private readonly state = {
    clock: { value: 0 }, pixels: { value: 620 }, chaseAge: { value: 3 },
    chaseStart: { value: 0 }, chaseStrength: { value: 1 }
  };
  private readonly ride = makeCarousel();
  private readonly deckLights = makePearls(this.ride.deckLights, this.state, .16);
  private readonly eavesLights = makePearls(this.ride.eaves, this.state, .30);
  private readonly innerLights = makePearls(this.ride.innerLights, this.state, .23);
  private readonly snow = makeEavesSnow(this.state);
  private readonly arrival = makeBurst(300, 0xf0a880, 6102, 1.95);
  private readonly celebration = makeBurst(410, 0xffa9b7, 4618, 1.84);
  private readonly finialHalo = makeRadiance(0xffbd72);
  private readonly bounce = new THREE.PointLight(0xffad64, 0, 9);
  private readonly burstOrigin = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly rider: RiderCamera;
  private readonly plaza;
  private time: number;
  private angle = 0;
  private gait = 0;
  private spinBoost = 0;
  private boostTarget = 0;

  constructor(private readonly context: SceneContext) {
    const { group, portal, reducedMotion } = context;
    this.rider = new RiderCamera(context.camera);
    this.plaza = makePlaza(portal.theme.fog, this.state.pixels);
    this.ride.platform.add(this.deckLights.points);
    this.ride.canopy.add(this.eavesLights.points, this.innerLights.points);
    this.finialHalo.scale.setScalar(1.65);
    this.finialHalo.renderOrder = 4;
    this.bounce.position.set(0, 3.57, 0);
    this.arrival.points.position.set(0, .32, 1.5);
    this.arrival.points.renderOrder = this.celebration.points.renderOrder = 5;
    group.name = 'Scene 06 · Twilight carousel fairground';
    group.add(this.plaza.group, this.ride.turntable, this.snow.points, this.arrival.points,
      this.celebration.points, this.finialHalo, this.bounce);
    this.time = reducedMotion ? ENTRANCE_DURATION : 0;
    this.update(0, restingInput);
  }

  handleBack() {
    if (!this.rider.dismount()) return false;
    this.context.setBackLabel?.(null);
    this.context.playCue?.('carouselChime');
    return true;
  }

  directorAction(action: string) {
    if (action === 'celebrate') {
      this.celebrate();
    } else if (action === 'mount-front-horse') {
      this.ride.turntable.updateWorldMatrix(true, true);
      const worldPos = new THREE.Vector3();
      let best = this.ride.horses[0];
      let bestZ = -Infinity;
      for (const horse of this.ride.horses) {
        horse.model.getWorldPosition(worldPos);
        if (worldPos.z > bestZ) {
          bestZ = worldPos.z;
          best = horse;
        }
      }
      if (best) this.rider.mount(best.model);
    }
  }

  private pickHorse(input: SceneInputState) {
    if (!this.rider.inPlaza || !input.cursorNdc || input.pointerDown || input.keyboardClick) return null;
    this.ndc.set(input.cursorNdc.x, input.cursorNdc.y);
    this.raycaster.setFromCamera(this.ndc, this.context.camera);
    const colliders = this.ride.horses.filter(({ model }) => model.scale.x > .8).map(({ collider }) => collider);
    for (const collider of colliders) collider.updateWorldMatrix(true, false);
    const index = this.raycaster.intersectObjects(colliders, false)[0]?.object.userData.horseIndex;
    return typeof index === 'number' ? index : null;
  }

  private celebrate() {
    const { camera } = this.context;
    const angle = Math.atan2(camera.position.x, camera.position.z);
    this.boostTarget = .72;
    this.state.chaseAge.value = 0;
    this.state.chaseStart.value = THREE.MathUtils.euclideanModulo((this.angle - angle) / TAU, 1);
    this.burstOrigin.set(Math.sin(angle) * (eavesRadius - .42), eavesHeight - .32, Math.cos(angle) * (eavesRadius - .42));
    this.celebration.trigger(this.burstOrigin);
    this.context.playCue?.('carouselChime');
  }

  update(dt: number, input: SceneInputState) {
    const { camera, reducedMotion } = this.context;
    const motion = reducedMotion ? .24 : 1;
    this.time += dt;
    const time = this.time;
    const clock = this.state.clock.value += dt * motion;
    this.state.chaseAge.value = Math.min(3, this.state.chaseAge.value + dt);
    this.celebration.update(dt);
    this.state.chaseStrength.value = reducedMotion ? .46 : 1;
    this.boostTarget *= Math.exp(-dt * 1.48);
    this.spinBoost = THREE.MathUtils.damp(this.spinBoost, this.boostTarget, 8, dt);

    const platform = smoothstep(.60, 1.8, time);
    const roof = smoothstep(1.60, 3.20, time);
    const entrySpin = smoothstep(3.40, ENTRANCE_DURATION, time);
    const speed = (IDLE_SPEED + this.spinBoost) * entrySpin * motion;
    this.angle = (this.angle + speed * dt) % TAU;
    this.gait = (this.gait + (1.32 + this.spinBoost * .85) * dt * motion * entrySpin) % TAU;
    this.ride.turntable.rotation.y = this.angle;
    this.ride.platform.visible = this.ride.columns.visible = platform > 0;
    this.ride.platform.position.y = (platform - 1) * .49;
    this.ride.platform.scale.y = Math.max(.01, platform);
    this.ride.columns.scale.y = Math.max(.01, platform);
    this.ride.canopy.visible = roof > 0;
    this.ride.canopy.scale.set(.14 + .86 * roof, .64 + .36 * roof, .14 + .86 * roof);
    this.ride.canopy.position.y = 2.78 * (1 - roof);

    for (const [i, { model: horse }] of this.ride.horses.entries()) {
      const arrival = smoothstep(2.60 + i * .051, 3.34 + i * .051, time);
      const phase = this.gait + i / 8 * TAU * 3;
      const swing = Math.sin(phase);
      horse.visible = arrival > 0;
      horse.scale.setScalar(Math.max(.01, arrival));
      horse.position.y = 1.90 + (1 - arrival) * .43 + swing * .30 * entrySpin;
      horse.rotation.z = Math.cos(phase) * .094 * entrySpin;
    }
    this.rider.update(dt, time, clock, input, reducedMotion);
    this.state.pixels.value = (globalThis.innerHeight ?? 800) * Math.min(globalThis.devicePixelRatio || 1, 2)
      / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const hovered = this.pickHorse(input);
    if (input.justPinched || input.keyboardClick) {
      if (hovered !== null) {
        this.rider.mount(this.ride.horses[hovered].model);
        this.context.playCue?.('carouselChime');
        this.context.setBackLabel?.('↓ 走下木马');
      } else {
        this.celebrate();
      }
    }
    for (const [i, { glaze }] of this.ride.horses.entries()) {
      const pearl = i === hovered ? .29 + .07 * Math.sin(clock * 5.7) : .04;
      glaze.emissiveIntensity = THREE.MathUtils.damp(glaze.emissiveIntensity, pearl, 7, dt);
    }
    this.deckLights.ignition.value = smoothstep(1.16, 2.28, time);
    this.eavesLights.ignition.value = THREE.MathUtils.clamp((time - 1.92) / 1.28, 0, 1);
    this.innerLights.ignition.value = THREE.MathUtils.clamp((time - 2.24) / .96, 0, 1);
    const blaze = smoothstep(2.56, 3.24, time) * (.94 + Math.sin(clock * 2.7) * .06);
    this.ride.starGold.emissiveIntensity = blaze * 2.1;
    this.finialHalo.position.set(0, this.ride.canopy.position.y + this.ride.canopy.scale.y * this.ride.starY, .025);
    this.finialHalo.quaternion.copy(camera.quaternion);
    this.finialHalo.material.uniforms.amount.value = blaze * .71;
    this.ride.champagne.emissiveIntensity = platform * (.58 + .28 * roof + Math.sin(clock * 1.8) * .06);
    this.ride.mirror.envMapIntensity = 1.65 + roof * .56;
    this.bounce.intensity = (platform * 5 + roof * 10) * (1 + this.spinBoost * .24);
    this.plaza.update(time, clock, platform * (.58 + .42 * roof), camera);

    this.arrival.setProgress(THREE.MathUtils.clamp((time - .58) / 1.48, 0, 1));
    this.snow.reveal.value = roof * .20 + entrySpin * .80;
  }

  dispose() {
    this.context.setBackLabel?.(null);
    disposeGroup(this.context.group);
  }
}
