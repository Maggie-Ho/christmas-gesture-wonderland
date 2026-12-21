import type { GestureSnapshot } from './types.ts';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export interface OrbitSpeedResult {
  speed: number;
  turbo: boolean;
}

/**
 * Computes responsive Hub carousel angular velocity (rad/s) for OPEN_PALM.
 * - Single open palm: brisk base orbit (1.65 rad/s), smooth steering/reversal with NO left-side zero stall,
 *   plus horizontal flick momentum.
 * - Two open palms: turbo orbit scaling with hand separation distance.
 */
export function computeHandOrbitSpeed(hand: GestureSnapshot, handVelocityX: number): OrbitSpeedResult {
  const steer = clamp(hand.palmSteerX, -1, 1);

  if (hand.bothOpenPalm) {
    const spreadFactor = clamp((hand.twoHandSpread - 0.18) / 0.52, 0, 1);
    const dir = steer < -0.35 ? -1 : 1;
    const baseTurbo = 3.1 + spreadFactor * 1.9;
    const flick = clamp(handVelocityX * 0.9, -1.5, 1.5);
    return {
      speed: clamp(dir * baseTurbo + flick, -5.8, 5.8),
      turbo: true
    };
  }

  let base = 1.65;
  if (steer > 0.22) {
    const t = clamp((steer - 0.22) / 0.78, 0, 1);
    base = 1.65 + t * 1.9;
  } else if (steer < -0.32) {
    const t = clamp((-steer - 0.32) / 0.68, 0, 1);
    base = -(1.65 + t * 1.8);
  }

  const flick = clamp(handVelocityX * 1.15, -2.2, 2.2);
  return {
    speed: clamp(base + flick, -4.4, 4.4),
    turbo: false
  };
}
