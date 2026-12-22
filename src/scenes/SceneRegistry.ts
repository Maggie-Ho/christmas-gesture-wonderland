import type { Group, PerspectiveCamera } from 'three';
import type { PhotoStore } from '../core/PhotoStore';
import type { AmbienceMode, Sound } from '../core/SoundEngine';
import type { SceneInputState } from '../gesture/types';
import { smoothstep } from '../world/visualMath';

export interface WorldTheme {
  zenith: string;
  horizon: string;
  fog: string;
  glow: string;
  accent: string;
  backdrop: string;
  alpineHorizon?: boolean;
  polarHorizon?: boolean;
  fairgroundHorizon?: boolean;
  interior?: boolean;
}

interface SceneView {
  start: readonly [number, number, number];
  settled: readonly [number, number, number];
  target: readonly [number, number, number];
  fov: (aspect: number) => number;
}

export const villageView: SceneView = {
  start: [0, 2.45, 15],
  settled: [0, 1.75, 11.2],
  target: [0, 2.35, -4],
  fov: aspect => 78 - 25 * smoothstep(.49, 1.28, aspect)
};

export const auroraView: SceneView = {
  start: [0, 2.3, 13.5], settled: [0, 1.85, 10.6], target: [0, 4.65, -14],
  fov: aspect => 76 - 15 * smoothstep(.46, 1.4, aspect)
};

export const hearthView: SceneView = {
  start: [0, 1.85, 8.8], settled: [0, 1.58, 6.6], target: [0, 1.28, -1.6],
  fov: aspect => 69 - 23 * smoothstep(.46, 1.28, aspect)
};

export const carouselView: SceneView = {
  start: [0, 1.86, 13.65], settled: [0, 1.75, 10.6], target: [0, 2.85, 0],
  fov: aspect => Math.atan(Math.max(.475, .50 / aspect)) * 360 / Math.PI
};

export interface Portal {
  numeral: string;
  title: string;
  english: string;
  ink: string;
  paper: string;
  ambience: AmbienceMode;
  theme: WorldTheme;
  entryView?: SceneView;
}

export const hubTheme: WorldTheme = {
  zenith: '#050817',
  horizon: '#173642',
  fog: '#0b172c',
  glow: '#edbd74',
  accent: '#557e93',
  backdrop: 'assets/backdrops/hub-wonderland.webp'
};

export const portals: readonly Portal[] = [
  {
    numeral: 'Ⅰ', title: '星辰粒子圣诞树', english: 'Starlight Particle Tree', ambience: 'tree', ink: '#170814', paper: '#5b2247',
    theme: { zenith: '#120715', horizon: '#5a2448', fog: '#240d21', glow: '#ffc2dc', accent: '#f486b8', backdrop: 'assets/backdrops/tree-wonderland.webp' }
  }, {
    numeral: 'Ⅱ', title: '水晶雪球小镇', english: 'Crystal Snow Globe', ambience: 'village', ink: '#0c1c33', paper: '#294f6e',
    entryView: villageView,
    theme: { zenith: '#06122b', horizon: '#37607c', fog: '#304d70', glow: '#a5dcff', accent: '#ffbe7d', backdrop: 'assets/backdrops/snowglobe-wonderland.webp', alpineHorizon: true }
  }, {
    numeral: 'Ⅲ', title: '丝绒圣诞礼盒', english: 'Velvet Gift Box', ambience: 'gift', ink: '#260819', paper: '#672138',
    theme: { zenith: '#21051b', horizon: '#66243c', fog: '#390e20', glow: '#ffd38f', accent: '#e1587b', backdrop: 'assets/backdrops/gift-wonderland.webp' }
  }, {
    numeral: 'Ⅳ', title: '极光驯鹿夜空', english: 'Aurora Sleigh Night', ambience: 'aurora', ink: '#0b102b', paper: '#2d3268',
    entryView: auroraView,
    theme: { zenith: '#050d23', horizon: '#173753', fog: '#132841', glow: '#92ffdb', accent: '#ab7cf5', backdrop: 'assets/backdrops/aurora-wonderland.webp', polarHorizon: true }
  }, {
    numeral: 'Ⅴ', title: '暖冬壁炉与八音盒', english: 'Fireside Music Box', ambience: 'fireside', ink: '#230e10', paper: '#653526',
    entryView: hearthView,
    theme: { zenith: '#1c090b', horizon: '#643f29', fog: '#3a1d17', glow: '#ffb85f', accent: '#ff7956', backdrop: 'assets/backdrops/fireside-wonderland.webp', interior: true }
  }, {
    numeral: 'Ⅵ', title: '梦幻旋转木马', english: 'Dreamy Carousel', ambience: 'carousel', ink: '#27112b', paper: '#6e3d5a',
    entryView: carouselView,
    theme: { zenith: '#1a102c', horizon: '#6e4665', fog: '#372241', glow: '#ffd8ae', accent: '#ee98c2', backdrop: 'assets/backdrops/carousel-wonderland.webp', fairgroundHorizon: true }
  }
];

export interface SceneContext {
  group: Group;
  camera: PerspectiveCamera;
  portal: Portal;
  reducedMotion: boolean;
  openBlessing: (baubleIndex: number) => void;
  photoStore?: PhotoStore;
  playCue?: (cue: Sound) => void;
  setBackLabel?: (label: string | null) => void;
  setZoomedSlot?: (slotIndex: number | null) => void;
}

export interface ISceneModule {
  update(dt: number, input: SceneInputState): void;
  handleBack?: () => boolean;
  getSceneDwellProgress?: () => number;
  directorAction?: (action: string) => void;
  dispose(): void;
}
