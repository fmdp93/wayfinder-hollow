import {
  BiomeId,
  BossAltarInfo,
  BossType,
  DesertCheckpointInfo,
  EnemyType,
  NpcMerchantInfo,
  QuestNpcInfo,
} from './types';

export const WORLD_PLAYABLE_LIMIT = 375;

export const TOWER_FLOORS = 7;
export const TOWER_FLOOR_HEIGHT = 21.6;
export const TOWER_SLAB_THICKNESS = 0.45;
export const TOWER_ROOFTOP_OFFSET = (TOWER_FLOORS - 1) * TOWER_FLOOR_HEIGHT; // 129.6m
export const TOWER_CIRCULAR_RADIUS = 55.0; // ~110m diameter colossal keep
export const TOWER_SQUARE_HALF = 30.0; // 60m x 60m square-like citadel
export const TOWER_SQUARE_ROOF_HALF = 32.5; // 65m x 65m flared rooftop battlement arena

export function isTowerSquare(bossId: BossType): boolean {
  return bossId === 'golem';
}

export const MERCHANT_INFO: NpcMerchantInfo = {
  name: 'Merchant Aldric',
  title: 'Wandering Quartermaster',
  x: 11.5,
  z: -8.5,
};

export const QUEST_NPC_INFO: QuestNpcInfo = {
  name: 'Guide Theron',
  title: 'Wayfinder Mentor',
  x: -11.5,
  z: -8.5,
};

export interface BiomeDefinition {
  id: BiomeId;
  name: string;
  roster: EnemyType[];
}

export const BIOMES: Record<BiomeId, BiomeDefinition> = {
  grassland: {
    id: 'grassland',
    name: 'Grassland',
    roster: ['dog', 'cat', 'bird', 'monkey', 'fox'],
  },
  deep_forest: {
    id: 'deep_forest',
    name: 'Deep Forest',
    roster: ['wolf', 'bear', 'mushroom', 'bat', 'fox'],
  },
  desert: {
    id: 'desert',
    name: 'Desert',
    roster: ['snake', 'worms', 'alligator', 'crocodile'],
  },
};

export const BOSS_ALTARS: BossAltarInfo[] = [
  {
    id: 'deer',
    biome: 'grassland',
    biomeName: 'Grassland',
    bossName: 'Giant Deer',
    altarName: 'Stag Crest Altar',
    x: -155,
    z: 215,
    accentHex: '#f59e0b',
  },
  {
    id: 'tree',
    biome: 'deep_forest',
    biomeName: 'Deep Forest',
    bossName: 'Giant Tree',
    altarName: 'Hidden Sylvan Hollow',
    x: -190,
    z: -230,
    accentHex: '#22c55e',
  },
  {
    id: 'golem',
    biome: 'desert',
    biomeName: 'Desert',
    bossName: 'Giant Golem',
    altarName: 'Sunstone Pyramid Altar',
    x: 295,
    z: -40,
    accentHex: '#38bdf8',
  },
];

export const DESERT_RIVER_CENTER_X = 162;
export const DESERT_RIVER_WATER_Y = -3.85;

/**
 * 7 Checkpoints spanning the rushing Desert River Gorge (x ~ 132 -> 196).
 */
export const DESERT_CHECKPOINTS: DesertCheckpointInfo[] = [
  { index: 0, x: 126, y: 0.4, z: 4.0, radius: 3.1 },
  { index: 1, x: 138, y: 0.9, z: -4.5, radius: 2.3 },
  { index: 2, x: 150, y: 1.5, z: 6.0, radius: 2.3 },
  { index: 3, x: 162, y: 2.1, z: -2.0, radius: 2.4 },
  { index: 4, x: 174, y: 1.6, z: 7.5, radius: 2.3 },
  { index: 5, x: 185, y: 1.1, z: -4.0, radius: 2.3 },
  { index: 6, x: 198, y: 0.6, z: 2.0, radius: 3.1 },
];

export interface SteppingStoneDef {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

/**
 * Intermediate platformer stepping stones between the 7 Desert river checkpoints.
 */
export const DESERT_STEPPING_STONES: SteppingStoneDef[] = [
  // Between CP1 -> CP2
  { x: 132.0, y: 0.65, z: -0.3, radius: 1.45, height: 6.5 },
  // Between CP2 -> CP3
  { x: 142.2, y: 1.1, z: -0.2, radius: 1.35, height: 7.0 },
  { x: 146.2, y: 1.3, z: 3.4, radius: 1.35, height: 7.2 },
  // Between CP3 -> CP4
  { x: 154.2, y: 1.7, z: 3.2, radius: 1.35, height: 7.6 },
  { x: 158.1, y: 1.9, z: 0.4, radius: 1.35, height: 7.8 },
  // Between CP4 -> CP5
  { x: 166.2, y: 1.95, z: 2.2, radius: 1.35, height: 7.8 },
  { x: 170.2, y: 1.75, z: 5.5, radius: 1.35, height: 7.6 },
  // Between CP5 -> CP6
  { x: 178.0, y: 1.4, z: 3.0, radius: 1.35, height: 7.3 },
  { x: 181.6, y: 1.25, z: -1.2, radius: 1.35, height: 7.1 },
  // Between CP6 -> CP7
  { x: 191.5, y: 0.85, z: -1.0, radius: 1.45, height: 6.8 },
];

export interface LakeDef {
  name: string;
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
  waterY: number;
  bedDepth: number;
}

export const WORLD_LAKES: LakeDef[] = [
  {
    name: 'Emerald Lake',
    x: -64,
    z: 86,
    radiusX: 25,
    radiusZ: 20,
    waterY: -1.1,
    bedDepth: 2.6,
  },
  {
    name: 'Sylvan Falls Basin',
    x: -82,
    z: -132,
    radiusX: 16,
    radiusZ: 15,
    waterY: 1.4,
    bedDepth: 2.5,
  },
  {
    name: 'Sunken Oasis',
    x: 258,
    z: 88,
    radiusX: 17,
    radiusZ: 15,
    waterY: -0.9,
    bedDepth: 2.2,
  },
];

export interface WaterfallDef {
  x: number;
  topY: number;
  bottomY: number;
  z: number;
  width: number;
  rotY: number;
}

export const WORLD_WATERFALLS: WaterfallDef[] = [
  // Deep Forest Mountain Waterfall pouring into Sylvan Falls Basin
  { x: -91, topY: 16.5, bottomY: 1.1, z: -144, width: 6.8, rotY: Math.PI * 0.22 },
  // Northern Canyon Waterfall feeding the Desert River Gorge
  { x: 162, topY: 11.5, bottomY: -4.1, z: -188, width: 14.0, rotY: 0 },
  // Grassland West Ridge Cascade feeding Emerald Lake stream
  { x: -84, topY: 7.5, bottomY: -1.3, z: 74, width: 4.5, rotY: Math.PI * 0.32 },
];

export function riverCenterAtZ(z: number): number {
  return DESERT_RIVER_CENTER_X + Math.sin(z * 0.018) * 10;
}

export function isInDesertRiverHazard(x: number, y: number, z: number): boolean {
  const cx = riverCenterAtZ(z);
  return Math.abs(x - cx) < 30 && y <= DESERT_RIVER_WATER_Y + 0.45;
}

/**
 * Deterministic biome lookup at world position (x, z).
 */
export function biomeAt(x: number, z: number): BiomeId {
  const desertBoundary = riverCenterAtZ(z) + 18;
  if (x >= desertBoundary) return 'desert';

  const forestLine = -65 + Math.sin(x * 0.025) * 14;
  if (z <= forestLine && x < desertBoundary - 22) return 'deep_forest';

  return 'grassland';
}

/**
 * Smooth biome blend weights at (x, z) for seamless terrain vertex tinting.
 */
export function biomeWeightsAt(
  x: number,
  z: number,
): { grassland: number; deep_forest: number; desert: number } {
  const desertBoundary = riverCenterAtZ(z) + 8;
  const desert = smoothstep(desertBoundary - 14, desertBoundary + 14, x);

  const forestLine = -65 + Math.sin(x * 0.025) * 14;
  const forestWeight = 1 - smoothstep(forestLine - 18, forestLine + 18, z);

  const nonDesert = 1 - desert;
  const deep_forest = nonDesert * forestWeight;
  const grassland = nonDesert * (1 - forestWeight);

  return { grassland, deep_forest, desert };
}

/**
 * Deterministic procedural heightfield for the 3-biome world.
 */
function rawGroundHeightAt(x: number, z: number): number {
  const distFromCenter = Math.hypot(x, z);

  // Spacious flat starting plateau (r < 26m) for large base building
  const plateauBlend = smoothstep(23.5, 42.0, distFromCenter);

  const weights = biomeWeightsAt(x, z);

  // 1. Grassland gentle sunlit meadows & rolling swells
  const grassHills =
    Math.sin(x * 0.028) * Math.cos(z * 0.028) * 2.4 +
    Math.sin(x * 0.075 + 0.7) * Math.cos(z * 0.068 - 0.3) * 0.85;

  // 2. Deep Forest towering mountain ridges & hidden misty hollows
  const ridgeA = Math.abs(Math.sin(x * 0.022 + z * 0.017));
  const ridgeB = Math.cos(x * 0.038 - z * 0.031);
  const forestMountains =
    5.5 +
    (1 - ridgeA) * 11.5 +
    ridgeB * 3.8 +
    Math.sin(x * 0.09) * Math.sin(z * 0.09) * 1.4;

  // Carve a grand sheltered hollow around the Giant Tree tower in Deep Forest
  const treeAltar = BOSS_ALTARS.find((a) => a.id === 'tree')!;
  const dTreeAltar = Math.hypot(x - treeAltar.x, z - treeAltar.z);
  const treeHollowMask = 1 - smoothstep(56, 78, dTreeAltar);
  // Surrounding mountain ring ridge frames the colossal tower hollow
  const treeRingMask =
    Math.exp(-Math.pow((dTreeAltar - 86) / 14, 2)) * 9.5;

  // 3. Desert rolling wind-sculpted sand dunes
  const desertDunes =
    Math.sin(x * 0.032 + Math.sin(z * 0.02) * 1.6) * 2.9 +
    Math.cos(z * 0.045) * 1.5 +
    0.8;

  let h =
    (grassHills * weights.grassland +
      (forestMountains * (1 - treeHollowMask * 0.78) + treeRingMask) *
        weights.deep_forest +
      desertDunes * weights.desert) *
    plateauBlend;

  // Carve lakes
  for (const lake of WORLD_LAKES) {
    const nx = (x - lake.x) / lake.radiusX;
    const nz = (z - lake.z) / lake.radiusZ;
    const r = Math.hypot(nx, nz);
    if (r < 1.35) {
      const basin = 1 - smoothstep(0.55, 1.32, r);
      const targetBed = lake.waterY - lake.bedDepth;
      h = h * (1 - basin) + targetBed * basin;
    }
  }

  // Carve Desert River Canyon across x ~ 162 separating East Desert
  const riverCx = riverCenterAtZ(z);
  const distRiver = Math.abs(x - riverCx);
  if (distRiver < 39) {
    const canyonFactor = 1 - smoothstep(23, 39, distRiver);
    const gorgeFloor = DESERT_RIVER_WATER_Y - 2.35;
    h = h * (1 - canyonFactor) + gorgeFloor * canyonFactor;
  }

  // Flatten banks right at CP1 (west bank) and CP7 (east bank) so jumping in/out is clean
  const cpFirst = DESERT_CHECKPOINTS[0];
  const dCp0 = Math.hypot(x - (cpFirst.x - 5), z - cpFirst.z);
  if (dCp0 < 10) {
    const b = 1 - smoothstep(4.5, 10, dCp0);
    h = h * (1 - b) + 0.0 * b;
  }
  const cpLast = DESERT_CHECKPOINTS[DESERT_CHECKPOINTS.length - 1];
  const dCpLast = Math.hypot(x - (cpLast.x + 5), z - cpLast.z);
  if (dCpLast < 10) {
    const b = 1 - smoothstep(4.5, 10, dCpLast);
    h = h * (1 - b) + 0.25 * b;
  }

  // Flatten boss tower foundations cleanly so all 5x colossal 7-floor towers sit level on terrain
  for (const altar of BOSS_ALTARS) {
    const dAltar = Math.hypot(x - altar.x, z - altar.z);
    if (dAltar < 72) {
      const flat = 1 - smoothstep(57.0, 72, dAltar);
      const altarBase = altar.id === 'tree' ? 2.4 : altar.id === 'golem' ? 1.2 : 0.4;
      h = h * (1 - flat) + altarBase * flat;
    }
  }

  // Natural mountain perimeter boundary beyond walkable limit (r > 372)
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 368) {
    const rise = Math.pow((edgeDist - 368) / 14, 1.75) * 4.2;
    h += rise;
  }

  return h;
}

export interface SettlementHomeDef {
  id: string;
  name: string;
  x: number;
  z: number;
  rotY: number;
  biome: BiomeId;
  style: 'cottage' | 'farmhouse' | 'lodge' | 'cabin' | 'adobe';
  baseY: number;
}

export interface SettlementWindmillDef {
  id: string;
  name: string;
  x: number;
  z: number;
  rotY: number;
  biome: BiomeId;
  baseY: number;
}

const RAW_HOMES: Array<Omit<SettlementHomeDef, 'baseY'>> = [
  { id: 'homestead', name: 'Homestead Cottage', x: -46, z: 24, rotY: Math.PI * 0.35, biome: 'grassland', style: 'cottage' },
  { id: 'farmhouse', name: 'Meadow Farmhouse', x: 50, z: 34, rotY: -Math.PI * 0.65, biome: 'grassland', style: 'farmhouse' },
  { id: 'timber_lodge', name: 'Southgate Timber Lodge', x: -10, z: 62, rotY: Math.PI, biome: 'grassland', style: 'lodge' },
  { id: 'forest_cabin', name: 'Sylvan Ranger Cabin', x: -48, z: -92, rotY: Math.PI * 0.15, biome: 'deep_forest', style: 'cabin' },
  { id: 'woodcutter_house', name: 'Highland Outpost House', x: -126, z: -128, rotY: 0, biome: 'deep_forest', style: 'cabin' },
  { id: 'desert_adobe', name: 'Sunstone Adobe House', x: 224, z: 32, rotY: -Math.PI * 0.5, biome: 'desert', style: 'adobe' },
];

const RAW_WINDMILLS: Array<Omit<SettlementWindmillDef, 'baseY'>> = [
  { id: 'sunmeadow_mill', name: 'Sunmeadow Windmill', x: 64, z: -34, rotY: -Math.PI * 0.35, biome: 'grassland' },
  { id: 'lakeside_mill', name: 'Westridge Windmill', x: -112, z: 34, rotY: Math.PI * 0.5, biome: 'grassland' },
  { id: 'dune_mill', name: 'Dune Windpump Mill', x: 248, z: -62, rotY: -Math.PI * 0.55, biome: 'desert' },
];

export const SETTLEMENT_HOMES: SettlementHomeDef[] = RAW_HOMES.map((home) => ({
  ...home,
  baseY: rawGroundHeightAt(home.x, home.z),
}));

export const SETTLEMENT_WINDMILLS: SettlementWindmillDef[] = RAW_WINDMILLS.map((mill) => ({
  ...mill,
  baseY: rawGroundHeightAt(mill.x, mill.z),
}));

const SETTLEMENT_PADS: Array<{ x: number; z: number; baseY: number; innerR: number; outerR: number }> = [
  ...SETTLEMENT_HOMES.map((h) => ({ x: h.x, z: h.z, baseY: h.baseY, innerR: 9.2, outerR: 15.0 })),
  ...SETTLEMENT_WINDMILLS.map((m) => ({ x: m.x, z: m.z, baseY: m.baseY, innerR: 6.4, outerR: 11.5 })),
];

/**
 * Deterministic procedural heightfield for the 3-biome world, including level house/windmill pads.
 */
export function groundHeightAt(x: number, z: number): number {
  let h = rawGroundHeightAt(x, z);
  for (let i = 0; i < SETTLEMENT_PADS.length; i++) {
    const pad = SETTLEMENT_PADS[i];
    const dx = x - pad.x;
    const dz = z - pad.z;
    if (Math.abs(dx) > pad.outerR || Math.abs(dz) > pad.outerR) continue;
    const dist = Math.hypot(dx, dz);
    if (dist < pad.outerR) {
      const flat = 1 - smoothstep(pad.innerR, pad.outerR, dist);
      h = h * (1 - flat) + pad.baseY * flat;
    }
  }
  return h;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getTowerBaseY(altar: BossAltarInfo): number {
  return groundHeightAt(altar.x, altar.z);
}

export function getTowerRooftopY(altar: BossAltarInfo): number {
  return getTowerBaseY(altar) + TOWER_ROOFTOP_OFFSET + TOWER_SLAB_THICKNESS;
}

export function getTowerAtPoint(x: number, z: number, margin = 0): BossAltarInfo | null {
  for (const altar of BOSS_ALTARS) {
    if (isTowerSquare(altar.id)) {
      const hw = TOWER_SQUARE_ROOF_HALF + margin;
      if (Math.abs(x - altar.x) <= hw && Math.abs(z - altar.z) <= hw) {
        return altar;
      }
    } else {
      if (Math.hypot(x - altar.x, z - altar.z) <= TOWER_CIRCULAR_RADIUS + margin) {
        return altar;
      }
    }
  }
  return null;
}

export function getTowerFloorSurfaceAt(x: number, z: number, refY: number): number {
  const groundY = groundHeightAt(x, z);
  const altar = getTowerAtPoint(x, z, 0.5);
  if (!altar) return groundY;
  const baseY = getTowerBaseY(altar);
  const roofY = getTowerRooftopY(altar);
  if (refY >= roofY - 2.2) {
    return Math.max(groundY, roofY);
  }
  for (let f = TOWER_FLOORS - 2; f >= 0; f--) {
    const slabTop = baseY + f * TOWER_FLOOR_HEIGHT + TOWER_SLAB_THICKNESS;
    if (refY >= slabTop - 1.2) {
      return Math.max(groundY, slabTop);
    }
  }
  return groundY;
}

export interface TowerChestSpot {
  x: number;
  y: number;
  z: number;
  lx: number;
  lz: number;
  rotY: number;
  pedestalHeight: number;
  isInner: boolean;
}

export interface TowerShaftHole {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
}

// Floor 1->2 (idx 0) through Floor 6->7 Rooftop (idx 5) shaft positions anywhere inside towers (not all on building sides)
const SQUARE_SHAFT_HOLES: TowerShaftHole[] = [
  { cx: 0.0, cz: 0.0, hw: 7.4, hd: 7.4 },     // F1->F2: Dead center atrium shaft
  { cx: -19.5, cz: -1.5, hw: 7.2, hd: 7.2 },  // F2->F3: West mid-inner wing
  { cx: 1.5, cz: -19.5, hw: 7.2, hd: 7.2 },   // F3->F4: North mid-inner wing
  { cx: 19.5, cz: 2.0, hw: 7.2, hd: 7.2 },    // F4->F5: East mid-inner wing
  { cx: -1.5, cz: 19.5, hw: 7.2, hd: 7.2 },   // F5->F6: South mid-inner wing
  { cx: 0.0, cz: -19.2, hw: 7.0, hd: 7.0 },   // F6->F7 Roof: North interior hatch (clear of (0,0) Boss Altar)
];

const DEER_SHAFT_HOLES: TowerShaftHole[] = [
  { cx: 0.0, cz: 32.0, hw: 7.4, hd: 7.4 },    // F1->F2: South-mid interior (away from -55 North gate & 21m pillars)
  { cx: 0.0, cz: 0.0, hw: 7.4, hd: 7.4 },     // F2->F3: Dead center sanctum shaft
  { cx: -32.0, cz: -10.0, hw: 7.4, hd: 7.4 }, // F3->F4: West inner-mid bay
  { cx: 24.0, cz: -24.0, hw: 7.4, hd: 7.4 },  // F4->F5: Northeast mid-ring bay
  { cx: 31.0, cz: 14.0, hw: 7.4, hd: 7.4 },   // F5->F6: East-southeast mid bay
  { cx: -20.0, cz: 22.0, hw: 7.0, hd: 7.0 },  // F6->F7 Roof: Southwest interior hatch (clear of Boss Altar)
];

const TREE_SHAFT_HOLES: TowerShaftHole[] = [
  { cx: 0.0, cz: 0.0, hw: 7.4, hd: 7.4 },     // F1->F2: Dead center atrium shaft
  { cx: 30.5, cz: -12.0, hw: 7.4, hd: 7.4 },  // F2->F3: East-northeast inner bay
  { cx: -28.0, cz: -22.0, hw: 7.4, hd: 7.4 }, // F3->F4: Northwest mid bay
  { cx: -24.0, cz: 24.0, hw: 7.4, hd: 7.4 },  // F4->F5: Southwest mid bay
  { cx: 22.0, cz: 26.0, hw: 7.4, hd: 7.4 },   // F5->F6: Southeast mid bay
  { cx: 0.0, cz: -28.0, hw: 7.0, hd: 7.0 },   // F6->F7 Roof: North interior hatch (clear of Boss Altar)
];

export function getTowerFloorShaftHoles(bossId: BossType): TowerShaftHole[] {
  if (isTowerSquare(bossId)) return SQUARE_SHAFT_HOLES;
  return bossId === 'deer' ? DEER_SHAFT_HOLES : TREE_SHAFT_HOLES;
}

function isNearShaftHole(
  lx: number,
  lz: number,
  hole: TowerShaftHole | null,
  margin: number,
): boolean {
  if (!hole) return false;
  return (
    Math.abs(lx - hole.cx) <= hole.hw + margin &&
    Math.abs(lz - hole.cz) <= hole.hd + margin
  );
}

export function getTowerFloorChestSpots(
  altar: BossAltarInfo,
  floorIdx: number,
): TowerChestSpot[] {
  const baseY = getTowerBaseY(altar);
  const walkY = baseY + floorIdx * TOWER_FLOOR_HEIGHT + TOWER_SLAB_THICKNESS;
  const pedestalHeight = 0.55;
  const spots: TowerChestSpot[] = [];
  const holes = getTowerFloorShaftHoles(altar.id);
  const dropHole = floorIdx > 0 ? holes[floorIdx - 1] : null;
  const ascendHole = floorIdx < holes.length ? holes[floorIdx] : null;

  if (isTowerSquare(altar.id)) {
    const candidates: Array<[number, number, number]> = [
      [-23.5, -23.5, Math.PI * 0.25],
      [23.5, -23.5, -Math.PI * 0.25],
      [23.5, 23.5, -Math.PI * 0.75],
      [-23.5, 23.5, Math.PI * 0.75],
      [0, -23.5, 0],
      [0, 23.5, Math.PI],
      [23.5, 0, -Math.PI * 0.5],
      [-18.5, -18.5, Math.PI * 0.25],
      [18.5, 18.5, -Math.PI * 0.75],
    ];
    const valid = candidates.filter(([lx, lz]) => {
      if (isNearShaftHole(lx, lz, dropHole, 4.0)) return false;
      if (isNearShaftHole(lx, lz, ascendHole, 9.0)) return false;
      // Avoid ground floor west entry corridor
      if (floorIdx === 0 && lx < -16 && Math.abs(lz) < 8) return false;
      // Avoid 4 structural pillars at (±10.5, ±10.5)
      if (
        Math.abs(Math.abs(lx) - 10.5) < 4.5 &&
        Math.abs(Math.abs(lz) - 10.5) < 4.5
      ) {
        return false;
      }
      return true;
    });
    for (let c = 0; c < 4 && c < valid.length; c++) {
      const [lx, lz, rotY] = valid[(c + floorIdx) % valid.length];
      spots.push({
        x: altar.x + lx,
        y: walkY + pedestalHeight,
        z: altar.z + lz,
        lx,
        lz,
        rotY,
        pedestalHeight,
        isInner: Math.hypot(lx, lz) < 20,
      });
    }
  } else {
    const segAng = (Math.PI * 2) / 16;
    const gateSegIdx = altar.id === 'deer' ? 8 : 0;
    const gateAng = gateSegIdx * segAng;

    const candidateRings: Array<{ rad: number; isInner: boolean }> = [
      { rad: 30.0, isInner: true },
      { rad: 46.5, isInner: false },
    ];

    for (const ring of candidateRings) {
      let pickedCount = 0;
      for (let probe = 0; probe < 16 && pickedCount < 2; probe++) {
        const sIdx = (floorIdx * 3 + probe * 3 + (ring.isInner ? 1 : 6)) % 16;
        const ang = sIdx * segAng;
        const lx = Math.sin(ang) * ring.rad;
        const lz = Math.cos(ang) * ring.rad;

        if (isNearShaftHole(lx, lz, dropHole, 4.2)) continue;
        if (isNearShaftHole(lx, lz, ascendHole, 9.2)) continue;
        if (
          floorIdx === 0 &&
          !ring.isInner &&
          Math.hypot(lx - Math.sin(gateAng) * 48, lz - Math.cos(gateAng) * 48) < 12
        ) {
          continue;
        }
        // Avoid 8 inner pillars at r = 21m
        let hitsPillar = false;
        for (let p = 0; p < 8; p++) {
          const pa = p * (Math.PI * 0.25) + 0.15;
          if (Math.hypot(lx - Math.sin(pa) * 21.0, lz - Math.cos(pa) * 21.0) < 5.0) {
            hitsPillar = true;
            break;
          }
        }
        if (hitsPillar) continue;
        if (spots.some((sp) => Math.hypot(lx - sp.lx, lz - sp.lz) < 10.0)) continue;

        spots.push({
          x: altar.x + lx,
          y: walkY + pedestalHeight,
          z: altar.z + lz,
          lx,
          lz,
          rotY: ang + Math.PI,
          pedestalHeight,
          isInner: ring.isInner,
        });
        pickedCount++;
      }
    }
  }

  return spots;
}


