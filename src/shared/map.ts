// Three O'Clock Farm. One list of objects drives rendering, movement and visibility.
// Axes: +X right, +Z toward the entrance, Y up. Units are metres.
import { ALL_MASK, bit, BUFFALO, CAT, CHICKEN, DOG, DUCK, GOAT, GOOSE, PIG, RABBIT, SHEEP } from './species.ts';

/** Boxes are [localX, localZ, width(x), depth(z), height, perch level?]. */
export interface KindDef {
  boxes?: readonly (readonly [number, number, number, number, number, number?])[];
  /** Cylinder: [radius, height]. */
  circle?: readonly [number, number];
  /** Blocks the camera lens and the eye. Thin rails do not. */
  sight: boolean;
  /** Who can stand on top: 1 = goats and cats, 2 = only cats. */
  perch?: 1 | 2;
  /** Bodies with a radius up to this slip through. */
  passR?: number;
  /** Nobody bumps into it, but it hides what is behind (corn). */
  soft?: boolean;
  /** Stands over water: swimmers pass below. */
  over?: boolean;
}

export const KINDS = {
  fence: { boxes: [[0, 0, 2, 0.14, 1.0]], sight: false },
  fenceGap: { boxes: [[0, 0, 2, 0.14, 1.0]], sight: false, passR: 0.21 },
  hedge: { boxes: [[0, 0, 4, 0.9, 1.5]], sight: true },
  haystack: { circle: [1.65, 2.7], sight: true },
  bale: { boxes: [[0, 0, 1.3, 0.75, 0.62]], sight: true, perch: 1 },
  baleStack: { boxes: [[0, 0, 2.6, 0.8, 1.24]], sight: true, perch: 2 },
  trough: { boxes: [[0, 0, 2.2, 0.66, 0.42]], sight: true },
  coopTray: { boxes: [[0, 0, 1.5, 0.4, 0.14]], sight: false },
  bucket: { circle: [0.24, 0.36], sight: false },
  barrel: { circle: [0.36, 0.95], sight: true },
  crates: { boxes: [[0, 0, 1.5, 1.0, 1.5]], sight: true, perch: 2 },
  well: { circle: [0.85, 0.95], sight: true },
  tree: { circle: [0.34, 3], sight: true },
  bush: { circle: [0.62, 0.95], sight: true },
  sunflowers: { boxes: [[0, 0, 4, 0.6, 1.75]], sight: true },
  pumpkin: { circle: [0.3, 0.42], sight: false },
  woodpile: { boxes: [[0, 0, 2.4, 0.8, 1.1]], sight: true, perch: 2 },
  coop: { boxes: [[0, 0, 3.2, 2.4, 2.5]], sight: true },
  scarecrow: { circle: [0.16, 2], sight: false },
  /** Posts at x = ±2.9, sign board above. */
  gate: { boxes: [[-2.9, 0, 0.36, 0.36, 3.6], [2.9, 0, 0.36, 0.36, 3.6]], sight: true },
  /** 12 (x) × 10 (z). East door faces the yard, north door faces the coop. */
  barn: {
    boxes: [
      [5.85, -3.25, 0.3, 3.5, 3.4], [5.85, 3.25, 0.3, 3.5, 3.4],   // east wall, 3 m door in the middle
      [-5.85, 0, 0.3, 10, 3.4],                                    // west wall
      [0, 4.85, 12, 0.3, 3.4],                                     // south wall
      [-3.6, -4.85, 4.8, 0.3, 3.4], [3.6, -4.85, 4.8, 0.3, 3.4],   // north wall, 2.4 m door
      [-3.4, 1.2, 0.16, 3.4, 1.35], [0.2, 2.9, 0.16, 3.6, 1.35],   // stall partitions
    ],
    sight: true,
  },
  waterTower: { sight: false },
  silo: { sight: false },
  // --- the new ground ---
  /** Walked along z. Only the rails are in the way. */
  bridge: { boxes: [[-1.55, 0, 0.12, 6.4, 0.85], [1.55, 0, 0.12, 6.4, 0.85]], sight: false, over: true },
  corn: { boxes: [[0, 0, 4, 1, 2.1]], sight: true, soft: true },
  windmill: { circle: [2.1, 8.5], sight: true },
  stallRed: { boxes: [[0, 0, 3, 1.1, 1.0]], sight: true },
  stallBlue: { boxes: [[0, 0, 3, 1.1, 1.0]], sight: true },
  /** The bonnet (front half) is flat enough to stand on. */
  tractor: { boxes: [[0, 0.68, 1.5, 1.34, 1.05, 1], [0, -0.68, 1.5, 1.34, 1.7]], sight: true },
  tyres: { circle: [0.62, 0.72], sight: true, perch: 1 },
  harrow: { boxes: [[0, 0, 2.2, 1.1, 0.7]], sight: false },
  watchtower: { boxes: [[-1.1, -1.1, 0.24, 0.24, 3], [1.1, -1.1, 0.24, 0.24, 3], [-1.1, 1.1, 0.24, 0.24, 3], [1.1, 1.1, 0.24, 0.24, 3]], sight: false },
  /** The front metre is an open porch. */
  shed: { boxes: [[0, -0.5, 3.2, 1.4, 2.7], [-1.5, 1.1, 0.14, 0.14, 2.3], [1.5, 1.1, 0.14, 0.14, 2.3]], sight: true },
  sideGate: { boxes: [[0, 0, 2.8, 0.16, 1.1]], sight: false },
  burrow: { circle: [0.5, 0.34], sight: false, passR: 0.21 },
  trapcam: { circle: [0.1, 1.3], sight: false },
  bellPost: { circle: [0.11, 1.95], sight: false },
  nest: { sight: false },
  carrotBed: { sight: false },
  loosePost: { circle: [0.08, 1.05], sight: false },
  rubPost: { circle: [0.13, 1.15], sight: false },
  loudspeaker: { circle: [0.1, 3.1], sight: false },
  sprinkler: { circle: [0.16, 0.45], sight: false },
  pinwheel: { circle: [0.06, 1.7], sight: false },
  meetSign: { circle: [0.07, 1.8], sight: false },
  bowl: { sight: false },
  cushion: { sight: false },
} as const satisfies Record<string, KindDef>;
export type Kind = keyof typeof KINDS;

export interface MapObject { kind: Kind; x: number; z: number; rot: number; /** cosmetic seed */ v: number }

/** Movement/visibility volume in world space. */
export interface Collider {
  box: boolean;
  x: number; z: number;
  hw: number; hd: number; cos: number; sin: number;
  r: number; h: number;
  sight: boolean; perch: number; passR: number; soft: boolean; over: boolean;
  /** Bounding radius for a cheap reject. */
  br: number;
}

export type FoodKind = 'trough' | 'grass' | 'dirt' | 'water' | 'tray' | 'hay' | 'bed' | 'bowl' | 'spill' | 'grain';
export interface FoodSpot { id: number; kind: FoodKind; x: number; z: number; r: number; /** bit per species */ mask: number }
/** Cats do not touch what comes off a cart. */
export const FEED_MASK = ALL_MASK & ~bit(CAT);
const MASK: Record<FoodKind, number> = {
  trough: FEED_MASK, spill: FEED_MASK, grain: FEED_MASK,
  tray: bit(CHICKEN, DUCK, GOOSE, RABBIT), grass: bit(CHICKEN, GOAT, GOOSE, SHEEP, BUFFALO, RABBIT), dirt: bit(CHICKEN, PIG), water: bit(DUCK),
  hay: bit(GOAT, SHEEP, BUFFALO, RABBIT), bed: bit(PIG, GOAT, RABBIT), bowl: bit(CAT, DOG),
};

/** Places where something can be done by holding a key. */
export type SpotKind = 'nest' | 'bed' | 'rope' | 'post' | 'porch' | 'latch' | 'deep' | 'wallow' | 'print' | 'high' | 'meet' | 'dig' | 'wagon' | 'bell' | 'trap' | 'stick' | 'herd';
export interface Spot { id: number; kind: SpotKind; x: number; z: number; r: number; /** which way the thing faces, where that matters */ rot: number; /** perch level, for high places */ lvl: number }

export interface Rect { x0: number; x1: number; z0: number; z1: number }
/** `who`: species that like to live there. */
export interface Zone { key: string; x: number; z: number; r: number; who: number }
export interface Burrow { x: number; z: number; yaw: number; /** index of the other end */ to: number }
export interface Post { x: number; z: number; yaw: number }

/** How much of the farm is open: 0 = two players, 1 = three to five, 2 = all of it. */
export type Yard = 0 | 1 | 2;
export const YARDS: readonly Yard[] = [0, 1, 2];

export interface FarmMap {
  yard: Yard;
  bounds: Rect;
  objects: MapObject[];
  colliders: Collider[];
  food: FoodSpot[];
  spots: Spot[];
  zones: Zone[];
  /** Where herds like to lie down. */
  rests: { x: number; z: number }[];
  /** Roads of the feed carts. */
  routes: readonly Route[];
  burrows: Burrow[];
  traps: Post[];
  /** Foot of the watchtower. */
  tower: Post;
  bike: Post;
  /** The hay wagon stands at one of these. null = not in this yard. */
  wagon: readonly [Post, Post] | null;
  farmerStart: { x: number; z: number; yaw: number };
  /** Autumn: heaps of leaves. Nobody bumps into them, but they hide whoever is low enough. Empty the rest of the year. */
  leaves: readonly Collider[];
}
/** A heap of leaves: how wide, how high, and through how much of it one can see (m). */
export const LEAF = { r: 1.1, h: 0.7, see: 0.65 } as const;
/** Under the trees where there are any, on no path, and never within three metres of anything that somebody has to do. */
export const LEAVES: readonly (readonly [number, number])[] = [
  [24.4, 12], [-8.6, 15.8], [-9, -16.2], [19, -7.4], [28.2, -3],
  [-34.4, 22.6], [22.4, 25], [28.6, -21], [-27, -8],
  [42, 29], [-44, 32.6], [-36.4, -32.8], [39, -28], [-17, 32],
];

export const BOUNDS: readonly Rect[] = [{ x0: -13, x1: 35, z0: -20, z1: 18 }, { x0: -38, x1: 38, z0: -30, z1: 30 }, { x0: -48, x1: 48, z0: -38, z1: 38 }];
export const FULL = BOUNDS[2];
export const POND = { x: 20, z: 3, rx: 8.5, rz: 6.5 } as const;
/** Half the width of the stream. */
export const STREAM_HW = 1.5;
/** Both start inside the lake and leave the farm. */
export const STREAMS: readonly (readonly (readonly [number, number])[])[] = [
  [[21, -1], [23.5, -8], [22.5, -14], [25, -20.5], [23.4, -29], [26, -44]],
  [[19, 7], [17.6, 12], [18.2, 18], [15.8, 26], [17.4, 33], [15.6, 44]],
];
export const BRIDGE = { w: 1.49, l: 3.2 } as const;
/** `rot`: walking direction across. */
export const BRIDGES: readonly Post[] = [{ x: 22.95, z: -11.3, yaw: Math.atan2(6, -1) }, { x: 17.88, z: 14.8, yaw: Math.atan2(6, -0.6) }];
export const MUD = { x: 31, z: -13.5, r: 3 } as const;
export const CART = { hw: 0.62, hd: 1.0, h: 1.5 } as const;
export const WAGON = { hw: 0.85, hd: 1.5, h: 1.8 } as const;
export const GATE = { x: 0, z: 15.5 } as const;
/** Where "Quitting Time" makes everybody look. */
export const BARN_DOOR = { x: -14, z: -2 } as const;
export const LOBBY_SPAWN = { x: 0, z: 18.2, yaw: Math.PI } as const;

export function makeCollider(x: number, z: number, rot: number, w: number, d: number, h: number, def: KindDef, perch: number = def.perch ?? 0): Collider {
  return {
    box: true, x, z, hw: w / 2, hd: d / 2, cos: Math.cos(rot), sin: Math.sin(rot), r: 0, h,
    sight: def.sight, perch, passR: def.passR ?? 0, soft: !!def.soft, over: !!def.over, br: Math.hypot(w, d) / 2,
  };
}

/** Same rotation convention as Object3D.rotation.y. */
export const rotX = (x: number, z: number, rot: number): number => x * Math.cos(rot) + z * Math.sin(rot);
export const rotZ = (x: number, z: number, rot: number): number => -x * Math.sin(rot) + z * Math.cos(rot);

function collidersFor(o: MapObject): Collider[] {
  const def: KindDef = KINDS[o.kind];
  if (def.circle) {
    const [r, h] = def.circle;
    return [{ box: false, x: o.x, z: o.z, hw: 0, hd: 0, cos: 1, sin: 0, r, h, sight: def.sight, perch: def.perch ?? 0, passR: def.passR ?? 0, soft: false, over: false, br: r }];
  }
  return (def.boxes ?? []).map(([lx, lz, w, d, h, p]) =>
    makeCollider(o.x + rotX(lx, lz, o.rot), o.z + rotZ(lx, lz, o.rot), o.rot, w, d, h, def, p ?? def.perch ?? 0));
}

// ------------------------------------------------------------------ water
interface Seg { ax: number; az: number; dx: number; dz: number; l2: number }
const SEGS: Seg[] = STREAMS.flatMap((s) => s.slice(1).map(([x, z], i) => { const [ax, az] = s[i], dx = x - ax, dz = z - az; return { ax, az, dx, dz, l2: dx * dx + dz * dz }; }));
const near = { x: 0, z: 0, d: 0 };
/** Nearest point on the middle line of the stream. The result is reused by the next call. */
export function streamAt(x: number, z: number): { x: number; z: number; d: number } {
  near.d = Infinity;
  for (const s of SEGS) {
    const k = Math.min(1, Math.max(0, ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2)), px = s.ax + s.dx * k, pz = s.az + s.dz * k, d = Math.hypot(x - px, z - pz);
    if (d < near.d) { near.x = px; near.z = pz; near.d = d; }
  }
  return near;
}
/** On the planks, where the stream is no obstacle and no water. */
export function onBridge(x: number, z: number): boolean {
  for (const b of BRIDGES) { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.yaw), s = Math.sin(b.yaw); if (Math.abs(dx * c - dz * s) < BRIDGE.w && Math.abs(dx * s + dz * c) < BRIDGE.l) return true; }
  return false;
}
/** Near enough to the stream to have to measure. */
export const byStream = (x: number): boolean => x > 11 && x < 31;
/** The lake alone. */
export const inPond = (x: number, z: number, grow = 0): boolean => ((x - POND.x) / (POND.rx + grow)) ** 2 + ((z - POND.z) / (POND.rz + grow)) ** 2 < 1;
export const inWater = (x: number, z: number, grow = 0): boolean => inPond(x, z, grow) || (byStream(x) && streamAt(x, z).d < STREAM_HW + grow && !onBridge(x, z));
export const inMud = (x: number, z: number): boolean => (x - MUD.x) ** 2 + (z - MUD.z) ** 2 < MUD.r * MUD.r;

// ------------------------------------------------------------------ the farm
/** Closest pairs of holes. Ends that lie outside an open yard close the whole pair. */
const HOLES: readonly (readonly [Post, Post])[] = [
  [{ x: -10.6, z: -15.4, yaw: 1.2 }, { x: 30.6, z: -4.6, yaw: 0.4 }],
  [{ x: -34.6, z: 9.6, yaw: 1.9 }, { x: -7.4, z: -27.2, yaw: 0.6 }],
  [{ x: 43.4, z: 15.4, yaw: -1.6 }, { x: -44.6, z: -12.6, yaw: 1.4 }],
];
const TRAPS: readonly Post[] = [{ x: 11.2, z: -5.6, yaw: -1.9 }, { x: -12.2, z: 10.6, yaw: 2.5 }, { x: 29.2, z: 10.4, yaw: -2.9 }];
const TOWER: Post = { x: 12, z: 12.2, yaw: Math.PI };
const BIKE: Post = { x: -4.6, z: 12.9, yaw: 1.3 };
const WAGONS: readonly [Post, Post] = [{ x: -3.4, z: -24.6, yaw: Math.PI / 2 }, { x: 4.4, z: -24.6, yaw: Math.PI / 2 }];
const BELLS: readonly Post[] = [{ x: -34.2, z: -26.4, yaw: 0.6 }, { x: 34.4, z: 27, yaw: -2.4 }];
const NESTS: readonly Post[] = [{ x: -6.3, z: -7.2, yaw: 0 }, { x: 2.8, z: -7.4, yaw: 0 }, { x: 28.8, z: -6.8, yaw: 0 }, { x: -23.6, z: -15.4, yaw: 0 }, { x: -24.4, z: 0, yaw: 0 }, { x: 34.6, z: 20, yaw: 0 }, { x: -41.4, z: -19, yaw: 0 }, { x: 41, z: 4.6, yaw: 0 }];
const BEDS: readonly Post[] = [{ x: -30.4, z: 14.4, yaw: 0.05 }, { x: -30.2, z: 17.6, yaw: -0.05 }, { x: -24.4, z: 21.8, yaw: 0.1 }, { x: -18.4, z: 21.6, yaw: -0.08 }, { x: 7.6, z: -17.4, yaw: 0.1 }, { x: 11.2, z: -17.2, yaw: 0 }, { x: 9.2, z: -19.1, yaw: 0.04 }];
const POSTS: readonly Post[] = [{ x: 12.8, z: -9.4, yaw: 0 }, { x: -11.6, z: 7.8, yaw: 0 }, { x: 33.6, z: -5.2, yaw: 0 }, { x: -33.6, z: -9.4, yaw: 0 }, { x: 36, z: 11.6, yaw: 0 }, { x: -8.6, z: 24.4, yaw: 0 }, { x: 44, z: -14, yaw: 0 }, { x: -44, z: 20, yaw: 0 }];
const SIDE_GATES: readonly Post[] = [{ x: 31, z: -7.2, yaw: 0 }, { x: -13, z: -12, yaw: Math.PI / 2 }, { x: 31, z: 12.6, yaw: 0 }, { x: -36.4, z: -18, yaw: Math.PI / 2 }];
const DIGS: readonly Post[] = [{ x: 9.8, z: -13.6, yaw: 0 }, { x: 33.4, z: 3.2, yaw: 0 }, { x: -9.4, z: 1.8, yaw: 0 }, { x: -35, z: -2.4, yaw: 0 }, { x: -15.4, z: -25, yaw: 0 }, { x: 35.4, z: 24, yaw: 0 }, { x: 10.6, z: 27.4, yaw: 0 }, { x: 42.4, z: -22, yaw: 0 }, { x: -42.4, z: 27, yaw: 0 }];
const MEETS: readonly Post[] = [{ x: -13.4, z: 26.4, yaw: 2.6 }, { x: 27.4, z: 25.4, yaw: -2.6 }, { x: 9, z: 6.4, yaw: -2 }, { x: -31.6, z: -21.4, yaw: 0.5 }];
const PRINTS: readonly (readonly [number, number])[] = [[3.4, -3], [8.8, 2.6], [-4, 9.4], [33, 7], [26.6, -17.4], [13.4, -14.4], [26.8, -9.6], [32.8, -5.6], [-28.8, -11], [-17.4, -24.2], [27.4, 20.6], [-22, 27], [40, 9], [-40, 2]];
const DEEPS: readonly (readonly [number, number])[] = [[15.6, 1.2], [24.6, 5], [20.4, 6.4], [21.4, -0.6]];
/** Under trees there is always something to carry about. */
const STICKS: readonly (readonly [number, number])[] = [[28.2, -16.6], [13.2, 19.8], [5, 20.4], [-16.4, -17.4], [-29, -5.2], [-32, 20.4], [25.6, 17.6], [32.4, 22], [-44.2, 16], [44.4, -17.4], [-6.4, 19], [13.6, -16.2]];
const SPRINKLERS: readonly (readonly [number, number])[] = [[-21.4, 18.6], [-5.6, -4.4], [8.6, -6.4], [10.4, 15.6], [34, 7.2], [28, 26.4], [-31, -8.6], [39, -12.4], [-38.8, -16.6], [-38.6, 24.6]];
const BOWLS: readonly Post[] = [{ x: 3.4, z: 13.4, yaw: 0 }, { x: 10.8, z: -7.6, yaw: 0 }, { x: 31.8, z: 1, yaw: 0 }, { x: -33.2, z: 5.6, yaw: 0 }, { x: -41.6, z: 9.6, yaw: 0 }, { x: -7.4, z: -1.6, yaw: 0 }, { x: -37.4, z: -23.6, yaw: 0 }, { x: 39.6, z: 7, yaw: 0 }, { x: -24, z: -7.8, yaw: 0 }];
const CUSHIONS: readonly Post[] = [{ x: 7.4, z: 9.6, yaw: 0.4 }, { x: 29.8, z: 7.6, yaw: 1 }, { x: -13.2, z: 2.9, yaw: 0 }, { x: -28.4, z: 8.4, yaw: 2 }, { x: 39.2, z: -6.4, yaw: 0.7 }, { x: -38.8, z: 13.4, yaw: 1.4 }];

function buildObjects(yard: Yard): MapObject[] {
  const out: MapObject[] = [];
  let v = 7;
  const put = (kind: Kind, x: number, z: number, rot = 0): void => { v = (v * 16807) % 2147483647; out.push({ kind, x, z, rot, v: v % 997 }); };
  const all = (kind: Kind, at: readonly Post[]): void => { for (const p of at) put(kind, p.x, p.z, p.yaw); };
  /** A run of 2 m fence modules. `gaps` lists module indices with a chicken hole. */
  const fence = (x0: number, z0: number, x1: number, z1: number, gaps: number[] = []): void => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2));
    const rot = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      put(gaps.includes(i) ? 'fenceGap' : 'fence', x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, rot);
    }
  };

  // Perimeter (the play bounds do the blocking; the fence is the reason why).
  const f = FULL;
  fence(f.x0 - 0.5, f.z0 - 0.5, 23, f.z0 - 0.5); fence(27, f.z0 - 0.5, f.x1 + 0.5, f.z0 - 0.5);
  fence(f.x0 - 0.5, f.z0 - 0.5, f.x0 - 0.5, f.z1 + 0.5); fence(f.x1 + 0.5, f.z0 - 0.5, f.x1 + 0.5, f.z1 + 0.5);
  fence(f.x0 - 0.5, f.z1 + 0.5, 14, f.z1 + 0.5); fence(18.5, f.z1 + 0.5, f.x1 + 0.5, f.z1 + 0.5);

  // Backdrop.
  put('waterTower', 5.5, -47); put('silo', -31, -44, 0.3);

  // Entrance gate with the sign, and what the Farmer keeps there.
  put('gate', GATE.x, GATE.z);
  fence(-7.3, GATE.z, -3.3, GATE.z, [1]); fence(3.3, GATE.z, 7.3, GATE.z, [0]);
  put('watchtower', TOWER.x, TOWER.z, TOWER.yaw); put('loudspeaker', 3.9, 16.4);

  // Yard.
  put('trough', -3, 4.4, 0.12); put('trough', 1.4, -5.2, -0.1);
  put('well', 4.3, 10.2); put('bucket', 5.7, 10.7);
  put('bale', -8.2, 6.6, 0.35); put('bale', -6.7, 8.6, -0.5); put('baleStack', -9.4, 11.6, 0.1);
  put('barrel', -11.9, -5.0); put('barrel', -11.4, -5.8); put('crates', -10.6, 4.4, 0.2);
  put('bale', 6.4, -2.6, 1.1); put('bush', 9.6, 9.2); put('rubPost', -1.6, 9.8); put('pinwheel', 2.2, 14.6);

  // Hay field: two rows, with a lane in between.
  put('haystack', -8.4, -9.4); put('haystack', -4.1, -10.2); put('haystack', 0.9, -9.6); put('haystack', 5.3, -10.4); put('haystack', 9.3, -10.6);
  put('bale', -6.2, -12.6, 0.15); put('bale', 2.8, -13.2, -0.3); put('bale', 7.2, -13.4, 0.7);
  put('haystack', -6.4, -18.2); put('haystack', -1.6, -17.4); put('haystack', 3.4, -18); put('woodpile', -9.6, -18.6, 0.3);
  put('bush', -11.6, -18); put('bush', 14.6, -16.6); put('crates', 15.6, -12.6, 0.3);
  // The wagon stands on the track behind it, with hedges along.
  for (const x of [-20, -14]) put('hedge', x, -21.4, 0.05);
  for (const x of [-10, -4, 2, 8, 14]) put('hedge', x, -22);
  for (const x of [-10, 0, 9, 15]) put('hedge', x, -28.6, 0.03);
  put('haystack', -12.6, -32.4); put('haystack', 1.8, -33); put('haystack', 12, -31.8); put('bale', 6.6, -32, 0.4); put('tree', -4.6, -34.6); put('bush', 17.6, -34);

  // Barn.
  put('barn', -20, -2);
  put('trough', -23.9, 1.9, Math.PI / 2); put('bale', -18.2, 1.4, 0.1); put('bale', -16.3, 1.9, 1.2); put('baleStack', -24.2, -5.0, Math.PI / 2);
  put('bucket', -15.1, -5.6); put('barrel', -18.9, 2.2);

  // Coop corner.
  put('coop', -26.4, -19.6, 0.25); put('coopTray', -20.4, -18, 0.2); put('coopTray', -24.4, -12.2, -0.4);
  fence(-13, -20, -13, -13.5, [1]); fence(-13, -10.5, -13, -8.6, [0]);
  put('tree', -17.4, -18.6); put('crates', -17, -11.2, 0.5); put('barrel', -29.6, -14.4); put('bush', -30.6, -18.6);

  // Mud pen, across the stream.
  fence(27.6, -7.2, 29.6, -7.2, [0]); fence(32.4, -7.2, 36.4, -7.2, [1]); fence(36.4, -7.2, 36.4, -12.4, [1]); fence(36.4, -16.4, 36.4, -20.4, [0]); fence(28.6, -19.6, 34.6, -19.6, [1]);
  put('trough', 33.4, -10, 0.2); put('tree', 28.2, -17.6); put('woodpile', 27.6, -9.4, 0.1); put('bale', 34.4, -16.8, 0.5); put('barrel', 27, -14.6);

  // Lake shore.
  put('bush', 11.4, -2.4); put('bush', 29, 9.2); put('bale', 9.6, 6, -0.7); put('bush', 12.4, 8.6); put('barrel', 29.6, -1.4); put('bale', 32.4, 5, 0.9); put('crates', 33.8, 9.2, -0.2);
  for (const b of BRIDGES) put('bridge', b.x, b.z, b.yaw);

  // Orchard, south-east.
  fence(25.4, 12.6, 29.6, 12.6, [0]); fence(32.4, 12.6, 38.4, 12.6, [1]);
  for (const [x, z] of [[24.6, 16.4], [30.6, 17.4], [37, 16.6], [25, 22.4], [31.4, 23], [37.6, 22.4], [23, 28], [29.4, 29.2], [40.6, 28.4], [43.4, 20.4], [35.4, 33], [26.4, 34.4]] as const) put('tree', x, z);
  put('crates', 27.8, 19.6, 0.4); put('bale', 34.2, 14.8, 0.3); put('bush', 21.6, 19.8); put('bucket', 29, 21.4); put('woodpile', 41.6, 24.6, 1.2); put('baleStack', 32.6, 30.4, 0.2); put('bush', 44.6, 32.6);
  // The near bank has its own few trees.
  for (const [x, z] of [[11.8, 20.4], [6, 21.4], [-6.4, 20.2], [12.6, 34]] as const) put('tree', x, z);

  // Cornfield, south.
  for (const z of [23, 24, 26, 27, 29, 30]) for (const x of [-4.2, -0.2, 3.8]) put('corn', x + (z > 28 ? 2 : z > 25 ? 1 : 0), z);
  for (const z of [32.2, 33.2, 35.2, 36.2]) for (const x of [-8.4, -4.4, -0.4, 3.6]) put('corn', x, z);
  put('scarecrow', 8.8, 24.6); put('bush', -10.6, 31); put('bale', -11.4, 22.2, 0.6);

  // Kitchen garden, south-west.
  put('sunflowers', -22.5, 10.6); put('sunflowers', -16.8, 10.6); put('sunflowers', -22.5, 15); put('sunflowers', -16.8, 15);
  put('scarecrow', -19.6, 12.8); put('pumpkin', -25.4, 12.4); put('pumpkin', -24.9, 13.2); put('pumpkin', -14.1, 12.6); put('pumpkin', -19.2, 18); put('pumpkin', -18.3, 18.5);
  put('bucket', -27.2, 19.6); put('crates', -12.6, 19.2, -0.3); put('tree', -33, 21.4); put('bale', -21.4, 25, 0.2); put('bush', -28.4, 24.6);
  put('hedge', -30, 27.4, 0.05); put('hedge', -18, 28.4, -0.04); put('haystack', -25.2, 30.6); put('tree', -17, 33.6);
  fence(-13, 13.4, -13, 17.4, [1]);

  // West lane with the tool shed.
  put('shed', -34, 3.4, 0); put('woodpile', -36.6, 6.6, 1.5); put('barrel', -31.4, 3.9); put('tree', -29.8, -6.4); put('trough', -33.4, -12.6, 0.3); put('bush', -28.8, 5); put('bale', -36.2, -6.4, 0.9);

  // Market, far west.
  put('stallRed', -43.4, 5.2, 1.3); put('stallBlue', -42.6, 12.4, 2.0); put('stallRed', -45.2, -2.6, 1.57); put('crates', -40.4, 15.6, 0.3); put('crates', -45.8, 9, 1.4); put('barrel', -41, 7.4); put('barrel', -40.4, 7.9); put('crates', -41.2, -5.2, 0.1);
  put('trough', -39.8, 1.2, 1.5); put('tree', -45.4, 17); put('bush', -40.2, 20); put('bale', -43.4, 23.4, 0.2); put('tree', -45, 31.6); put('bush', -38.8, 33.4);

  // Old machine yard, north-west.
  put('tractor', -41.6, -24.4, 0.7); put('tyres', -38.6, -21.6); put('tyres', -44.6, -19.6); put('harrow', -44.4, -28.8, 0.4); put('harrow', -39.6, -29.6, -0.5); put('crates', -45.6, -23.6, 1.5); put('barrel', -37.4, -26.4); put('woodpile', -42.4, -33.4, 0.1); put('tree', -36, -34.4); put('bush', -45.6, -35);
  fence(-36.4, -16.6, -36.4, -12.6, [0]); fence(-36.4, -23.4, -36.4, -19.4, [1]);
  put('haystack', -29, -28.4); put('bush', -21.4, -28.8); put('tree', -25, -34);

  // Windmill and the far pasture, east.
  put('windmill', 42.6, -2.4, -1.2); put('bale', 39.6, 1, 0.5); put('crates', 45, 7.6, 0.2); put('bush', 40, 11.2); put('trough', 41.6, -10.6, 0.3); put('tree', 45.6, -18.4); put('tree', 38.8, -26.4);
  // A second field of corn up there.
  for (const z of [-34.6, -33.6, -31.6, -30.6, -28.6, -27.6]) for (const x of [29.6, 33.6]) put('corn', x, z);
  put('scarecrow', 37.4, -31.4); put('haystack', 43.4, -31.6); put('bush', 28.4, -24.2); put('bale', 33.4, -23.4, 0.3); put('hedge', 40.4, -36, 0.03); put('bush', 46, -25);

  // Things with a purpose.
  all('nest', NESTS); all('carrotBed', BEDS); all('loosePost', POSTS); all('sideGate', SIDE_GATES); all('bellPost', BELLS); all('meetSign', MEETS); all('bowl', BOWLS); all('cushion', CUSHIONS);
  all('trapcam', TRAPS.filter((p) => inside(BOUNDS[yard], p.x, p.z)).slice(0, 2));
  for (const [x, z] of SPRINKLERS) put('sprinkler', x, z);
  for (const pair of HOLES) if (pair.every((p) => inside(BOUNDS[yard], p.x, p.z))) all('burrow', pair);

  // Hurdles close what is not in play. No chicken holes here: a hole has to lead somewhere.
  if (yard < 2) {
    const b = BOUNDS[yard], m = 0.3, x0 = b.x0 - m, x1 = b.x1 + m, z0 = b.z0 - m, z1 = b.z1 + m;
    fence(x0, z0, x1, z0); fence(x1, z0, x1, z1);
    if (yard === 1) { fence(x0, z1, x1, z1); fence(x0, z0, x0, z1); } else { fence(x0, z1, -3.5, z1); fence(3.5, z1, x1, z1); fence(-3.5, z1, 3.5, z1); fence(x0, z0, x0, z1); }
    // What stood in the way of the hurdles was put aside.
    return out.filter((o) => KEEP.has(o.kind) || !(Math.abs(o.x - x0) < 1.2 || Math.abs(o.x - x1) < 1.2 || Math.abs(o.z - z0) < 1.2 || Math.abs(o.z - z1) < 1.2) || o.x < x0 - 1.2 || o.x > x1 + 1.2 || o.z < z0 - 1.2 || o.z > z1 + 1.2);
  }
  return out;
}
const KEEP = new Set<Kind>(['fence', 'barn', 'gate']);

const FOOD: FoodSpot[] = (() => {
  let id = 0;
  const f = (kind: FoodKind, r: number, at: readonly (readonly [number, number])[], mask = MASK[kind]): FoodSpot[] => at.map(([x, z]) => ({ id: ++id, kind, x, z, r, mask }));
  return [
    ...f('trough', 1.9, [[-3, 4.4], [1.4, -5.2], [-23.9, 1.9], [33.4, -10], [-33.4, -12.6], [-39.8, 1.2], [41.6, -10.6]]),
    ...f('tray', 1.5, [[-20.4, -18], [-24.4, -12.2]]),
    ...f('grass', 1.7, [[-9.6, -14.6], [5.6, -15.6], [12.4, -12], [8.4, 4.4], [26.8, 18.6], [33.8, 18.6], [-16.4, -15.2], [-28.2, -2.4], [-25.4, 7.6], [31.4, -2.2], [33.6, 1.4], [13.8, 18.6], [-15.6, 23.6], [8.6, 29], [22, 24.4], [36.4, 26.6], [-18.4, -25.2], [12.4, -25.4], [28.8, -22],
      [40.4, 16.6], [42, 30.4], [45, 2.6], [44.4, -8], [38.6, -19.8], [-44.6, 27.4], [-34.6, 30.8], [-40.6, -11.4], [-20.4, -33.4], [7.6, -35], [-45.4, -8]]),
    ...f('dirt', 1.6, [[12, -14.6], [-5.2, 11.4], [-19.6, 16.8], [29.4, -17], [34.6, -14.4], [-26.4, -9], [-11.6, -26.6], [24.4, 30.4], [-31.4, 24], [37.6, 8.6], [-43, -16.2], [45, -28.4], [5.4, 27.6]]),
    ...f('hay', 1.5, [[-6.3, -12.4], [3, -12], [8, -12.6], [-4, -15.6], [1, -15.4], [-25.2, 28.2], [-29, -26.2], [-13, -29.8], [43.4, -29.2], [-16.8, 0.2]]),
    ...f('bed', 1.5, BEDS.map((b) => [b.x, b.z] as const)),
    ...f('bowl', 1.0, BOWLS.map((b) => [b.x, b.z] as const)),
    // Ducks dabble along the shore, in the stream and wherever somebody left a bucket.
    ...f('water', 1.8, [[13.2, 0.4], [14.8, 6.2], [25, 7], [27, 0.6], [17, -1.8], [23.2, -6.4], [17.6, 10.6], [23.6, -17], [17, 21.6], [24, -26.4]]),
    ...f('water', 1.1, [[5.7, 10.7], [-15.1, -5.6], [29, 21.4], [-27.2, 19.6]]),
  ];
})();

const W = { c: bit(CHICKEN), d: bit(DUCK), p: bit(PIG), g: bit(GOAT), o: bit(GOOSE), s: bit(SHEEP), b: bit(BUFFALO), h: bit(DOG), k: bit(CAT), r: bit(RABBIT) } as const;
const ZONES: Zone[] = [
  { key: 'yard', x: -1, z: 2, r: 7, who: W.c | W.h | W.k | W.o | W.g }, { key: 'barn', x: -19.5, z: -2, r: 5, who: W.k | W.b | W.g | W.p }, { key: 'coop', x: -21.5, z: -15.5, r: 6, who: W.c | W.d | W.r },
  { key: 'hay', x: 0, z: -14, r: 8, who: W.g | W.s | W.b | W.r | W.c }, { key: 'mud', x: 31, z: -13.5, r: 5, who: W.p | W.b }, { key: 'pond', x: 20, z: 3, r: 10, who: W.d | W.o },
  { key: 'bank', x: 32.5, z: 2, r: 5, who: W.s | W.o | W.k | W.r | W.d },
  { key: 'orchard', x: 30, z: 20, r: 8, who: W.s | W.o | W.h | W.p }, { key: 'garden', x: -23, z: 16, r: 8, who: W.r | W.c | W.p | W.g }, { key: 'corn', x: 1, z: 27, r: 7, who: W.r | W.c | W.d },
  { key: 'lane', x: -33, z: 0, r: 7, who: W.h | W.k | W.b | W.s }, { key: 'track', x: -2, z: -25, r: 8, who: W.b | W.s | W.g | W.r },
  { key: 'market', x: -42, z: 7, r: 8, who: W.k | W.h | W.c | W.o }, { key: 'machines', x: -41, z: -25, r: 7, who: W.g | W.k | W.r | W.h }, { key: 'mill', x: 42, z: 4, r: 8, who: W.s | W.b | W.c | W.k }, { key: 'pasture', x: 40, z: -22, r: 9, who: W.s | W.b | W.r | W.g }, { key: 'meadow', x: 38, z: 28, r: 8, who: W.s | W.o | W.b },
];
const RESTS = [
  [-6, 1.8], [5.4, 6.6], [-2, -7.4], [10.4, -4.6], [-2.2, -13.6], [9.6, 1.6], [13.4, -8.4], [31, 9.6], [33.6, -3], [12.6, 15.4], [-8, 12.6], [13.6, -18.2], [30.6, 6.8],
  [-17, -3.6], [-20.6, -5], [-22, -16], [-16, -15.6], [33.8, -12], [28.6, -11.6],
  [24.6, 19.4], [34, 21], [-14.6, 17.4], [-25, 24], [-9, 20], [8.6, 18.6], [-0.5, -20], [-30, -10.6], [-29.6, 1], [-16.8, -24.4], [8, -25.6], [26.8, 27.8], [6.6, 24.6], [-34.8, 14.4], [-33.6, 26], [30.4, -26],
  [44.6, 12], [40, 32.6], [45.6, -5.4], [41.6, -15.4], [37.4, -35], [-44, 1.4], [-38.6, 9.8], [-41.4, -30.8], [-45.6, -14], [-28.4, -33], [9, -36], [-28.4, 34.6], [-43.4, 34.8], [20.4, 36],
] as const;

const inside = (r: Rect, x: number, z: number, m = 0.6): boolean => x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m;

function build(yard: Yard): FarmMap {
  const bounds = BOUNDS[yard], objects = buildObjects(yard), within = (p: { x: number; z: number }): boolean => inside(bounds, p.x, p.z);
  const colliders = objects.flatMap(collidersFor);
  let id = 0;
  const spot = (kind: SpotKind, x: number, z: number, r: number, rot = 0, lvl = 0): Spot => ({ id: ++id, kind, x, z, r, rot, lvl });
  // Numbers are given before anything is left out, so they mean the same in every yard.
  const spots = [
    ...NESTS.map((p) => spot('nest', p.x, p.z, 0.75)), ...BEDS.map((p) => spot('bed', p.x, p.z, 1.5, p.yaw)),
    ...SIDE_GATES.map((p) => spot('rope', p.x + rotX(1.3, 0, p.yaw), p.z + rotZ(1.3, 0, p.yaw), 1.5, p.yaw)), ...SIDE_GATES.slice(0, 1).map(() => spot('latch', GATE.x + 2.9, GATE.z, 1.5)),
    ...POSTS.map((p) => spot('post', p.x, p.z, 1.7)), spot('porch', -34, 4.9, 1.2),
    ...DEEPS.map(([x, z]) => spot('deep', x, z, 1.5)), spot('wallow', MUD.x, MUD.z, MUD.r - 0.3), ...PRINTS.map(([x, z]) => spot('print', x, z, 1.6)),
    ...MEETS.map((p) => spot('meet', p.x, p.z, 3.2)), ...DIGS.map((p) => spot('dig', p.x, p.z, 0.9)), ...BELLS.map((p) => spot('bell', p.x, p.z, 1.6)), ...TRAPS.map((p) => spot('trap', p.x, p.z, 1.5, p.yaw)),
    spot('wagon', WAGONS[0].x, WAGONS[0].z, 2.9), ...STICKS.map(([x, z]) => spot('stick', x, z, 0.9)),
    // Hurdles have bales put aside, so these come last.
    ...objects.filter((o) => o.kind === 'bale' || o.kind === 'crates' || o.kind === 'tyres' || o.kind === 'tractor').map((o) => o.kind === 'tractor' ? spot('high', o.x + rotX(0, 0.68, o.rot), o.z + rotZ(0, 0.68, o.rot), 0.9, 0, 1) : spot('high', o.x, o.z, 0.9, 0, o.kind === 'crates' ? 2 : 1)),
  ].filter(within);
  const live = HOLES.filter((h) => h.every(within));
  const traps = TRAPS.filter(within).slice(0, 2);
  return {
    yard, bounds, objects, colliders,
    food: FOOD.filter(within), spots: spots.filter((s) => s.kind !== 'trap' || traps.some((t) => t.x === s.x && t.z === s.z)),
    zones: ZONES.filter((z) => inside(bounds, z.x, z.z, 2)), rests: RESTS.map(([x, z]) => ({ x, z })).filter(within),
    routes: yard ? ROUTES : ROUTES.slice(0, 1),
    burrows: live.flatMap(([a, b], i) => [{ ...a, to: i * 2 + 1 }, { ...b, to: i * 2 }]),
    traps, tower: TOWER, bike: BIKE, wagon: yard ? WAGONS : null,
    farmerStart: { x: 0, z: 13.4, yaw: Math.PI }, leaves: [],
  };
}

// --- Carts ------------------------------------------------------------------
export interface Route { points: readonly (readonly [number, number])[]; len: readonly number[]; total: number }
const route = (...points: [number, number][]): Route => { const len = points.slice(1).map(([x, z], i) => Math.hypot(x - points[i][0], z - points[i][1])); return { points, len, total: len.reduce((a, b) => a + b, 0) }; };
/** One through the yard, one along the far bank. */
export const ROUTES: readonly Route[] = [
  route([-11.4, 0.5], [-5.5, -0.9], [0.5, -0.3], [5.4, 2.6], [7.1, 8]),
  route([36.4, -3.6], [32.6, -1.2], [30.7, 1.6], [30.7, 7.4], [31.5, 10.9], [34.6, 11]),
];
/** Point and heading at fraction t of a road. */
export function cartPoint(r: Route, t: number): { x: number; z: number; yaw: number } {
  let d = Math.min(1, Math.max(0, t)) * r.total;
  for (let i = 0; i < r.len.length; i++) {
    const a = r.points[i], b = r.points[i + 1];
    if (d <= r.len[i] || i === r.len.length - 1) {
      const k = Math.min(1, d / r.len[i]);
      const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
      return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw };
    }
    d -= r.len[i];
  }
  return { x: r.points[0][0], z: r.points[0][1], yaw: 0 };
}

const cache: (FarmMap | null)[] = [null, null, null], raked: (FarmMap | null)[] = [null, null, null];
/** Maps are immutable and shared. `leaves`: the same farm with this year's leaves raked together. */
export function getMap(yard: Yard, leaves = false): FarmMap {
  const m = (cache[yard] ??= build(yard));
  return !leaves ? m : (raked[yard] ??= { ...m, leaves: LEAVES.filter(([x, z]) => inside(m.bounds, x, z, LEAF.r)).map(([x, z]) => ({ box: false, x, z, hw: 0, hd: 0, cos: 1, sin: 0, r: LEAF.r, h: LEAF.h, sight: true, perch: 0, passR: 0, soft: true, over: false, br: LEAF.r })) });
}
