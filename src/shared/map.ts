// Three O'Clock Farm. One list of objects drives rendering, movement and visibility.
// Axes: +X right, +Z toward the entrance, Y up. Units are metres.

/** Boxes are [localX, localZ, width(x), depth(z), height]. */
export interface KindDef {
  boxes?: readonly (readonly [number, number, number, number, number])[];
  /** Cylinder: [radius, height]. */
  circle?: readonly [number, number];
  /** Blocks the camera lens and the eye. Thin rails do not. */
  sight: boolean;
  /** Animals can stand on top. */
  perch?: boolean;
  /** Bodies with a radius up to this slip through. */
  passR?: number;
}

export const KINDS = {
  fence: { boxes: [[0, 0, 2, 0.14, 1.0]], sight: false },
  fenceGap: { boxes: [[0, 0, 2, 0.14, 1.0]], sight: false, passR: 0.21 },
  hedge: { boxes: [[0, 0, 4, 0.9, 1.5]], sight: true },
  haystack: { circle: [1.65, 2.7], sight: true },
  bale: { boxes: [[0, 0, 1.3, 0.75, 0.62]], sight: true, perch: true },
  baleStack: { boxes: [[0, 0, 2.6, 0.8, 1.24]], sight: true },
  trough: { boxes: [[0, 0, 2.2, 0.66, 0.42]], sight: true },
  coopTray: { boxes: [[0, 0, 1.5, 0.4, 0.14]], sight: false },
  bucket: { circle: [0.24, 0.36], sight: false },
  barrel: { circle: [0.36, 0.95], sight: true },
  crates: { boxes: [[0, 0, 1.5, 1.0, 1.5]], sight: true },
  well: { circle: [0.85, 0.95], sight: true },
  tree: { circle: [0.34, 3], sight: true },
  bush: { circle: [0.62, 0.95], sight: true },
  sunflowers: { boxes: [[0, 0, 4, 0.6, 1.75]], sight: true },
  pumpkin: { circle: [0.3, 0.42], sight: false },
  woodpile: { boxes: [[0, 0, 2.4, 0.8, 1.1]], sight: true },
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
} as const satisfies Record<string, KindDef>;
export type Kind = keyof typeof KINDS;

export interface MapObject { kind: Kind; x: number; z: number; rot: number; /** cosmetic seed */ v: number }

/** Movement/visibility volume in world space. */
export interface Collider {
  box: boolean;
  x: number; z: number;
  hw: number; hd: number; cos: number; sin: number;
  r: number; h: number;
  sight: boolean; perch: boolean; passR: number;
  /** Bounding radius for a cheap reject. */
  br: number;
}

export type FoodKind = 'trough' | 'grass' | 'dirt' | 'water' | 'tray' | 'spill' | 'grain';
export interface FoodSpot { id: number; kind: FoodKind; x: number; z: number; r: number; /** bit per species */ mask: number }
const C = 1, D = 2, P = 4, G = 8;
export const ALL_MASK = C | D | P | G;

export interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface Zone { key: string; x: number; z: number; r: number }

export interface FarmMap {
  small: boolean;
  bounds: Rect;
  objects: MapObject[];
  colliders: Collider[];
  food: FoodSpot[];
  zones: Zone[];
  /** Where herds like to lie down. */
  rests: { x: number; z: number }[];
  farmerStart: { x: number; z: number; yaw: number };
}

export const FULL: Rect = { x0: -29.5, x1: 29.5, z0: -23.5, z1: 23.5 };
export const SMALL: Rect = { x0: -13, x1: 23.5, z0: -17.4, z1: 12 };
export const POND = { x: 15.5, z: 2, rx: 6.4, rz: 5 } as const;
export const MUD = { x: 19.5, z: -13.5, r: 2.5 } as const;
export const CART_PATH: readonly (readonly [number, number])[] = [[-11.4, 0.5], [-5.5, -0.9], [0.5, -0.3], [5.4, 2.6], [7.1, 8]];
export const CART = { hw: 0.62, hd: 1.0, h: 1.5 } as const;
export const GATE = { x: 0, z: 15.5 } as const;
/** Where "Quitting Time" makes everybody look. */
export const BARN_DOOR = { x: -14, z: -2 } as const;
export const LOBBY_SPAWN = { x: 0, z: 18.2, yaw: Math.PI } as const;

export function makeCollider(x: number, z: number, rot: number, w: number, d: number, h: number, def: KindDef): Collider {
  return {
    box: true, x, z, hw: w / 2, hd: d / 2, cos: Math.cos(rot), sin: Math.sin(rot), r: 0, h,
    sight: def.sight, perch: !!def.perch, passR: def.passR ?? 0, br: Math.hypot(w, d) / 2,
  };
}

/** Same rotation convention as Object3D.rotation.y. */
export const rotX = (x: number, z: number, rot: number): number => x * Math.cos(rot) + z * Math.sin(rot);
export const rotZ = (x: number, z: number, rot: number): number => -x * Math.sin(rot) + z * Math.cos(rot);

function collidersFor(o: MapObject): Collider[] {
  const def: KindDef = KINDS[o.kind];
  if (def.circle) {
    const [r, h] = def.circle;
    return [{ box: false, x: o.x, z: o.z, hw: 0, hd: 0, cos: 1, sin: 0, r, h, sight: def.sight, perch: !!def.perch, passR: def.passR ?? 0, br: r }];
  }
  return (def.boxes ?? []).map(([lx, lz, w, d, h]) =>
    makeCollider(o.x + rotX(lx, lz, o.rot), o.z + rotZ(lx, lz, o.rot), o.rot, w, d, h, def));
}

export function inPond(x: number, z: number, grow = 0): boolean {
  return ((x - POND.x) / (POND.rx + grow)) ** 2 + ((z - POND.z) / (POND.rz + grow)) ** 2 < 1;
}
export const inMud = (x: number, z: number): boolean => (x - MUD.x) ** 2 + (z - MUD.z) ** 2 < MUD.r * MUD.r;

function buildObjects(small: boolean): MapObject[] {
  const out: MapObject[] = [];
  let v = 7;
  const put = (kind: Kind, x: number, z: number, rot = 0): void => { v = (v * 16807) % 2147483647; out.push({ kind, x, z, rot, v: v % 997 }); };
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
  fence(-30, -24, 30, -24); fence(-30, -24, -30, 24); fence(30, -24, 30, 24);
  fence(-30, 24, -4, 24); fence(4, 24, 30, 24);

  // Backdrop.
  put('waterTower', 5.5, -33); put('silo', -29, -30, 0.3);

  // Entrance gate with the sign.
  put('gate', GATE.x, GATE.z);
  fence(-7.3, GATE.z, -3.3, GATE.z, [1]); fence(3.3, GATE.z, 7.3, GATE.z, [0]);

  // Yard.
  put('trough', -3, 4.4, 0.12); put('trough', 1.4, -5.6, -0.1);
  put('well', 4.3, 10.4); put('bucket', 5.7, 10.9);
  put('bale', -8.2, 7.6, 0.35); put('bale', -6.7, 8.6, -0.5); put('baleStack', -9.6, 9.6, 0.1);
  put('barrel', -11.9, -5.0); put('barrel', -11.4, -5.8); put('crates', -11.6, 5.4, 0.2);
  put('bale', 5.6, -3.0, 1.1); put('bush', 8.6, 10.6);

  // Haystack row: the shortcut runs behind it.
  put('haystack', -8.2, -9.2); put('haystack', -4.3, -10.1); put('haystack', 0.7, -9.5); put('haystack', 4.9, -10.3); put('haystack', 8.9, -9.3);
  put('bale', -6.2, -12.4, 0.15); put('bale', 2.8, -12.9, -0.3); put('bale', 7.2, -12.6, 0.7);
  // Open at both ends in the full yard, so the lane behind it is never a trap. The small yard ends here.
  for (let x = small ? -10 : -8; x <= 10; x += 4) put('hedge', x, -18.2);
  put('bush', -11.2, -16.2); put('bush', 11.3, -16.3); put('woodpile', -0.6, -16.9, 0.02);

  // Barn.
  put('barn', -20, -2);
  put('trough', -23.9, 1.9, Math.PI / 2); put('bale', -18.2, 1.4, 0.1); put('bale', -16.3, 1.9, 1.2); put('baleStack', -24.2, -5.0, Math.PI / 2);
  put('bucket', -15.1, -5.6); put('barrel', -18.9, 2.2);

  // Coop corner.
  put('coop', -25, -19.6, 0.25); put('coopTray', -19.4, -18.4, 0.2); put('coopTray', -23.2, -12.6, -0.4);
  fence(-13, -23.5, -13, -17.5, [1]); fence(-13, -13.5, -13, -9.5, small ? [] : [0]);
  put('tree', -16.4, -21); put('crates', -16.3, -10.6, 0.5); put('barrel', -27.8, -11.5); put('bush', -28, -15.6);

  // Mud pen.
  fence(12.5, -23.5, 12.5, -17.5, [1]); fence(12.5, -13, 12.5, -9, [1]);
  fence(12.5, -8.6, 18.5, -8.6, [1]); fence(23.5, -8.6, 29.5, -8.6, [1]);
  put('trough', 25.4, -17.2, 0.4); put('tree', 27.4, -21.6); put('woodpile', 16.5, -20.8, 0.3); put('bale', 15.4, -11, 0.5); put('bale', small ? 22.2 : 23.4, -11.2, -0.4);

  // Pond shore.
  put('bush', 9.2, -3.6); put('bush', 22.6, 6.6); put('barrel', 23.1, -4.6); put('bale', 8.9, 7.0, -0.7);

  // Orchard (south-east).
  put('tree', 13.5, 14.8); put('tree', 19.6, 13.4); put('tree', 25.2, 15.6); put('tree', 16.6, 20.4); put('tree', 22.8, 20.6); put('tree', 27, 9.6);
  put('crates', 21.4, 17.2, 0.4); put('bale', 11.2, 19.6, 0.3); put('bush', 27.6, 19.8); put('bucket', 17.6, 17.2); put('woodpile', 26.9, 2.2, Math.PI / 2);

  // Kitchen garden (south-west).
  put('sunflowers', -22.5, 11.4); put('sunflowers', -16.8, 11.4); put('sunflowers', -22.5, 15.8); put('sunflowers', -16.8, 15.8);
  put('scarecrow', -19.6, 13.7); put('pumpkin', -25, 13.2); put('pumpkin', -24.3, 13.9); put('pumpkin', -14.1, 13.1); put('pumpkin', -19.2, 18.4); put('pumpkin', -18.4, 18.9);
  put('bucket', -26.4, 18.1); put('crates', -12.4, 19.8, -0.3); put('tree', -27.6, 7.4); put('bale', -21.6, 20.6, 0.2); put('bush', -28.2, 21.6);
  fence(-12, 9.6, -12, 13.6, [1]);

  if (small) {
    // Temporary hurdles close the outer loops. No chicken holes here: a hole has to lead somewhere.
    fence(-13, -9.5, -13, 12); fence(-13, 12, 23.5, 12); fence(23.5, 12, 23.5, -8.6);
    fence(-13, -17.4, -12, -17.4); fence(12.5, -17.4, 23.5, -17.4); fence(23.5, -8.6, 23.5, -17.4); fence(-13, -17.4, -13, -13.5);
  }
  return out;
}

const FOOD: FoodSpot[] = [
  { id: 1, kind: 'trough', x: -3, z: 4.4, r: 1.9, mask: ALL_MASK },
  { id: 2, kind: 'trough', x: 1.4, z: -5.6, r: 1.9, mask: ALL_MASK },
  { id: 3, kind: 'trough', x: -23.9, z: 1.9, r: 1.9, mask: ALL_MASK },
  { id: 4, kind: 'trough', x: 25.4, z: -17.2, r: 1.9, mask: ALL_MASK },
  { id: 5, kind: 'tray', x: -19.4, z: -18.4, r: 1.5, mask: C | D },
  { id: 6, kind: 'tray', x: -23.2, z: -12.6, r: 1.5, mask: C | D },
  { id: 10, kind: 'grass', x: -9.2, z: -14.6, r: 1.7, mask: C | G },
  { id: 11, kind: 'grass', x: 5.2, z: -15.2, r: 1.7, mask: C | G },
  { id: 12, kind: 'grass', x: 23.4, z: 12.6, r: 1.7, mask: C | G },
  { id: 13, kind: 'grass', x: 14.4, z: 18, r: 1.7, mask: C | G },
  { id: 14, kind: 'grass', x: -25.4, z: 9, r: 1.7, mask: C | G },
  { id: 15, kind: 'grass', x: -16.6, z: -15.2, r: 1.7, mask: C | G },
  { id: 16, kind: 'grass', x: 8.2, z: 5, r: 1.6, mask: C | G },
  { id: 17, kind: 'grass', x: -27.6, z: -1.5, r: 1.5, mask: C | G | P },
  { id: 18, kind: 'grass', x: 3.6, z: -21, r: 1.7, mask: C | G },
  { id: 20, kind: 'dirt', x: 9.6, z: -14.4, r: 1.6, mask: C | P },
  { id: 21, kind: 'dirt', x: -5.2, z: 11, r: 1.5, mask: C | P },
  { id: 22, kind: 'dirt', x: -19.6, z: 16.8, r: 1.6, mask: C | P },
  { id: 23, kind: 'dirt', x: 22.2, z: -20.6, r: 1.6, mask: C | P },
  { id: 24, kind: 'dirt', x: 26.6, z: 6, r: 1.5, mask: C | P },
  { id: 25, kind: 'dirt', x: -25.6, z: -9.2, r: 1.5, mask: C | P },
  { id: 26, kind: 'dirt', x: -5.4, z: -21, r: 1.5, mask: C | P },
  { id: 30, kind: 'water', x: 9.7, z: 0.4, r: 1.8, mask: D },
  { id: 31, kind: 'water', x: 12.3, z: 6.6, r: 1.8, mask: D },
  { id: 32, kind: 'water', x: 19.4, z: 6.2, r: 1.8, mask: D },
  { id: 33, kind: 'water', x: 21, z: -0.6, r: 1.8, mask: D },
  { id: 34, kind: 'water', x: 15, z: -3, r: 1.8, mask: D },
  { id: 35, kind: 'water', x: 5.7, z: 10.9, r: 1.1, mask: D },
  { id: 36, kind: 'water', x: -15.1, z: -5.6, r: 1.1, mask: D },
  { id: 37, kind: 'water', x: 17.6, z: 17.2, r: 1.1, mask: D },
  { id: 38, kind: 'water', x: -26.4, z: 18.1, r: 1.1, mask: D },
];

const ZONES: Zone[] = [
  { key: 'yard', x: -1, z: 2, r: 7 }, { key: 'barn', x: -19.5, z: -2, r: 5 }, { key: 'coop', x: -21, z: -15.5, r: 6 },
  { key: 'hay', x: 0, z: -14, r: 7 }, { key: 'mud', x: 20, z: -14.5, r: 6 }, { key: 'pond', x: 15.5, z: 2, r: 8 },
  { key: 'orchard', x: 20, z: 17, r: 7 }, { key: 'garden', x: -20, z: 14, r: 7 },
];
const RESTS = [
  { x: -6, z: 1.8 }, { x: 4.4, z: 6.6 }, { x: -2, z: -7.6 }, { x: 8.6, z: -6 }, { x: -2.2, z: -14 }, { x: 9.6, z: 9 }, { x: 17, z: -6.4 }, { x: 21.5, z: 9.6 },
  { x: -17, z: -3.6 }, { x: -20.6, z: -5 }, { x: -22, z: -16 }, { x: -16, z: -18 }, { x: 24.4, z: -13 }, { x: 15.5, z: -17 },
  { x: 24, z: 18.4 }, { x: 12, z: 16.8 }, { x: -14.6, z: 17.8 }, { x: -25, z: 20 }, { x: -9, z: 20 }, { x: 8, z: 18.6 }, { x: -0.5, z: -20.8 },
];

const inside = (r: Rect, x: number, z: number, m = 0.6): boolean => x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m;

function build(small: boolean): FarmMap {
  const bounds = small ? SMALL : FULL;
  const objects = buildObjects(small);
  return {
    small, bounds, objects,
    colliders: objects.flatMap(collidersFor),
    food: FOOD.filter((f) => inside(bounds, f.x, f.z)),
    zones: ZONES.filter((z) => inside(bounds, z.x, z.z, 2)),
    rests: RESTS.filter((z) => inside(bounds, z.x, z.z)),
    farmerStart: small ? { x: 0, z: 11, yaw: Math.PI } : { x: 0, z: 13.6, yaw: Math.PI },
  };
}

const cache: (FarmMap | null)[] = [null, null];
/** Maps are immutable and shared. */
export function getMap(small: boolean): FarmMap {
  return (cache[small ? 1 : 0] ??= build(small));
}

// --- Cart -------------------------------------------------------------------
const segLen: number[] = [];
let cartLen = 0;
for (let i = 1; i < CART_PATH.length; i++) {
  const l = Math.hypot(CART_PATH[i][0] - CART_PATH[i - 1][0], CART_PATH[i][1] - CART_PATH[i - 1][1]);
  segLen.push(l); cartLen += l;
}
/** Point and heading at fraction t of the cart route. */
export function cartPoint(t: number): { x: number; z: number; yaw: number } {
  let d = Math.min(1, Math.max(0, t)) * cartLen;
  for (let i = 0; i < segLen.length; i++) {
    const a = CART_PATH[i], b = CART_PATH[i + 1];
    if (d <= segLen[i] || i === segLen.length - 1) {
      const k = Math.min(1, d / segLen[i]);
      const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
      return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw };
    }
    d -= segLen[i];
  }
  return { x: CART_PATH[0][0], z: CART_PATH[0][1], yaw: 0 };
}
