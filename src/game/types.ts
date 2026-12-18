import * as THREE from 'three';

export type BiomeId = 'grassland' | 'deep_forest' | 'desert';

export type EnemyType =
  | 'bat'
  | 'dog'
  | 'worms'
  | 'cat'
  | 'mushroom'
  | 'wolf'
  | 'bear'
  | 'bird'
  | 'monkey'
  | 'fox'
  | 'alligator'
  | 'crocodile'
  | 'snake';

export type BossType = 'tree' | 'deer' | 'golem';

export type PowerUpType = 'magnet' | 'heal';

export type ItemRarity = 'common' | 'uncommon' | 'rare';

export type ItemCategory = 'trophy' | 'material' | 'tool';

export type ToolKind = 'axe' | 'pickaxe' | 'hoe' | 'shovel' | 'watering_can';

export type ToolTier =
  | 'stone'
  | 'bronze'
  | 'iron'
  | 'gold'
  | 'diamond'
  | 'platinum';

export type GameMode = 'survival' | 'creative';

export type DifficultyLevel = 'easy' | 'normal' | 'hard' | 'nightmare';

export type HotkeyAction =
  | 'interact'
  | 'quests'
  | 'skills'
  | 'inventory'
  | 'build'
  | 'heroes'
  | 'map'
  | 'autoShoot'
  | 'hotkey1'
  | 'hotkey2'
  | 'hotkey3'
  | 'hotkey4';

export type HotkeyBindings = Record<HotkeyAction, string>;

export interface GameSettings {
  mouseSensitivity: number;
  fov: number;
  shadowsEnabled: boolean;
  audioVolume: number;
  musicVolume: number;
  musicEnabled: boolean;
  muted: boolean;
}

export interface MonsterItemDef {
  itemId: string;
  name: string;
  category: ItemCategory;
  species?: EnemyType | BossType;
  rarity: ItemRarity;
  description: string;
  colorHex: string;
  accentHex: string;
  toolKind?: ToolKind;
  toolTier?: ToolTier;
}

export interface InventorySlotItem {
  uid: string;
  itemId: string;
  name: string;
  category: ItemCategory;
  species?: EnemyType | BossType;
  rarity: ItemRarity;
  description: string;
  colorHex: string;
  accentHex: string;
  quantity: number;
  toolKind?: ToolKind;
  toolTier?: ToolTier;
}

export interface CraftRecipe {
  recipeId: string;
  outputItemId: string;
  toolKind: ToolKind;
  tier: ToolTier;
  tierRank: number;
  name: string;
  description: string;
  ingredients: Array<{ itemId: string; name: string; count: number }>;
  coinCost: number;
  colorHex: string;
  accentHex: string;
}

export interface BossAltarInfo {
  id: BossType;
  biome: BiomeId;
  biomeName: string;
  bossName: string;
  altarName: string;
  x: number;
  z: number;
  accentHex: string;
}

export interface ActiveBossHud {
  bossType: BossType;
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  currentSkill: string;
}

export interface HotkeySlotView {
  slotIndex: number; // 0..3 corresponding to tool hotkeys 1..4
  itemUid: string | null;
  item: InventorySlotItem | null;
  isActive: boolean;
}

export interface BoxCollider {
  type: 'box';
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  disabled?: boolean;
}

export interface CylinderCollider {
  type: 'cylinder';
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
  disabled?: boolean;
}

export interface RotatedBoxCollider {
  type: 'rotated_box';
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  rotY: number;
  minY: number;
  maxY: number;
  disabled?: boolean;
}

export type WorldCollider = BoxCollider | CylinderCollider | RotatedBoxCollider;

export interface NoBuildZone {
  label: string;
  collider: WorldCollider;
}

export interface HarvestNode {
  id: number;
  kind: 'tree' | 'rock';
  biome: BiomeId;
  x: number;
  z: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  cooldown: number;
  removed?: boolean;
  instanceIndex: number;
  baseScale: number;
  collider?: WorldCollider;
}

export interface CollectibleShard {
  id: number;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  basePosition: THREE.Vector3;
  collected: boolean;
  phase: number;
}

export type TimeOfDay = 'golden' | 'midday' | 'twilight';

export type StatKey = 'vitality' | 'strength' | 'agility' | 'spirit';

export interface CharacterStats {
  vitality: number;
  strength: number;
  agility: number;
  spirit: number;
}

export const MAX_SKILL_QUANTITY_LEVEL = 8;

export const MAX_TOOL_STACK = 9;

export type SkillId = 'fireball' | 'ivory_arrow' | 'wooden_shuriken' | 'meteor';

export type FireballUpgradeKey = 'quantity' | 'damage' | 'size';

export type FireballUpgrades = Record<FireballUpgradeKey, number>;

export interface FireballComputedStats {
  fireRate: number;
  interval: number;
  quantity: number;
  damage: number;
  radius: number;
  maxTargets: number;
}

export type IvoryArrowUpgradeKey =
  | 'quantity'
  | 'critChance'
  | 'size'
  | 'critDamage';

export type IvoryArrowUpgrades = Record<IvoryArrowUpgradeKey, number>;

export interface IvoryArrowComputedStats {
  fireRate: number;
  interval: number;
  quantity: number;
  baseDamage: number;
  critChance: number;
  critMultiplier: number;
  effectiveCritMultiplier: number;
  overflowBonusPct: number;
  radius: number;
}

export type WoodenShurikenUpgradeKey = 'quantity' | 'bounce' | 'damage';

export type WoodenShurikenUpgrades = Record<WoodenShurikenUpgradeKey, number>;

export interface WoodenShurikenComputedStats {
  fireRate: number;
  interval: number;
  quantity: number;
  bounces: number;
  damage: number;
}

export type MeteorUpgradeKey = 'quantity' | 'size' | 'damage' | 'critChance';

export type MeteorUpgrades = Record<MeteorUpgradeKey, number>;

export interface MeteorComputedStats {
  fireRate: number;
  interval: number;
  quantity: number;
  blastRadius: number;
  damage: number;
  critChance: number;
  critMultiplier: number;
  effectiveCritMultiplier: number;
  overflowBonusPct: number;
}

export type UnlockedSkills = Record<SkillId, boolean>;

export type SkillUpgradePatternStep =
  | { skill: 'fireball'; key: FireballUpgradeKey }
  | { skill: 'ivory_arrow'; key: IvoryArrowUpgradeKey }
  | { skill: 'wooden_shuriken'; key: WoodenShurikenUpgradeKey }
  | { skill: 'meteor'; key: MeteorUpgradeKey };

export type BuildCategory = 'structural' | 'utilities' | 'totems';

export type BuildPieceKind =
  | 'wooden_base'
  | 'wooden_floor'
  | 'wooden_wall'
  | 'wooden_window'
  | 'wooden_door'
  | 'wooden_roof'
  | 'wooden_stairs'
  | 'wooden_storage'
  | 'defense_totem'
  | 'healing_totem'
  | 'ice_totem'
  | 'bed'
  | 'lamp_post';

export interface BuildPieceDef {
  kind: BuildPieceKind;
  category: BuildCategory;
  name: string;
  description: string;
  maxHp: number;
  costs: Array<{ itemId: string; name: string; count: number }>;
}

export type StructureTier =
  | 'wood'
  | 'stone'
  | 'bronze'
  | 'iron'
  | 'gold'
  | 'diamond'
  | 'platinum';

export interface PlacedStructureHud {
  id: number;
  kind: BuildPieceKind;
  name: string;
  hp: number;
  maxHp: number;
  level: number;
  tier: StructureTier;
  nextTier: StructureTier | null;
  nextTierLabel: string | null;
  nextTierMaxHp: number | null;
  upgradeCosts: Array<{ itemId: string; name: string; count: number }>;
  x: number;
  z: number;
}

export interface StorageChestHud {
  id: number;
  name: string;
  hp: number;
  maxHp: number;
  items: Array<InventorySlotItem | null>;
  capacity: number;
}

export type CharacterId = 'wayfinder' | 'warden' | 'astral' | 'bastion';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  title: string;
  unlockRequirement: string;
  unlockType: 'starter' | 'all_bosses' | 'next_world';
  worldName?: string;
  growthPerLevel: CharacterStats;
  tunicHex: string;
  cloakHex: string;
  visorHex: string;
}

export type TomeKey =
  | 'lifesteal'
  | 'attack_speed'
  | 'crit_chance'
  | 'damage'
  | 'exp';

export type TomeLevels = Record<TomeKey, number>;

export interface TomeDef {
  key: TomeKey;
  name: string;
  description: string;
  baseCost: number;
  costStep: number;
  bonusPerLevelLabel: string;
  accentHex: string;
}

export interface TomeComputedBonuses {
  lifestealPct: number;
  attackSpeedMult: number;
  critChanceBonus: number;
  damageMult: number;
  expMultBonus: number;
}

export interface ShopSupplyDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  kind: 'heal' | 'item';
  itemId?: string;
  quantity?: number;
}

export interface NpcMerchantInfo {
  name: string;
  title: string;
  x: number;
  z: number;
}

export interface QuestNpcInfo {
  name: string;
  title: string;
  x: number;
  z: number;
}

export type QuestCategory = 'tutorial' | 'exploration' | 'combat';

export interface QuestDef {
  id: string;
  title: string;
  category: QuestCategory;
  description: string;
  objectiveLabel: string;
  targetCount: number;
  rewardCoins: number;
  rewardExp: number;
}

export interface QuestHudEntry {
  id: string;
  title: string;
  category: QuestCategory;
  description: string;
  objectiveLabel: string;
  progress: number;
  targetCount: number;
  completed: boolean;
  claimed: boolean;
  rewardCoins: number;
  rewardExp: number;
}

export interface WorldBannerNotice {
  id: number;
  title: string;
  subtitle: string;
  tone: 'day' | 'night' | 'wave' | 'checkpoint' | 'save';
}

export interface UnlockCelebration {
  id: number;
  kind: 'skill' | 'character';
  title: string;
  subtitle: string;
  description: string;
  accentHex: string;
}

export type PetId = 'tiger' | 'dog' | 'cat' | 'bat' | 'panda';

export interface PetDef {
  id: PetId;
  name: string;
  description: string;
  cost: number;
  primaryHex: string;
  accentHex: string;
  isFlying: boolean;
  lootRadius: number;
}

export type ChestTier =
  | 'wooden'
  | 'bronze'
  | 'iron'
  | 'gold'
  | 'diamond'
  | 'platinum';

export interface InteractableTarget {
  kind:
    | 'merchant'
    | 'quest_npc'
    | 'altar'
    | 'totem'
    | 'storage'
    | 'bed'
    | 'lamp_post'
    | 'treasure_chest'
    | 'wind_lift'
    | 'structure';
  label: string;
  sublabel: string;
}

export interface ChestLootItemEntry {
  itemId: string;
  name: string;
  quantity: number;
  rarity: 'common' | 'uncommon' | 'rare';
  colorHex: string;
  purpose: string;
}

export interface ChestLootNotice {
  id: number;
  chestName: string;
  tier: ChestTier;
  tierLabel: string;
  coins: number;
  exp: number;
  powerUpLabel?: string;
  items: ChestLootItemEntry[];
}

export interface ActiveTowerHud {
  bossType: BossType;
  towerName: string;
  difficultyTier: 1 | 2 | 3;
  difficultyLabel: string;
  floor: number;
  totalFloors: number;
  challengeName: string;
  accentHex: string;
  isInRestLanding: boolean;
  unlockedShortcutFloor: number;
}

export interface DayTimeInfo {
  day: number;
  hour24: number;
  timeFormatted: string;
  phase: 'Dawn' | 'Day' | 'Dusk' | 'Night';
  isNight: boolean;
}

export interface DesertCheckpointInfo {
  index: number;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export type TowerTrapKind =
  | 'bomb'
  | 'spikes'
  | 'falling_platform'
  | 'shrinking'
  | 'bouncing'
  | 'rotating'
  | 'pusher'
  | 'falling_object'
  | 'gullets'
  | 'pendulum_blade'
  | 'frost_vent'
  | 'poison_spore'
  | 'thorny_snare'
  | 'saw_blade'
  | 'laser_sweeper';

export interface BossFloorCheckpoint {
  bossType: BossType;
  towerName: string;
  floor: number;
  x: number;
  y: number;
  z: number;
}

export interface GameHUDState {
  shardsCollected: number;
  totalShards: number;
  isGrounded: boolean;
  isSprinting: boolean;
  speed: number;
  altitude: number;
  pointerLocked: boolean;
  timeOfDay: TimeOfDay;
  dayInfo: DayTimeInfo;
  // Biome, Map, Bosses & Altars
  currentBiome: BiomeId;
  currentBiomeName: string;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  nearbyAltar: BossAltarInfo | null;
  bossLastSummonDay: Record<BossType, number>;
  activeBoss: ActiveBossHud | null;
  bossesDefeated: Record<BossType, number>;
  activeTower: ActiveTowerHud | null;
  towerShortcuts: Record<BossType, number>;
  // Building, Storage & Defense Totems
  selectedBuildKind: BuildPieceKind | null;
  buildCanPlace: boolean;
  buildStatusText: string;
  buildBaseHeightOffset: number;
  utilitySnapEnabled: boolean;
  placedStructuresCount: number;
  nearbyTotem: PlacedStructureHud | null;
  nearbyStorage: StorageChestHud | null;
  activeStorage: StorageChestHud | null;
  nearbyBed: PlacedStructureHud | null;
  nearbyLampPost: PlacedStructureHud | null;
  nearbyUpgradeableStructure: PlacedStructureHud | null;
  // NPC Shop, Quest NPC, Interactables, Pets & Tomes
  nearbyMerchant: NpcMerchantInfo | null;
  merchantCoords: NpcMerchantInfo;
  nearbyQuestNpc: QuestNpcInfo | null;
  questNpcCoords: QuestNpcInfo;
  nearbyInteractable: InteractableTarget | null;
  quests: QuestHudEntry[];
  tomeLevels: TomeLevels;
  tomeBonuses: TomeComputedBonuses;
  ownedPets: Record<PetId, boolean>;
  activePetId: PetId | null;
  // Playable Characters & Unlocks
  activeCharacterId: CharacterId;
  unlockedCharacters: Record<CharacterId, boolean>;
  characterUnlockNotice: string | null;
  unlockCelebration: UnlockCelebration | null;
  worldBanner: WorldBannerNotice | null;
  chestLootNotice: ChestLootNotice | null;
  itemAcquiredNotice: { id: number; name: string } | null;
  desertCheckpointIndex: number;
  totalDesertCheckpoints: number;
  bossFloorCheckpoint: BossFloorCheckpoint | null;
  // Economy, Power-ups & Inventory / Hotkeys
  coins: number;
  magnetTimer: number;
  airJumpsRemaining: number;
  maxAirJumps: number;
  inventory: Array<InventorySlotItem | null>;
  inventoryCapacity: number;
  hotkeys: HotkeySlotView[];
  hotkeyBindings: HotkeyBindings;
  activeHarvestNode: {
    kind: 'tree' | 'rock';
    biome: BiomeId;
    hp: number;
    maxHp: number;
    toolDamage: number;
  } | null;
  // Game Mode, Difficulty, Auto-Fire & Settings
  gameMode: GameMode;
  difficulty: DifficultyLevel;
  autoShootEnabled: boolean;
  settings: GameSettings;
  // Character RPG components
  hp: number;
  maxHp: number;
  exp: number;
  expToNext: number;
  level: number;
  skillPoints: number;
  stats: CharacterStats;
  attackDamage: number;
  moveSpeedMultiplier: number;
  currentWalkSpeedMultiplier: number;
  expMultiplier: number;
  enemiesDefeated: number;
  activeEnemies: number;
  isDead: boolean;
  damageFlash: number;
  // Skills & pause state
  isPaused: boolean;
  elapsedSeconds: number;
  threatLevel: number;
  autoLearnSkills: boolean;
  skillPatternLabels: string[];
  unlockedSkills: UnlockedSkills;
  fireballUpgrades: FireballUpgrades;
  fireballStats: FireballComputedStats;
  ivoryArrowUpgrades: IvoryArrowUpgrades;
  ivoryArrowStats: IvoryArrowComputedStats;
  woodenShurikenUpgrades: WoodenShurikenUpgrades;
  woodenShurikenStats: WoodenShurikenComputedStats;
  meteorUpgrades: MeteorUpgrades;
  meteorStats: MeteorComputedStats;
}
