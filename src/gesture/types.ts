export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export type GestureType = 'NONE' | 'OPEN_PALM' | 'FIST' | 'POINT' | 'PINCH';

export interface HandFrameData {
  landmarks: Point3[][];
  handedness?: Array<Array<{ categoryName?: string; score?: number }>>;
  timestamp?: number;
}

export interface SingleHandClassification {
  gesture: GestureType;
  palmCenter: { x: number; y: number };
  indexTip: { x: number; y: number };
  palmSize: number;
  pinchRatio: number;
}

export interface GestureSnapshot {
  gesture: GestureType;
  handCount: number;
  bothOpenPalm: boolean;
  twoHandSpread: number;
  palmSteerX: number; // [-1, 1] mirrored horizontal steering for carousel orbit
  cursorNdc: { x: number; y: number } | null; // [-1, 1] WebGL NDC
  hands: SingleHandClassification[];
}

export type AppState =
  | 'HUB_IDLE'
  | 'HUB_ORBITING'
  | 'HUB_FOCUSED'
  | 'PORTAL_ENTERING'
  | 'SCENE_ACTIVE'
  | 'PORTAL_EXITING';

export interface SceneInputState {
  gesture: GestureType;
  handCount: number;
  cursorNdc: { x: number; y: number } | null;
  handVelocity: { x: number; y: number };
  justPinched: boolean;
  pointerDown: boolean;
  keyboardClick?: boolean;
  keyboardSpace?: boolean;
  interactionBlocked?: boolean;
}
