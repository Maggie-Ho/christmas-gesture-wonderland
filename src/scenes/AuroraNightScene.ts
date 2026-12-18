import * as THREE from 'three';
import type { SceneInputState } from '../gesture/types';
import { makeBurst } from '../world/SceneEffects';
import { disposeGroup, smoothstep } from '../world/visualMath';
import { LookAround, restingInput } from './LookAround';
import { auroraView, type ISceneModule, type SceneContext } from './SceneRegistry';
import { makeConstellations, makePolarMotes, makeStardust } from './aurora/atmosphere';
import { FLIGHT_PERIOD, GIFT_RELEASE_TIME, makeFlight } from './aurora/flight';
import { makeForegroundGift } from './aurora/gift';
import { makeCurtains, makePolarLandscape } from './aurora/landscape';
import { makeMoon } from './aurora/moon';

export class AuroraNightScene implements ISceneModule {
  private readonly state = {
    clock: { value: 0 }, awaken: { value: 0 }, ripple: { value: new THREE.Vector3(0, 0, -20) }
  };
  private readonly curtains = makeCurtains(this.state);
  private readonly gift = makeForegroundGift();
  private readonly landscape = makePolarLandscape(this.state, this.curtains, this.gift);
  private readonly snow = makePolarMotes(this.state.clock);
  private readonly stars = makeConstellations(this.state.clock);
  private readonly moon = makeMoon();
  private readonly flight = makeFlight(this.state.clock);
  private readonly dust = makeStardust(this.state.clock);
  private readonly burst = makeBurst(235, 0xffce70, 51869, 1.13);
  private readonly look: LookAround;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly lastCursor = new THREE.Vector2();
  private readonly lastWake = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly drift = new THREE.Vector3();
  private cursorInSky = false;
  private hasWake = false;
  private untilPaint = 0;
  private time: number;
  private flightTime: number;

  constructor(private readonly context: SceneContext) {
    context.group.name = 'Scene 04 · Polar ridge and mirror lake';
    context.group.add(this.landscape.group, ...this.curtains.map(curtain => curtain.mesh),
      this.moon.group, this.stars.group, this.flight.group, this.gift.group,
      this.snow.points, this.dust.cloud, this.burst.points);
    this.burst.points.renderOrder = 6;
    this.look = new LookAround(context.camera, auroraView, 1.2, {
      yaw: .72, lowPitch: -.08, highPitch: .42, floor: 1.55, sway: .43, lean: 0
    });
    this.time = context.reducedMotion ? 4.6 : 0;
    this.flightTime = this.time - 2.8;
    this.update(0, restingInput);
  }

  update(dt: number, input: SceneInputState) {
    const reduced = this.context.reducedMotion;
    const motion = reduced ? .22 : 1;
    this.time += dt;
    this.state.clock.value += dt * motion;
    this.state.awaken.value = smoothstep(0, 1.2, this.time);
    this.look.update(dt, this.time, input, reduced);
    this.moon.update(this.context.camera, smoothstep(.36, 2.05, this.time));
    this.curtains.forEach(({ reveal }, i) => {
      reveal.value = 1.16 * smoothstep(.80 + i * .18, 2.50 + i * .15, this.time);
    });
    this.landscape.update();
    this.stars.reveal.value = smoothstep(2, 3.2, this.time) * 1.05;
    this.snow.reveal.value = .86 * smoothstep(.16, 2.6, this.time);

    if (input.cursorNdc) {
      this.ndc.set(input.cursorNdc.x, input.cursorNdc.y);
      this.raycaster.setFromCamera(this.ndc, this.context.camera);
    }
    const hovered = input.cursorNdc !== null && this.gift.pick(this.raycaster);
    if (hovered && input.justPinched && !input.keyboardClick && !input.interactionBlocked) {
      const cue = this.gift.interact();
      if (cue) this.context.playCue?.(cue);
    }
    if (!hovered) this.paint(dt, input);
    else this.cursorInSky = false;
    this.advanceFlight(dt, reduced);
    this.gift.update(dt, this.state.clock.value, hovered, this.context.camera, this.dust.emit, reduced);
    this.burst.update(dt);
  }

  directorAction(action: string) {
    if (action === 'open-gift') this.gift.interact();
  }

  private advanceFlight(dt: number, reduced: boolean) {
    const previousTime = this.flightTime;
    const previousZ = this.flight.group.position.z;
    this.flightTime += dt * (reduced ? .55 : 1);
    if (this.flightTime >= FLIGHT_PERIOD) {
      this.flightTime %= FLIGHT_PERIOD;
      this.gift.dissolve();
      this.hasWake = false;
    }
    this.flight.group.visible = this.flightTime >= 0;
    if (this.flight.group.visible) {
      const wake = this.flight.update(this.flightTime, reduced ? .35 : 1);
      if ((previousTime < 0 || this.flightTime < previousTime || previousZ <= 1.5) && this.flight.group.position.z > 1.5) {
        this.context.playCue?.('sleighWhoosh');
      }
      const crossingStart = this.flightTime < previousTime ? 0 : previousTime;
      if (crossingStart < GIFT_RELEASE_TIME && this.flightTime >= GIFT_RELEASE_TIME) {
        this.gift.drop(this.flight.cargoOrigin);
        this.context.playCue?.('bell');
      }
      if (this.hasWake && wake.distanceToSquared(this.lastWake) > .025) {
        const distance = wake.distanceTo(this.lastWake);
        const steps = Math.min(14, Math.ceil(distance / .15));
        const close = smoothstep(-7, 4.8, this.flight.group.position.z);
        this.drift.subVectors(this.lastWake, wake).normalize().multiplyScalar(.63);
        this.drift.y += .15;
        this.drift.z += .35 + close * .60;
        for (let j = 1; j <= steps; j++) {
          this.at.copy(this.lastWake).lerp(wake, j / steps);
          this.dust.emit(this.at, this.drift, reduced ? 3 : 8 + Math.round(close * 9), .28 + close * .34);
        }
      }
      if (!this.hasWake || wake.distanceToSquared(this.lastWake) > .025) this.lastWake.copy(wake);
      this.hasWake = true;
    }
  }

  private paint(dt: number, input: SceneInputState) {
    const click = input.justPinched || input.keyboardClick;
    this.untilPaint -= dt;
    const cursor = input.cursorNdc;
    this.ndc.set(cursor?.x ?? 0, cursor?.y ?? .33);
    const sky = cursor !== null && cursor.y > .10;
    const moved = sky && this.cursorInSky && this.ndc.distanceToSquared(this.lastCursor) > .0018 && this.untilPaint <= 0;
    if (click || moved) {
      if (click && !sky) this.ndc.y = .24;
      this.raycaster.setFromCamera(this.ndc, this.context.camera);
      const ray = this.raycaster.ray;
      ray.at(23.5, this.at);
      this.drift.set(1.54, -.59, .23);
      const delta = this.ndc.x - this.lastCursor.x;
      if (!click && Math.abs(delta) > .015) this.drift.x *= Math.sign(delta);
      const length = click ? 12 : 7;
      for (let i = 0; i < length; i++) {
        this.dust.emit(this.at, this.drift, click ? 9 : 4, .13 + i * .012);
        this.at.addScaledVector(this.drift, -.14);
      }
      ray.at(25, this.at);
      this.state.ripple.value.set(this.at.x, this.at.y, this.state.clock.value);
      if (click) {
        this.burst.trigger(this.at);
        if (sky && (this.flightTime < 0 ||
          (this.flightTime > 6 && this.flight.group.position.z < -10))) {
          this.flightTime = 0;
          this.hasWake = false;
          this.gift.dissolve();
        } else {
          this.context.playCue?.('bell');
        }
      }
      this.untilPaint = .055;
      this.lastCursor.copy(this.ndc);
    }
    if (!this.cursorInSky && sky) this.lastCursor.copy(this.ndc);
    this.cursorInSky = sky;
  }

  dispose() {
    disposeGroup(this.context.group);
  }
}
