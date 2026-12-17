import * as THREE from 'three';
import { MaterialPalette } from './materials';
import { getTowerFloorSurfaceAt, groundHeightAt } from './terrain';
import {
  BossType,
  CraftRecipe,
  EnemyType,
  MonsterItemDef,
  PowerUpType,
  SkillId,
  ToolKind,
  ToolTier,
} from './types';

export const MONSTER_ITEMS: Record<EnemyType, MonsterItemDef> = {
  bat: {
    itemId: 'echo_wing',
    name: 'Echo Wing',
    category: 'trophy',
    species: 'bat',
    rarity: 'common',
    description: 'Leathery dusk membrane prized by nocturnal alchemists.',
    colorHex: '#8b5cf6',
    accentHex: '#c4b5fd',
  },
  worms: {
    itemId: 'loam_silk',
    name: 'Loam Silk',
    category: 'trophy',
    species: 'worms',
    rarity: 'common',
    description: 'Supple underground thread spun by valley burrowers.',
    colorHex: '#d97706',
    accentHex: '#fcd34d',
  },
  mushroom: {
    itemId: 'glow_spore_cap',
    name: 'Glow Spore Cap',
    category: 'trophy',
    species: 'mushroom',
    rarity: 'uncommon',
    description: 'Luminescent scarlet cap dusted with woodland spores.',
    colorHex: '#ef4444',
    accentHex: '#fca5a5',
  },
  dog: {
    itemId: 'hound_fang',
    name: 'Hound Fang',
    category: 'trophy',
    species: 'dog',
    rarity: 'common',
    description: 'Sturdy canine tooth trophy from a sunlit meadow hound.',
    colorHex: '#d97706',
    accentHex: '#fde68a',
  },
  cat: {
    itemId: 'velvet_whisker',
    name: 'Velvet Whisker',
    category: 'trophy',
    species: 'cat',
    rarity: 'uncommon',
    description: 'Silver-tipped feline whisker humming with agility.',
    colorHex: '#fb923c',
    accentHex: '#fed7aa',
  },
  bird: {
    itemId: 'gale_plume',
    name: 'Gale Plume',
    category: 'trophy',
    species: 'bird',
    rarity: 'uncommon',
    description: 'Iridescent azure flight feather from a meadow hawk.',
    colorHex: '#38bdf8',
    accentHex: '#bae6fd',
  },
  monkey: {
    itemId: 'canopy_charm',
    name: 'Canopy Charm',
    category: 'trophy',
    species: 'monkey',
    rarity: 'uncommon',
    description: 'Carved wooden trinket carried by cheeky meadow monkeys.',
    colorHex: '#a16207',
    accentHex: '#fde047',
  },
  fox: {
    itemId: 'ember_tail',
    name: 'Ember Tail',
    category: 'trophy',
    species: 'fox',
    rarity: 'rare',
    description: 'Fluffy russet brush tipped with frost-white fur.',
    colorHex: '#f97316',
    accentHex: '#ffedd5',
  },
  wolf: {
    itemId: 'silver_pelt',
    name: 'Silver Pelt',
    category: 'trophy',
    species: 'wolf',
    rarity: 'rare',
    description: 'Thick slate-silver woodland wolf hide.',
    colorHex: '#94a3b8',
    accentHex: '#e2e8f0',
  },
  bear: {
    itemId: 'timber_claw',
    name: 'Timber Claw',
    category: 'trophy',
    species: 'bear',
    rarity: 'rare',
    description: 'Massive curved talon from a woodland grizzly.',
    colorHex: '#b45309',
    accentHex: '#fcd34d',
  },
  snake: {
    itemId: 'venom_fang',
    name: 'Venom Fang',
    category: 'trophy',
    species: 'snake',
    rarity: 'uncommon',
    description: 'Hollow emerald fang glistening with marsh toxin.',
    colorHex: '#22c55e',
    accentHex: '#bbf7d0',
  },
  alligator: {
    itemId: 'marsh_scale',
    name: 'Marsh Scale',
    category: 'trophy',
    species: 'alligator',
    rarity: 'rare',
    description: 'Armored olive osteoderm plate from a river gator.',
    colorHex: '#65a30d',
    accentHex: '#d9f99d',
  },
  crocodile: {
    itemId: 'apex_tooth',
    name: 'Apex Tooth',
    category: 'trophy',
    species: 'crocodile',
    rarity: 'rare',
    description: 'Serrated ivory crown tooth of an emerald crocodile.',
    colorHex: '#10b981',
    accentHex: '#a7f3d0',
  },
};

export const BOSS_ITEMS: Record<BossType, MonsterItemDef> = {
  deer: {
    itemId: 'crown_antler',
    name: 'Crown Antler',
    category: 'trophy',
    species: 'deer',
    rarity: 'rare',
    description: 'Radiant golden antler shed by the Giant Deer of the Grassland.',
    colorHex: '#f59e0b',
    accentHex: '#fef3c7',
  },
  tree: {
    itemId: 'elder_heartwood',
    name: 'Elder Heartwood',
    category: 'trophy',
    species: 'tree',
    rarity: 'rare',
    description: 'Living emerald timber core from the Deep Forest Giant Tree.',
    colorHex: '#22c55e',
    accentHex: '#bbf7d0',
  },
  golem: {
    itemId: 'runic_core',
    name: 'Runic Core',
    category: 'trophy',
    species: 'golem',
    rarity: 'rare',
    description: 'Resonant arcane monolith heart from the Desert Giant Golem.',
    colorHex: '#38bdf8',
    accentHex: '#e0f2fe',
  },
};

export const BOSS_SKILL_DROPS: Record<
  BossType,
  {
    skillId: Exclude<SkillId, 'fireball'>;
    name: string;
    colorHex: string;
    description: string;
  }
> = {
  deer: {
    skillId: 'ivory_arrow',
    name: 'Ivory Arrow',
    colorHex: '#fbbf24',
    description:
      'Auto-fires a simultaneous burst of ivory arrows with critical overflow scaling.',
  },
  tree: {
    skillId: 'wooden_shuriken',
    name: 'Wooden Shuriken',
    colorHex: '#4ade80',
    description:
      'Auto-fires spinning hardwood shurikens that bounce between nearby enemies.',
  },
  golem: {
    skillId: 'meteor',
    name: 'Meteor',
    colorHex: '#fb923c',
    description:
      'Calls down molten meteors onto enemies for explosive AoE critical strikes.',
  },
};

export const RESOURCE_ITEMS: Record<string, MonsterItemDef> = {
  stone: {
    itemId: 'stone',
    name: 'Stone',
    category: 'material',
    rarity: 'common',
    description: 'Dense valley stone used for basic tools and mining.',
    colorHex: '#64748b',
    accentHex: '#cbd5e1',
  },
  wood_log: {
    itemId: 'wood_log',
    name: 'Wood Log',
    category: 'material',
    rarity: 'common',
    description: 'Fresh timber harvested from trees with an Axe.',
    colorHex: '#7c4a21',
    accentHex: '#c2854c',
  },
  bronze_ore: {
    itemId: 'bronze_ore',
    name: 'Bronze Ore',
    category: 'material',
    rarity: 'uncommon',
    description: 'Copper-tin ore chipped from boulders with a Pickaxe or Shovel.',
    colorHex: '#d97706',
    accentHex: '#fde68a',
  },
  iron_ore: {
    itemId: 'iron_ore',
    name: 'Iron Ore',
    category: 'material',
    rarity: 'uncommon',
    description: 'Dense raw iron vein mined from rocky outcrops.',
    colorHex: '#94a3b8',
    accentHex: '#f1f5f9',
  },
  gold_ore: {
    itemId: 'gold_ore',
    name: 'Gold Ore',
    category: 'material',
    rarity: 'uncommon',
    description: 'Lustrous golden nugget chipped from high-yield valley boulders.',
    colorHex: '#eab308',
    accentHex: '#fef08a',
  },
  diamond_gem: {
    itemId: 'diamond_gem',
    name: 'Diamond',
    category: 'material',
    rarity: 'rare',
    description: 'Crystalline azure gem prized for apex harvesting tools.',
    colorHex: '#0ea5e9',
    accentHex: '#bae6fd',
  },
  platinum_ore: {
    itemId: 'platinum_ore',
    name: 'Platinum Ore',
    category: 'material',
    rarity: 'rare',
    description: 'Starlit silver-violet ore forged into masterwork platinum gear.',
    colorHex: '#cbd5e1',
    accentHex: '#e0e7ff',
  },
  wild_herb: {
    itemId: 'wild_herb',
    name: 'Wild Herb',
    category: 'material',
    rarity: 'uncommon',
    description: 'Aromatic valley herb unearthed with a Hoe or Watering Can.',
    colorHex: '#16a34a',
    accentHex: '#86efac',
  },
  jump_feather: {
    itemId: 'jump_feather',
    name: 'Wind Feather',
    category: 'material',
    rarity: 'rare',
    description:
      'Passively grants +1 Air Jump while held in your Bag (max 3 in Bag). Cannot exceed 3 in Bag.',
    colorHex: '#10b981',
    accentHex: '#a7f3d0',
  },
};

const TIER_META: Record<
  ToolTier,
  {
    label: string;
    rank: number;
    rarity: 'common' | 'uncommon' | 'rare';
    colorHex: string;
    accentHex: string;
  }
> = {
  stone: {
    label: 'Stone',
    rank: 1,
    rarity: 'common',
    colorHex: '#64748b',
    accentHex: '#cbd5e1',
  },
  bronze: {
    label: 'Bronze',
    rank: 2,
    rarity: 'uncommon',
    colorHex: '#b45309',
    accentHex: '#fbbf24',
  },
  iron: {
    label: 'Iron',
    rank: 3,
    rarity: 'uncommon',
    colorHex: '#475569',
    accentHex: '#e2e8f0',
  },
  gold: {
    label: 'Gold',
    rank: 4,
    rarity: 'rare',
    colorHex: '#ca8a04',
    accentHex: '#fde047',
  },
  diamond: {
    label: 'Diamond',
    rank: 5,
    rarity: 'rare',
    colorHex: '#0284c7',
    accentHex: '#7dd3fc',
  },
  platinum: {
    label: 'Platinum',
    rank: 6,
    rarity: 'rare',
    colorHex: '#94a3b8',
    accentHex: '#e0e7ff',
  },
};

export const TOOL_TIER_DAMAGE: Record<ToolTier, number> = {
  stone: 10,
  bronze: 18,
  iron: 30,
  gold: 48,
  diamond: 75,
  platinum: 150,
};

export function getToolNodeDamage(tier?: ToolTier): number {
  return TOOL_TIER_DAMAGE[tier ?? 'stone'] ?? TOOL_TIER_DAMAGE.stone;
}

const TOOL_LABELS: Record<ToolKind, { name: string; usage: string }> = {
  axe: { name: 'Axe', usage: 'Chops trees for Wood Logs' },
  pickaxe: { name: 'Pickaxe', usage: 'Mines rocks for 10 Stone & Ores' },
  hoe: { name: 'Hoe', usage: 'Tills terrain to uncover Wild Herbs & Wood Logs' },
  shovel: { name: 'Shovel', usage: 'Digs terrain for Stone, Ores & Coins' },
  watering_can: {
    name: 'Watering Can',
    usage: 'Waters ground to sprout Herbs & heal gently',
  },
};

export const CRAFT_RECIPES: CraftRecipe[] = (
  ['stone', 'bronze', 'iron', 'gold', 'diamond', 'platinum'] as ToolTier[]
).flatMap((tier) => {
  const tMeta = TIER_META[tier];
  const nodeDmg = TOOL_TIER_DAMAGE[tier];
  return (
    ['axe', 'pickaxe', 'hoe', 'shovel', 'watering_can'] as ToolKind[]
  ).map((toolKind) => {
    const toolInfo = TOOL_LABELS[toolKind];
    const itemId = `${tier}_${toolKind}`;
    let ingredients: Array<{ itemId: string; name: string; count: number }>;
    let coinCost = 0;

    if (tier === 'stone') {
      ingredients =
        toolKind === 'watering_can'
          ? [
              { itemId: 'wood_log', name: 'Wood Log', count: 1 },
              { itemId: 'stone', name: 'Stone', count: 2 },
            ]
          : [
              { itemId: 'wood_log', name: 'Wood Log', count: 1 },
              { itemId: 'stone', name: 'Stone', count: 1 },
            ];
    } else if (tier === 'bronze') {
      ingredients = [
        { itemId: 'wood_log', name: 'Wood Log', count: 4 },
        { itemId: 'bronze_ore', name: 'Bronze Ore', count: 2 },
      ];
      coinCost = 5;
    } else if (tier === 'iron') {
      ingredients = [
        { itemId: 'wood_log', name: 'Wood Log', count: 6 },
        { itemId: 'iron_ore', name: 'Iron Ore', count: 2 },
      ];
      coinCost = 12;
    } else if (tier === 'gold') {
      ingredients = [
        { itemId: 'wood_log', name: 'Wood Log', count: 8 },
        { itemId: 'gold_ore', name: 'Gold Ore', count: 3 },
      ];
      coinCost = 22;
    } else if (tier === 'diamond') {
      ingredients = [
        { itemId: 'wood_log', name: 'Wood Log', count: 10 },
        { itemId: 'diamond_gem', name: 'Diamond', count: 2 },
      ];
      coinCost = 38;
    } else {
      ingredients = [
        { itemId: 'wood_log', name: 'Wood Log', count: 12 },
        { itemId: 'platinum_ore', name: 'Platinum Ore', count: 3 },
        { itemId: 'diamond_gem', name: 'Diamond', count: 1 },
      ];
      coinCost = 55;
    }

    const strengthLabel =
      toolKind === 'axe' || toolKind === 'pickaxe'
        ? `${nodeDmg} Node DMG`
        : `Tier ${tMeta.rank} Power`;

    return {
      recipeId: `craft_${itemId}`,
      outputItemId: itemId,
      toolKind,
      tier,
      tierRank: tMeta.rank,
      name: `${tMeta.label} ${toolInfo.name}`,
      description: `${toolInfo.usage} (${tMeta.label} · ${strengthLabel}).`,
      ingredients,
      coinCost,
      colorHex: tMeta.colorHex,
      accentHex: tMeta.accentHex,
    };
  });
});

export const TOOL_ITEMS: Record<string, MonsterItemDef> = Object.fromEntries(
  CRAFT_RECIPES.map((r) => [
    r.outputItemId,
    {
      itemId: r.outputItemId,
      name: r.name,
      category: 'tool',
      rarity: TIER_META[r.tier].rarity,
      description: r.description,
      colorHex: r.colorHex,
      accentHex: r.accentHex,
      toolKind: r.toolKind,
      toolTier: r.tier,
    } satisfies MonsterItemDef,
  ]),
);

const ALL_ITEMS_BY_ID: Record<string, MonsterItemDef> = {
  ...Object.fromEntries(
    Object.values(MONSTER_ITEMS).map((d) => [d.itemId, d]),
  ),
  ...Object.fromEntries(Object.values(BOSS_ITEMS).map((d) => [d.itemId, d])),
  ...Object.fromEntries(
    Object.values(RESOURCE_ITEMS).map((d) => [d.itemId, d]),
  ),
  ...TOOL_ITEMS,
};

export function getItemDefById(itemId: string): MonsterItemDef | undefined {
  return ALL_ITEMS_BY_ID[itemId];
}

export function getAllItemIds(): string[] {
  return Object.keys(ALL_ITEMS_BY_ID);
}

export function findItemDefForDebug(query: string): MonsterItemDef | undefined {
  const normalized = query
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (!normalized) return undefined;

  if (ALL_ITEMS_BY_ID[normalized]) return ALL_ITEMS_BY_ID[normalized];

  // Friendly tool shortcuts: `axe` -> `stone_axe`, `wateringcan` -> `stone_watering_can`
  const toolAliases: Record<string, string> = {
    axe: 'stone_axe',
    pickaxe: 'stone_pickaxe',
    pick: 'stone_pickaxe',
    hoe: 'stone_hoe',
    shovel: 'stone_shovel',
    wateringcan: 'stone_watering_can',
    watering_can: 'stone_watering_can',
    can: 'stone_watering_can',
    log: 'wood_log',
    logs: 'wood_log',
    wood: 'wood_log',
    branch: 'wood_log',
    diamond: 'diamond_gem',
    gold: 'gold_ore',
    platinum: 'platinum_ore',
    iron: 'iron_ore',
    bronze: 'bronze_ore',
    herb: 'wild_herb',
    jump: 'jump_feather',
    feather: 'jump_feather',
    wind_feather: 'jump_feather',
  };
  if (toolAliases[normalized]) {
    return ALL_ITEMS_BY_ID[toolAliases[normalized]];
  }

  const all = Object.values(ALL_ITEMS_BY_ID);
  const exactName = all.find(
    (d) => d.name.toLowerCase().replace(/[\s-]+/g, '_') === normalized,
  );
  if (exactName) return exactName;

  return all.find(
    (d) =>
      d.itemId.includes(normalized) ||
      d.name.toLowerCase().replace(/[\s-]+/g, '_').includes(normalized),
  );
}

interface GroundDropBase {
  id: number;
  kind: 'exp' | 'coin' | 'powerup' | 'item' | 'skill';
  group: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  phase: number;
  pickupDelay: number;
  age: number;
  persistentResource?: boolean;
  customMat?: THREE.Material;
}

interface ExpDrop extends GroundDropBase {
  kind: 'exp';
  amount: number;
}

interface CoinDrop extends GroundDropBase {
  kind: 'coin';
  amount: number;
}

interface PowerUpDrop extends GroundDropBase {
  kind: 'powerup';
  powerUpType: PowerUpType;
}

interface ItemDrop extends GroundDropBase {
  kind: 'item';
  itemDef: MonsterItemDef;
  quantity: number;
}

interface SkillDrop extends GroundDropBase {
  kind: 'skill';
  skillId: Exclude<SkillId, 'fireball'>;
}

type GroundDrop = ExpDrop | CoinDrop | PowerUpDrop | ItemDrop | SkillDrop;

export interface DropPickupCallbacks {
  onAbsorbExp: (amount: number) => void;
  onAbsorbCoin: (amount: number) => void;
  onActivatePowerUp: (type: PowerUpType) => void;
  onCollectItem: (def: MonsterItemDef, quantity: number) => boolean;
  onUnlockSkill: (skillId: Exclude<SkillId, 'fireball'>) => void;
}

const _scatterPos = new THREE.Vector3();

export class DropManager {
  private scene: THREE.Scene;
  private materials: MaterialPalette;
  private drops: GroundDrop[] = [];
  private expPool: ExpDrop[] = [];
  private coinPool: CoinDrop[] = [];
  private nextId = 1;

  private geometries: THREE.BufferGeometry[] = [];
  private orbCoreGeo: THREE.BufferGeometry;
  private orbGlowGeo: THREE.BufferGeometry;
  private coinGeo: THREE.BufferGeometry;
  private coinRimGeo: THREE.BufferGeometry;
  private magnetArmGeo: THREE.BufferGeometry;
  private magnetBaseGeo: THREE.BufferGeometry;
  private magnetRingGeo: THREE.BufferGeometry;
  private healGeo: THREE.BufferGeometry;
  private pouchGeo: THREE.BufferGeometry;
  private crestGeo: THREE.BufferGeometry;
  private logGeo: THREE.BufferGeometry;
  private pebbleGeo: THREE.BufferGeometry;
  private jumpWingGeo: THREE.BufferGeometry;

  constructor(scene: THREE.Scene, materials: MaterialPalette) {
    this.scene = scene;
    this.materials = materials;

    const track = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };

    this.orbCoreGeo = track(new THREE.OctahedronGeometry(0.14, 0));
    this.orbGlowGeo = track(new THREE.SphereGeometry(0.22, 10, 8));
    this.coinGeo = track(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 14));
    this.coinRimGeo = track(new THREE.TorusGeometry(0.18, 0.024, 6, 16));
    this.magnetArmGeo = track(new THREE.BoxGeometry(0.09, 0.24, 0.09));
    this.magnetBaseGeo = track(
      new THREE.TorusGeometry(0.14, 0.045, 8, 14, Math.PI),
    );
    this.magnetRingGeo = track(new THREE.TorusGeometry(0.32, 0.022, 6, 20));
    this.healGeo = track(new THREE.OctahedronGeometry(0.24, 0));
    this.pouchGeo = track(new THREE.DodecahedronGeometry(0.22, 0));
    this.crestGeo = track(new THREE.OctahedronGeometry(0.12, 0));
    this.logGeo = track(new THREE.CylinderGeometry(0.04, 0.06, 0.62, 6));
    this.pebbleGeo = track(new THREE.DodecahedronGeometry(0.16, 0));
    this.jumpWingGeo = track(new THREE.BoxGeometry(0.26, 0.09, 0.14));
  }

  private retireDrop(drop: GroundDrop): void {
    if (drop.kind === 'exp') {
      drop.group.visible = false;
      this.expPool.push(drop);
    } else if (drop.kind === 'coin') {
      drop.group.visible = false;
      this.coinPool.push(drop);
    } else {
      this.scene.remove(drop.group);
      drop.customMat?.dispose();
    }
  }

  public clearAll(): void {
    for (let i = 0; i < this.drops.length; i++) {
      this.retireDrop(this.drops[i]);
    }
    this.drops = [];
  }

  public getGroundResourceCount(): number {
    let count = 0;
    for (const d of this.drops) {
      if (d.persistentResource) count++;
    }
    return count;
  }

  private removeDrop(index: number): void {
    const drop = this.drops[index];
    this.retireDrop(drop);
    this.drops.splice(index, 1);
  }

  public spawnExpOrb(pos: THREE.Vector3, amount: number): void {
    let expCount = 0;
    for (const d of this.drops) {
      if (d.kind === 'exp') expCount++;
    }
    if (expCount >= 150) {
      const oldestIdx = this.drops.findIndex((d) => d.kind === 'exp');
      if (oldestIdx !== -1) {
        const oldest = this.drops[oldestIdx] as ExpDrop;
        amount += oldest.amount;
        this.removeDrop(oldestIdx);
      }
    }

    const gy = getTowerFloorSurfaceAt(pos.x, pos.z, pos.y + 0.5);
    const spawnY = Math.max(pos.y, gy) + 0.3;
    const scale = amount >= 40 ? 1.28 : 1.0;
    const angle = Math.random() * Math.PI * 2;
    const popSpeed = 1.4 + Math.random() * 1.4;

    const pooled = this.expPool.pop();
    if (pooled) {
      pooled.id = this.nextId++;
      pooled.position.set(pos.x, spawnY, pos.z);
      pooled.group.position.set(pos.x, spawnY, pos.z);
      pooled.group.rotation.set(0, 0, 0);
      pooled.group.scale.setScalar(scale);
      pooled.group.visible = true;
      pooled.velocity.set(
        Math.cos(angle) * popSpeed,
        2.6 + Math.random() * 1.0,
        Math.sin(angle) * popSpeed,
      );
      pooled.phase = Math.random() * Math.PI * 2;
      pooled.pickupDelay = 0.25;
      pooled.age = 0;
      pooled.amount = amount;
      this.drops.push(pooled);
      return;
    }

    const group = new THREE.Group();
    const core = new THREE.Mesh(this.orbCoreGeo, this.materials.expOrbCore);
    const glow = new THREE.Mesh(this.orbGlowGeo, this.materials.expOrbGlow);
    group.add(core, glow);

    const spawnPos = new THREE.Vector3(pos.x, spawnY, pos.z);
    group.position.copy(spawnPos);
    group.scale.setScalar(scale);
    this.scene.add(group);

    this.drops.push({
      id: this.nextId++,
      kind: 'exp',
      group,
      position: spawnPos,
      velocity: new THREE.Vector3(
        Math.cos(angle) * popSpeed,
        2.6 + Math.random() * 1.0,
        Math.sin(angle) * popSpeed,
      ),
      phase: Math.random() * Math.PI * 2,
      pickupDelay: 0.25,
      age: 0,
      amount,
    });
  }

  public spawnCoin(pos: THREE.Vector3, amount = 1): void {
    const gy = getTowerFloorSurfaceAt(pos.x, pos.z, pos.y + 0.5);
    const spawnY = Math.max(pos.y, gy) + 0.35;
    const angle = Math.random() * Math.PI * 2;
    const popSpeed = 1.6 + Math.random() * 1.5;

    const pooled = this.coinPool.pop();
    if (pooled) {
      pooled.id = this.nextId++;
      pooled.position.set(pos.x, spawnY, pos.z);
      pooled.group.position.set(pos.x, spawnY, pos.z);
      pooled.group.rotation.set(0, 0, 0);
      pooled.group.visible = true;
      pooled.velocity.set(
        Math.cos(angle) * popSpeed,
        3.2 + Math.random() * 1.0,
        Math.sin(angle) * popSpeed,
      );
      pooled.phase = Math.random() * Math.PI * 2;
      pooled.pickupDelay = 0.25;
      pooled.age = 0;
      pooled.amount = amount;
      this.drops.push(pooled);
      return;
    }

    const group = new THREE.Group();
    const disc = new THREE.Mesh(this.coinGeo, this.materials.coinGold);
    disc.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(this.coinRimGeo, this.materials.brass);
    group.add(disc, rim);

    const spawnPos = new THREE.Vector3(pos.x, spawnY, pos.z);
    group.position.copy(spawnPos);
    this.scene.add(group);

    this.drops.push({
      id: this.nextId++,
      kind: 'coin',
      group,
      position: spawnPos,
      velocity: new THREE.Vector3(
        Math.cos(angle) * popSpeed,
        3.2 + Math.random() * 1.0,
        Math.sin(angle) * popSpeed,
      ),
      phase: Math.random() * Math.PI * 2,
      pickupDelay: 0.25,
      age: 0,
      amount,
    });
  }

  public spawnPowerUp(pos: THREE.Vector3, powerUpType: PowerUpType): void {
    const group = new THREE.Group();
    let customMat: THREE.Material | undefined;

    if (powerUpType === 'magnet') {
      const arch = new THREE.Mesh(this.magnetBaseGeo, this.materials.magnetRed);
      arch.rotation.z = Math.PI;
      arch.position.y = 0.08;
      group.add(arch);

      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(this.magnetArmGeo, this.materials.magnetRed);
        arm.position.set(side * 0.14, 0.17, 0);
        group.add(arm);

        const tip = new THREE.Mesh(
          this.magnetArmGeo,
          this.materials.magnetSilver,
        );
        tip.scale.set(1.04, 0.36, 1.04);
        tip.position.set(side * 0.14, 0.27, 0);
        group.add(tip);
      }

      const ring = new THREE.Mesh(this.magnetRingGeo, this.materials.brass);
      ring.rotation.x = Math.PI * 0.38;
      ring.position.y = 0.14;
      group.add(ring);
    } else {
      const crystal = new THREE.Mesh(this.healGeo, this.materials.healCrystal);
      crystal.scale.set(0.9, 1.3, 0.9);
      const ring = new THREE.Mesh(this.magnetRingGeo, this.materials.brass);
      ring.rotation.x = Math.PI * 0.4;
      group.add(crystal, ring);
    }

    const gy = getTowerFloorSurfaceAt(pos.x, pos.z, pos.y + 0.5);
    const spawnPos = new THREE.Vector3(pos.x, Math.max(pos.y, gy) + 0.55, pos.z);
    group.position.copy(spawnPos);
    this.scene.add(group);

    this.drops.push({
      id: this.nextId++,
      kind: 'powerup',
      powerUpType,
      group,
      position: spawnPos,
      velocity: new THREE.Vector3(0, 2.2, 0),
      phase: Math.random() * Math.PI * 2,
      pickupDelay: 0.25,
      age: 0,
      customMat,
    });
  }

  public spawnSkillDrop(
    pos: THREE.Vector3,
    skillId: Exclude<SkillId, 'fireball'>,
    colorHex: string,
  ): void {
    const group = new THREE.Group();
    const crestMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      emissive: new THREE.Color(colorHex),
      emissiveIntensity: 1.0,
      roughness: 0.15,
      metalness: 0.25,
      map: this.materials.textures.metal,
      bumpMap: this.materials.textures.metalBump,
      bumpScale: 0.015,
    });

    const core = new THREE.Mesh(this.healGeo, crestMat);
    core.scale.set(1.25, 1.55, 1.25);
    group.add(core);

    const haloA = new THREE.Mesh(this.magnetRingGeo, this.materials.brass);
    haloA.scale.setScalar(1.35);
    haloA.rotation.x = Math.PI * 0.35;
    group.add(haloA);

    const haloB = new THREE.Mesh(this.magnetRingGeo, crestMat);
    haloB.scale.setScalar(1.65);
    haloB.rotation.y = Math.PI * 0.35;
    haloB.rotation.x = -Math.PI * 0.28;
    group.add(haloB);

    const gy = getTowerFloorSurfaceAt(pos.x, pos.z, pos.y + 0.5);
    const spawnPos = new THREE.Vector3(pos.x, Math.max(pos.y, gy) + 0.72, pos.z);
    group.position.copy(spawnPos);
    this.scene.add(group);

    this.drops.push({
      id: this.nextId++,
      kind: 'skill',
      skillId,
      group,
      position: spawnPos,
      velocity: new THREE.Vector3(0, 3.0, 0),
      phase: Math.random() * Math.PI * 2,
      pickupDelay: 0.35,
      age: 0,
      customMat: crestMat,
    });
  }

  public spawnItemDrop(
    pos: THREE.Vector3,
    itemDef: MonsterItemDef,
    quantity = 1,
    pickupDelay = 0.3,
    forwardDir?: THREE.Vector3,
    persistentResource = false,
  ): void {
    const group = new THREE.Group();
    let customMat: THREE.Material | undefined;

    if (itemDef.itemId === 'stone') {
      // Cluster of 2 faceted stones
      const stoneA = new THREE.Mesh(this.pebbleGeo, this.materials.stonePrimary);
      stoneA.scale.set(1.2, 0.78, 1.0);
      stoneA.castShadow = true;
      const stoneB = new THREE.Mesh(this.pebbleGeo, this.materials.stoneTrim);
      stoneB.position.set(0.18, -0.02, 0.08);
      stoneB.scale.set(0.75, 0.6, 0.75);
      group.add(stoneA, stoneB);
    } else if (itemDef.itemId === 'wood_log') {
      const logMesh = new THREE.Mesh(this.logGeo, this.materials.timber);
      logMesh.rotation.z = Math.PI / 2;
      logMesh.scale.set(2.1, 1.15, 2.1);
      logMesh.castShadow = true;
      group.add(logMesh);
    } else if (itemDef.itemId === 'jump_feather') {
      const jumpMat = new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.25,
        map: this.materials.textures.fabric,
        bumpMap: this.materials.textures.fabricBump,
        bumpScale: 0.02,
      });
      customMat = jumpMat;
      const core = new THREE.Mesh(this.healGeo, jumpMat);
      core.scale.set(0.85, 1.15, 0.85);
      group.add(core);
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(this.jumpWingGeo, jumpMat);
        wing.position.set(side * 0.22, 0.06, 0);
        wing.rotation.z = side * 0.42;
        group.add(wing);
      }
      const ring = new THREE.Mesh(this.magnetRingGeo, this.materials.brass);
      ring.rotation.x = Math.PI * 0.42;
      group.add(ring);
    } else {
      const crestMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(itemDef.colorHex),
        emissive: new THREE.Color(itemDef.colorHex),
        emissiveIntensity: 0.5,
        roughness: 0.25,
        metalness: 0.15,
        map: this.materials.textures.metal,
        bumpMap: this.materials.textures.metalBump,
        bumpScale: 0.015,
      });
      customMat = crestMat;

      const pouch = new THREE.Mesh(this.pouchGeo, this.materials.lootPouch);
      pouch.scale.set(1.0, 0.85, 1.0);
      pouch.castShadow = true;
      group.add(pouch);

      const clasp = new THREE.Mesh(this.magnetRingGeo, this.materials.brass);
      clasp.scale.setScalar(0.68);
      clasp.rotation.x = Math.PI / 2;
      clasp.position.y = 0.12;
      group.add(clasp);

      const crest = new THREE.Mesh(this.crestGeo, crestMat);
      crest.position.y = 0.28;
      group.add(crest);
    }

    const gy = persistentResource
      ? groundHeightAt(pos.x, pos.z)
      : getTowerFloorSurfaceAt(pos.x, pos.z, pos.y + 0.5);
    const spawnPos = new THREE.Vector3(
      pos.x,
      persistentResource ? gy + 0.16 : Math.max(pos.y, gy) + 0.32,
      pos.z,
    );
    group.position.copy(spawnPos);
    if (persistentResource) {
      group.rotation.y = Math.random() * Math.PI * 2;
    }
    this.scene.add(group);

    const vel = persistentResource
      ? new THREE.Vector3(0, 0, 0)
      : forwardDir
        ? new THREE.Vector3(forwardDir.x * 2.2, 2.4, forwardDir.z * 2.2)
        : new THREE.Vector3(
            (Math.random() - 0.5) * 2.4,
            2.8,
            (Math.random() - 0.5) * 2.4,
          );

    this.drops.push({
      id: this.nextId++,
      kind: 'item',
      itemDef,
      quantity,
      group,
      position: spawnPos,
      velocity: vel,
      phase: Math.random() * Math.PI * 2,
      pickupDelay,
      age: 0,
      persistentResource,
      customMat,
    });
  }

  public scatterGroundResources(targetCount = 26): void {
    const needed = targetCount - this.getGroundResourceCount();
    for (let i = 0; i < needed; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 6.5 + Math.random() * 29;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const def =
        Math.random() < 0.5 ? RESOURCE_ITEMS.wood_log : RESOURCE_ITEMS.stone;
      _scatterPos.set(x, 0, z);
      this.spawnItemDrop(
        _scatterPos,
        def,
        1,
        0,
        undefined,
        true,
      );
    }
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    magnetActive: boolean,
    playerIsDead: boolean,
    callbacks: DropPickupCallbacks,
    canCollectJumpFeather = true,
  ): void {
    const targetX = playerPos.x;
    const targetY = playerPos.y + 0.85;
    const targetZ = playerPos.z;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      drop.age += dt;
      drop.pickupDelay = Math.max(0, drop.pickupDelay - dt);

      if (
        (drop.kind === 'exp' || drop.kind === 'coin') &&
        drop.age > 90
      ) {
        this.removeDrop(i);
        continue;
      }

      const dx = targetX - drop.position.x;
      const dy = targetY - drop.position.y;
      const dz = targetZ - drop.position.z;
      const distXZ = Math.hypot(dx, dz);
      const dist3D = Math.hypot(dx, dy, dz);

      const jumpFeatherBlocked =
        drop.kind === 'item' &&
        drop.itemDef.itemId === 'jump_feather' &&
        !canCollectJumpFeather;

      const isMagnetized =
        (drop.kind === 'exp' || drop.kind === 'coin') && magnetActive;
      const pullRange =
        drop.kind === 'exp'
          ? 3.2
          : drop.kind === 'coin'
            ? 2.8
            : drop.persistentResource
              ? 1.35
              : 1.75;

      if (
        !playerIsDead &&
        !jumpFeatherBlocked &&
        drop.pickupDelay <= 0 &&
        (isMagnetized || distXZ < pullRange)
      ) {
        const pullSpeed = isMagnetized
          ? 20.0
          : THREE.MathUtils.lerp(13.0, 5.5, Math.min(1, distXZ / pullRange));
        if (dist3D > 0.01) {
          drop.position.x += (dx / dist3D) * pullSpeed * dt;
          drop.position.y += (dy / dist3D) * pullSpeed * dt;
          drop.position.z += (dz / dist3D) * pullSpeed * dt;
        }
        drop.velocity.set(0, 0, 0);
      } else if (!drop.persistentResource) {
        drop.velocity.y -= 13.5 * dt;
        drop.position.addScaledVector(drop.velocity, dt);
        drop.velocity.x *= Math.exp(-3.5 * dt);
        drop.velocity.z *= Math.exp(-3.5 * dt);

        const floorY = getTowerFloorSurfaceAt(drop.position.x, drop.position.z, drop.position.y + 0.3) + 0.24;
        if (drop.position.y < floorY) {
          drop.position.y = floorY;
          if (drop.velocity.y < -1.0) {
            drop.velocity.y = -drop.velocity.y * 0.35;
          } else {
            drop.velocity.y = 0;
          }
        }
      }

      if (drop.persistentResource) {
        drop.group.position.copy(drop.position);
      } else {
        const bob = Math.sin(elapsed * 3.4 + drop.phase) * 0.08;
        drop.group.position.set(
          drop.position.x,
          drop.position.y + bob,
          drop.position.z,
        );
        drop.group.rotation.y += dt * (drop.kind === 'coin' ? 3.8 : 2.1);
      }

      const absorbRadius = drop.kind === 'skill' ? 1.45 : drop.kind === 'item' ? 1.2 : 1.25;
      if (!playerIsDead && drop.pickupDelay <= 0 && dist3D < absorbRadius) {
        if (drop.kind === 'exp') {
          callbacks.onAbsorbExp(drop.amount);
          this.removeDrop(i);
        } else if (drop.kind === 'coin') {
          callbacks.onAbsorbCoin(drop.amount);
          this.removeDrop(i);
        } else if (drop.kind === 'powerup') {
          callbacks.onActivatePowerUp(drop.powerUpType);
          this.removeDrop(i);
        } else if (drop.kind === 'skill') {
          callbacks.onUnlockSkill(drop.skillId);
          this.removeDrop(i);
        } else if (drop.kind === 'item') {
          const accepted = callbacks.onCollectItem(drop.itemDef, drop.quantity);
          if (accepted) {
            this.removeDrop(i);
          } else {
            drop.pickupDelay = 0.8;
          }
        }
      }
    }
  }

  public findNearestPetLoot(
    petPos: THREE.Vector3,
    playerPos: THREE.Vector3,
    maxRadius: number,
    canCollectJumpFeather: boolean,
  ): THREE.Vector3 | null {
    let bestDistSq = maxRadius * maxRadius;
    let bestPos: THREE.Vector3 | null = null;

    for (const drop of this.drops) {
      if (drop.pickupDelay > 0) continue;
      if (
        drop.kind === 'item' &&
        drop.itemDef.itemId === 'jump_feather' &&
        !canCollectJumpFeather
      ) {
        continue;
      }
      const pDist = Math.hypot(
        drop.position.x - playerPos.x,
        drop.position.z - playerPos.z,
      );
      if (pDist > maxRadius) continue;

      const dSq =
        (drop.position.x - petPos.x) ** 2 + (drop.position.z - petPos.z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestPos = drop.position;
      }
    }

    return bestPos;
  }

  public collectDropsNearPet(
    petPos: THREE.Vector3,
    radius: number,
    playerIsDead: boolean,
    callbacks: DropPickupCallbacks,
    canCollectJumpFeather = true,
  ): void {
    if (playerIsDead) return;
    const rSq = radius * radius;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      if (drop.pickupDelay > 0) continue;
      if (
        drop.kind === 'item' &&
        drop.itemDef.itemId === 'jump_feather' &&
        !canCollectJumpFeather
      ) {
        continue;
      }
      const dx = drop.position.x - petPos.x;
      const dz = drop.position.z - petPos.z;
      if (dx * dx + dz * dz <= rSq) {
        if (drop.kind === 'exp') {
          callbacks.onAbsorbExp(drop.amount);
          this.removeDrop(i);
        } else if (drop.kind === 'coin') {
          callbacks.onAbsorbCoin(drop.amount);
          this.removeDrop(i);
        } else if (drop.kind === 'powerup') {
          callbacks.onActivatePowerUp(drop.powerUpType);
          this.removeDrop(i);
        } else if (drop.kind === 'skill') {
          callbacks.onUnlockSkill(drop.skillId);
          this.removeDrop(i);
        } else if (drop.kind === 'item') {
          const accepted = callbacks.onCollectItem(drop.itemDef, drop.quantity);
          if (accepted) {
            this.removeDrop(i);
          } else {
            drop.pickupDelay = 0.8;
          }
        }
      }
    }
  }

  public dispose(): void {
    this.clearAll();
    for (let i = 0; i < this.expPool.length; i++) {
      this.scene.remove(this.expPool[i].group);
    }
    this.expPool.length = 0;
    for (let i = 0; i < this.coinPool.length; i++) {
      this.scene.remove(this.coinPool[i].group);
    }
    this.coinPool.length = 0;
    this.geometries.forEach((g) => g.dispose());
  }
}
