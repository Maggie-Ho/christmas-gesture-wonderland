import type { SceneInputState } from '../gesture/types';
import { disposeGroup, smoothstep } from '../world/visualMath';
import { LookAround, restingInput } from './LookAround';
import { hearthView, type ISceneModule, type SceneContext } from './SceneRegistry';
import { makeHearthFire, type HearthState } from './hearth/atmosphere';
import { makeCandles, makeMusicBox } from './hearth/clockwork';
import { makeFireplace } from './hearth/fireplace';
import { makeCabinRoom } from './hearth/room';
import { makeStockingSurprises } from './hearth/stockingSurprises';
import { makeWalnutMaps } from './hearth/surfaceMaps';

export class MusicBoxScene implements ISceneModule {
  private readonly state: HearthState = {
    clock: { value: 0 }, firelight: { value: 0 }, gust: { value: 0 }, melody: { value: 0 }, noteAge: { value: 10 }
  };
  private readonly candles = makeCandles(this.state.clock);
  private readonly fire = makeHearthFire(this.state);
  private readonly hearth;
  private readonly musicBox;
  private readonly surprises;
  private readonly look: LookAround;
  private time: number;
  private turns = 0;
  private cueStarted = false;
  private emberAge = 8;

  constructor(private readonly context: SceneContext) {
    const wood = makeWalnutMaps();
    this.hearth = makeFireplace(wood.trim);
    this.musicBox = makeMusicBox(wood.trim);
    this.surprises = makeStockingSurprises(this.hearth.stockings, context.camera, context.reducedMotion);
    const room = makeCabinRoom(this.state.clock, this.state.firelight, wood);
    context.group.name = 'Scene 05 · Cabin hearth and music box';
    context.group.add(room, this.hearth.group, this.candles.group, this.musicBox.group, this.fire.group, this.surprises.group);
    this.look = new LookAround(context.camera, hearthView, 1.4, {
      yaw: .45, lowPitch: -.14, highPitch: .22, floor: 1.54, sway: .36, lean: .69
    });
    this.time = context.reducedMotion ? 4.5 : 0;
    this.update(0, restingInput);
  }

  update(dt: number, input: SceneInputState) {
    this.time += dt;
    const time = this.time;
    const reduced = this.context.reducedMotion;
    const motion = reduced ? .22 : 1;
    this.state.clock.value += dt * motion;
    this.state.noteAge.value += dt;
    this.emberAge += dt;
    this.look.update(dt, time, input, reduced, this.state.gust.value * (reduced ? 0 : .72));
    const clock = this.state.clock.value;
    const click = input.justPinched || input.keyboardClick;
    const stockingClick = this.surprises.update(dt, clock, input);
    const entranceCue = !this.cueStarted && time >= 3.17;
    if (entranceCue) this.cueStarted = true;
    if (stockingClick) this.context.playCue?.('stockingBoing');
    else if (click || entranceCue) this.context.playCue?.('musicbox');
    if (click && !stockingClick) {
      this.state.noteAge.value = 0;
      this.emberAge = 0;
    }
    const gust = (1 - smoothstep(.16, 2.26, this.emberAge)) * smoothstep(0, .17, this.emberAge);
    this.state.gust.value = gust;
    const ignite = smoothstep(.9, 2.2, time);
    const flicker = 1 + Math.sin(clock * 9.4) * .078 + Math.sin(clock * 17.3 + .6) * .048 + Math.cos(clock * 4.5) * .059;
    this.state.firelight.value = ignite * flicker * (1 + gust * .28);
    this.hearth.log.emissiveIntensity = this.state.firelight.value * .33;
    this.hearth.coal.emissiveIntensity = this.state.firelight.value * .83;
    this.fire.light.intensity = this.state.firelight.value * 10.3;
    this.fire.light.position.x = Math.sin(clock * 5.2) * .20;
    this.fire.hearthBounce.intensity = this.state.firelight.value * 5.4;
    this.fire.haze.material.uniforms.amount.value = ignite * flicker * .079;
    this.fire.mantelLight.intensity = smoothstep(1.8, 3, time) * (5.4 + gust * .80);
    this.fire.rugLight.intensity = this.state.firelight.value * 26;

    for (const [i, { flame, halo, light, amount }] of this.candles.candles.entries()) {
      const start = 1.80 + i * .188;
      const burn = smoothstep(start, start + .258, time);
      amount.value = burn * (.90 + .10 * Math.sin(clock * 8.1 + i * 3.1) + gust * .14);
      light.intensity = amount.value * .48;
      halo.material.uniforms.amount.value = amount.value * .67;
      halo.quaternion.copy(this.context.camera.quaternion);
      flame.quaternion.copy(this.context.camera.quaternion);
    }
    this.candles.wax.emissiveIntensity = .04 + .16 * smoothstep(1.8, 3, time);
    const open = smoothstep(2.7, 4.5, time);
    this.turns += dt * (2.1 + gust * .62) * open * motion;
    this.musicBox.update(open, this.turns, this.context.camera.quaternion, clock);
    this.state.melody.value = smoothstep(3.25, 4.5, time);
  }

  directorAction(action: string) {
    if (action === 'pop-stocking-left') {
      this.surprises.triggerStocking(0);
      this.context.playCue?.('stockingBoing');
    } else if (action === 'pop-stocking-right') {
      this.surprises.triggerStocking(1);
      this.context.playCue?.('stockingBoing');
    }
  }

  dispose() {
    this.surprises.dispose();
    disposeGroup(this.context.group);
  }
}
