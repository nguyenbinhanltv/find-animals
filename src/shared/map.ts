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
  waterTower: { boxes: [[-1.5, -1.5, 0.34, 0.34, 6], [1.5, -1.5, 0.34, 0.34, 6], [-1.5, 1.5, 0.34, 0.34, 6], [1.5, 1.5, 0.34, 0.34, 6]], sight: false },
  silo: { circle: [2.1, 9], sight: true },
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
  // --- the house, the new fields, and what grows round them ---
  /** Branches down to the ground: nobody sees who stands behind it. */
  spruce: { circle: [0.85, 6], sight: true },
  /** The market was here before the farm was, and the tree before the market. */
  oak: { circle: [0.95, 7], sight: true },
  /** 9 (x) × 6 (z): two storeys behind, and along the whole front (+Z) a porch on four posts. */
  house: {
    boxes: [
      [0, -1.1, 9, 3.8, 5],
      [-4.2, 2.75, 0.24, 0.24, 2.7], [-1.5, 2.75, 0.24, 0.24, 2.7], [1.5, 2.75, 0.24, 0.24, 2.7], [4.2, 2.75, 0.24, 0.24, 2.7],
    ],
    sight: true,
  },
  greenhouse: { boxes: [[0, 0, 5.2, 3.8, 3]], sight: true },
  logShed: { boxes: [[0, 0, 5.2, 3.8, 3]], sight: true },
  /** Walked through along z. */
  ranchGate: { boxes: [[-1.9, 0, 0.6, 0.6, 3.2], [1.9, 0, 0.6, 0.6, 3.2]], sight: true },
  /** The handle on the left, a trough of stone on the right. */
  pump: { boxes: [[0, 0, 1.5, 0.8, 0.75]], sight: true },
  hydrangea: { circle: [0.6, 1.1], sight: true },
  poplar: { circle: [0.2, 8], sight: false },
  /** Three days of milk, on a bench. */
  milkCans: { boxes: [[0, 0, 1.5, 0.9, 1.05]], sight: true, perch: 2 },
  /** Up to the chin of a goose. Whoever is taller stands in it like in a bath. */
  wheat: { boxes: [[0, 0, 4, 2.5, 0.72]], sight: true, soft: true },
  lavender: { boxes: [[0, 0, 4, 0.9, 0.75]], sight: true },
  maple: { circle: [0.3, 3], sight: true },
  birch: { circle: [0.2, 3], sight: false },
  /** Hangs down to the water like a curtain, but only to look at: the trunk is all there is to hide behind. */
  willow: { circle: [0.42, 5], sight: true },
  stump: { circle: [0.4, 0.42], sight: true, perch: 1 },
  /** Two metres of stones that somebody once carried out of a field. */
  stoneWall: { boxes: [[0, 0, 2, 0.5, 0.8]], sight: true, perch: 1 },
  /** Starts on the bank and goes out to -Z. Ducks pass below. */
  jetty: { boxes: [[0, -0.7, 1.3, 3, 0.16]], sight: false, over: true },
  /** Afloat. */
  rowboat: { boxes: [[0, 0, 1, 2.6, 0.42]], sight: false },
  beehive: { boxes: [[0, 0, 0.6, 0.6, 1.05]], sight: true },
  sacks: { boxes: [[0, 0, 1.5, 1.0, 0.75]], sight: true, perch: 1 },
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
/** Cats do not touch grain. */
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
export interface Zone { key: string; x: number; z: number; r: number; who: number; /** how much more than other places it draws those who do not live there: that many fewer do */ draw?: number }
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
  [-34.4, 22.6], [22.4, 24.6], [28.6, -21], [-27, -8],
  [7.5, 23.4], [-47.3, 22.2], [-36.4, -32.8], [39, -28], [-17, 32],
  [-3.6, -33], [29.4, 32], [41.4, 33.6], [15.6, -35.6], [-22.8, -26.6],
];

export const BOUNDS: readonly Rect[] = [{ x0: -13, x1: 35, z0: -20, z1: 18 }, { x0: -37.4, x1: 38.6, z0: -30, z1: 30 }, { x0: -49, x1: 47, z0: -41, z1: 35 }];
export const FULL = BOUNDS[2];
/** All the land that belongs to the farm. What lies beyond the fence is there to be looked at: a wood, flowers, more wheat. */
export const GROUNDS: Rect = { x0: -62, x1: 58, z0: -54, z1: 38 };
export const POND = { x: 20, z: 3, rx: 8.5, rz: 6.5 } as const;
/** The duck pond, in the quiet corner behind the market. */
export const DUCK_POND = { x: -43, z: 27.2, rx: 4.6, rz: 5.4 } as const;
export const PONDS = [POND, DUCK_POND] as const;
/** Wheat in four squares: the first one inside the fence, the others across it. */
export const WHEAT: readonly Rect[] = ([[-17.4, -34.2], [-16.6, -45.4], [-3.2, -45.4], [-9.9, -51.6]] as const).map(([x, z]) => ({ x0: x - 6, x1: x + 6, z0: z - 2.5, z1: z + 2.5 }));
/** Half the width of the stream. */
export const STREAM_HW = 1.5;
/** Both start inside the lake and leave the farm. */
export const STREAMS: readonly (readonly (readonly [number, number])[])[] = [
  [[21, -1], [23.5, -8], [22.5, -14], [25, -20.5], [23.4, -29], [26, -44], [24.6, -53], [26.5, -60]],
  [[19, 7], [17.6, 12], [18.2, 18], [15.8, 26], [17.4, 33], [15.6, 44]],
];
/** Where the fence wades through it, in the north and in the south. */
export const WEIR = { n: 25.6, s: 16.95 } as const;
export const BRIDGE = { w: 1.49, l: 3.2 } as const;
/** `rot`: walking direction across. */
export const BRIDGES: readonly Post[] = [{ x: 22.95, z: -11.3, yaw: Math.atan2(6, -1) }, { x: 17.88, z: 14.8, yaw: Math.atan2(6, -0.6) }, { x: 24.96, z: -38, yaw: Math.atan2(6, 1.04) }];
export const MUD = { x: 31, z: -13.5, r: 3 } as const;
export const CART = { hw: 0.62, hd: 1.0, h: 1.5 } as const;
export const WAGON = { hw: 0.85, hd: 1.5, h: 1.8 } as const;
export const GATE = { x: 0, z: 15.5 } as const;
/** The farmhouse. Its porch is on the side it is turned to. */
export const HOUSE: Post = { x: -46.1, z: -11, yaw: Math.PI / 2 };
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
/** The still water on this side of the farm. */
export const pondAt = (x: number): (typeof PONDS)[number] => (x < -20 ? DUCK_POND : POND);
/** Near enough to the stream to have to measure. */
export const byStream = (x: number): boolean => x > 11 && x < 31;
/** The lake and the duck pond, without the stream. */
export const inPond = (x: number, z: number, grow = 0): boolean => { const p = pondAt(x); return ((x - p.x) / (p.rx + grow)) ** 2 + ((z - p.z) / (p.rz + grow)) ** 2 < 1; };
/** Which side of the stream a place is on. */
export const eastBank = (x: number, z: number): boolean => x > streamAt(x, z).x;
/** For somebody on the planks of a bridge: the end of it that is on the way to a place. Null for everybody else. */
export function bridgeEnd(x: number, z: number, tx: number, tz: number): { x: number; z: number } | null {
  const q = onBridge(x, z) ? BRIDGES.find((o) => Math.hypot(o.x - x, o.z - z) < 4) : undefined; if (!q) return null;
  const ends = [3.9, -3.9].map((k) => ({ x: q.x + Math.sin(q.yaw) * k, z: q.z + Math.cos(q.yaw) * k })), way = (e: { x: number; z: number }): number => Math.hypot(e.x - x, e.z - z) + Math.hypot(e.x - tx, e.z - tz);
  return way(ends[0]) < way(ends[1]) ? ends[0] : ends[1];
}
export const inWater = (x: number, z: number, grow = 0): boolean => inPond(x, z, grow) || (byStream(x) && streamAt(x, z).d < STREAM_HW + grow && !onBridge(x, z));
export const inMud = (x: number, z: number): boolean => (x - MUD.x) ** 2 + (z - MUD.z) ** 2 < MUD.r * MUD.r;

// ------------------------------------------------------------------ the farm
/** Closest pairs of holes. Ends that lie outside an open yard close the whole pair. */
const HOLES: readonly (readonly [Post, Post])[] = [
  [{ x: -10.6, z: -15.4, yaw: 1.2 }, { x: 30.6, z: -4.6, yaw: 0.4 }],
  [{ x: -34.6, z: 9.6, yaw: 1.9 }, { x: -7.4, z: -27.2, yaw: 0.6 }],
  [{ x: 43.4, z: 15.4, yaw: -1.6 }, { x: -46.8, z: -33, yaw: 1.2 }],
  [{ x: -47.2, z: 18.6, yaw: 1.3 }, { x: 45.4, z: 30.4, yaw: -2.2 }],
];
const TRAPS: readonly Post[] = [{ x: 11.2, z: -5.6, yaw: -1.9 }, { x: -12.2, z: 10.6, yaw: 2.5 }, { x: 29.2, z: 10.4, yaw: -2.9 }];
const TOWER: Post = { x: 12, z: 12.2, yaw: Math.PI };
const BIKE: Post = { x: -4.6, z: 12.9, yaw: 1.3 };
const WAGONS: readonly [Post, Post] = [{ x: -3.4, z: -24.6, yaw: Math.PI / 2 }, { x: 4.4, z: -24.6, yaw: Math.PI / 2 }];
const BELLS: readonly Post[] = [{ x: -34.2, z: -26.4, yaw: 0.6 }, { x: 34.4, z: 27, yaw: -2.4 }];
const NESTS: readonly Post[] = [{ x: -6.3, z: -7.2, yaw: 0 }, { x: 2.8, z: -7.4, yaw: 0 }, { x: 28.8, z: -6.8, yaw: 0 }, { x: -23.6, z: -15.4, yaw: 0 }, { x: -24.4, z: 0, yaw: 0 }, { x: 34.6, z: 20, yaw: 0 }, { x: -41.4, z: -19, yaw: 0 }, { x: 41, z: 4.6, yaw: 0 }, { x: -33.4, z: -39.4, yaw: 0 }, { x: -35.6, z: 18.8, yaw: 0 }, { x: 45.2, z: -11.8, yaw: 0 }, { x: 37.6, z: -38.9, yaw: 0 }, { x: -47.6, z: -4.6, yaw: 0 }, { x: -1.4, z: -39.2, yaw: 0 }, { x: 38, z: 33.6, yaw: 0 }];
const BEDS: readonly Post[] = [{ x: -30.4, z: 14.4, yaw: 0.05 }, { x: -30.2, z: 17.6, yaw: -0.05 }, { x: -24.4, z: 21.8, yaw: 0.1 }, { x: -18.4, z: 21.6, yaw: -0.08 }, { x: 7.6, z: -17.4, yaw: 0.1 }, { x: 11.2, z: -17.2, yaw: 0 }, { x: 9.2, z: -19.1, yaw: 0.04 }, { x: -30, z: 20.7, yaw: 0.06 }, { x: 20.3, z: 21.9, yaw: -0.03 }, { x: 20.2, z: 26.9, yaw: 0.05 }, { x: 20.3, z: 29, yaw: -0.06 }, { x: -25.4, z: 33.7, yaw: 0.02 }, { x: -21.4, z: 33.5, yaw: -0.05 }, { x: -21.6, z: 31.2, yaw: 0.04 }, { x: 40.2, z: 13.4, yaw: 1.5 }];
const POSTS: readonly Post[] = [{ x: 12.8, z: -9.4, yaw: 0 }, { x: -11.6, z: 7.8, yaw: 0 }, { x: 33.6, z: -5.2, yaw: 0 }, { x: -33.6, z: -9.4, yaw: 0 }, { x: 36, z: 11.6, yaw: 0 }, { x: -8.6, z: 24.4, yaw: 0 }, { x: 44, z: -14, yaw: 0 }, { x: -44, z: 20, yaw: 0 }, { x: -21.4, z: -39.6, yaw: 0 }, { x: 45.8, z: -2.6, yaw: 0 }, { x: -36.4, z: 32.4, yaw: 0 }, { x: -47.4, z: 5.4, yaw: 0 }, { x: 36.4, z: -36.8, yaw: 0 }];
const SIDE_GATES: readonly Post[] = [{ x: 31, z: -7.2, yaw: 0 }, { x: -13, z: -12, yaw: Math.PI / 2 }, { x: 31, z: 12.6, yaw: 0 }, { x: -36.4, z: -18, yaw: Math.PI / 2 }];
const DIGS: readonly Post[] = [{ x: 9.8, z: -13.6, yaw: 0 }, { x: 33.4, z: 3.2, yaw: 0 }, { x: -9.4, z: 1.8, yaw: 0 }, { x: -35, z: -2.4, yaw: 0 }, { x: -15.4, z: -25, yaw: 0 }, { x: 35.4, z: 24, yaw: 0 }, { x: 10.6, z: 27.4, yaw: 0 }, { x: 42.4, z: -22, yaw: 0 }, { x: -35.8, z: 27.8, yaw: 0 }, { x: -44.4, z: 17.4, yaw: 0 }, { x: -25.6, z: -36.2, yaw: 0 }, { x: 19.4, z: -35.4, yaw: 0 }, { x: 45.2, z: 18.6, yaw: 0 }, { x: -46.8, z: -26.2, yaw: 0 }, { x: -41.2, z: -7.6, yaw: 0 }, { x: -5.8, z: -36.8, yaw: 0 }, { x: 44.6, z: -38.6, yaw: 0 }];
const MEETS: readonly Post[] = [{ x: -13.4, z: 26.4, yaw: 2.6 }, { x: 27.4, z: 25.4, yaw: -2.6 }, { x: 9, z: 6.4, yaw: -2 }, { x: -31.6, z: -21.4, yaw: 0.5 }, { x: 12.4, z: -37.2, yaw: 0.4 }, { x: -38.4, z: -35.2, yaw: 0.8 }];
const PRINTS: readonly (readonly [number, number])[] = [[3.4, -3], [8.8, 2.6], [-4, 9.4], [33, 7], [26.6, -17.4], [13.4, -14.4], [26.8, -9.6], [32.8, -5.6], [-28.8, -11], [-17.4, -24.2], [27.4, 20.6], [-22, 27], [40, 9], [-40, 2], [-45.2, 19.6], [-25.6, -39], [31, -37.4], [43.4, -24.8], [-42.8, -31], [-13.6, -39], [42.6, 24.6]];
const DEEPS: readonly (readonly [number, number])[] = [[15.6, 1.2], [24.6, 5], [20.4, 6.4], [21.4, -0.6], [18.2, 4.2], [24.4, 1.2], [15.2, 4.4], [17.8, -0.4], [22.6, 3.4], [-43.2, 27.8], [-41.2, 25.4], [-44.4, 30], [-41.6, 30.2]];
/** Under trees there is always something to carry about. */
const STICKS: readonly (readonly [number, number])[] = [[28.2, -16.6], [13.2, 19.8], [5, 20.4], [-16.4, -17.4], [-29, -5.2], [-32, 20.4], [25.6, 17.6], [32.4, 22], [-44.2, 16], [44.4, -17.4], [-6.4, 19], [13.6, -16.2], [-45.4, 13.2], [-42, -37.2], [41.8, 26.8], [9.8, -38.9], [-47.2, -21], [-26.8, -33], [45.6, -34.6]];
const SPRINKLERS: readonly (readonly [number, number])[] = [[-21.4, 18.6], [-5.6, -4.4], [8.6, -6.4], [10.4, 15.6], [34, 7.2], [28, 26.4], [-31, -8.6], [39, -12.4], [-38.8, -16.6], [-35, 25.6], [-28.2, 31.4], [45.6, -9.6]];
const BOWLS: readonly Post[] = [{ x: 3.4, z: 13.4, yaw: 0 }, { x: 10.8, z: -7.6, yaw: 0 }, { x: 28, z: 16.6, yaw: 0 }, { x: -33.2, z: 5.6, yaw: 0 }, { x: -41.6, z: 9.6, yaw: 0 }, { x: -7.4, z: -1.6, yaw: 0 }, { x: -37.4, z: -23.6, yaw: 0 }, { x: 39.6, z: 7, yaw: 0 }, { x: -9.6, z: 17.8, yaw: 0 }, { x: -34.4, z: 34, yaw: 0 }, { x: 45.8, z: 1.4, yaw: 0 }, { x: -44.4, z: -8.2, yaw: 0 }];
const CUSHIONS: readonly Post[] = [{ x: 7.4, z: 9.6, yaw: 0.4 }, { x: 29.8, z: 7.6, yaw: 1 }, { x: -13.2, z: 2.9, yaw: 0 }, { x: -28.4, z: 8.4, yaw: 2 }, { x: 39.2, z: -6.4, yaw: 0.7 }, { x: -38.8, z: 13.4, yaw: 1.4 }, { x: -44.4, z: -13.7, yaw: 0.3 }, { x: -30.2, z: -40, yaw: 1 }, { x: 44.8, z: 10.4, yaw: 0.6 }];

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

  const wall = (x0: number, z0: number, x1: number, z1: number): void => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2), rot = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i < n; i++) put('stoneWall', x0 + (x1 - x0) * (i + 0.5) / n, z0 + (z1 - z0) * (i + 0.5) / n, rot);
  };

  // Perimeter (the play bounds do the blocking; the fence is the reason why).
  const f = FULL;
  fence(f.x0 - 0.5, f.z0 - 0.5, WEIR.n - 2, f.z0 - 0.5); fence(WEIR.n + 2, f.z0 - 0.5, f.x1 + 0.5, f.z0 - 0.5);
  fence(f.x0 - 0.5, f.z0 - 0.5, f.x0 - 0.5, f.z1 + 0.5); fence(f.x1 + 0.5, f.z0 - 0.5, f.x1 + 0.5, f.z1 + 0.5);
  fence(f.x0 - 0.5, f.z1 + 0.5, WEIR.s - 2.25, f.z1 + 0.5); fence(WEIR.s + 2.25, f.z1 + 0.5, f.x1 + 0.5, f.z1 + 0.5);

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
  put('haystack', -7.4, -32.6); put('haystack', 1.8, -33); put('haystack', 12, -31.8); put('bale', 6.6, -32, 0.4); put('tree', -4.6, -34.6); put('bush', 17.6, -34);

  // Barn.
  put('barn', -20, -2);
  put('trough', -28.1, 1.5, Math.PI / 2); put('bale', -18.2, 1.4, 0.1); put('bale', -16.3, 1.9, 1.2); put('baleStack', -24.2, -5.0, Math.PI / 2);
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
  put('crates', 27.8, 19.6, 0.4); put('bale', 34.2, 14.8, 0.3); put('bush', 21.6, 19.8); put('bucket', 29, 21.4); put('woodpile', 31.6, 34.2, 0.05); put('baleStack', 32.6, 30.4, 0.2); put('bush', 44.6, 32.6);
  // The near bank has its own few trees.
  for (const [x, z] of [[8.4, 26.4], [6, 21.4], [-6.4, 20.2], [20.2, 31.2]] as const) put('tree', x, z);

  // Cornfield, south.
  for (const z of [23, 24, 26, 27, 29, 30]) for (const x of [-4.2, -0.2, 3.8]) put('corn', x + (z > 28 ? 2 : z > 25 ? 1 : 0), z);
  for (const z of [32.2, 33.2, 36.8, 37.8]) for (const x of [-8.4, -4.4, -0.4, 3.6]) put('corn', x, z);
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
  put('stallRed', -43.4, 5.2, 1.3); put('stallBlue', -42.6, 12.4, 2.0); put('stallRed', -45.2, -2.6, 1.57); put('crates', -40.4, 15.6, 0.3); put('crates', -45.8, 9, 1.4); put('barrel', -41, 7.4); put('barrel', -40.4, 7.9); put('crates', -47.4, 1.4, 0.1);
  put('trough', -39.8, 1.2, 1.5); put('oak', -46.9, 14.6, 0.4); put('bush', -40.2, 20); put('bale', -38.2, 17.6, 0.2); put('tree', -38.8, 33.8); put('bush', -47.8, 33.8);

  // Old machine yard, north-west.
  put('tractor', -41.6, -24.4, 0.7); put('tyres', -38.6, -21.6); put('tyres', -44.6, -19.6); put('harrow', -44.4, -28.8, 0.4); put('harrow', -39.6, -29.6, -0.5); put('crates', -45.6, -23.6, 1.5); put('barrel', -37.4, -26.4); put('woodpile', -42.4, -33.4, 0.1); put('tree', -36, -34.4); put('bush', -45.6, -35);
  fence(-36.4, -16.6, -36.4, -12.6, [0]); fence(-36.4, -23.4, -36.4, -19.4, [1]);
  put('haystack', -29, -28.4); put('bush', -21.4, -28.8); put('tree', -25, -34);

  // Windmill and the far pasture, east.
  put('windmill', 42.6, -2.4, -1.2); put('bale', 39.6, 1, 0.5); put('crates', 45, 7.6, 0.2); put('bush', 40, 11.2); put('trough', 41.6, -10.6, 0.3); put('tree', 45.6, -18.4); put('tree', 38.8, -26.4);
  // A second field of corn up there.
  for (const z of [-34.6, -33.6, -31.6, -30.6, -28.6, -27.6]) for (const x of [29.6, 33.6]) put('corn', x, z);
  put('scarecrow', 37.4, -31.4); put('haystack', 43.4, -31.6); put('bush', 28.4, -24.2); put('bale', 33.4, -23.4, 0.3); put('hedge', 40.4, -36, 0.03); put('bush', 46, -25);

  // Through the ranch gate to the house. Its porch looks at the barn, so nobody crosses the lane without being seen from a rocking chair.
  put('ranchGate', HOUSE.x + 6.7, HOUSE.z, Math.PI / 2); put('house', HOUSE.x, HOUSE.z, HOUSE.yaw); put('pump', -41.4, -5.4, 0.3); put('milkCans', -46.6, -16.2, 0);
  wall(-39.4, -13.4, -39.4, -15.4); wall(-39.4, -8.6, -39.4, -4.6);
  for (const [x, z] of [[-42.3, -16], [-42.4, -6.1], [-34.8, 31.6], [-28, 34.4]] as const) put('hydrangea', x, z);
  // Glass for the tomatoes behind the kitchen garden, and a roof for the logs where the wood begins.
  put('greenhouse', -31.4, 33, Math.PI); put('milkCans', -35.4, 30, 1.5); put('logShed', -46.2, -39, 0); put('stump', -42.4, -39.6); put('trough', -30.4, -35.4, 0.1); put('trough', 40, 24.6, 0.2);
  // The ducks have a pond of their own, and a boat that nobody has asked them about.
  put('willow', -48.1, 24.8, 2); put('jetty', -42.2, 21.6, Math.PI - 0.06); put('rowboat', -40.7, 23.5, 0.35);
  // An avenue for guests, who have to come from the other side all the same.
  for (const [x, z] of [[-52.6, 9], [-56.4, 9.2], [-60.2, 9.1], [-52.6, 13.6], [-56.4, 13.8], [-60.2, 13.7]] as const) put('poplar', x, z);
  put('haystack', -56.8, 2.4); put('haystack', -58.4, 21); put('bush', -56.4, 33.4); put('stump', -53, 27.6);
  // Spruces against the west wind. Whoever is small enough walks through below.
  for (const [x, z] of [[-48.3, -18.6], [-48.3, -21.2], [-48.2, -28], [-48.4, -30.4], [-51.6, -18.2], [-52.5, -15.4], [-51.4, -12.6], [-52.3, -9.8], [-51.5, -7], [-52.4, -4.2], [-51, 20.4], [-51.7, 22.9], [-51.2, 29.6], [-51.8, 32], [-51.3, 34.8], [-60.6, 35.8], [-57.8, 36.6], [-54.8, 36.7]] as const) put('spruce', x, z, x * z);

  // North-west they have won.
  for (const [x, z] of [[-46.6, -43.4], [-43.2, -44], [-49.4, -45.2], [-46, -47.4], [-50.4, -49], [-54, -48], [-57.4, -46], [-60.4, -43.2], [-60.8, -47.4], [-55.4, -51.8], [-51.6, -52.4], [-47, -51.6], [-53, -40.2], [-52.8, -36.8], [-51, -34.4], [-53.2, -32.4], [-60.5, -38.4], [-60.2, -33.8], [-58.8, -30], [-60.6, -26.4], [-57.6, -25.2]] as const) put('spruce', x, z, x * z);
  // What the spruces left standing, where they begin and where somebody has been at them with a saw.
  for (const [x, z] of [[-53.4, -28.6], [-55.8, -22.4], [-57.2, -20.2], [-43.6, -47.6], [-58.6, -52.4]] as const) put('birch', x, z);
  put('stump', -57.4, -41.6); put('stump', -52.2, -42.6); put('stump', -56.4, -32.4);
  put('woodpile', -55.8, -37.6, 1.3); put('crates', -44.2, -50, 0.4); put('bush', -51.4, -26.4);

  // Silo and granary, north.
  put('silo', -31, -45, 0.3); put('sacks', -28, -43.4, 0.4); put('sacks', -34.2, -43.6, 1.5); put('barrel', -27.9, -46.2); put('barrel', -28.5, -47); put('crates', -34.6, -47, 0.3);
  put('bale', -37.2, -43.2, 0.5); put('tree', -38.8, -46.4); put('tree', -41.6, -51.4); put('bush', -35.2, -51); put('haystack', -30.4, -51);

  // Wheat, between the silo and the water tower.
  for (const p of WHEAT) for (const z of [p.z0 + 1.25, p.z1 - 1.25]) for (let i = 0; i < 3; i++) put('wheat', p.x0 + 2 + i * 4, z);
  wall(-22.4, -37.1, -14.4, -37.1);
  put('scarecrow', -10.2, -34.8, 0.2); put('waterTower', 5.5, -47); put('bucket', 6.4, -38.4);

  // The last meadow before the stream, and the bees.
  for (const [x, z] of [[21.4, -33.4], [22.3, -48.4], [29.4, -36.6], [28.6, -50.4]] as const) put('birch', x, z);
  put('tree', 12.4, -50.6); put('tree', 9.8, -42.6); put('bush', 21.4, -45); put('bale', 11.2, -46.6, 0.8); put('hedge', 15.4, -53.2); put('haystack', 20.4, -52.2);

  // Sunflowers by the field, north-east. One can get lost in there, and some do so on purpose.
  for (const [z, row] of [[-42.9, [35.5, 39.5, 47.5, 51.5]], [-45.2, [33.5, 41.5, 45.5, 54]], [-47.6, [36, 40, 48, 52]], [-50, [33.5, 42, 46, 55]], [-52.4, [37.5, 41.5, 49.5]]] as const) for (const x of row) put('sunflowers', x, z, (x % 3 - 1) * 0.02);
  put('scarecrow', 43.5, -43.6, 0.4); put('crates', 31.4, -52.2, 0.5); put('bush', 29.8, -46.4); put('tree', 56.2, -38.6);

  // Lavender on the east side, in rows that do not quite lead anywhere.
  for (const [i, z] of [-35, -32.6, -30.2, -27.8, -21.4, -19, -16.6].entries()) for (const x of i % 2 ? [51.3, 55.4] : [50.4, 54.5]) put('lavender', x + (i % 2 ? 0.5 : 0), z, 0.02);
  put('sacks', 49.4, -38.4, 0.3); put('barrel', 57.2, -24.6);

  // Honey, and the flour from the mill.
  for (const [x, z] of [[54.6, -8.4], [56.2, -7], [55.4, -4.8], [56.8, -3]] as const) put('beehive', x, z, x);
  put('hedge', 54, -10.8, 0.04); put('sacks', 45.6, -5, 0.5); put('sacks', 45.8, -7, 1.3); put('crates', 56.6, 2.8, 0.2); put('bale', 51.6, 6.4, 0.9); put('bush', 56.8, 7.2);

  // Maples, south-east: the corner of the farm that is good for nothing but syrup and looking at.
  for (const [x, z] of [[50.8, 12.2], [55.6, 14], [50.2, 18.8], [55.2, 21.6], [50.6, 26], [55.8, 28.4], [51.8, 33], [57, 34]] as const) put('maple', x, z);
  for (const [x, z] of [[48.4, 10.6], [57, 10.8], [53.4, 25.6], [49, 36.6]] as const) put('birch', x, z);
  put('stump', 53.6, 18.6); put('stump', 53, 31.2);
  put('bale', 50.2, 15.2, 0.3); put('crates', 56.8, 18.2, 0.1); put('bush', 49.2, 22.4); put('woodpile', 57, 25, 1.5); put('hedge', 52.6, 37, 0.02); put('bush', 48.8, 30.2);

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
    // What stood in the way of the hurdles was put aside, unless somebody in this yard has to do something with it.
    return out.filter((o) => KEEP.has(o.kind) || (USED.has(o.kind) && inside(b, o.x, o.z)) || !(Math.abs(o.x - x0) < 1.2 || Math.abs(o.x - x1) < 1.2 || Math.abs(o.z - z0) < 1.2 || Math.abs(o.z - z1) < 1.2) || o.x < x0 - 1.2 || o.x > x1 + 1.2 || o.z < z0 - 1.2 || o.z > z1 + 1.2);
  }
  return out;
}
const KEEP = new Set<Kind>(['fence', 'barn', 'gate']);
/** Somebody is sent to them: by a spot, by hunger, by a habit, or through a hole. All that is there whether the thing is or not. */
const USED = new Set<Kind>(['nest', 'carrotBed', 'loosePost', 'sideGate', 'shed', 'bellPost', 'meetSign', 'burrow', 'trapcam', 'trough', 'coopTray', 'bowl', 'bucket', 'cushion']);

const FOOD: FoodSpot[] = (() => {
  let id = 0;
  const f = (kind: FoodKind, r: number, at: readonly (readonly [number, number])[], mask = MASK[kind]): FoodSpot[] => at.map(([x, z]) => ({ id: ++id, kind, x, z, r, mask }));
  return [
    ...f('trough', 1.9, [[-3, 4.4], [1.4, -5.2], [-28.1, 1.5], [33.4, -10], [-33.4, -12.6], [-39.8, 1.2], [41.6, -10.6], [-30.4, -35.4], [40, 24.6]]),
    ...f('tray', 1.5, [[-20.4, -18], [-24.4, -12.2]]),
    ...f('grass', 1.7, [[-9.6, -14.6], [5.6, -15.6], [12.4, -12], [8.4, 4.4], [26.8, 18.6], [33.8, 18.6], [-16.4, -15.2], [-28.2, -2.4], [-25.4, 7.6], [33.6, 1.4], [13.8, 18.6], [-15.6, 23.6], [8.6, 29], [22, 24.4], [36.4, 26.6], [-18.4, -25.2], [12.4, -25.4], [28.8, -22],
      [40.4, 16.6], [42, 30.4], [45, 2.6], [44.4, -8], [38.6, -19.8], [-36.4, 15.6], [-33.4, 28.6], [-41.2, -16.6], [-27.6, -31.6], [7.6, -35], [-45.6, -17.9],
      [-40.4, -38.8], [16.2, -39], [32.6, -39], [45, -15.6], [-9.2, -37.2], [-45, 3], [34.4, 31], [44.6, 26.8], [-14.4, 30.6], [-44.6, 34], [41, -34.4]]),
    ...f('dirt', 1.6, [[12, -14.6], [-5.2, 11.4], [-19.6, 16.8], [29.4, -17], [34.6, -14.4], [-28.2, -12.2], [-11.6, -26.6], [24.4, 30.4], [-31.4, 24], [37.6, 8.6], [-41.4, -12.8], [45, -28.4], [5.4, 27.6], [-31, 30.2], [-36.6, -38.4], [-3.4, -37.6], [41.6, 20.4]]),
    ...f('hay', 1.5, [[-6.3, -12.4], [3, -12], [8, -12.6], [-4, -15.6], [1, -15.4], [-25.2, 28.2], [-29, -26.2], [-7.6, -30.1], [43.4, -29.2], [13.6, -29.6]]),
    ...f('bed', 1.5, BEDS.map((b) => [b.x, b.z] as const)),
    ...f('bowl', 1.0, BOWLS.map((b) => [b.x, b.z] as const)),
    // Ducks dabble along the shore, in the stream and wherever somebody left a bucket.
    ...f('water', 1.8, [[13.2, 0.4], [14.8, 6.2], [25, 7], [27, 0.6], [17, -1.8], [23.2, -6.4], [17.6, 10.6], [23.6, -17], [17, 21.6], [24, -26.4], [-39.8, 25.2], [-43.2, 31.4], [-46.2, 25.4], [24, -33], [-16.4, -34.2]]),
    ...f('water', 1.1, [[5.7, 10.7], [-15.1, -5.6], [29, 21.4], [-27.2, 19.6], [6.4, -38.4]]),
  ];
})();

const W = { c: bit(CHICKEN), d: bit(DUCK), p: bit(PIG), g: bit(GOAT), o: bit(GOOSE), s: bit(SHEEP), b: bit(BUFFALO), h: bit(DOG), k: bit(CAT), r: bit(RABBIT) } as const;
const ZONES: Zone[] = [
  { key: 'yard', x: -1, z: 2, r: 7, who: W.c | W.h | W.k | W.o | W.g }, { key: 'barn', x: -20, z: -2, r: 8.5, who: W.k | W.b | W.g | W.p, draw: 1.5 }, { key: 'coop', x: -21.5, z: -15.5, r: 6, who: W.c | W.d | W.r },
  { key: 'hay', x: 0, z: -14, r: 8, who: W.g | W.s | W.b | W.r | W.c | W.k }, { key: 'mud', x: 31, z: -13.5, r: 5, who: W.p | W.b }, { key: 'pond', x: 20, z: 3, r: 10, who: W.d | W.o },
  { key: 'bank', x: 32.9, z: 2.5, r: 8, who: W.s | W.o | W.k | W.r | W.d, draw: 1.6 },
  { key: 'orchard', x: 30, z: 20, r: 8, who: W.s | W.o | W.h | W.p | W.k }, { key: 'garden', x: -23, z: 16, r: 8, who: W.r | W.c | W.p | W.g }, { key: 'corn', x: 1, z: 27, r: 7, who: W.r | W.c | W.d | W.h | W.k },
  { key: 'lane', x: -33, z: 0, r: 7, who: W.h | W.k | W.b | W.s }, { key: 'track', x: -2, z: -25, r: 8, who: W.b | W.s | W.g | W.r | W.h },
  { key: 'market', x: -42, z: 7, r: 8, who: W.k | W.h | W.c | W.o }, { key: 'machines', x: -41, z: -25, r: 7, who: W.g | W.k | W.r | W.h }, { key: 'mill', x: 42, z: 4, r: 8, who: W.s | W.b | W.c | W.k }, { key: 'pasture', x: 40, z: -22, r: 9, who: W.s | W.b | W.r | W.g }, { key: 'meadow', x: 38, z: 28, r: 8, who: W.s | W.o | W.b },
  { key: 'house', x: -42, z: -11, r: 6, who: W.c | W.h | W.k | W.o }, { key: 'ducks', x: -43, z: 27, r: 7, who: W.d | W.o }, { key: 'glass', x: -28, z: 30, r: 7, who: W.c | W.h | W.k | W.p | W.r }, { key: 'woodside', x: -41, z: -37, r: 7, who: W.g | W.r | W.k | W.b },
  { key: 'wheat', x: -18, z: -35, r: 8, who: W.b | W.d | W.o | W.p }, { key: 'north', x: 8, z: -36, r: 8, who: W.s | W.g | W.h | W.o }, { key: 'maize', x: 34, z: -34, r: 8, who: W.r | W.c | W.d | W.p },
];
const RESTS = [
  [-6, 1.8], [5.4, 6.6], [-2, -7.4], [10.4, -4.6], [-2.2, -13.6], [9.6, 1.6], [13.4, -8.4], [31, 9.6], [33.6, -3], [12.6, 15.4], [-8, 12.6], [13.6, -18.2], [30.6, 6.8],
  [-17, -3.6], [-20.6, -5], [-22, -16], [-16, -15.6], [33.8, -12], [28.6, -11.6],
  [24.6, 19.4], [34, 21], [-14.6, 17.4], [-25, 24], [-9, 20], [8.6, 18.6], [-0.5, -20], [-30, -10.6], [-29.6, 1], [-16.8, -24.4], [8, -25.6], [26.8, 27.8], [6.6, 24.6], [-34.8, 14.4], [-33.6, 26], [30.4, -26],
  [44.6, 12], [40, 32.6], [44.8, -8.6], [41.6, -15.4], [37.4, -35], [-43.4, 1.4], [-38.6, 9.8], [-41.4, -30.8], [-41.2, -9.4], [-28.4, -33], [9, -36], [-18.6, 29.9], [-46.4, 33.4], [20.6, 33.6],
  [-36, -39.4], [-18, -39], [1.6, -38.6], [12.8, -34.4], [20.4, -37], [29, -38.9], [41.2, -38.4], [45.4, -37], [45.2, -20.6], [45.4, 21.6], [30.4, 32.8], [-37.4, 20.6], [-44.6, -36.2], [-5, 31.2], [-41.4, 18.4],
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
    burrows: live.flatMap(([a, b], i) => [{ ...a, to: i * 2 + 1 }, { ...b, to: i * 2 }]),
    traps, tower: TOWER, bike: BIKE, wagon: yard ? WAGONS : null,
    farmerStart: { x: 0, z: 13.4, yaw: Math.PI }, leaves: [],
  };
}

// --- Farm tracks ------------------------------------------------------------
/** Two worn tracks, one through the yard and one along the far bank. Nothing drives there any more; the ruts are still to be seen. */
export const TRACKS: readonly (readonly (readonly [number, number])[])[] = [
  [[-11.4, 0.5], [-5.5, -0.9], [0.5, -0.3], [5.4, 2.6], [7.1, 8]],
  [[36.4, -3.6], [32.6, -1.2], [30.7, 1.6], [30.7, 7.4], [31.5, 10.9], [34.6, 11]],
];

const cache: (FarmMap | null)[] = [null, null, null], raked: (FarmMap | null)[] = [null, null, null];
/** Maps are immutable and shared. `leaves`: the same farm with this year's leaves raked together. */
export function getMap(yard: Yard, leaves = false): FarmMap {
  const m = (cache[yard] ??= build(yard));
  return !leaves ? m : (raked[yard] ??= { ...m, leaves: LEAVES.filter(([x, z]) => inside(m.bounds, x, z, LEAF.r)).map(([x, z]) => ({ box: false, x, z, hw: 0, hd: 0, cos: 1, sin: 0, r: LEAF.r, h: LEAF.h, sight: true, perch: 0, passR: 0, soft: true, over: false, br: LEAF.r })) });
}
