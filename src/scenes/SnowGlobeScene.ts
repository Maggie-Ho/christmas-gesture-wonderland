import * as THREE from 'three';
import type { SceneInputState } from '../gesture/types';
import { makeBurst } from '../world/SceneEffects';
import { disposeGroup, smoothstep } from '../world/visualMath';
import { villageView, type ISceneModule, type SceneContext } from './SceneRegistry';
import { cottageSites, makeChapel, makeCottage, makeLamp, makePlazaTree, makeStall } from './village/architecture';
import { makeChimneySmoke, makeFairyLights, makeGarlands, makeSnowfall } from './village/atmosphere';
import { shadow } from './village/geometry';
import { lampSites, makeFootbridge, makeForest, makeLandscape, terrainHeight } from './village/landscape';
import { makeRailway } from './village/railway';

const ENTRANCE_DURATION = 4.8;
const YAW_LIMIT = 0.66;
const PITCH_MIN = -0.10;
const PITCH_MAX = 0.30;
const emptyInput: SceneInputState = {
  gesture: 'NONE', handCount: 0, cursorNdc: null, handVelocity: { x: 0, y: 0 },
  justPinched: false, pointerDown: false
};

interface EntranceCue {
  group: THREE.Group;
  start: number;
  duration: number;
  ground: number;
  height: number;
  lift: number;
}

export class SnowGlobeScene implements ISceneModule {
  private readonly pixels = { value: 620 };
  private readonly burst = makeBurst(380, 0xffd188, 761, 1.65);
  private readonly burstOrigin = new THREE.Vector3(0, 2.1, -1.6);
  private readonly terrain;
  private readonly cottages = cottageSites.map(makeCottage);
  private readonly forest = makeForest();
  private readonly lamps = lampSites.map(([x, z]) => makeLamp(x, z, terrainHeight(x, z)));
  private readonly bridge = makeFootbridge();
  private readonly bridgeLamps = [-1, 1].map(side => {
    const p = this.bridge.localToWorld(new THREE.Vector3(side * 1.56, .32, .63));
    return makeLamp(p.x, p.z, p.y, 1.08);
  });
  private readonly chapel = makeChapel();
  private readonly stalls = [-1, 1].map(side => {
    const stall = makeStall(side);
    const bulbs = makeFairyLights(stall.lights, this.pixels);
    stall.group.add(bulbs);
    return { ...stall, bulbs };
  });
  private readonly tree = makePlazaTree();
  private readonly treeLights = makeFairyLights(this.tree.lights, this.pixels, [0xffc56c, 0xffe1a3, 0xfff0cc, 0xffd68a], .49);
  private readonly garlands = makeGarlands(this.pixels);
  private readonly railway = makeRailway();
  private readonly snow = makeSnowfall(this.pixels, this.railway.headlight);
  private readonly smoke = makeChimneySmoke(this.cottages.map(cottage => cottage.chimney), this.pixels);
  private readonly cues: EntranceCue[] = [];
  private readonly contactShadows: ReturnType<typeof shadow>[] = [];
  private time = 0;
  private clock = 0;
  private yaw = 0;
  private tilt = 0;
  private sway = 0;
  private dragYaw = 0;
  private dragTilt = 0;
  private gustAge = 9;
  private waveWasFast = false;

  constructor(private readonly context: SceneContext) {
    const { group, reducedMotion } = context;
    group.name = 'Scene 02 · Christmas village';
    this.terrain = makeLandscape(context.portal.theme.fog);
    group.add(this.terrain.group, this.forest.group, this.snow, this.smoke, this.burst.points, this.railway.group);
    this.tree.group.add(this.treeLights);
    this.burst.points.renderOrder = 7;

    this.cottages.forEach(({ group: cottage }, i) => {
      this.cue(cottage, 0.70 + i * 0.095, 0.80, 0.86);
      if (i < 4) this.contactShadows.push(shadow(group, cottage.position.x, cottage.position.z, 4.65, 3.75, 0.53));
    });
    this.lamps.forEach(({ group: lamp }, i) => this.cue(lamp, 0.91 + i * 0.12, 0.65, 0.38));
    this.bridgeLamps.forEach(({ group: lamp }) => this.cue(lamp, 1.44, 0.76, 0.55));
    this.stalls.forEach(({ group: stall }, i) => this.cue(stall, 1.15 + i * 0.13, 0.70, 0.67));
    this.cue(this.tree.group, 1.22, 1.16, 1.15);
    this.cue(this.bridge, 1.36, 0.78, 0.55);
    this.cue(this.chapel.group, 1.61, 0.99, 1.26);
    this.cue(this.railway.viaduct, 1.38, 1.14, 1.18);
    this.cue(this.garlands.group, 1.49, 0.76, 0.41);
    this.contactShadows.push(shadow(group, 0, -2.25, 5.08, 4.38, 0.62));
    this.time = reducedMotion ? ENTRANCE_DURATION : 0;
    this.update(0, emptyInput);
  }

  private cue(group: THREE.Group, start: number, duration: number, lift: number) {
    this.cues.push({ group, start, duration, ground: group.position.y, height: group.scale.y, lift });
    this.context.group.add(group);
  }

  private updateCamera(dt: number, input: SceneInputState, motion: number) {
    const { camera } = this.context;
    const glide = smoothstep(0, 1.6, this.time);
    const breath = smoothstep(1.60, 2.65, this.time) * motion;
    if (input.pointerDown) {
      this.dragYaw = THREE.MathUtils.clamp(this.dragYaw + input.handVelocity.x * dt * .80, -YAW_LIMIT, YAW_LIMIT);
      this.dragTilt = THREE.MathUtils.clamp(this.dragTilt + input.handVelocity.y * dt * .57, PITCH_MIN, PITCH_MAX);
    } else if (input.handCount > 0) {
      this.dragYaw = THREE.MathUtils.clamp(this.dragYaw + input.handVelocity.x * dt * .67, -YAW_LIMIT, YAW_LIMIT);
      this.dragTilt = THREE.MathUtils.clamp(this.dragTilt + input.handVelocity.y * dt * .46, PITCH_MIN, PITCH_MAX);
    }
    this.yaw = THREE.MathUtils.damp(this.yaw, this.dragYaw, 6.4, dt);
    this.tilt = THREE.MathUtils.damp(this.tilt, this.dragTilt, 6.2, dt);
    this.sway = THREE.MathUtils.damp(this.sway, this.yaw / YAW_LIMIT * 1.27, 4.5, dt);

    const x = THREE.MathUtils.clamp(this.sway + Math.sin(this.clock * .44) * .09 * breath, -1.4, 1.4);
    const y = Math.max(1.45, THREE.MathUtils.lerp(villageView.start[1], villageView.settled[1], glide) + Math.sin(this.clock * .94) * .035 * breath);
    const z = THREE.MathUtils.lerp(villageView.start[2], villageView.settled[2], glide) + Math.sin(this.clock * .68) * .065 * breath;
    camera.position.set(x, y, z);
    const yaw = THREE.MathUtils.clamp(this.yaw + Math.sin(this.clock * .36) * .012 * breath, -YAW_LIMIT, YAW_LIMIT);
    const pitch = THREE.MathUtils.clamp(
      Math.atan2(villageView.target[1] - y, z - villageView.target[2]) + this.tilt + Math.cos(this.clock * .63) * .008 * breath, PITCH_MIN, PITCH_MAX
    );
    camera.rotation.set(pitch, -yaw, 0, 'YXZ');
    const fov = villageView.fov(camera.aspect);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const height = globalThis.innerHeight ?? 800;
    this.pixels.value = height * Math.min(globalThis.devicePixelRatio || 1, 2) / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
    camera.updateMatrixWorld();
  }

  update(dt: number, input: SceneInputState) {
    const previous = this.time;
    this.time += dt;
    const time = this.time;
    const motion = this.context.reducedMotion ? .20 : 1;
    this.clock += dt * motion;
    const { clock } = this;
    const { camera } = this.context;
    this.updateCamera(dt, input, this.context.reducedMotion ? 0 : 1);

    if (previous <= 2.6 || dt === 0) {
      this.terrain.reveal.value = smoothstep(0, 1.6, time);
      for (const { group, start, duration, ground, height, lift } of this.cues) {
        const rise = smoothstep(start, start + duration, time);
        group.visible = rise > 0;
        group.position.y = ground - (1 - rise) * lift;
        group.scale.y = height * Math.max(.001, rise);
      }
      this.forest.rise(time);
      for (const [index, patch] of this.contactShadows.entries()) {
        patch.visible = time > .7;
        const progress = smoothstep(index === 4 ? 1.22 : .7, index === 4 ? 2.38 : 1.70, time);
        patch.material.uniforms.opacity.value = progress * (index === 4 ? .62 : .53);
      }
    }
    this.terrain.clock.value = clock;
    this.burst.update(dt);
    this.gustAge = Math.min(9, this.gustAge + dt);
    const fast = Math.hypot(input.handVelocity.x, input.handVelocity.y) > .65;
    const wave = input.handCount > 0 && !input.pointerDown && fast && !this.waveWasFast;
    this.waveWasFast = fast;
    if (input.justPinched || input.keyboardClick || (wave && this.gustAge > .70)) {
      this.gustAge = 0;
      this.burst.trigger(this.burstOrigin);
    }
    const gust = smoothstep(.02, .22, this.gustAge) * (1 - smoothstep(.54, 2.12, this.gustAge));

    const lamps = [...this.lamps, ...this.bridgeLamps];
    for (const [i, lamp] of lamps.entries()) {
      const start = i < 6 ? 1.90 + .136 * i : 2.58 + .09 * (i - 6);
      const light = smoothstep(start, start + .23, time);
      const flare = light * (1 + (1 - light) * .34 * Math.sin(clock * 36 + i) + gust * .18);
      lamp.glass.emissiveIntensity = flare * 2.55;
      lamp.halo.material.uniforms.amount.value = flare * .84;
      lamp.halo.quaternion.copy(camera.quaternion);
      if (i < 6) this.terrain.pools[i].z = flare;
    }

    for (const [i, strand] of this.garlands.strings.entries()) {
      const light = strand.material.uniforms;
      light.clock.value = clock;
      light.amount.value = smoothstep(2.58 + i * .11, 2.98 + i * .12, time) * 1.25;
      light.gust.value = gust;
    }
    for (const [i, cottage] of this.cottages.entries()) {
      const ignite = smoothstep(2.85 + i * .045, 3.23 + i * .058, time);
      cottage.glass.emissiveIntensity = ignite * (1.33 + .12 * Math.sin(clock * 2.5 + i) + gust * .28);
      cottage.fire.emissiveIntensity = ignite * 2.1;
    }
    for (const { glass, bulbs } of this.stalls) {
      const light = smoothstep(2.83, 3.46, time);
      glass.emissiveIntensity = light * 2.0;
      bulbs.material.uniforms.amount.value = light;
      bulbs.material.uniforms.clock.value = clock;
      bulbs.material.uniforms.gust.value = gust;
    }
    this.chapel.glass.emissiveIntensity = smoothstep(3.10, 3.76, time) * 1.75;
    this.chapel.stained.emissiveIntensity = smoothstep(3.11, 3.78, time) * 1.22;
    const treeLight = smoothstep(3.06, 3.77, time);
    const twinkle = treeLight * (1 + gust * .40 + .08 * Math.sin(clock * 3.15));
    this.treeLights.material.uniforms.amount.value = twinkle * 1.15;
    this.treeLights.material.uniforms.clock.value = clock;
    this.treeLights.material.uniforms.gust.value = gust;
    this.tree.update(twinkle, camera);
    this.smoke.material.uniforms.clock.value = clock;
    this.smoke.material.uniforms.reveal.value = smoothstep(3.05, 3.8, time);

    this.railway.update(time, clock, motion, camera, this.pixels.value);
    this.snow.material.uniforms.clock.value = clock;
    this.snow.material.uniforms.reveal.value = Math.max(
      .58 * smoothstep(.24, 2.12, time) + .42 * smoothstep(3.10, 4.8, time), gust * .72
    );
    this.snow.material.uniforms.gustAge.value = this.gustAge;
    this.snow.material.uniforms.gustStrength.value = this.context.reducedMotion ? .36 : 1;
  }

  dispose() {
    disposeGroup(this.context.group);
    const { camera } = this.context;
    camera.fov = camera.aspect < .8 ? 48 : 42;
    camera.updateProjectionMatrix();
  }
}
