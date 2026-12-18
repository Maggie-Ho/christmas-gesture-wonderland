import * as THREE from 'three';
import type { SceneInputState } from '../../gesture/types';
import { makeBurst, makeRadiance } from '../../world/SceneEffects';
import { disposeGroup, smoothstep } from '../../world/visualMath';
import { makeCandyCane, makeSleighBell, makeSnowflake, makeStar, makeWrappedGift } from '../gift/keepsakes';
import type { makeFireplace } from './fireplace';

const surprises = [
  { name: 'Candy cane', make: makeCandyCane },
  { name: 'Golden star', make: makeStar },
  {
    name: 'Crimson and gold present',
    make(gold: THREE.Material) {
      const present = makeWrappedGift(new THREE.MeshPhysicalMaterial({
        color: 0xa81438, roughness: .43, sheen: .8, sheenColor: 0xed5978,
        clearcoat: .31, emissive: 0x6c0b27, emissiveIntensity: .42
      }), gold);
      present.position.y = -.36;
      const centered = new THREE.Group();
      centered.add(present);
      return centered;
    }
  },
  { name: 'Antique sleigh bell', make: makeSleighBell },
  { name: 'Crystal snowflake', make: makeSnowflake }
];

function popSurprise(index: number, origin: THREE.Vector3, side: number) {
  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xf4b957, emissive: 0xad5a16, emissiveIntensity: .40, metalness: .66,
    roughness: .24, clearcoat: .55
  });
  const { name, make } = surprises[index];
  const group = new THREE.Group();
  group.name = name;
  group.position.copy(origin);
  const model = make(gold);
  const materials = new Set<THREE.Material>();
  model.traverse(object => {
    if (object instanceof THREE.Mesh && !Array.isArray(object.material)) materials.add(object.material);
  });
  const glow = makeRadiance(0xffbc57);
  glow.position.z = .05;
  glow.scale.setScalar(.73);
  glow.renderOrder = 8;
  const gift = new THREE.Group();
  gift.add(model);
  gift.scale.setScalar(.08);
  group.add(gift, glow);
  return { group, gift, glow, materials, origin: origin.clone(), side, age: 0 };
}

export function makeStockingSurprises(
  stockings: ReturnType<typeof makeFireplace>['stockings'], camera: THREE.PerspectiveCamera, reduced: boolean
) {
  const group = new THREE.Group();
  group.name = 'Stocking surprises';
  const targets = stockings.map((stocking, i) => {
    const burst = makeBurst(95, 0xffca68, 2063 + i * 15, .45);
    burst.points.renderOrder = 10;
    group.add(burst.points);
    return { ...stocking, burst, hover: 0, springAge: 10 };
  });
  const colliders = targets.flatMap(target => target.colliders);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const origin = new THREE.Vector3();
  const hits: THREE.Intersection[] = [];
  const active: ReturnType<typeof popSurprise>[] = [];
  let next = 0;

  return {
    group,
    update(dt: number, clock: number, input: SceneInputState) {
      hits.length = 0;
      if (input.cursorNdc) {
        for (const target of targets) target.stocking.updateWorldMatrix(true, true);
        ndc.set(input.cursorNdc.x, input.cursorNdc.y);
        raycaster.setFromCamera(ndc, camera);
        raycaster.intersectObjects(colliders, false, hits);
      }
      const hovered = targets.find(target => target.colliders.some(collider => collider === hits[0]?.object));
      const clicked = (input.justPinched || input.keyboardClick) ? hovered : undefined;
      for (const target of targets) {
        target.burst.update(dt);
        target.hover = THREE.MathUtils.damp(target.hover, target === hovered ? 1 : 0, 12, dt);
        target.springAge = target === clicked ? 0 : target.springAge + dt;
        const spring = Math.exp(-target.springAge * 4.5) * Math.sin(target.springAge * 22 + .58) * .32;
        const sway = Math.sin(clock * 5 + target.side) * target.hover * .056;
        target.stocking.rotation.z = target.rest + (spring * target.side + sway) * (reduced ? .25 : 1);
        target.stocking.rotation.x = spring * (reduced ? .07 : .26);
        const edging = target.hover * (.24 + .10 * Math.sin(clock * 7)) + Math.abs(spring) * .7;
        target.rim.opacity = edging;
        target.rim.emissiveIntensity = .60 + edging * .64;
      }
      for (let i = active.length - 1; i >= 0; i--) {
        const effect = active[i];
        const age = effect.age += dt;
        if (age >= 4.25) {
          disposeGroup(effect.group);
          active.splice(i, 1);
          continue;
        }
        const launch = smoothstep(0, .58, age);
        const elastic = 1 - Math.exp(-age * 7.5) * (Math.cos(age * 12) + .60 * Math.sin(age * 12));
        const rise = THREE.MathUtils.lerp(launch, elastic, reduced ? .24 : .92);
        const float = smoothstep(.43, 1.0, age);
        const farewell = smoothstep(3.45, 4.25, age);
        const bob = Math.sin((age - .65) * 4) * .10 * float;
        effect.group.position.set(
          effect.origin.x + effect.side * (.19 * launch + Math.sin(age * 2.3) * .075 * float),
          effect.origin.y + 1.18 * rise + bob + farewell * .50,
          effect.origin.z + launch * .39
        );
        effect.gift.scale.setScalar((.08 + .58 * smoothstep(0, .33, age)) * (1 - farewell * .13));
        const spin = age * (reduced ? .56 : 2.65) * effect.side;
        effect.gift.rotation.set(.14 * Math.sin(spin), spin, .18 * Math.cos(spin));
        effect.glow.quaternion.copy(camera.quaternion);
        effect.glow.material.uniforms.amount.value = launch * (1 - farewell) * (.22 + .07 * Math.sin(age * 6));
        if (farewell > 0) for (const material of effect.materials) {
          if (!material.transparent) {
            material.transparent = true;
            material.depthWrite = false;
            material.needsUpdate = true;
          }
          material.opacity = 1 - farewell;
        }
      }
      if (!clicked) return false;

      clicked.opening.getWorldPosition(origin);
      group.worldToLocal(origin);
      clicked.burst.trigger(origin);
      const effect = popSurprise(next, origin, clicked.side);
      next = (next + 1) % surprises.length;
      active.push(effect);
      group.add(effect.group);
      return true;
    },
    triggerStocking(index: number) {
      const target = targets[((index % targets.length) + targets.length) % targets.length];
      target.stocking.updateWorldMatrix(true, true);
      target.springAge = 0;
      target.opening.getWorldPosition(origin);
      group.worldToLocal(origin);
      target.burst.trigger(origin);
      const effect = popSurprise(next, origin, target.side);
      next = (next + 1) % surprises.length;
      active.push(effect);
      group.add(effect.group);
    },
    dispose() {
      disposeGroup(group);
      active.length = 0;
    }
  };
}
