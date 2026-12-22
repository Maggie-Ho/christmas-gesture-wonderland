import test from 'node:test';
import assert from 'node:assert/strict';
import { AppStateMachine } from '../src/core/AppStateMachine.ts';
import type { StateMachineFrameInput } from '../src/core/AppStateMachine.ts';
import type { GestureSnapshot, GestureType } from '../src/gesture/types.ts';

function step(
  machine: AppStateMachine, gesture: GestureType = 'NONE', seconds = 0.01,
  input: Partial<StateMachineFrameInput> = {}, snapshot: Partial<GestureSnapshot> = {}
) {
  const frame: StateMachineFrameInput = {
    dt: 0.01,
    snapshot: {
      gesture, handCount: gesture === 'NONE' ? 0 : 1, hands: [], cursorNdc: null,
      bothOpenPalm: false, twoHandSpread: 0, palmSteerX: 0, ...snapshot
    },
    pointedCardIndex: null, frontCardIndex: 2, mouseSpinActive: false,
    mouseHoverCardIndex: null, mousePinchOrClick: false, requestExit: false, ...input
  };
  let result = machine.step(frame);
  for (let i = 1; i < Math.round(seconds / frame.dt); i++) result = machine.step(frame);
  return result;
}

function enter(machine: AppStateMachine) {
  assert.equal(step(machine, 'NONE', 0.01, { directEnterCardIndex: 0 }).state, 'PORTAL_ENTERING');
  assert.equal(step(machine, 'NONE', 1.14).state, 'PORTAL_ENTERING');
  assert.equal(step(machine).justActivatedScene, true);
}

test('only a debounced open palm orbits the hub, with one or two hands', () => {
  for (const handCount of [1, 2]) {
    const machine = new AppStateMachine();
    const palms = { handCount, bothOpenPalm: handCount === 2, twoHandSpread: 0.9, palmSteerX: -0.6 };
    assert.equal(step(machine, 'OPEN_PALM', 0.13, {}, palms).state, 'HUB_IDLE');
    const orbit = step(machine, 'OPEN_PALM', 0.01, {}, palms);
    assert.equal(orbit.state, 'HUB_ORBITING');
    assert.equal(orbit.focusedCardIndex, null);
    const fist = step(machine, 'FIST', 0.8, { pointedCardIndex: 3 });
    assert.equal(fist.state, 'HUB_IDLE');
    assert.equal(fist.focusedCardIndex, null);
    assert.equal(fist.exitHoldProgress, 0);
  }
});

test('point brakes without a hit, focuses only its ray hit, and enters after dwell hold', () => {
  const machine = new AppStateMachine();
  step(machine, 'OPEN_PALM', 0.14);
  assert.equal(step(machine, 'POINT', 0.13, { pointedCardIndex: 3 }).state, 'HUB_ORBITING');
  const miss = step(machine, 'POINT');
  assert.equal(miss.state, 'HUB_FOCUSED');
  assert.equal(miss.focusedCardIndex, null);
  assert.equal(miss.dwellProgress, 0);
  const focused = step(machine, 'POINT', 0.01, { pointedCardIndex: 3 });
  assert.equal(focused.justFocusedCard, true);
  assert.ok(focused.dwellProgress > 0 && focused.dwellProgress < 0.05);
  const mid = step(machine, 'POINT', 0.5, { pointedCardIndex: 3 });
  assert.equal(mid.state, 'HUB_FOCUSED');
  assert.equal(mid.focusedCardIndex, 3);
  assert.ok(mid.dwellProgress > 0.4 && mid.dwellProgress < 0.5);
  // Brief fingertip miss preserves focus & dwell within dwellGraceSec (0.22s)
  const jitter = step(machine, 'POINT', 0.15, { pointedCardIndex: null });
  assert.equal(jitter.state, 'HUB_FOCUSED');
  assert.equal(jitter.focusedCardIndex, 3);
  assert.ok(jitter.dwellProgress > 0.4);
  // Switching cards resets dwell progress
  const switched = step(machine, 'POINT', 0.01, { pointedCardIndex: 4 });
  assert.equal(switched.focusedCardIndex, 4);
  assert.ok(switched.dwellProgress < 0.05);
  // Holding through pointDwellSec (1.15s) enters the pointed card automatically
  const entering = step(machine, 'POINT', 1.14, { pointedCardIndex: 4 });
  assert.equal(entering.state, 'PORTAL_ENTERING');
  assert.equal(entering.activeSceneIndex, 4);
  assert.equal(entering.justEnteredPortal, true);
  assert.equal(entering.dwellProgress, 0);
});

test('pinch confirms existing focus after a 65 ms rising edge and cannot acquire a target', () => {
  const machine = new AppStateMachine();
  const unfocused = step(machine, 'PINCH', 0.5, { pointedCardIndex: 3 });
  assert.equal(unfocused.state, 'HUB_IDLE');
  assert.equal(unfocused.focusedCardIndex, null);
  step(machine, 'POINT', 0.5, { pointedCardIndex: 3 });
  assert.equal(step(machine, 'PINCH', 0.06, { pointedCardIndex: 5 }).state, 'HUB_FOCUSED');
  const entering = step(machine, 'PINCH', 0.005, { dt: 0.005, pointedCardIndex: 5 });
  assert.equal(entering.state, 'PORTAL_ENTERING');
  assert.equal(entering.activeSceneIndex, 3);
  assert.equal(entering.justEnteredPortal, true);
  assert.equal(entering.justPinched, false);
  assert.equal(step(machine, 'PINCH', 1.14).state, 'PORTAL_ENTERING');
  assert.equal(step(machine, 'PINCH').state, 'SCENE_ACTIVE');
  assert.equal(step(machine, 'PINCH', 0.5).justPinched, false);
});

test('a pinch within 650 ms confirms the last card after the ray misses and the hand closes', () => {
  const machine = new AppStateMachine();
  step(machine, 'POINT', 0.14, { pointedCardIndex: 3 });
  assert.equal(step(machine, 'POINT', 0.45).focusedCardIndex, null);
  step(machine, 'NONE', 0.04);
  const entering = step(machine, 'PINCH', 0.07);
  assert.equal(entering.state, 'PORTAL_ENTERING');
  assert.equal(entering.activeSceneIndex, 3);
  assert.equal(entering.justEnteredPortal, true);
});

test('a pinch after more than 700 ms without focus does not enter a card', () => {
  const machine = new AppStateMachine();
  step(machine, 'POINT', 0.14, { pointedCardIndex: 3 });
  assert.equal(step(machine, 'POINT', 0.72).focusedCardIndex, null);
  const pinch = step(machine, 'PINCH', 0.07);
  assert.equal(pinch.state, 'HUB_IDLE');
  assert.equal(pinch.activeSceneIndex, null);
  assert.equal(pinch.justEnteredPortal, false);
});

test('open-palm orbiting clears the focus grace window and dwell progress', () => {
  const machine = new AppStateMachine({ gestureDebounceSec: 0.08 });
  step(machine, 'POINT', 0.3, { pointedCardIndex: 3 });
  const orbiting = step(machine, 'OPEN_PALM', 0.08);
  assert.equal(orbiting.state, 'HUB_ORBITING');
  assert.equal(orbiting.dwellProgress, 0);
  assert.equal(step(machine, 'POINT', 0.08).focusedCardIndex, null);
  assert.equal(step(machine, 'PINCH', 0.07).activeSceneIndex, null);
});

test('only scene pinches produce a light click, once per fresh edge with cooldown', () => {
  const machine = new AppStateMachine();
  enter(machine);
  assert.equal(step(machine, 'PINCH', 0.06).justPinched, false);
  assert.equal(step(machine, 'PINCH').justPinched, true);
  assert.equal(step(machine, 'PINCH', 0.1).justPinched, false);
  step(machine);
  assert.equal(step(machine, 'PINCH', 0.07).justPinched, false);
  assert.equal(step(machine, 'PINCH', 0.5).justPinched, false);
  step(machine);
  assert.equal(step(machine, 'PINCH', 0.07).justPinched, true);
  assert.equal(step(machine, 'NONE', 0.01, { mousePinchOrClick: true }).justPinched, true);
});

test('one or two open palms and pointing never exit a scene; a continuous 600 ms fist does', () => {
  const machine = new AppStateMachine();
  enter(machine);
  assert.equal(step(machine, 'OPEN_PALM', 1.2).state, 'SCENE_ACTIVE');
  assert.equal(step(machine, 'OPEN_PALM', 1.2, {}, {
    bothOpenPalm: true, twoHandSpread: 0.92, handCount: 2
  }).exitHoldProgress, 0);
  assert.equal(step(machine, 'POINT', 1.2, { pointedCardIndex: 4 }).state, 'SCENE_ACTIVE');
  const partial = step(machine, 'FIST', 0.3);
  assert.equal(partial.state, 'SCENE_ACTIVE');
  assert.ok(Math.abs(partial.exitHoldProgress - 0.5) < 1e-8);
  assert.equal(step(machine).exitHoldProgress, 0);
  assert.equal(step(machine, 'FIST', 0.59).state, 'SCENE_ACTIVE');
  const exiting = step(machine, 'FIST');
  assert.equal(exiting.state, 'PORTAL_EXITING');
  assert.equal(exiting.exitHoldProgress, 1);
  assert.equal(step(machine, 'NONE', 0.84).state, 'PORTAL_EXITING');
  const hub = step(machine);
  assert.equal(hub.state, 'HUB_IDLE');
  assert.equal(hub.activeSceneIndex, null);
  assert.equal(hub.justExitedPortal, true);
});

test('pointer and keyboard fallback can orbit, focus, enter, and exit immediately', () => {
  const machine = new AppStateMachine();
  assert.equal(step(machine, 'NONE', 0.01, { mouseSpinActive: true }).state, 'HUB_ORBITING');
  assert.equal(step(machine, 'NONE', 0.01, { mouseHoverCardIndex: 5 }).focusedCardIndex, 5);
  assert.equal(step(machine, 'NONE', 0.01, { mousePinchOrClick: true }).state, 'HUB_IDLE');
  assert.equal(step(machine, 'NONE', 0.01, {
    mouseHoverCardIndex: 5, mousePinchOrClick: true
  }).activeSceneIndex, 5);
  assert.equal(step(machine, 'NONE', 1.15).state, 'SCENE_ACTIVE');
  assert.equal(step(machine, 'NONE', 0.01, { requestExit: true }).state, 'PORTAL_EXITING');
});

test('scene back intercept consumes button and fist exits and waits for a fresh fist', () => {
  const machine = new AppStateMachine();
  enter(machine);
  let calls = 0;
  const intercept = { onBeforeExit: () => { calls++; return true; } };
  assert.equal(step(machine, 'NONE', .01, { ...intercept, requestExit: true }).state, 'SCENE_ACTIVE');
  const held = step(machine, 'FIST', 1.8, intercept);
  assert.equal(held.state, 'SCENE_ACTIVE');
  assert.equal(held.exitHoldProgress, 0);
  assert.equal(calls, 2);
  step(machine, 'FIST', .9);
  assert.equal(machine.getState(), 'SCENE_ACTIVE');
  step(machine);
  assert.equal(step(machine, 'FIST', .6).state, 'PORTAL_EXITING');
});

test('switching an active scene or replaying it requests a fresh activation', () => {
  const machine = new AppStateMachine();
  enter(machine);
  const switched = step(machine, 'NONE', 0.01, { switchSceneIndex: 5 });
  assert.equal(switched.state, 'SCENE_ACTIVE');
  assert.equal(switched.activeSceneIndex, 5);
  assert.equal(switched.justActivatedScene, true);
  assert.equal(step(machine, 'NONE', 0.01, { switchSceneIndex: 5 }).justActivatedScene, true);
  const exiting = step(machine, 'NONE', 0.01, { switchSceneIndex: 4, requestExit: true });
  assert.equal(exiting.state, 'PORTAL_EXITING');
  assert.equal(exiting.activeSceneIndex, 5);
  assert.equal(exiting.justActivatedScene, false);
});
