import * as THREE from 'three';
import { DropManager, RESOURCE_ITEMS } from './items';
import { MaterialPalette } from './materials';
import {
  BOSS_ALTARS,
  TOWER_FLOORS,
  biomeAt,
  getTowerFloorChestSpots,
  getTowerRooftopY,
  groundHeightAt,
  isTowerSquare,
  riverCenterAtZ,
} from './terrain';
import { ChestLootItemEntry, ChestTier, MonsterItemDef } from './types';

const CHEST_TIER_ORDER: ChestTier[] = [
  'wooden',
  'bronze',
  'iron',
  'gold',
  'diamond',
  'platinum',
];

const CHEST_ITEM_PURPOSE: Record<string, string> = {
  bronze_ore: 'Craft Bronze Tools & fortify structures to Bronze (10× HP)',
  iron_ore: 'Craft Iron Tools & fortify structures to Iron (25× HP)',
  gold_ore: 'Craft Gold Tools & fortify structures to Gold (60× HP)',
  diamond_gem: 'Craft Diamond Tools & fortify structures to Diamond (150× HP)',
  platinum_ore: 'Forge masterwork Platinum Tools & 400× HP Platinum fortresses',
  wild_herb: 'Craft Healing Totems (auto-repair bases) or sell to Merchant',
  jump_feather: 'Hold in Bag for +1 Mid-Air Jump each (max 3 stacked)',
};

export interface WorldChest {
  id: number;
  tier: ChestTier;
  name: string;
  x: number;
  y: number;
  z: number;
  inTower: boolean;
  floor: number; // 0 = overworld, 1..7 = tower floor
  opened: boolean;
  openProgress: number;
  group: THREE.Group;
  lidPivot: THREE.Group;
  beaconMesh: THREE.Mesh;
  phase: number;
}

interface ChestTierMeta {
  name: string;
  tierLabel: string;
  lootHint: string;
  bodyHex: number;
  trimHex: number;
  accentHex: number;
  bodyRoughness: number;
  trimMetalness: number;
  trimRoughness: number;
  coins: [number, number];
  expOrbs: number;
  expEach: number;
  featherChance: number;
  powerUpChance: number;
}

export const CHEST_TIER_META: Record<ChestTier, ChestTierMeta> = {
  wooden: {
    name: 'Wooden Chest',
    tierLabel: 'Tier I · World 1 Coffer',
    lootHint: 'Coins, EXP, Bronze Ore & Wild Herbs',
    bodyHex: 0x7c4e2e,
    trimHex: 0x525866,
    accentHex: 0xf59e0b,
    bodyRoughness: 0.78,
    trimMetalness: 0.45,
    trimRoughness: 0.42,
    coins: [10, 18],
    expOrbs: 2,
    expEach: 15,
    featherChance: 0,
    powerUpChance: 0.25,
  },
  bronze: {
    name: 'Bronze Chest',
    tierLabel: 'Tier II · Reinforced Coffer',
    lootHint: 'Coins, Bronze Ore, Herbs & Supplies',
    bodyHex: 0x8f4719,
    trimHex: 0xd97706,
    accentHex: 0xfbbf24,
    bodyRoughness: 0.56,
    trimMetalness: 0.72,
    trimRoughness: 0.28,
    coins: [15, 26],
    expOrbs: 3,
    expEach: 15,
    featherChance: 0,
    powerUpChance: 0.35,
  },
  iron: {
    name: 'Iron Chest',
    tierLabel: 'Tier III · Bastion Strongbox',
    lootHint: 'Coins, Iron Ore, Bronze & Power-Ups',
    bodyHex: 0x475569,
    trimHex: 0xcbd5e1,
    accentHex: 0x38bdf8,
    bodyRoughness: 0.44,
    trimMetalness: 0.8,
    trimRoughness: 0.24,
    coins: [26, 42],
    expOrbs: 4,
    expEach: 18,
    featherChance: 0.08,
    powerUpChance: 0.5,
  },
  gold: {
    name: 'Gold Chest',
    tierLabel: 'Tier IV · Gilded Vault',
    lootHint: 'Gold Ore, Iron, Power-Ups & Rare Feather',
    bodyHex: 0xa16207,
    trimHex: 0xfde047,
    accentHex: 0xf97316,
    bodyRoughness: 0.34,
    trimMetalness: 0.88,
    trimRoughness: 0.2,
    coins: [44, 68],
    expOrbs: 5,
    expEach: 22,
    featherChance: 0.22,
    powerUpChance: 0.72,
  },
  diamond: {
    name: 'Diamond Chest',
    tierLabel: 'Tier V · Crystalline Reliquary',
    lootHint: 'Diamonds, Gold, Platinum & Wind Feather',
    bodyHex: 0x0369a1,
    trimHex: 0x7dd3fc,
    accentHex: 0x22d3ee,
    bodyRoughness: 0.26,
    trimMetalness: 0.85,
    trimRoughness: 0.16,
    coins: [72, 110],
    expOrbs: 6,
    expEach: 28,
    featherChance: 0.45,
    powerUpChance: 0.88,
  },
  platinum: {
    name: 'Platinum Chest',
    tierLabel: 'Tier VI · Royal Sanctum Cache',
    lootHint: 'Platinum Ore, Diamonds, Feathers & Riches',
    bodyHex: 0x64748b,
    trimHex: 0xe0e7ff,
    accentHex: 0xc084fc,
    bodyRoughness: 0.22,
    trimMetalness: 0.92,
    trimRoughness: 0.14,
    coins: [120, 175],
    expOrbs: 7,
    expEach: 36,
    featherChance: 0.78,
    powerUpChance: 1.0,
  },
};

export interface ChestOpenResult {
  chest: WorldChest;
  meta: ChestTierMeta;
  coinAmount: number;
  expAmount: number;
  powerUpLabel?: string;
  items: ChestLootItemEntry[];
}

export class WorldChestManager {
  private scene: THREE.Scene;
  private worldNumber = 1;
  private chests: WorldChest[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  private bodyGeo: THREE.BufferGeometry;
  private bandGeo: THREE.BufferGeometry;
  private footGeo: THREE.BufferGeometry;
  private lidGeo: THREE.BufferGeometry;
  private lidCrownGeo: THREE.BufferGeometry;
  private lockPlateGeo: THREE.BufferGeometry;
  private beaconGeo: THREE.BufferGeometry;

  private tierBodyMats: Partial<Record<ChestTier, THREE.MeshStandardMaterial>> = {};
  private tierTrimMats: Partial<Record<ChestTier, THREE.MeshStandardMaterial>> = {};
  private tierAccentMats: Partial<Record<ChestTier, THREE.MeshStandardMaterial>> = {};

  constructor(scene: THREE.Scene, palette: MaterialPalette) {
    this.scene = scene;
    const tex = palette.textures;

    const track = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };

    this.bodyGeo = track(new THREE.BoxGeometry(1.16, 0.56, 0.78));
    this.bandGeo = track(new THREE.BoxGeometry(0.11, 0.58, 0.82));
    this.footGeo = track(new THREE.BoxGeometry(0.16, 0.08, 0.16));
    this.lidGeo = track(new THREE.BoxGeometry(1.2, 0.22, 0.82));
    this.lidCrownGeo = track(new THREE.BoxGeometry(1.18, 0.12, 0.5));
    this.lockPlateGeo = track(new THREE.BoxGeometry(0.22, 0.26, 0.09));
    this.beaconGeo = track(new THREE.OctahedronGeometry(0.16, 0));

    for (const tier of Object.keys(CHEST_TIER_META) as ChestTier[]) {
      const m = CHEST_TIER_META[tier];
      const isWooden = tier === 'wooden';
      const isDiamond = tier === 'diamond';
      const bMat = new THREE.MeshStandardMaterial({
        color: isWooden ? 0xb48052 : m.bodyHex,
        roughness: m.bodyRoughness,
        metalness: isWooden ? 0.06 : 0.35,
        map: isWooden ? tex.wood : isDiamond ? tex.rock : tex.metal,
        bumpMap: isWooden ? tex.woodBump : isDiamond ? tex.rockBump : tex.metalBump,
        bumpScale: isWooden ? 0.032 : isDiamond ? 0.022 : 0.018,
      });
      const tMat = new THREE.MeshStandardMaterial({
        color: m.trimHex,
        roughness: m.trimRoughness,
        metalness: m.trimMetalness,
        map: tex.metal,
        bumpMap: tex.metalBump,
        bumpScale: 0.016,
      });
      const aMat = new THREE.MeshStandardMaterial({
        color: m.accentHex,
        emissive: m.accentHex,
        emissiveIntensity: 1.05,
        roughness: 0.2,
        metalness: 0.25,
        bumpMap: tex.metalBump,
        bumpScale: 0.014,
      });
      this.tierBodyMats[tier] = bMat;
      this.tierTrimMats[tier] = tMat;
      this.tierAccentMats[tier] = aMat;
      this.materials.push(bMat, tMat, aMat);
    }

    this.populateAllChests();
  }

  private addChest(
    id: number,
    tier: ChestTier,
    x: number,
    y: number,
    z: number,
    rotY: number,
    inTower: boolean,
    floor: number,
  ): void {
    const meta = CHEST_TIER_META[tier];
    const bodyMat = this.tierBodyMats[tier]!;
    const trimMat = this.tierTrimMats[tier]!;
    const accentMat = this.tierAccentMats[tier]!;

    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;
    this.scene.add(group);

    // 1. Main vault hull sitting on corner feet
    const body = new THREE.Mesh(this.bodyGeo, bodyMat);
    body.position.set(0, 0.32, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // 2. Flanking metal reinforcing straps
    for (const sx of [-0.42, 0.42]) {
      const band = new THREE.Mesh(this.bandGeo, trimMat);
      band.position.set(sx, 0.33, 0);
      band.castShadow = true;
      group.add(band);

      for (const sz of [-0.31, 0.31]) {
        const foot = new THREE.Mesh(this.footGeo, trimMat);
        foot.position.set(sx * 1.15, 0.04, sz);
        group.add(foot);
      }
    }

    // 3. Hinged vaulted lid pivot at back top edge
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.6, -0.39);
    group.add(lidPivot);

    const lid = new THREE.Mesh(this.lidGeo, bodyMat);
    lid.position.set(0, 0.11, 0.39);
    lid.castShadow = true;
    lidPivot.add(lid);

    const crown = new THREE.Mesh(this.lidCrownGeo, trimMat);
    crown.position.set(0, 0.24, 0.39);
    lidPivot.add(crown);

    for (const sx of [-0.42, 0.42]) {
      const lidStrap = new THREE.Mesh(this.lidCrownGeo, trimMat);
      lidStrap.scale.set(0.11 / 1.18, 1.1, 0.84 / 0.5);
      lidStrap.position.set(sx, 0.13, 0.39);
      lidPivot.add(lidStrap);
    }

    // 4. Front lock clasp + glowing keyhole jewel
    const lockPlate = new THREE.Mesh(this.lockPlateGeo, trimMat);
    lockPlate.position.set(0, 0.54, 0.41);
    group.add(lockPlate);

    const lockGem = new THREE.Mesh(this.beaconGeo, accentMat);
    lockGem.scale.set(0.45, 0.55, 0.35);
    lockGem.position.set(0, 0.54, 0.46);
    group.add(lockGem);

    // 5. Floating treasure glint above unopened chest
    const beaconMesh = new THREE.Mesh(this.beaconGeo, accentMat);
    beaconMesh.position.set(0, 1.38, 0);
    beaconMesh.scale.set(0.85, 1.3, 0.85);
    group.add(beaconMesh);

    this.chests.push({
      id,
      tier,
      name: meta.name,
      x,
      y,
      z,
      inTower,
      floor,
      opened: false,
      openProgress: 0,
      group,
      lidPivot,
      beaconMesh,
      phase: (id * 1.37) % (Math.PI * 2),
    });
  }

  private getTierForWorld(worldNum: number): ChestTier {
    const idx = Math.min(CHEST_TIER_ORDER.length - 1, Math.max(0, worldNum - 1));
    return CHEST_TIER_ORDER[idx];
  }

  public setWorldNumber(worldNum: number): void {
    const next = Math.max(1, Math.floor(worldNum));
    if (next === this.worldNumber) return;
    const opened = this.exportOpenedIds();
    for (const c of this.chests) {
      this.scene.remove(c.group);
    }
    this.chests = [];
    this.worldNumber = next;
    this.populateAllChests();
    this.restoreOpenedIds(opened);
  }

  private populateAllChests(): void {
    let nextId = 1;
    const worldTier = this.getTierForWorld(this.worldNumber);

    // 1. OVERWORLD CHESTS (World 1 = Wooden ONLY; World 2 = Bronze; World 3+ = higher tiers!)
    const overworldLandmarks: Array<[number, number, number]> = [
      [-18, 14, 0.4],
      [22, -16, -0.6],
      [-34, -22, 1.1],
      [34, 24, -1.9],
      [-52, 46, 0.2],
      [-92, 74, 1.4],     // West of Emerald Lake
      [-42, 108, -0.8],   // South-east Emerald Lake overlook
      [48, 68, 2.2],
      [78, -28, -1.5],
      [112, 18, -1.4],    // West bank approach to Desert Canyon
      [-86, 152, 0.5],
      [-215, 135, 1.0],
      [-74, 232, -0.4],
      [-235, 265, 0.9],
      [-25, -44, 0.1],
      [18, 52, 2.7],
      [-128, 35, 1.6],
      [64, 142, -0.3],
      [-140, 118, 0.8],
      [88, 92, -1.1],
    ];

    for (const [wx, wz, rotY] of overworldLandmarks) {
      const gy = groundHeightAt(wx, wz);
      if (gy >= -0.6) {
        this.addChest(nextId++, worldTier, wx, gy, wz, rotY, false, 0);
      }
    }

    const hash = (a: number, b: number, salt: number): number => {
      const s = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43758.5453;
      return s - Math.floor(s);
    };
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.35;
      const dist = 56 + hash(i, 19, 3) * 145;
      const wx = Math.cos(ang) * dist;
      const wz = Math.sin(ang) * dist;
      if (Math.abs(wx - riverCenterAtZ(wz)) < 40) continue;
      if (BOSS_ALTARS.some((a) => Math.hypot(wx - a.x, wz - a.z) < 62)) continue;
      if (biomeAt(wx, wz) !== 'grassland') continue;
      const gy = groundHeightAt(wx, wz);
      if (gy >= -0.5) {
        this.addChest(nextId++, worldTier, wx, gy, wz, ang + Math.PI, false, 0);
      }
    }

    // Deep Forest & Desert Overworld Exploration Chests (same per-world tier rule: World 1 = Wooden only, World 2 = Bronze, etc.)
    const biomeExploreCoords: Array<{ x: number; z: number; rotY: number }> = [
      { x: -58, z: -102, rotY: 0.4 },
      { x: -108, z: -146, rotY: 1.2 },
      { x: -152, z: -96, rotY: -0.5 },
      { x: -242, z: -138, rotY: 0.8 },
      { x: -278, z: -206, rotY: 1.7 },
      { x: -134, z: -268, rotY: -1.1 },
      { x: -28, z: -120, rotY: 0.3 },
      { x: -195, z: -115, rotY: -0.9 },
      { x: 214, z: 26, rotY: -1.5 },
      { x: 244, z: -76, rotY: 0.7 },
      { x: 264, z: 66, rotY: 2.3 },
      { x: 274, z: -112, rotY: 0.1 },
      { x: 336, z: 38, rotY: -1.2 },
      { x: 342, z: -116, rotY: -2.2 },
    ];
    for (const c of biomeExploreCoords) {
      const gy = groundHeightAt(c.x, c.z);
      if (gy >= -0.7) {
        this.addChest(nextId++, worldTier, c.x, gy, c.z, c.rotY, false, 0);
      }
    }

    // 2. COLOSSAL BOSS TOWER BONUS CHESTS (28 chests per tower = 84 dense chests inside treasure rooms!)
    for (const altar of BOSS_ALTARS) {
      const square = isTowerSquare(altar.id);

      for (let f = 0; f < TOWER_FLOORS - 1; f++) {
        const spots = getTowerFloorChestSpots(altar, f);
        for (const spot of spots) {
          this.addChest(nextId++, worldTier, spot.x, spot.y, spot.z, spot.rotY, true, f + 1);
        }
      }

      // Floor 7 Rooftop Royal Colosseum Chests (4 chests per rooftop matching world tier)
      const roofY = getTowerRooftopY(altar);
      if (square) {
        const roofSpots: Array<[number, number, number]> = [
          [-26.5, -26.5, Math.PI * 0.25],
          [26.5, -26.5, -Math.PI * 0.25],
          [-26.5, 24.5, Math.PI * 0.75],
          [26.5, 24.5, -Math.PI * 0.75],
        ];
        for (let c = 0; c < roofSpots.length; c++) {
          const [rx, rz, rotY] = roofSpots[c];
          this.addChest(nextId++, worldTier, altar.x + rx, roofY, altar.z + rz, rotY, true, TOWER_FLOORS);
        }
      } else {
        const roofAngles = [
          Math.PI * 0.25,
          Math.PI * 0.75,
          Math.PI * 1.25,
          Math.PI * 1.75,
        ];
        for (let c = 0; c < roofAngles.length; c++) {
          const a = roofAngles[c];
          const r = 48.5;
          this.addChest(
            nextId++,
            worldTier,
            altar.x + Math.sin(a) * r,
            roofY,
            altar.z + Math.cos(a) * r,
            a + Math.PI,
            true,
            TOWER_FLOORS,
          );
        }
      }
    }
  }

  public getChests(): WorldChest[] {
    return this.chests;
  }

  public getNearbyUnopenedChest(playerPos: THREE.Vector3): WorldChest | null {
    let best: WorldChest | null = null;
    let bestDistSq = 3.0 * 3.0;
    for (const c of this.chests) {
      if (c.opened) continue;
      if (Math.abs(playerPos.y - c.y) > 2.4) continue;
      const dx = playerPos.x - c.x;
      const dz = playerPos.z - c.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = c;
      }
    }
    return best;
  }

  public openChest(
    chest: WorldChest,
    dropManager: DropManager,
    canAwardJumpFeather: boolean,
  ): ChestOpenResult | null {
    if (chest.opened) return null;
    chest.opened = true;
    chest.beaconMesh.visible = false;

    const meta = CHEST_TIER_META[chest.tier];
    const worldScale = 1 + (this.worldNumber - 1) * 0.45;
    const [minC, maxC] = meta.coins;
    const rawCoins = minC + Math.floor(Math.random() * (maxC - minC + 1));
    const coinAmount = Math.round(rawCoins * worldScale);
    const expEach = Math.round(meta.expEach * worldScale);
    const expAmount = meta.expOrbs * expEach;
    const origin = new THREE.Vector3(chest.x, chest.y + 0.55, chest.z);

    // Pop out coins & EXP orbs
    const coinPieces = chest.tier === 'wooden' ? 3 : chest.tier === 'bronze' ? 4 : 6;
    const perCoin = Math.max(1, Math.round(coinAmount / coinPieces));
    for (let i = 0; i < coinPieces; i++) {
      dropManager.spawnCoin(origin, perCoin);
    }
    for (let i = 0; i < meta.expOrbs; i++) {
      dropManager.spawnExpOrb(origin, expEach);
    }

    // Valuable-Only Tiered Item Drops (zero common garbage like branches/stone/logs!)
    const pickItems = (): Array<{ def: MonsterItemDef; qty: number }> => {
      switch (chest.tier) {
        case 'wooden': {
          const list: Array<{ def: MonsterItemDef; qty: number }> = [
            { def: RESOURCE_ITEMS.bronze_ore, qty: 1 + Math.floor(Math.random() * 2) },
            { def: RESOURCE_ITEMS.wild_herb, qty: 1 + Math.floor(Math.random() * 2) },
          ];
          if (Math.random() < 0.25) {
            list.push({ def: RESOURCE_ITEMS.iron_ore, qty: 1 });
          }
          return list;
        }
        case 'bronze':
          return [
            { def: RESOURCE_ITEMS.bronze_ore, qty: 2 + Math.floor(Math.random() * 3) },
            { def: RESOURCE_ITEMS.iron_ore, qty: 1 + Math.floor(Math.random() * 2) },
            { def: RESOURCE_ITEMS.wild_herb, qty: 2 },
          ];
        case 'iron':
          return [
            { def: RESOURCE_ITEMS.iron_ore, qty: 2 + Math.floor(Math.random() * 3) },
            { def: RESOURCE_ITEMS.gold_ore, qty: 1 + Math.floor(Math.random() * 2) },
            { def: RESOURCE_ITEMS.bronze_ore, qty: 2 },
          ];
        case 'gold':
          return [
            { def: RESOURCE_ITEMS.gold_ore, qty: 2 + Math.floor(Math.random() * 3) },
            { def: RESOURCE_ITEMS.diamond_gem, qty: 1 + Math.floor(Math.random() * 2) },
            { def: RESOURCE_ITEMS.iron_ore, qty: 2 },
          ];
        case 'diamond':
          return [
            { def: RESOURCE_ITEMS.diamond_gem, qty: 2 + Math.floor(Math.random() * 2) },
            { def: RESOURCE_ITEMS.platinum_ore, qty: 1 + Math.floor(Math.random() * 2) },
            { def: RESOURCE_ITEMS.gold_ore, qty: 3 },
          ];
        case 'platinum':
          return [
            { def: RESOURCE_ITEMS.platinum_ore, qty: 2 + Math.floor(Math.random() * 3) },
            { def: RESOURCE_ITEMS.diamond_gem, qty: 2 + Math.floor(Math.random() * 2) },
            { def: RESOURCE_ITEMS.gold_ore, qty: 4 },
          ];
      }
    };

    const selected = pickItems();
    const hudItems: ChestLootItemEntry[] = [];
    for (const drop of selected) {
      dropManager.spawnItemDrop(origin, drop.def, drop.qty, 0.25);
      hudItems.push({
        itemId: drop.def.itemId,
        name: drop.def.name,
        quantity: drop.qty,
        rarity: drop.def.rarity,
        colorHex: drop.def.colorHex,
        purpose: CHEST_ITEM_PURPOSE[drop.def.itemId] ?? drop.def.description,
      });
    }

    let powerUpLabel: string | undefined;
    if (Math.random() < meta.powerUpChance) {
      const pType = Math.random() < 0.55 ? 'heal' : 'magnet';
      dropManager.spawnPowerUp(origin, pType);
      powerUpLabel = pType === 'heal' ? 'Heal Orb (+35 HP)' : 'Magnet Orb (pulls nearby drops)';
    }
    if (canAwardJumpFeather && Math.random() < meta.featherChance) {
      const fDef = RESOURCE_ITEMS.jump_feather;
      dropManager.spawnItemDrop(origin, fDef, 1, 0.25);
      hudItems.unshift({
        itemId: fDef.itemId,
        name: fDef.name,
        quantity: 1,
        rarity: fDef.rarity,
        colorHex: fDef.colorHex,
        purpose: CHEST_ITEM_PURPOSE[fDef.itemId] ?? fDef.description,
      });
    }

    return {
      chest,
      meta,
      coinAmount,
      expAmount,
      powerUpLabel,
      items: hudItems,
    };
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    for (const c of this.chests) {
      if (c.opened) {
        if (c.openProgress < 1) {
          c.openProgress = Math.min(1, c.openProgress + dt * 4.5);
          c.lidPivot.rotation.x = -c.openProgress * 1.48;
        }
        continue;
      }

      const dSq =
        (playerPos.x - c.x) * (playerPos.x - c.x) +
        (playerPos.z - c.z) * (playerPos.z - c.z);
      if (dSq < 60 * 60) {
        c.beaconMesh.position.y = 1.38 + Math.sin(elapsed * 3.0 + c.phase) * 0.12;
        c.beaconMesh.rotation.y = elapsed * 2.2 + c.phase;
      }
    }
  }

  public exportOpenedIds(): number[] {
    return this.chests.filter((c) => c.opened).map((c) => c.id);
  }

  public restoreOpenedIds(ids: number[]): void {
    const openedSet = new Set(ids);
    for (const c of this.chests) {
      const isOpened = openedSet.has(c.id);
      c.opened = isOpened;
      c.openProgress = isOpened ? 1 : 0;
      c.lidPivot.rotation.x = isOpened ? -1.48 : 0;
      c.beaconMesh.visible = !isOpened;
    }
  }

  public resetAllChests(): void {
    this.restoreOpenedIds([]);
  }

  public dispose(): void {
    for (const c of this.chests) {
      this.scene.remove(c.group);
    }
    this.chests = [];
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
