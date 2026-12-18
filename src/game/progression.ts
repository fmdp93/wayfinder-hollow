import {
  CharacterDef,
  CharacterId,
  HotkeyAction,
  HotkeyBindings,
  InventorySlotItem,
  MonsterItemDef,
  PetDef,
  PetId,
  QuestDef,
  ShopSupplyDef,
  TomeComputedBonuses,
  TomeDef,
  TomeKey,
  TomeLevels,
  ToolTier,
} from './types';

export const DEFAULT_HOTKEY_BINDINGS: HotkeyBindings = {
  interact: 'KeyE',
  quests: 'KeyT',
  skills: 'KeyV',
  inventory: 'KeyI',
  build: 'KeyB',
  heroes: 'KeyK',
  map: 'Tab',
  autoShoot: 'KeyX',
  hotkey1: 'Digit1',
  hotkey2: 'Digit2',
  hotkey3: 'Digit3',
  hotkey4: 'Digit4',
};

export const HOTKEY_ACTION_LABELS: Array<{ action: HotkeyAction; label: string; category: string }> = [
  { action: 'interact', label: 'Interact (NPC / Chest / Totem / Altar / Bed / Lamp)', category: 'World' },
  { action: 'quests', label: 'Quest Dashboard', category: 'Menus' },
  { action: 'skills', label: 'Skills Dashboard', category: 'Menus' },
  { action: 'inventory', label: 'Bag & Crafting', category: 'Menus' },
  { action: 'build', label: 'Build Menu', category: 'Menus' },
  { action: 'heroes', label: 'Characters', category: 'Menus' },
  { action: 'map', label: 'Hold World Map', category: 'Menus' },
  { action: 'autoShoot', label: 'Toggle Auto-Shoot', category: 'Combat' },
  { action: 'hotkey1', label: 'Tool Hotkey 1', category: 'Tools' },
  { action: 'hotkey2', label: 'Tool Hotkey 2', category: 'Tools' },
  { action: 'hotkey3', label: 'Tool Hotkey 3', category: 'Tools' },
  { action: 'hotkey4', label: 'Tool Hotkey 4', category: 'Tools' },
];

export function formatKeyCodeLabel(code: string): string {
  if (!code) return '?';
  if (code.startsWith('Key')) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Tab') return 'Tab';
  if (code === 'Space') return 'Space';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'Backquote') return '~';
  return code;
}

export const QUEST_DEFS: QuestDef[] = [
  {
    id: 'quest_meet_elder',
    title: 'Wayfinder Briefing',
    category: 'tutorial',
    description: 'Speak with Guide Theron at the central courtyard camp.',
    objectiveLabel: 'Talk to Guide Theron',
    targetCount: 1,
    rewardCoins: 10,
    rewardExp: 35,
  },
  {
    id: 'quest_gather_forage',
    title: 'Gather Hollow Supplies',
    category: 'tutorial',
    description: 'Pick up scattered wood logs and stones on the ground around the courtyard.',
    objectiveLabel: 'Forage ground pickups',
    targetCount: 4,
    rewardCoins: 15,
    rewardExp: 45,
  },
  {
    id: 'quest_craft_tool',
    title: 'First Frontier Tool',
    category: 'tutorial',
    description: 'Open Bag & Craft and forge any Stone tool, then drag it onto Hotkey 1–4.',
    objectiveLabel: 'Craft a tool',
    targetCount: 1,
    rewardCoins: 18,
    rewardExp: 55,
  },
  {
    id: 'quest_harvest_nodes',
    title: 'Timber & Quarry',
    category: 'tutorial',
    description: 'Activate an Axe or Pickaxe on your hotkeys and harvest trees or boulders.',
    objectiveLabel: 'Harvest trees or boulders',
    targetCount: 2,
    rewardCoins: 22,
    rewardExp: 65,
  },
  {
    id: 'quest_build_shelter',
    title: 'Raise Your Homestead',
    category: 'tutorial',
    description: 'Open Build and construct 3 base structures (floors, walls, bed, lamp post, or totems).',
    objectiveLabel: 'Place building pieces',
    targetCount: 3,
    rewardCoins: 28,
    rewardExp: 80,
  },
  {
    id: 'quest_trade_merchant',
    title: 'Quartermaster Pact',
    category: 'tutorial',
    description: 'Visit Merchant Aldric and purchase any Tome upgrade or supply.',
    objectiveLabel: 'Purchase from Aldric',
    targetCount: 1,
    rewardCoins: 24,
    rewardExp: 70,
  },
  {
    id: 'quest_explore_forest',
    title: 'Into Deep Forest',
    category: 'exploration',
    description: 'Venture into the misty mountain peaks of the Deep Forest biome.',
    objectiveLabel: 'Reach Deep Forest',
    targetCount: 1,
    rewardCoins: 35,
    rewardExp: 110,
  },
  {
    id: 'quest_cross_desert',
    title: 'Stone-Hopper of the Sands',
    category: 'exploration',
    description: 'Cross all 7 river checkpoints to reach the scorching Desert plateau.',
    objectiveLabel: 'Reach Desert plateau',
    targetCount: 1,
    rewardCoins: 55,
    rewardExp: 160,
  },
  {
    id: 'quest_slay_bosses',
    title: 'Sovereigns of the Hollow',
    category: 'combat',
    description: 'Summon and defeat all three Biome Bosses (Giant Deer, Giant Tree, Giant Golem).',
    objectiveLabel: 'Unique bosses defeated',
    targetCount: 3,
    rewardCoins: 120,
    rewardExp: 320,
  },
];

export const CHARACTER_DEFS: CharacterDef[] = [
  {
    id: 'wayfinder',
    name: 'Rowan',
    title: 'Hollow Wayfinder',
    unlockRequirement: 'Starter Character (Unlocked)',
    unlockType: 'starter',
    growthPerLevel: {
      vitality: 1,
      strength: 1,
      agility: 1,
      spirit: 1,
    },
    tunicHex: '#2f6b55',
    cloakHex: '#d97b38',
    visorHex: '#63d8ff',
  },
  {
    id: 'warden',
    name: 'Kaelen',
    title: 'Wild Warden',
    unlockRequirement:
      'Defeat all 3 Biome Bosses (Giant Deer, Giant Tree, Giant Golem)',
    unlockType: 'all_bosses',
    growthPerLevel: {
      vitality: 1,
      strength: 2,
      agility: 2,
      spirit: 1,
    },
    tunicHex: '#5c4d32',
    cloakHex: '#10b981',
    visorHex: '#fde047',
  },
  {
    id: 'astral',
    name: 'Seraphina',
    title: 'Ember Astral',
    unlockRequirement: 'Unlock in World 2: Ember Spire',
    unlockType: 'next_world',
    worldName: 'World 2: Ember Spire',
    growthPerLevel: {
      vitality: 1,
      strength: 1,
      agility: 1,
      spirit: 3,
    },
    tunicHex: '#4338ca',
    cloakHex: '#f59e0b',
    visorHex: '#f472b6',
  },
  {
    id: 'bastion',
    name: 'Thorne',
    title: 'Runic Bastion',
    unlockRequirement: 'Unlock in World 3: Obsidian Citadel',
    unlockType: 'next_world',
    worldName: 'World 3: Obsidian Citadel',
    growthPerLevel: {
      vitality: 3,
      strength: 2,
      agility: 1,
      spirit: 1,
    },
    tunicHex: '#334155',
    cloakHex: '#38bdf8',
    visorHex: '#a5f3fc',
  },
];

export function getCharacterDef(id: CharacterId): CharacterDef {
  return CHARACTER_DEFS.find((c) => c.id === id) ?? CHARACTER_DEFS[0];
}

export const MAX_LIFESTEAL_RANK = 8;
export const LIFESTEAL_PCT_PER_RANK = 0.005;
export const MAX_LIFESTEAL_PCT = 0.04;

export const TOME_DEFS: TomeDef[] = [
  {
    key: 'lifesteal',
    name: 'Tome of Lifesteal',
    description: 'Restores a small fraction of skill damage dealt (sustain capped per sec).',
    baseCost: 18,
    costStep: 14,
    bonusPerLevelLabel: '+0.5% Lifesteal per rank (4% max)',
    accentHex: '#f43f5e',
  },
  {
    key: 'attack_speed',
    name: 'Tome of Attack Speed',
    description: 'Accelerates fire rate across all skills and melee swings.',
    baseCost: 12,
    costStep: 9,
    bonusPerLevelLabel: '+12% Attack Speed per rank',
    accentHex: '#38bdf8',
  },
  {
    key: 'crit_chance',
    name: 'Tome of Crit Chance',
    description: 'Boosts global critical strike rate (overflows into Crit Damage).',
    baseCost: 15,
    costStep: 11,
    bonusPerLevelLabel: '+8% Crit Chance per rank',
    accentHex: '#fbbf24',
  },
  {
    key: 'damage',
    name: 'Tome of Damage',
    description: 'Amplifies damage across Fireball, Ivory Arrow, Shuriken, Meteor & melee.',
    baseCost: 14,
    costStep: 10,
    bonusPerLevelLabel: '+15% All Damage per rank',
    accentHex: '#fb923c',
  },
  {
    key: 'exp',
    name: 'Tome of EXP',
    description: 'Increases EXP gained from orbs, enemies, bosses, and shards.',
    baseCost: 10,
    costStep: 8,
    bonusPerLevelLabel: '+20% EXP Gain per rank',
    accentHex: '#22d3ee',
  },
];

export const DEFAULT_TOME_LEVELS: TomeLevels = {
  lifesteal: 0,
  attack_speed: 0,
  crit_chance: 0,
  damage: 0,
  exp: 0,
};

export function getTomeUpgradeCost(def: TomeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}

export function getTomeDef(key: TomeKey): TomeDef {
  return TOME_DEFS.find((t) => t.key === key) ?? TOME_DEFS[0];
}

export function computeTomeBonuses(levels: TomeLevels): TomeComputedBonuses {
  return {
    lifestealPct: Math.min(MAX_LIFESTEAL_PCT, levels.lifesteal * LIFESTEAL_PCT_PER_RANK),
    attackSpeedMult: 1 + levels.attack_speed * 0.12,
    critChanceBonus: levels.crit_chance * 0.08,
    damageMult: 1 + levels.damage * 0.15,
    expMultBonus: levels.exp * 0.2,
  };
}

export const SHOP_SUPPLIES: ShopSupplyDef[] = [
  {
    id: 'supply_heal',
    name: 'Vitality Draught',
    description: 'Instantly restores 60 HP when purchased.',
    cost: 6,
    kind: 'heal',
  },
  {
    id: 'supply_logs',
    name: 'Wood Log Bundle (×5)',
    description: '5 seasoned timber logs for building and crafting.',
    cost: 8,
    kind: 'item',
    itemId: 'wood_log',
    quantity: 5,
  },
  {
    id: 'supply_stone',
    name: 'Stone Bundle (×5)',
    description: '5 valley stones for tools and Defense Totems.',
    cost: 8,
    kind: 'item',
    itemId: 'stone',
    quantity: 5,
  },
  {
    id: 'supply_bronze',
    name: 'Bronze Ore (×2)',
    description: '2 smeltable bronze chunks for Bronze tier tools.',
    cost: 12,
    kind: 'item',
    itemId: 'bronze_ore',
    quantity: 2,
  },
];

export const PET_DEFS: PetDef[] = [
  {
    id: 'tiger',
    name: 'Tiger',
    description: 'Fierce striped companion that sprints to auto-loot nearby Coins, EXP & Drops.',
    cost: 5000,
    primaryHex: '#f97316',
    accentHex: '#fed7aa',
    isFlying: false,
    lootRadius: 16,
  },
  {
    id: 'dog',
    name: 'Dog',
    description: 'Loyal hound companion that eagerly fetches nearby Coins, EXP & Drops.',
    cost: 5000,
    primaryHex: '#d97706',
    accentHex: '#fef3c7',
    isFlying: false,
    lootRadius: 16,
  },
  {
    id: 'cat',
    name: 'Cat',
    description: 'Agile feline companion that dashes to auto-loot nearby Coins, EXP & Drops.',
    cost: 5000,
    primaryHex: '#fb923c',
    accentHex: '#fff7ed',
    isFlying: false,
    lootRadius: 16,
  },
  {
    id: 'bat',
    name: 'Bat',
    description: 'Swift dusk bat companion that flies above obstacles to auto-loot nearby drops.',
    cost: 5000,
    primaryHex: '#7c3aed',
    accentHex: '#ddd6fe',
    isFlying: true,
    lootRadius: 18,
  },
  {
    id: 'panda',
    name: 'Panda',
    description: 'Cheerful bamboo panda companion that trots around scooping up nearby drops.',
    cost: 5000,
    primaryHex: '#f8fafc',
    accentHex: '#1e293b',
    isFlying: false,
    lootRadius: 16,
  },
];

export function getPetDef(id: PetId): PetDef {
  return PET_DEFS.find((p) => p.id === id) ?? PET_DEFS[0];
}

const TIER_SELL_PRICE: Record<ToolTier, number> = {
  stone: 3,
  bronze: 9,
  iron: 18,
  gold: 30,
  diamond: 50,
  platinum: 75,
};

export function getItemSellPrice(
  item: Pick<
    InventorySlotItem | MonsterItemDef,
    'itemId' | 'category' | 'rarity' | 'toolTier'
  >,
): number {
  if (item.category === 'tool') {
    return TIER_SELL_PRICE[item.toolTier ?? 'stone'] ?? 4;
  }
  if (item.itemId === 'jump_feather') {
    return 18;
  }
  if (
    item.itemId === 'crown_antler' ||
    item.itemId === 'elder_heartwood' ||
    item.itemId === 'runic_core'
  ) {
    return 24;
  }
  if (item.itemId === 'diamond_gem') return 14;
  if (item.itemId === 'platinum_ore') return 18;
  if (item.itemId === 'gold_ore') return 9;
  if (item.itemId === 'iron_ore') return 5;
  if (item.itemId === 'bronze_ore') return 4;
  if (item.itemId === 'wild_herb') return 3;
  if (item.category === 'material') return 1;

  // Monster trophies
  if (item.rarity === 'rare') return 10;
  if (item.rarity === 'uncommon') return 6;
  return 4;
}
