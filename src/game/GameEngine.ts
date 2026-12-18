import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEffects } from './audio';
import { BossManager } from './bosses';
import {
  BuildingManager,
  getBuildRecipe,
  STRUCTURE_TIER_DEFS,
  STRUCTURE_TIER_ORDER,
} from './building';
import {
  CharacterRig,
  createCharacterRig,
  updateCharacterAnimation,
} from './character';
import { CHEST_TIER_META, WorldChestManager } from './chests';
import { EnemyManager } from './enemies';
import {
  BOSS_ITEMS,
  BOSS_SKILL_DROPS,
  CRAFT_RECIPES,
  DropManager,
  findItemDefForDebug,
  getAllItemIds,
  getItemDefById,
  getToolNodeDamage,
  MONSTER_ITEMS,
  RESOURCE_ITEMS,
} from './items';
import { createMaterialPalette, MaterialPalette } from './materials';
import { BackgroundMusic } from './music';
import { PetManager } from './pets';
import {
  computeTomeBonuses,
  DEFAULT_HOTKEY_BINDINGS,
  DEFAULT_TOME_LEVELS,
  formatKeyCodeLabel,
  getCharacterDef,
  getItemSellPrice,
  getPetDef,
  getTomeDef,
  getTomeUpgradeCost,
  MAX_LIFESTEAL_RANK,
  PET_DEFS,
  QUEST_DEFS,
  SHOP_SUPPLIES,
} from './progression';
import {
  computeFireballStats,
  computeIvoryArrowStats,
  computeMeteorStats,
  computeWoodenShurikenStats,
  SkillManager,
} from './skills';
import {
  BIOMES,
  biomeAt,
  BOSS_ALTARS,
  DESERT_CHECKPOINTS,
  TOWER_FLOORS,
  TOWER_FLOOR_HEIGHT,
  TOWER_REST_LANDING_RADIUS,
  TowerWindLiftSpot,
  getTowerAtPoint,
  getTowerBaseY,
  getTowerFloorTheme,
  getTowerRestLanding,
  getTowerRooftopY,
  getTowerWindLiftSpots,
  groundHeightAt,
  isInDesertRiverHazard,
  MERCHANT_INFO,
  QUEST_NPC_INFO,
  WORLD_PLAYABLE_LIMIT,
} from './terrain';
import {
  ActiveTowerHud,
  BiomeId,
  BossAltarInfo,
  BossFloorCheckpoint,
  BossType,
  BoxCollider,
  BuildPieceKind,
  CharacterId,
  CharacterStats,
  ChestLootNotice,
  DayTimeInfo,
  DifficultyLevel,
  EnemyType,
  FireballUpgradeKey,
  FireballUpgrades,
  GameHUDState,
  GameMode,
  GameSettings,
  HotkeyAction,
  HotkeyBindings,
  HotkeySlotView,
  InteractableTarget,
  InventorySlotItem,
  IvoryArrowUpgradeKey,
  IvoryArrowUpgrades,
  MAX_SKILL_QUANTITY_LEVEL,
  MAX_TOOL_STACK,
  MeteorUpgradeKey,
  MeteorUpgrades,
  MonsterItemDef,
  NpcMerchantInfo,
  PetId,
  QuestHudEntry,
  QuestNpcInfo,
  StatKey,
  SkillUpgradePatternStep,
  TimeOfDay,
  TomeKey,
  TomeLevels,
  ToolKind,
  ToolTier,
  UnlockCelebration,
  UnlockedSkills,
  WoodenShurikenUpgradeKey,
  WoodenShurikenUpgrades,
  WorldBannerNotice,
  WorldCollider,
} from './types';
import { getTowerDifficultyInfo } from './towers';
import { buildWorld, WorldAssets } from './world';
import type { SerializedStructure } from './building';

// Pre-allocated math helpers (zero GC in animation loop)
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _camRayDir = new THREE.Vector3();
const _camRayOrigin = new THREE.Vector3();
const _camSampleOrigin = new THREE.Vector3();
const _camSampleDir = new THREE.Vector3();
const _camRightVec = new THREE.Vector3();
const _camUpVec = new THREE.Vector3();
const _camWorldUp = new THREE.Vector3(0, 1, 0);
const _camWorldRightFallback = new THREE.Vector3(1, 0, 0);
const _camDynamicTargets: THREE.Object3D[] = [];
const _camHitResults: THREE.Intersection[] = [];
const _camRestoreQueue: THREE.Mesh[] = [];
const _camBlockerQuery: THREE.Object3D[] = [];
const _engineColliderQuery: WorldCollider[] = [];
const _plBestDist = [Infinity, Infinity, Infinity, Infinity];
const _plBestX = [0, 0, 0, 0];
const _plBestY = [0, 0, 0, 0];
const _plBestZ = [0, 0, 0, 0];
const _plBestColor = [0xffb44c, 0xffb44c, 0xffb44c, 0xffb44c];
const _plBestInt = [0, 0, 0, 0];
const _plBestDistRange = [20, 20, 20, 20];
const _plBestDecay = [1.4, 1.4, 1.4, 1.4];
const _tmpVec = new THREE.Vector3();
const _cA = new THREE.Color();
const _cB = new THREE.Color();

interface DustParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  spin: THREE.Vector3;
}

type AllocationEntry =
  | { kind: 'stat'; key: StatKey }
  | { kind: 'fireball'; key: FireballUpgradeKey }
  | { kind: 'ivory_arrow'; key: IvoryArrowUpgradeKey }
  | { kind: 'wooden_shuriken'; key: WoodenShurikenUpgradeKey }
  | { kind: 'meteor'; key: MeteorUpgradeKey };

interface SkyKeyframe {
  frac: number;
  top: number;
  horizon: number;
  fog: number;
  sun: number;
  sunInt: number;
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
  exposure: number;
}

const SKY_KEYFRAMES: SkyKeyframe[] = [
  {
    frac: 0.0, // Deep Dark Midnight
    top: 0x02040a,
    horizon: 0x060a16,
    fog: 0x040710,
    sun: 0x4b68a6,
    sunInt: 0.22,
    hemiSky: 0x18233d,
    hemiGround: 0x05070c,
    hemiInt: 0.14,
    exposure: 0.72,
  },
  {
    frac: 0.23, // Pre-dawn dark transition
    top: 0x0b152c,
    horizon: 0x262846,
    fog: 0x1b2139,
    sun: 0x9eb4e0,
    sunInt: 0.55,
    hemiSky: 0x3b4d78,
    hemiGround: 0x141720,
    hemiInt: 0.32,
    exposure: 0.86,
  },
  {
    frac: 0.28, // Dawn Sunrise
    top: 0x32588f,
    horizon: 0xf0be96,
    fog: 0xd9b9a3,
    sun: 0xffc68a,
    sunInt: 1.85,
    hemiSky: 0x99b8e3,
    hemiGround: 0x52453b,
    hemiInt: 0.68,
    exposure: 1.06,
  },
  {
    frac: 0.5, // 12:00 PM Midday
    top: 0x2c6eb8,
    horizon: 0xcbe0ee,
    fog: 0xcbe0ee,
    sun: 0xfff5e0,
    sunInt: 2.45,
    hemiSky: 0xb7dcff,
    hemiGround: 0x596649,
    hemiInt: 0.78,
    exposure: 1.04,
  },
  {
    frac: 0.74, // 6:00 PM Dusk
    top: 0x1c2544,
    horizon: 0xc97462,
    fog: 0x5f4455,
    sun: 0xff935e,
    sunInt: 1.35,
    hemiSky: 0x6574a4,
    hemiGround: 0x2a212e,
    hemiInt: 0.52,
    exposure: 0.98,
  },
  {
    frac: 0.82, // Nightfall (8:00 PM) -> Dark!
    top: 0x02040a,
    horizon: 0x060a16,
    fog: 0x040710,
    sun: 0x4b68a6,
    sunInt: 0.22,
    hemiSky: 0x18233d,
    hemiGround: 0x05070c,
    hemiInt: 0.14,
    exposure: 0.72,
  },
  {
    frac: 1.0, // Midnight wrap
    top: 0x02040a,
    horizon: 0x060a16,
    fog: 0x040710,
    sun: 0x4b68a6,
    sunInt: 0.22,
    hemiSky: 0x18233d,
    hemiGround: 0x05070c,
    hemiInt: 0.14,
    exposure: 0.72,
  },
];

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface GameEngineCallbacks {
  onHudUpdate: (state: GameHUDState) => void;
  onContextLost?: (lost: boolean) => void;
  onOpenMerchant?: () => void;
  onOpenQuests?: () => void;
  onOpenBuildMenu?: () => void;
}

const SAVE_STORAGE_KEY = 'wayfinder_save_v1';
const HOTKEYS_STORAGE_KEY = 'wayfinder_hotkeys_v1';
const SETTINGS_STORAGE_KEY = 'wayfinder_settings_v1';

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (state: GameHUDState) => void;
  private onContextLost?: (lost: boolean) => void;
  private onOpenMerchant?: () => void;
  private onOpenQuests?: () => void;
  private onOpenBuildMenu?: () => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private materials: MaterialPalette;
  private world: WorldAssets;
  private character: CharacterRig;
  private enemyManager: EnemyManager;
  private bossManager: BossManager;
  private buildingManager: BuildingManager;
  private dropManager: DropManager;
  private skillManager: SkillManager;
  private petManager: PetManager;
  private chestManager: WorldChestManager;
  private sound = new SoundEffects();
  private music = new BackgroundMusic();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private dynamicPointLights: THREE.PointLight[] = [];
  private lastBrazierIntensity = 2.0;
  private envTexture: THREE.Texture;

  private dustPool: DustParticle[] = [];
  private dustGeo: THREE.BufferGeometry;
  private harvestChipPool: DustParticle[] = [];
  private harvestChipGeo: THREE.BufferGeometry;
  private slashGeo: THREE.BufferGeometry;
  private slashMesh: THREE.Mesh;

  private keys: Record<string, boolean> = {};
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;

  // Continuous Day/Night Cycle (1440s = 24 in-game hours => 1 real second = 1 game minute; start Day 1 at ~6:56 AM)
  private readonly dayLengthSeconds = 1440;
  private worldTimeSeconds = 416;
  private currentSunPos = new THREE.Vector3(26, 22, 18);

  // Player physics state
  private playerPos = new THREE.Vector3(0, 0, 2.5);
  private playerVel = new THREE.Vector3(0, 0, 0);
  private playerYaw = Math.PI; // Facing -Z (toward the courtyard dais & archway)
  private isGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpHeld = false;
  private trimJumpApplied = false;
  private landingImpulse = 0;
  private jumpImpulse = 0;
  private stepTimer = 0;

  // Camera state
  private camYaw = 0; // Looking toward -Z behind player
  private camPitch = 0.34;
  private camDistance = 6.4;
  private camRaycaster = new THREE.Raycaster();
  private occludedMatMap = new Map<THREE.Material, Map<number, THREE.Material>>();
  private fadedCamMeshes = new Map<
    THREE.Mesh,
    {
      origMat: THREE.Material | THREE.Material[];
      holdTimer: number;
      alpha: number;
      lastBucket: number;
    }
  >();
  private camCurrentPos = new THREE.Vector3(0, 3.6, 8.8);
  private camCurrentLook = new THREE.Vector3(0, 1.4, 2.5);
  private isDragging = false;
  private dragDist = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;
  private unlockedMouseLook = false;
  private lastBuildCancelAt = 0;
  private hasOpenModal = false;

  // Character RPG & combat state
  private hp = 100;
  private maxHp = 100;
  private exp = 0;
  private level = 1;
  private skillPoints = 1;
  private expToNext = this.computeExpToNextForLevel(1);

  private computeExpToNextForLevel(lvl: number): number {
    const base = 100 + (lvl - 1) * 75 + Math.pow(lvl, 1.45) * 28;
    const milestoneMult = Math.floor(lvl / 10) >= 1 ? Math.pow(1.7, Math.floor(lvl / 10)) : 1;
    return Math.round(base * milestoneMult);
  }
  private allocationHistory: AllocationEntry[] = [];
  private stats: CharacterStats = {
    vitality: 1,
    strength: 1,
    agility: 1,
    spirit: 1,
  };
  private unlockedSkills: UnlockedSkills = {
    fireball: true,
    ivory_arrow: false,
    wooden_shuriken: false,
    meteor: false,
  };
  private fireballUpgrades: FireballUpgrades = {
    quantity: 1,
    damage: 1,
    size: 1,
  };
  private ivoryArrowUpgrades: IvoryArrowUpgrades = {
    quantity: 1,
    critChance: 1,
    size: 1,
    critDamage: 1,
  };
  private woodenShurikenUpgrades: WoodenShurikenUpgrades = {
    quantity: 1,
    bounce: 1,
    damage: 1,
  };
  private meteorUpgrades: MeteorUpgrades = {
    quantity: 1,
    size: 1,
    damage: 1,
    critChance: 1,
  };
  private autoLearnSkills = false;
  private skillUpgradePattern: SkillUpgradePatternStep[] = [];
  private autoLearnCursor = 0;
  private enemiesDefeated = 0;
  private bossesDefeated: Record<BossType, number> = {
    tree: 0,
    deer: 0,
    golem: 0,
  };
  private bossLastSummonDay: Record<BossType, number> = {
    tree: 0,
    deer: 0,
    golem: 0,
  };
  private coins = 0;
  private magnetTimer = 0;
  private airJumpsRemaining = 0;
  private walkAccelTimer = 0;
  private currentWalkSpeedMult = 1;
  private inventory: Array<InventorySlotItem | null> = Array.from(
    { length: 25 },
    () => null,
  );
  private hotkeyItemUids: Array<string | null> = [null, null, null, null];
  private activeHotkeys: boolean[] = [false, false, false, false];
  private toolUseTimers: number[] = [0, 0, 0, 0];
  private toolSwingPhases: number[] = [0, 0, 0, 0];
  private harvestSoundCooldown = 0;
  private activeHarvestHud: {
    kind: 'tree' | 'rock';
    biome: BiomeId;
    hp: number;
    maxHp: number;
    toolDamage: number;
  } | null = null;
  private activeHarvestHudTimer = 0;
  private resourceRegenTimer = 0;
  private invulnTimer = 0;
  private damageFlash = 0;
  private attackTimer = 0;
  private attackCooldown = 0;
  private outOfCombatTimer = 0;

  // Game Mode, Difficulty, Auto-Fire & Settings
  private gameMode: GameMode = 'survival';
  private difficulty: DifficultyLevel = 'normal';
  private autoShootEnabled = true;
  private settings: GameSettings = {
    mouseSensitivity: 1.0,
    fov: 58,
    shadowsEnabled: true,
    audioVolume: 1.0,
    musicVolume: 0.55,
    musicEnabled: true,
    muted: false,
  };

  // Building placement & Storage state
  private selectedBuildKind: BuildPieceKind | null = null;
  private buildRotationStep = 0;
  private buildBaseHeightOffset = 0;
  private utilitySnapEnabled = true;
  private buildCanPlace = false;
  private buildStatusText = '';
  private activeStorageId: number | null = null;

  // NPC Tomes, Pets & Playable Characters
  private tomeLevels: TomeLevels = { ...DEFAULT_TOME_LEVELS };
  private lifestealHealPool = 0;
  private ownedPets: Record<PetId, boolean> = {
    tiger: false,
    dog: false,
    cat: false,
    bat: false,
    panda: false,
  };
  private activePetId: PetId | null = null;
  private activeCharacterId: CharacterId = 'wayfinder';
  private unlockedCharacters: Record<CharacterId, boolean> = {
    wayfinder: true,
    warden: false,
    astral: false,
    bastion: false,
  };
  private characterUnlockNotice: string | null = null;
  private unlockCelebration: UnlockCelebration | null = null;
  private unlockCelebrationCounter = 1;
  private worldBanner: WorldBannerNotice | null = null;
  private worldBannerTimer = 0;
  private worldBannerCounter = 1;
  private chestLootNotice: ChestLootNotice | null = null;
  private chestLootNoticeTimer = 0;
  private chestLootCounter = 1;
  private itemAcquiredNotice: { id: number; name: string } | null = null;
  private itemAcquiredTimer = 0;
  private itemAcquiredCounter = 1;
  private prevIsNight = false;
  private prevWaveBiome: string | null = null;
  private nightWaveTimer = 0;

  // Quests, Desert Checkpoints & Custom Hotkeys
  private questProgress: Record<string, number> = {};
  private questClaimed: Record<string, boolean> = {};
  private desertCheckpointIndex = 0;
  private bossFloorCheckpoint: BossFloorCheckpoint | null = null;
  private towerShortcuts: Record<BossType, number> = { deer: 0, tree: 0, golem: 0 };
  private lastCheckpointFloorKey: string | null = null;
  private hotkeyBindings: HotkeyBindings = { ...DEFAULT_HOTKEY_BINDINGS };

  // HUD / gameplay state
  private isPaused = false;
  private shardsCollected = 0;
  private timeOfDay: TimeOfDay = 'golden';
  private hudThrottle = 0;

  constructor(
    container: HTMLElement,
    onHudUpdateOrCallbacks: ((state: GameHUDState) => void) | GameEngineCallbacks,
    onContextLost?: (lost: boolean) => void,
  ) {
    this.container = container;
    if (typeof onHudUpdateOrCallbacks === 'function') {
      this.onHudUpdate = onHudUpdateOrCallbacks;
      this.onContextLost = onContextLost;
    } else {
      this.onHudUpdate = onHudUpdateOrCallbacks.onHudUpdate;
      this.onContextLost = onHudUpdateOrCallbacks.onContextLost;
      this.onOpenMerchant = onHudUpdateOrCallbacks.onOpenMerchant;
      this.onOpenQuests = onHudUpdateOrCallbacks.onOpenQuests;
      this.onOpenBuildMenu = onHudUpdateOrCallbacks.onOpenBuildMenu;
    }
    this.isSoftwareGl = detectSoftwareWebGL();
    this.settings.shadowsEnabled = !this.isSoftwareGl;
    this.sound.setOnUnlock(() => this.music.unlock());
    this.loadSettingsFromStorage();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.tabIndex = 0;

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xdfd3be, 0.0028);

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.45, 1250);

    // Studio RoomEnvironment PMREM for realistic PBR specular/brass reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envTexture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3-Point Outdoor Lighting Rig (Warm key sun + Cool Hemisphere fill + Rim)
    this.hemiLight = new THREE.HemisphereLight(0x9ec5eb, 0x5c4f3d, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdf9e, 2.3);
    this.sunLight.position.set(26, 22, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1536;
    this.sunLight.shadow.mapSize.height = 1536;
    const d = 22;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 90;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x9fc4ff, 0.45);
    this.rimLight.position.set(-18, 12, -20);
    this.scene.add(this.rimLight);

    // Fixed 4-PointLight pooled rig (keeps NUM_POINT_LIGHTS constant at 4 for fast PBR shaders & zero shader recompiles)
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffb44c, 0, 20, 1.4);
      this.scene.add(pl);
      this.dynamicPointLights.push(pl);
    }

    // Materials, World, Character, Enemies, Buildings, Drops, Skills
    this.materials = createMaterialPalette(this.renderer, this.isSoftwareGl);
    this.world = buildWorld(this.scene, this.materials, this.isSoftwareGl);
    this.character = createCharacterRig(this.materials);
    this.loadUnlockedCharacters();
    this.loadHotkeyBindings();
    this.character.setCharacterAppearance(getCharacterDef(this.activeCharacterId));
    this.enemyManager = new EnemyManager(this.scene, this.materials);
    this.bossManager = new BossManager(this.scene, this.materials);
    this.buildingManager = new BuildingManager(this.scene, this.materials);
    this.buildingManager.setNoBuildZones(this.world.noBuildZones);
    this.dropManager = new DropManager(this.scene, this.materials);
    this.skillManager = new SkillManager(this.scene, this.materials);
    this.petManager = new PetManager(this.scene, this.materials);
    this.chestManager = new WorldChestManager(this.scene, this.materials);
    this.dropManager.scatterGroundResources(34);
    this.enemyManager.populateRoamingMonsters(this.level, this.getDifficultyMultiplier());

    this.playerPos.y = groundHeightAt(this.playerPos.x, this.playerPos.z);
    this.loadGameFromStorage();
    this.world.syncTowerShortcuts(this.towerShortcuts);
    const initTower = this.getActiveTowerHud();
    if (initTower) {
      this.lastCheckpointFloorKey = `${initTower.bossType}:${initTower.floor}`;
    }
    if (this.activePetId && this.ownedPets[this.activePetId]) {
      this.petManager.setActivePet(this.activePetId, this.playerPos);
    }
    this.prevIsNight = this.getDayTimeInfo().isNight;

    this.character.root.position.copy(this.playerPos);
    this.character.root.rotation.y = this.playerYaw;
    this.scene.add(this.character.root);
    this.scene.add(this.character.contactShadow);

    // Attack slash ring visual (kept inactive)
    this.slashGeo = new THREE.RingGeometry(0.95, 1.45, 24, 1, 0, Math.PI * 1.4);
    this.slashMesh = new THREE.Mesh(this.slashGeo, this.materials.slashRing);
    this.slashMesh.rotation.x = -Math.PI / 2;
    this.slashMesh.visible = false;
    this.scene.add(this.slashMesh);

    // Pre-allocate landing dust particle pool
    this.dustGeo = new THREE.SphereGeometry(0.11, 6, 5);
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(this.dustGeo, this.materials.dust);
      mesh.visible = false;
      this.scene.add(mesh);
      this.dustPool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.45,
        gravity: 0,
        spin: new THREE.Vector3(),
      });
    }

    // Pre-allocate brownish wood & grayish stone chip particles for tree/rock harvesting
    this.harvestChipGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    for (let i = 0; i < 24; i++) {
      const chipMat = new THREE.MeshStandardMaterial({
        color: 0x7c4a21,
        roughness: 0.86,
        metalness: 0.05,
      });
      const mesh = new THREE.Mesh(this.harvestChipGeo, chipMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.harvestChipPool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.65,
        gravity: 13.5,
        spin: new THREE.Vector3(),
      });
    }

    this.updateSkyAndLighting();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.pushHudState();
    this.startLoop();
  }

  private getDayTimeInfo(): DayTimeInfo {
    const day = 1 + Math.floor(this.worldTimeSeconds / this.dayLengthSeconds);
    const frac = (this.worldTimeSeconds % this.dayLengthSeconds) / this.dayLengthSeconds;
    const hour24 = frac * 24;
    const totalMinutes = Math.floor(hour24 * 60);
    const h24 = Math.floor(totalMinutes / 60) % 24;
    const mins = totalMinutes % 60;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const timeFormatted = `${h12}:${String(mins).padStart(2, '0')} ${ampm}`;

    let phase: DayTimeInfo['phase'] = 'Day';
    if (hour24 >= 5 && hour24 < 7.5) phase = 'Dawn';
    else if (hour24 >= 7.5 && hour24 < 17.5) phase = 'Day';
    else if (hour24 >= 17.5 && hour24 < 20) phase = 'Dusk';
    else phase = 'Night';

    const isNight = hour24 < 5.5 || hour24 >= 19.5;
    return { day, hour24, timeFormatted, phase, isNight };
  }

  private updateSkyAndLighting(): void {
    const frac = (this.worldTimeSeconds % this.dayLengthSeconds) / this.dayLengthSeconds;
    let a = SKY_KEYFRAMES[0];
    let b = SKY_KEYFRAMES[1];
    for (let i = 0; i < SKY_KEYFRAMES.length - 1; i++) {
      if (frac >= SKY_KEYFRAMES[i].frac && frac <= SKY_KEYFRAMES[i + 1].frac) {
        a = SKY_KEYFRAMES[i];
        b = SKY_KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, b.frac - a.frac);
    const t = THREE.MathUtils.clamp((frac - a.frac) / span, 0, 1);

    const lerpHex = (c1: number, c2: number, target: THREE.Color) => {
      _cA.setHex(c1);
      _cB.setHex(c2);
      target.copy(_cA).lerp(_cB, t);
    };

    lerpHex(a.top, b.top, this.world.skyMaterial.uniforms.uTopColor.value);
    lerpHex(a.horizon, b.horizon, this.world.skyMaterial.uniforms.uHorizonColor.value);
    lerpHex(a.sun, b.sun, this.world.skyMaterial.uniforms.uSunColor.value);
    if (this.scene.fog instanceof THREE.FogExp2) {
      lerpHex(a.fog, b.fog, this.scene.fog.color);
    }
    lerpHex(a.sun, b.sun, this.sunLight.color);
    lerpHex(a.hemiSky, b.hemiSky, this.hemiLight.color);
    lerpHex(a.hemiGround, b.hemiGround, this.hemiLight.groundColor);

    this.sunLight.intensity = THREE.MathUtils.lerp(a.sunInt, b.sunInt, t);
    this.hemiLight.intensity = THREE.MathUtils.lerp(a.hemiInt, b.hemiInt, t);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(a.exposure, b.exposure, t);

    // Sun/Moon orbital arc (rises east at 0.25, peaks at 0.5, sets west at 0.75)
    const solarAngle = (frac - 0.25) * Math.PI * 2;
    const sunHeight = Math.sin(solarAngle);
    const arcY = Math.max(8, Math.abs(sunHeight) * 32 + 6);
    const arcX = Math.cos(solarAngle) * 30;
    const arcZ = 16;
    this.currentSunPos.set(arcX, arcY, arcZ);

    this.world.skyMaterial.uniforms.uSunDir.value
      .set(arcX, Math.max(-4, sunHeight * 32), arcZ)
      .normalize();

    const info = this.getDayTimeInfo();
    this.timeOfDay = info.isNight
      ? 'twilight'
      : info.phase === 'Dawn' || info.phase === 'Dusk'
        ? 'golden'
        : 'midday';

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = info.isNight ? 0.0068 : 0.0026;
    }

    const brazierInt = info.isNight ? 7.2 : info.phase === 'Day' ? 1.8 : 4.2;
    this.lastBrazierIntensity = brazierInt;
    this.updatePooledPointLights();

    const gridGlow = info.isNight ? 2.45 : info.phase === 'Day' ? 0.55 : 1.5;
    for (let i = 0; i < this.world.gridLampMats.length; i++) {
      this.world.gridLampMats[i].emissiveIntensity = gridGlow;
    }
  }

  private updatePooledPointLights(): void {
    const slots = this.dynamicPointLights.length;
    if (slots === 0) return;

    for (let s = 0; s < slots; s++) {
      _plBestDist[s] = Infinity;
    }

    const px = this.playerPos.x;
    const py = this.playerPos.y;
    const pz = this.playerPos.z;

    const considerLight = (
      lx: number,
      ly: number,
      lz: number,
      color: number,
      intensity: number,
      distance: number,
      decay: number,
    ) => {
      const dx = lx - px;
      const dy = ly - py;
      const dz = lz - pz;
      const maxRange = distance + 16;
      if (Math.abs(dx) > maxRange || Math.abs(dz) > maxRange) return;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq > maxRange * maxRange) return;

      for (let slot = 0; slot < slots; slot++) {
        if (dSq < _plBestDist[slot]) {
          for (let shift = slots - 1; shift > slot; shift--) {
            _plBestDist[shift] = _plBestDist[shift - 1];
            _plBestX[shift] = _plBestX[shift - 1];
            _plBestY[shift] = _plBestY[shift - 1];
            _plBestZ[shift] = _plBestZ[shift - 1];
            _plBestColor[shift] = _plBestColor[shift - 1];
            _plBestInt[shift] = _plBestInt[shift - 1];
            _plBestDistRange[shift] = _plBestDistRange[shift - 1];
            _plBestDecay[shift] = _plBestDecay[shift - 1];
          }
          _plBestDist[slot] = dSq;
          _plBestX[slot] = lx;
          _plBestY[slot] = ly;
          _plBestZ[slot] = lz;
          _plBestColor[slot] = color;
          _plBestInt[slot] = intensity;
          _plBestDistRange[slot] = distance;
          _plBestDecay[slot] = decay;
          break;
        }
      }
    };

    const anchors = this.world.lightAnchors;
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      considerLight(
        a.x,
        a.y,
        a.z,
        a.colorHex,
        a.colorHex === 0xffaa44 ? this.lastBrazierIntensity : a.baseIntensity,
        a.distance,
        a.decay,
      );
    }

    const structs = this.buildingManager.getStructures();
    for (let i = 0; i < structs.length; i++) {
      const st = structs[i];
      if (st.kind !== 'lamp_post') continue;
      const cos = Math.cos(st.rotationY);
      const sin = Math.sin(st.rotationY);
      considerLight(
        st.position.x + 0.54 * cos,
        st.position.y + 2.52,
        st.position.z - 0.54 * sin,
        0xffbe55,
        5.2,
        20,
        1.35,
      );
    }

    for (let s = 0; s < slots; s++) {
      const light = this.dynamicPointLights[s];
      if (_plBestDist[s] < Infinity) {
        light.position.set(_plBestX[s], _plBestY[s], _plBestZ[s]);
        light.color.setHex(_plBestColor[s]);
        light.intensity = _plBestInt[s];
        light.distance = _plBestDistRange[s];
        light.decay = _plBestDecay[s];
      } else {
        light.intensity = 0;
      }
    }
  }

  public applyTimeOfDay(preset: TimeOfDay): void {
    const currentDayIndex = Math.floor(this.worldTimeSeconds / this.dayLengthSeconds);
    const targetFrac =
      preset === 'golden' ? 7 / 24 : preset === 'midday' ? 12.5 / 24 : 20.5 / 24;
    this.worldTimeSeconds = currentDayIndex * this.dayLengthSeconds + targetFrac * this.dayLengthSeconds;
    this.updateSkyAndLighting();
    this.pushHudState();
  }

  private loadSettingsFromStorage(): void {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) {
        this.syncAudioSettings();
        return;
      }
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      this.settings = {
        ...this.settings,
        ...(typeof parsed.mouseSensitivity === 'number'
          ? { mouseSensitivity: parsed.mouseSensitivity }
          : {}),
        ...(typeof parsed.fov === 'number' ? { fov: parsed.fov } : {}),
        ...(typeof parsed.audioVolume === 'number'
          ? { audioVolume: parsed.audioVolume }
          : {}),
        ...(typeof parsed.musicVolume === 'number'
          ? { musicVolume: parsed.musicVolume }
          : {}),
        ...(typeof parsed.musicEnabled === 'boolean'
          ? { musicEnabled: parsed.musicEnabled }
          : {}),
        ...(typeof parsed.muted === 'boolean' ? { muted: parsed.muted } : {}),
      };
      this.syncAudioSettings();
    } catch {
      this.syncAudioSettings();
    }
  }

  private saveSettingsToStorage(): void {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore quota errors
    }
  }

  private syncAudioSettings(): void {
    this.sound.setVolume(this.settings.audioVolume);
    this.sound.setMuted(this.settings.muted);
    this.music.setMasterVolume(this.settings.audioVolume);
    this.music.setMusicVolume(this.settings.musicVolume);
    this.music.setMusicEnabled(this.settings.musicEnabled);
    this.music.setMuted(this.settings.muted);
  }

  public setMuted(muted: boolean): void {
    this.settings = { ...this.settings, muted };
    this.syncAudioSettings();
    this.saveSettingsToStorage();
    this.pushHudState();
  }

  public toggleMusic(): void {
    const nextEnabled = !this.settings.musicEnabled;
    this.settings = { ...this.settings, musicEnabled: nextEnabled };
    this.sound.unlock();
    this.music.unlock();
    this.syncAudioSettings();
    this.saveSettingsToStorage();
    this.pushHudState();
  }

  public setGameMode(mode: GameMode): void {
    this.gameMode = mode;
    this.pushHudState();
  }

  public setDifficulty(difficulty: DifficultyLevel): void {
    this.difficulty = difficulty;
    this.pushHudState();
  }

  public toggleAutoShoot(): void {
    this.autoShootEnabled = !this.autoShootEnabled;
    this.sound.unlock();
    this.sound.playCollect(this.autoShootEnabled ? 2 : 0);
    this.pushHudState();
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...partial };
    this.syncAudioSettings();
    if (partial.musicEnabled || (partial.musicVolume !== undefined && partial.musicVolume > 0)) {
      this.music.unlock();
    }
    if (partial.fov !== undefined) {
      this.camera.fov = partial.fov;
      this.camera.updateProjectionMatrix();
    }
    if (partial.shadowsEnabled !== undefined) {
      const enabled = partial.shadowsEnabled && !this.isSoftwareGl;
      this.renderer.shadowMap.enabled = enabled;
      this.sunLight.castShadow = enabled;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.saveSettingsToStorage();
    this.pushHudState();
  }

  private getDifficultyMultiplier(): number {
    switch (this.difficulty) {
      case 'easy':
        return 0.7;
      case 'hard':
        return 1.45;
      case 'nightmare':
        return 2.0;
      default:
        return 1.0;
    }
  }

  public executeDebugCommand(rawInput: string): { ok: boolean; message: string } {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      return { ok: false, message: 'Enter a command. Type "help" for a list.' };
    }
    const tokens = trimmed.split(/\s+/);
    const cmd = tokens[0].toLowerCase().replace(/^\//, '');

    if (cmd === 'help') {
      return {
        ok: true,
        message:
          'Commands: spawn <item> [qty], gamemode <creative|survival>, difficulty <easy|normal|hard|nightmare>, world <1|2>, give coins <n>, levelup [n], heal, setday <n>, time <dawn|midday|night>, items',
      };
    }

    if (cmd === 'items') {
      const ids = getAllItemIds();
      return {
        ok: true,
        message: `Items (${ids.length}): ${ids.join(', ')}`,
      };
    }

    if (cmd === 'spawn' || cmd === 'give') {
      if (tokens.length < 2) {
        return {
          ok: false,
          message: 'Usage: spawn <item> [qty] (e.g. spawn axe 1000)',
        };
      }
      if (cmd === 'give' && tokens[1].toLowerCase() === 'coins') {
        const qty = Math.max(1, parseInt(tokens[2] ?? '100', 10) || 100);
        this.coins += qty;
        this.pushHudState();
        return { ok: true, message: `Added ${qty} coins (total: ${this.coins}).` };
      }
      let qty = 1;
      let queryTokens = tokens.slice(1);
      const lastTok = queryTokens[queryTokens.length - 1];
      if (queryTokens.length > 1 && /^\d+$/.test(lastTok)) {
        qty = Math.max(1, Math.min(999999, parseInt(lastTok, 10)));
        queryTokens = queryTokens.slice(0, -1);
      }
      const query = queryTokens.join('_');
      const def = findItemDefForDebug(query);
      if (!def) {
        return {
          ok: false,
          message: `Unknown item "${queryTokens.join(' ')}". Type "items" to see all IDs.`,
        };
      }
      const added = this.addInventoryItem(def, qty);
      if (!added && def.itemId === 'jump_feather') {
        return {
          ok: false,
          message: 'Inventory already holds the maximum of 3 Wind Feathers (jump_feather).',
        };
      }
      return {
        ok: true,
        message: `Spawned ${qty}x ${def.name} (${def.itemId}) into inventory.`,
      };
    }

    if (cmd === 'gamemode' || cmd === 'gm') {
      const arg = (tokens[1] ?? '').toLowerCase();
      if (arg === 'creative' || arg === 'c' || arg === '1') {
        this.setGameMode('creative');
        return {
          ok: true,
          message: 'Game mode set to Creative (buildings require no materials).',
        };
      }
      if (arg === 'survival' || arg === 's' || arg === '0') {
        this.setGameMode('survival');
        return { ok: true, message: 'Game mode set to Survival.' };
      }
      return { ok: false, message: 'Usage: gamemode <creative|survival>' };
    }

    if (cmd === 'difficulty') {
      const arg = (tokens[1] ?? '').toLowerCase();
      if (
        arg === 'easy' ||
        arg === 'normal' ||
        arg === 'hard' ||
        arg === 'nightmare'
      ) {
        this.setDifficulty(arg);
        return { ok: true, message: `Difficulty set to ${arg}.` };
      }
      return {
        ok: false,
        message: 'Usage: difficulty <easy|normal|hard|nightmare>',
      };
    }

    if (cmd === 'world') {
      const n = parseInt(tokens[1] ?? '', 10);
      if (Number.isFinite(n) && n >= 1 && n <= 6) {
        this.buildingManager.setWorldNumber(n);
        this.chestManager.setWorldNumber(n);
        this.pushHudState();
        return {
          ok: true,
          message: `World set to World ${n} (chests & monster damage updated: ${this.buildingManager.getMonsterStructureHitDamage()} HP/hit).`,
        };
      }
      return { ok: false, message: 'Usage: world <1..6>' };
    }

    if (cmd === 'coins') {
      const qty = Math.max(1, parseInt(tokens[1] ?? '100', 10) || 100);
      this.coins += qty;
      this.pushHudState();
      return { ok: true, message: `Added ${qty} coins.` };
    }

    if (cmd === 'heal') {
      this.hp = this.maxHp;
      this.pushHudState();
      return { ok: true, message: `Restored HP to ${this.maxHp}/${this.maxHp}.` };
    }

    if (cmd === 'levelup') {
      const count = Math.max(1, Math.min(50, parseInt(tokens[1] ?? '1', 10) || 1));
      this.level += count;
      this.skillPoints += count * 2;
      this.expToNext = this.computeExpToNextForLevel(this.level);
      this.applyPassiveLevelStatGrowth(count);
      this.hp = this.maxHp;
      this.runAutoLearnPass(false);
      this.pushHudState();
      return {
        ok: true,
        message: `Leveled up +${count} to Lv.${this.level} (+${count * 2} Skill Points, passive stats grew).`,
      };
    }

    if (cmd === 'setday') {
      const dayNum = Math.max(1, parseInt(tokens[1] ?? '1', 10) || 1);
      const frac =
        (this.worldTimeSeconds % this.dayLengthSeconds) / this.dayLengthSeconds;
      this.worldTimeSeconds = (dayNum - 1 + frac) * this.dayLengthSeconds;
      this.updateSkyAndLighting();
      this.pushHudState();
      return { ok: true, message: `World day set to Day ${dayNum}.` };
    }

    if (cmd === 'time') {
      const arg = (tokens[1] ?? '').toLowerCase();
      if (arg === 'dawn' || arg === 'golden') {
        this.applyTimeOfDay('golden');
        return { ok: true, message: 'Time set to Dawn.' };
      }
      if (arg === 'midday' || arg === 'day') {
        this.applyTimeOfDay('midday');
        return { ok: true, message: 'Time set to Midday.' };
      }
      if (arg === 'night' || arg === 'twilight' || arg === 'dusk') {
        this.applyTimeOfDay('twilight');
        return { ok: true, message: 'Time set to Night.' };
      }
      return { ok: false, message: 'Usage: time <dawn|midday|night>' };
    }

    return {
      ok: false,
      message: `Unknown command "${cmd}". Type "help" for available commands.`,
    };
  }

  public setModalOpen(open: boolean): void {
    this.hasOpenModal = open;
    if (open) {
      this.unlockedMouseLook = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
    this.setPaused(open);
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused) {
      this.keys = {};
      this.isDragging = false;
      this.jumpHeld = false;
      this.unlockedMouseLook = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
    this.pushHudState();
  }

  public clearSaveStorage(): void {
    try {
      localStorage.removeItem(SAVE_STORAGE_KEY);
      localStorage.removeItem('wayfinder_unlocked_chars_v1');
    } catch {
      // ignore storage errors
    }
  }

  public deleteSaveFile(): void {
    this.clearSaveStorage();
    this.exp = 0;
    this.level = 1;
    this.skillPoints = 1;
    this.expToNext = this.computeExpToNextForLevel(1);
    this.allocationHistory = [];
    this.stats = { vitality: 1, strength: 1, agility: 1, spirit: 1 };
    this.maxHp = 100;
    this.hp = 100;
    this.unlockedSkills = {
      fireball: true,
      ivory_arrow: false,
      wooden_shuriken: false,
      meteor: false,
    };
    this.fireballUpgrades = { quantity: 1, damage: 1, size: 1 };
    this.ivoryArrowUpgrades = { quantity: 1, critChance: 1, size: 1, critDamage: 1 };
    this.woodenShurikenUpgrades = { quantity: 1, bounce: 1, damage: 1 };
    this.meteorUpgrades = { quantity: 1, size: 1, damage: 1, critChance: 1 };
    this.autoLearnSkills = false;
    this.skillUpgradePattern = [];
    this.autoLearnCursor = 0;
    this.tomeLevels = { ...DEFAULT_TOME_LEVELS };
    this.lifestealHealPool = 0;
    this.enemiesDefeated = 0;
    this.bossesDefeated = { tree: 0, deer: 0, golem: 0 };
    this.bossLastSummonDay = { tree: 0, deer: 0, golem: 0 };
    this.coins = 0;
    this.inventory = Array.from({ length: 25 }, () => null);
    this.hotkeyItemUids = [null, null, null, null];
    this.activeHotkeys = [false, false, false, false];
    this.toolUseTimers = [0, 0, 0, 0];
    this.toolSwingPhases = [0, 0, 0, 0];
    this.ownedPets = { tiger: false, dog: false, cat: false, bat: false, panda: false };
    this.activePetId = null;
    this.petManager.setActivePet(null, this.playerPos);
    this.activeCharacterId = 'wayfinder';
    this.unlockedCharacters = {
      wayfinder: true,
      warden: false,
      astral: false,
      bastion: false,
    };
    this.character.setCharacterAppearance(getCharacterDef('wayfinder'));
    this.characterUnlockNotice = null;
    this.unlockCelebration = null;
    this.questProgress = {};
    this.questClaimed = {};
    this.prevWaveBiome = null;
    this.nightWaveTimer = 0;
    this.gameMode = 'survival';
    this.difficulty = 'normal';
    this.buildingManager.setWorldNumber(1);
    this.buildingManager.clearAll();
    this.chestManager.setWorldNumber(1);
    this.bossFloorCheckpoint = null;
    this.towerShortcuts = { deer: 0, tree: 0, golem: 0 };
    this.world.syncTowerShortcuts(this.towerShortcuts);
    this.lastCheckpointFloorKey = null;
    this.isPaused = false;
    this.resetPlayer();
    this.triggerWorldBanner('Fresh Start', 'Save file deleted. Welcome back to Day 1!', 'save');
    this.pushHudState();
  }

  public resetPlayer(): void {
    this.playerPos.set(0, groundHeightAt(0, 2.5) + 0.2, 2.5);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.34;
    this.isGrounded = false;
    this.hp = this.maxHp;
    this.invulnTimer = 1.0;
    this.damageFlash = 0;
    this.elapsed = 0;
    this.worldTimeSeconds = 416;
    this.bossLastSummonDay = { tree: 0, deer: 0, golem: 0 };
    this.selectedBuildKind = null;
    this.buildStatusText = '';
    this.activeStorageId = null;
    this.chestLootNotice = null;
    this.chestLootNoticeTimer = 0;
    this.magnetTimer = 0;
    this.walkAccelTimer = 0;
    this.currentWalkSpeedMult = 1;
    this.airJumpsRemaining = Math.min(3, this.getItemCount('jump_feather'));
    this.desertCheckpointIndex = 0;
    this.lastCheckpointFloorKey = null;
    this.world.setActiveDesertCheckpoint(0);
    this.world.restoreAllHarvestNodes();
    this.chestManager.resetAllChests();
    this.enemyManager.clearAll();
    this.enemyManager.populateRoamingMonsters(this.level, this.getDifficultyMultiplier());
    this.bossManager.clearAll();
    this.dropManager.clearAll();
    this.skillManager.clearAll();
    this.dropManager.scatterGroundResources(34);
    this.updateSkyAndLighting();
    this.prevIsNight = this.getDayTimeInfo().isNight;
    this.pushHudState();
  }

  public respawnAtBossCheckpoint(): boolean {
    const cp = this.bossFloorCheckpoint;
    if (!cp) return false;
    const cpFloor = typeof cp.floor === 'number' ? cp.floor : TOWER_FLOORS;
    this.playerPos.set(cp.x, cp.y + 0.25, cp.z);
    this.playerVel.set(0, 0, 0);
    this.isGrounded = false;
    this.hp = this.maxHp;
    this.invulnTimer = 1.5;
    this.damageFlash = 0;
    this.keys = {};
    this.jumpHeld = false;
    this.selectedBuildKind = null;
    this.buildStatusText = '';
    this.bossManager.clearAll();
    if (cpFloor >= TOWER_FLOORS) {
      this.bossLastSummonDay[cp.bossType] = 0;
    }
    this.lastCheckpointFloorKey = `${cp.bossType}:${cpFloor}`;
    this.updateSkyAndLighting();
    this.prevIsNight = this.getDayTimeInfo().isNight;
    this.sound.playCollect(2);
    this.spawnDustBurst(this.playerPos, 10);
    this.triggerWorldBanner(
      cpFloor >= TOWER_FLOORS ? 'Respawned at Boss Floor' : `Respawned at Floor ${cpFloor}`,
      `${cp.towerName} · Floor ${cpFloor}`,
      'checkpoint',
    );
    this.pushHudState();
    return true;
  }

  public expandInventoryRows(rows = 1): void {
    const addCount = Math.max(1, rows) * 5;
    for (let i = 0; i < addCount; i++) {
      this.inventory.push(null);
    }
    this.pushHudState();
  }

  private addInventoryItem(def: MonsterItemDef, quantity: number, showNotice = true): boolean {
    if (def.itemId === 'jump_feather') {
      const currentCount = this.getItemCount('jump_feather');
      const allowed = Math.max(0, 3 - currentCount);
      if (allowed <= 0) {
        return false;
      }
      quantity = Math.min(quantity, allowed);
    }

    const emitItemAcquired = () => {
      if (showNotice) {
        this.itemAcquiredNotice = {
          id: this.itemAcquiredCounter++,
          name: def.name,
        };
        this.itemAcquiredTimer = 1.85;
      }
    };

    // Tools stack up to MAX_TOOL_STACK (9) per slot; overflow creates new stacks
    if (def.category === 'tool') {
      let remaining = Math.max(1, quantity);
      for (let i = 0; i < this.inventory.length && remaining > 0; i++) {
        const slot = this.inventory[i];
        if (!slot || slot.itemId !== def.itemId || slot.quantity >= MAX_TOOL_STACK) {
          continue;
        }
        const add = Math.min(remaining, MAX_TOOL_STACK - slot.quantity);
        this.inventory[i] = { ...slot, quantity: slot.quantity + add };
        remaining -= add;
      }
      while (remaining > 0) {
        const add = Math.min(remaining, MAX_TOOL_STACK);
        let emptyIdx = this.inventory.findIndex((slot) => slot === null);
        if (emptyIdx === -1) {
          emptyIdx = this.inventory.length;
          for (let i = 0; i < 5; i++) this.inventory.push(null);
        }
        this.inventory[emptyIdx] = {
          uid: `${def.itemId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          itemId: def.itemId,
          name: def.name,
          category: def.category,
          species: def.species,
          rarity: def.rarity,
          description: def.description,
          colorHex: def.colorHex,
          accentHex: def.accentHex,
          quantity: add,
          toolKind: def.toolKind,
          toolTier: def.toolTier,
        };
        remaining -= add;
      }
      if (!this.inventory.some((s) => s === null)) {
        for (let i = 0; i < 5; i++) this.inventory.push(null);
      }
      this.syncEquippedToolVisual();
      emitItemAcquired();
      this.pushHudState();
      return true;
    }

    // Stack matching materials & trophies cleanly in infinite inventory
    const existingIdx = this.inventory.findIndex(
      (slot) => slot !== null && slot.itemId === def.itemId,
    );
    if (existingIdx !== -1 && this.inventory[existingIdx]) {
      this.inventory[existingIdx] = {
        ...this.inventory[existingIdx]!,
        quantity: this.inventory[existingIdx]!.quantity + quantity,
      };
      emitItemAcquired();
      this.pushHudState();
      return true;
    }

    // Place in first free slot, expanding automatically in rows of 5 if full
    let emptyIdx = this.inventory.findIndex((slot) => slot === null);
    if (emptyIdx === -1) {
      emptyIdx = this.inventory.length;
      for (let i = 0; i < 5; i++) this.inventory.push(null);
    }

    this.inventory[emptyIdx] = {
      uid: `${def.itemId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      itemId: def.itemId,
      name: def.name,
      category: def.category,
      species: def.species,
      rarity: def.rarity,
      description: def.description,
      colorHex: def.colorHex,
      accentHex: def.accentHex,
      quantity,
      toolKind: def.toolKind,
      toolTier: def.toolTier,
    };

    // Always ensure at least one trailing free slot for infinite capacity
    if (!this.inventory.some((s) => s === null)) {
      for (let i = 0; i < 5; i++) this.inventory.push(null);
    }

    emitItemAcquired();
    this.pushHudState();
    return true;
  }

  public moveInventorySlot(fromIdx: number, toIdx: number): void {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= this.inventory.length
    ) {
      return;
    }
    while (toIdx >= this.inventory.length) {
      for (let i = 0; i < 5; i++) this.inventory.push(null);
    }
    const source = this.inventory[fromIdx];
    const target = this.inventory[toIdx];
    if (!source) return;

    if (target && target.itemId === source.itemId) {
      if (source.category === 'tool') {
        if (target.quantity >= MAX_TOOL_STACK || source.quantity >= MAX_TOOL_STACK) {
          this.inventory[toIdx] = source;
          this.inventory[fromIdx] = target;
        } else {
          const moveQty = Math.min(MAX_TOOL_STACK - target.quantity, source.quantity);
          const leftover = source.quantity - moveQty;
          this.inventory[toIdx] = {
            ...target,
            quantity: target.quantity + moveQty,
          };
          if (leftover > 0) {
            this.inventory[fromIdx] = { ...source, quantity: leftover };
          } else {
            this.inventory[fromIdx] = null;
            for (let i = 0; i < this.hotkeyItemUids.length; i++) {
              if (this.hotkeyItemUids[i] === source.uid) {
                const targetBound = this.hotkeyItemUids.includes(target.uid);
                if (!targetBound) {
                  this.hotkeyItemUids[i] = target.uid;
                } else {
                  this.hotkeyItemUids[i] = null;
                  this.activeHotkeys[i] = false;
                }
              }
            }
          }
          this.syncEquippedToolVisual();
        }
      } else {
        this.inventory[toIdx] = {
          ...target,
          quantity: target.quantity + source.quantity,
        };
        this.inventory[fromIdx] = null;
      }
    } else {
      this.inventory[toIdx] = source;
      this.inventory[fromIdx] = target;
    }
    this.pushHudState();
  }

  public sortInventory(): void {
    const categoryRank: Record<string, number> = {
      tool: 0,
      material: 1,
      trophy: 2,
    };
    const rarityRank: Record<string, number> = {
      rare: 0,
      uncommon: 1,
      common: 2,
    };
    const items = this.inventory.filter(
      (slot): slot is InventorySlotItem => slot !== null,
    );
    items.sort((a, b) => {
      const cDiff =
        (categoryRank[a.category] ?? 3) - (categoryRank[b.category] ?? 3);
      if (cDiff !== 0) return cDiff;
      const rDiff = (rarityRank[a.rarity] ?? 3) - (rarityRank[b.rarity] ?? 3);
      if (rDiff !== 0) return rDiff;
      return a.name.localeCompare(b.name);
    });
    const minCapacity = Math.max(25, Math.ceil((items.length + 1) / 5) * 5);
    this.inventory = Array.from(
      { length: minCapacity },
      (_, idx) => items[idx] ?? null,
    );
    this.pushHudState();
  }

  public dropInventoryItem(slotIdx: number, dropAll = false): void {
    if (slotIdx < 0 || slotIdx >= this.inventory.length) return;
    const slot = this.inventory[slotIdx];
    if (!slot) return;

    const dropQty = dropAll ? slot.quantity : 1;
    const itemDef =
      getItemDefById(slot.itemId) ??
      (slot.species && slot.species in MONSTER_ITEMS
        ? MONSTER_ITEMS[slot.species as EnemyType]
        : undefined);
    if (!itemDef) return;

    const remaining = slot.quantity - dropQty;
    this.inventory[slotIdx] =
      remaining > 0 ? { ...slot, quantity: remaining } : null;

    if (remaining <= 0) {
      for (let i = 0; i < this.hotkeyItemUids.length; i++) {
        if (this.hotkeyItemUids[i] === slot.uid) {
          this.hotkeyItemUids[i] = null;
          this.activeHotkeys[i] = false;
        }
      }
      this.syncEquippedToolVisual();
    }

    const forward = new THREE.Vector3(
      Math.sin(this.playerYaw),
      0,
      Math.cos(this.playerYaw),
    );
    const dropPos = this.playerPos.clone().addScaledVector(forward, 1.35);
    this.dropManager.spawnItemDrop(dropPos, itemDef, dropQty, 1.6, forward);
    this.sound.unlock();
    this.sound.playItemDrop();
    this.pushHudState();
  }

  private getItemCount(itemId: string): number {
    let total = 0;
    for (const slot of this.inventory) {
      if (slot && slot.itemId === itemId) total += slot.quantity;
    }
    return total;
  }

  private consumeItemCount(itemId: string, needed: number): void {
    let rem = needed;
    for (let i = 0; i < this.inventory.length && rem > 0; i++) {
      const slot = this.inventory[i];
      if (!slot || slot.itemId !== itemId) continue;
      if (slot.quantity <= rem) {
        rem -= slot.quantity;
        this.inventory[i] = null;
      } else {
        this.inventory[i] = { ...slot, quantity: slot.quantity - rem };
        rem = 0;
      }
    }
  }

  public craftTool(recipeId: string): boolean {
    const recipe = CRAFT_RECIPES.find((r) => r.recipeId === recipeId);
    if (!recipe) return false;
    if (this.coins < recipe.coinCost) return false;

    for (const ing of recipe.ingredients) {
      if (this.getItemCount(ing.itemId) < ing.count) return false;
    }

    const toolDef = getItemDefById(recipe.outputItemId);
    if (!toolDef) return false;

    this.coins -= recipe.coinCost;
    for (const ing of recipe.ingredients) {
      this.consumeItemCount(ing.itemId, ing.count);
    }

    const added = this.addInventoryItem(toolDef, 1);
    if (added) {
      this.advanceQuest('quest_craft_tool', 1);
      this.sound.unlock();
      this.sound.playCollect(3);
      this.pushHudState();
    }
    return added;
  }

  public assignItemToHotkey(slotIdx: number, hotkeyIdx: number): void {
    if (hotkeyIdx < 0 || hotkeyIdx >= 4) return;
    if (slotIdx < 0 || slotIdx >= this.inventory.length) return;
    const item = this.inventory[slotIdx];
    if (!item || item.category !== 'tool') return;

    for (let i = 0; i < this.hotkeyItemUids.length; i++) {
      if (this.hotkeyItemUids[i] === item.uid) {
        this.hotkeyItemUids[i] = null;
        this.activeHotkeys[i] = false;
      }
    }
    this.hotkeyItemUids[hotkeyIdx] = item.uid;
    this.sound.unlock();
    this.sound.playCollect(1);
    this.syncEquippedToolVisual();
    this.pushHudState();
  }

  public equipToolToVacantHotkey(slotIdx: number): boolean {
    if (slotIdx < 0 || slotIdx >= this.inventory.length) return false;
    const item = this.inventory[slotIdx];
    if (!item || item.category !== 'tool') return false;

    for (let i = 0; i < 4; i++) {
      if (this.hotkeyItemUids[i] === item.uid) {
        return false;
      }
    }

    let vacantIdx = -1;
    for (let i = 0; i < 4; i++) {
      if (this.getHotkeyItem(i) === null) {
        vacantIdx = i;
        break;
      }
    }
    if (vacantIdx === -1) return false;

    this.assignItemToHotkey(slotIdx, vacantIdx);
    return true;
  }

  public clearHotkey(hotkeyIdx: number): void {
    if (hotkeyIdx < 0 || hotkeyIdx >= 4) return;
    this.hotkeyItemUids[hotkeyIdx] = null;
    this.activeHotkeys[hotkeyIdx] = false;
    this.syncEquippedToolVisual();
    this.pushHudState();
  }

  public toggleHotkey(hotkeyIdx: number): void {
    if (hotkeyIdx < 0 || hotkeyIdx >= 4) return;
    const uid = this.hotkeyItemUids[hotkeyIdx];
    if (!uid) return;
    const item = this.inventory.find((s) => s !== null && s.uid === uid);
    if (!item || item.category !== 'tool') {
      this.hotkeyItemUids[hotkeyIdx] = null;
      this.activeHotkeys[hotkeyIdx] = false;
      this.syncEquippedToolVisual();
      this.pushHudState();
      return;
    }
    this.activeHotkeys[hotkeyIdx] = !this.activeHotkeys[hotkeyIdx];
    this.toolUseTimers[hotkeyIdx] = 0.08;
    this.syncEquippedToolVisual();
    this.sound.unlock();
    this.sound.playCollect(this.activeHotkeys[hotkeyIdx] ? 2 : 0);
    this.pushHudState();
  }

  private getHotkeyItem(idx: number): InventorySlotItem | null {
    const uid = this.hotkeyItemUids[idx];
    if (!uid) {
      this.activeHotkeys[idx] = false;
      return null;
    }
    const found = this.inventory.find((s) => s !== null && s.uid === uid) ?? null;
    if (!found) {
      this.hotkeyItemUids[idx] = null;
      this.activeHotkeys[idx] = false;
    }
    return found;
  }

  private syncEquippedToolVisual(): void {
    const activeTools: Array<{
      kind: ToolKind;
      tier: ToolTier;
      swingPhase: number;
    }> = [];
    for (let i = 0; i < 4; i++) {
      if (!this.activeHotkeys[i]) continue;
      const item = this.getHotkeyItem(i);
      if (item && item.toolKind) {
        const stackCount = Math.max(1, Math.min(MAX_TOOL_STACK, item.quantity));
        for (let copy = 0; copy < stackCount; copy++) {
          activeTools.push({
            kind: item.toolKind,
            tier: item.toolTier ?? 'stone',
            swingPhase: (this.toolSwingPhases[i] + copy / stackCount) % 1,
          });
        }
      }
    }
    this.character.setActiveHoverTools(activeTools);
  }

  public selectBuildPiece(kind: BuildPieceKind | null): void {
    this.selectedBuildKind = kind;
    this.buildRotationStep = 0;
    if (kind !== 'wooden_base') {
      this.buildBaseHeightOffset = 0;
    }
    if (kind) {
      this.unlockedMouseLook = false;
      const activeEl = document.activeElement;
      if (activeEl instanceof HTMLElement && activeEl !== this.renderer.domElement) {
        activeEl.blur();
      }
      this.sound.unlock();
      this.renderer.domElement.focus();
      if (!this.pointerLocked) {
        this.safeRequestPointerLock();
      }
    } else {
      this.buildCanPlace = false;
      this.buildStatusText = '';
    }
    this.pushHudState();
  }

  public returnToGameOnly(): void {
    if (this.isPaused || this.hasOpenModal || this.hp <= 0 || this.unlockCelebration !== null) {
      return;
    }
    const activeEl = document.activeElement;
    if (activeEl instanceof HTMLElement && activeEl !== this.renderer.domElement) {
      activeEl.blur();
    }
    this.sound.unlock();
    this.renderer.domElement.focus();
    this.unlockedMouseLook = true;
    this.lastPointerX = -1;
    this.lastPointerY = -1;
    if (!this.pointerLocked) {
      this.safeRequestPointerLock();
    }
  }

  public cancelBuildMode(returnToGameOnly = false): boolean {
    if (!this.selectedBuildKind) return false;
    this.selectBuildPiece(null);
    if (returnToGameOnly) {
      this.returnToGameOnly();
    }
    return true;
  }

  public recentlyCanceledBuildViaPointerLock(): boolean {
    return performance.now() - this.lastBuildCancelAt < 250;
  }

  public rotateBuildPiece(): void {
    if (!this.selectedBuildKind) return;
    this.buildRotationStep = (this.buildRotationStep + 1) % 4;
    this.sound.unlock();
    this.sound.playCollect(0);
    this.pushHudState();
  }

  public adjustBaseHeight(delta: number): void {
    if (this.selectedBuildKind !== 'wooden_base') return;
    this.buildBaseHeightOffset = THREE.MathUtils.clamp(
      Math.round((this.buildBaseHeightOffset + delta) * 100) / 100,
      -0.8,
      2.6,
    );
    this.sound.unlock();
    this.sound.playCollect(0);
    this.pushHudState();
  }

  public toggleUtilitySnap(): void {
    this.utilitySnapEnabled = !this.utilitySnapEnabled;
    this.sound.unlock();
    this.sound.playCollect(this.utilitySnapEnabled ? 1 : 0);
    this.pushHudState();
  }

  private canAffordBuild(kind: BuildPieceKind): boolean {
    if (this.gameMode === 'creative') return true;
    const recipe = getBuildRecipe(kind);
    return recipe.costs.every((c) => this.getItemCount(c.itemId) >= c.count);
  }

  private tryPlaceSelectedBuild(): boolean {
    if (!this.selectedBuildKind || this.hp <= 0) return false;
    if (!this.canAffordBuild(this.selectedBuildKind)) return false;

    const placed = this.buildingManager.placeCurrentGhost(this.selectedBuildKind);
    if (!placed) return false;

    if (this.gameMode !== 'creative') {
      const recipe = getBuildRecipe(this.selectedBuildKind);
      for (const c of recipe.costs) {
        this.consumeItemCount(c.itemId, c.count);
      }
    }

    if (this.selectedBuildKind === 'wooden_base') {
      this.buildBaseHeightOffset = 0;
    }

    this.sound.unlock();
    this.sound.playCollect(2);
    this.spawnDustBurst(placed.position, 8);
    this.advanceQuest('quest_build_shelter', 1);
    this.pushHudState();
    return true;
  }

  private tryRemoveTargetedBuild(clientX?: number, clientY?: number): boolean {
    if (this.hp <= 0) return false;

    let removed = null;
    if (!this.pointerLocked && clientX !== undefined && clientY !== undefined) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
        removed = this.buildingManager.removeTargetedStructure(this.camera, ndcX, ndcY);
      }
    }
    if (!removed) {
      removed = this.buildingManager.removeTargetedStructure(this.camera, 0, 0);
    }
    if (!removed) return false;

    if (this.activeStorageId === removed.id) {
      this.activeStorageId = null;
    }

    const destroyedChestDrops = this.buildingManager.drainDestroyedStorageDrops();
    if (destroyedChestDrops.length > 0) {
      for (const batch of destroyedChestDrops) {
        for (const item of batch.items) {
          const def = getItemDefById(item.itemId);
          if (def) {
            this.dropManager.spawnItemDrop(batch.pos, def, item.quantity, 0.35);
          }
        }
      }
    }

    if (this.gameMode !== 'creative') {
      const recipe = getBuildRecipe(removed.kind);
      for (const c of recipe.costs) {
        const def = getItemDefById(c.itemId);
        if (def) this.addInventoryItem(def, c.count, false);
      }
      const tierIdx = STRUCTURE_TIER_ORDER.indexOf(removed.tier);
      for (let i = 1; i <= tierIdx; i++) {
        const tierDef = STRUCTURE_TIER_DEFS[STRUCTURE_TIER_ORDER[i]];
        for (const c of tierDef.upgradeCosts) {
          const def = getItemDefById(c.itemId);
          if (def) this.addInventoryItem(def, c.count, false);
        }
      }
    }

    this.sound.unlock();
    this.sound.playCollect(0);
    this.spawnDustBurst(removed.position, 8);
    this.pushHudState();
    return true;
  }

  private loadUnlockedCharacters(): void {
    try {
      const raw = localStorage.getItem('wayfinder_unlocked_chars_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Record<CharacterId, boolean>>;
        this.unlockedCharacters = {
          wayfinder: true,
          warden: Boolean(parsed.warden),
          astral: Boolean(parsed.astral),
          bastion: Boolean(parsed.bastion),
        };
      }
    } catch {
      this.unlockedCharacters = {
        wayfinder: true,
        warden: false,
        astral: false,
        bastion: false,
      };
    }
  }

  private saveUnlockedCharacters(): void {
    try {
      localStorage.setItem(
        'wayfinder_unlocked_chars_v1',
        JSON.stringify(this.unlockedCharacters),
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  public switchCharacter(charId: CharacterId): boolean {
    if (!this.unlockedCharacters[charId]) return false;
    this.activeCharacterId = charId;
    this.character.setCharacterAppearance(getCharacterDef(charId));
    this.sound.unlock();
    this.sound.playCollect(2);
    this.spawnDustBurst(this.playerPos, 10);
    this.pushHudState();
    return true;
  }

  public dismissCharacterUnlockNotice(): void {
    this.characterUnlockNotice = null;
    this.pushHudState();
  }

  public dismissUnlockCelebration(): void {
    this.unlockCelebration = null;
    this.pushHudState();
  }

  public dismissWorldBanner(): void {
    this.worldBanner = null;
    this.worldBannerTimer = 0;
    this.pushHudState();
  }

  private triggerWorldBanner(
    title: string,
    subtitle: string,
    tone: WorldBannerNotice['tone'],
  ): void {
    this.worldBanner = {
      id: this.worldBannerCounter++,
      title,
      subtitle,
      tone,
    };
    this.worldBannerTimer = 4.2;
  }

  private triggerUnlockCelebration(
    kind: 'skill' | 'character',
    title: string,
    subtitle: string,
    description: string,
    accentHex: string,
  ): void {
    this.keys = {};
    this.isDragging = false;
    this.jumpHeld = false;
    this.pointerLocked = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.unlockCelebration = {
      id: this.unlockCelebrationCounter++,
      kind,
      title,
      subtitle,
      description,
      accentHex,
    };
  }

  private advanceQuest(questId: string, delta: number, absolute = false): void {
    const def = QUEST_DEFS.find((q) => q.id === questId);
    if (!def) return;
    const prev = this.questProgress[questId] ?? 0;
    const next = absolute ? Math.max(prev, delta) : prev + delta;
    this.questProgress[questId] = Math.min(def.targetCount, next);
  }

  public claimQuestReward(questId: string): boolean {
    const def = QUEST_DEFS.find((q) => q.id === questId);
    if (!def) return false;
    const progress = this.questProgress[questId] ?? 0;
    if (progress < def.targetCount || this.questClaimed[questId]) return false;
    this.questClaimed[questId] = true;
    this.coins += def.rewardCoins;
    this.grantExp(def.rewardExp);
    this.sound.unlock();
    this.sound.playLevelUp();
    this.pushHudState();
    return true;
  }

  private loadHotkeyBindings(): void {
    try {
      const raw = localStorage.getItem(HOTKEYS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<HotkeyBindings>;
        this.hotkeyBindings = { ...DEFAULT_HOTKEY_BINDINGS, ...parsed };
      }
    } catch {
      this.hotkeyBindings = { ...DEFAULT_HOTKEY_BINDINGS };
    }
  }

  public updateHotkeyBinding(action: HotkeyAction, code: string): void {
    this.hotkeyBindings = { ...this.hotkeyBindings, [action]: code };
    try {
      localStorage.setItem(HOTKEYS_STORAGE_KEY, JSON.stringify(this.hotkeyBindings));
    } catch {
      // Ignore storage errors
    }
    this.pushHudState();
  }

  public resetHotkeyBindings(): void {
    this.hotkeyBindings = { ...DEFAULT_HOTKEY_BINDINGS };
    try {
      localStorage.setItem(HOTKEYS_STORAGE_KEY, JSON.stringify(this.hotkeyBindings));
    } catch {
      // Ignore storage errors
    }
    this.pushHudState();
  }

  public saveGameToStorage(): void {
    try {
      const removedHarvestIds = this.world.harvestNodes
        .filter((n) => n.removed)
        .map((n) => n.id);
      const payload = {
        version: 1,
        playerPos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
        hp: this.hp,
        maxHp: this.maxHp,
        exp: this.exp,
        expToNext: this.expToNext,
        level: this.level,
        skillPoints: this.skillPoints,
        stats: this.stats,
        coins: this.coins,
        worldTimeSeconds: this.worldTimeSeconds,
        elapsed: this.elapsed,
        unlockedSkills: this.unlockedSkills,
        fireballUpgrades: this.fireballUpgrades,
        ivoryArrowUpgrades: this.ivoryArrowUpgrades,
        woodenShurikenUpgrades: this.woodenShurikenUpgrades,
        meteorUpgrades: this.meteorUpgrades,
        tomeLevels: this.tomeLevels,
        activeCharacterId: this.activeCharacterId,
        unlockedCharacters: this.unlockedCharacters,
        bossesDefeated: this.bossesDefeated,
        bossLastSummonDay: this.bossLastSummonDay,
        enemiesDefeated: this.enemiesDefeated,
        inventory: this.inventory,
        hotkeyItemUids: this.hotkeyItemUids,
        structures: this.buildingManager.exportSerializedStructures(),
        removedHarvestIds,
        questProgress: this.questProgress,
        questClaimed: this.questClaimed,
        desertCheckpointIndex: this.desertCheckpointIndex,
        bossFloorCheckpoint: this.bossFloorCheckpoint,
        towerShortcuts: this.towerShortcuts,
        gameMode: this.gameMode,
        difficulty: this.difficulty,
        ownedPets: this.ownedPets,
        activePetId: this.activePetId,
        worldNumber: this.buildingManager.getWorldNumber(),
        openedChestIds: this.chestManager.exportOpenedIds(),
        autoLearnSkills: this.autoLearnSkills,
        skillUpgradePattern: this.skillUpgradePattern,
        autoLearnCursor: this.autoLearnCursor,
      };
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }

  private loadGameFromStorage(): void {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return;
      const p = JSON.parse(raw) as {
        playerPos?: { x: number; y: number; z: number };
        hp?: number;
        maxHp?: number;
        exp?: number;
        expToNext?: number;
        level?: number;
        skillPoints?: number;
        stats?: CharacterStats;
        coins?: number;
        worldTimeSeconds?: number;
        elapsed?: number;
        unlockedSkills?: UnlockedSkills;
        fireballUpgrades?: Partial<FireballUpgrades> & { attackSpeed?: number };
        ivoryArrowUpgrades?: Partial<IvoryArrowUpgrades>;
        woodenShurikenUpgrades?: Partial<WoodenShurikenUpgrades> & {
          attackSpeed?: number;
        };
        meteorUpgrades?: Partial<MeteorUpgrades>;
        tomeLevels?: TomeLevels;
        activeCharacterId?: CharacterId;
        unlockedCharacters?: Record<CharacterId, boolean>;
        bossesDefeated?: Record<BossType, number>;
        bossLastSummonDay?: Record<BossType, number>;
        enemiesDefeated?: number;
        inventory?: Array<InventorySlotItem | null>;
        hotkeyItemUids?: Array<string | null>;
        structures?: SerializedStructure[];
        removedHarvestIds?: number[];
        questProgress?: Record<string, number>;
        questClaimed?: Record<string, boolean>;
        desertCheckpointIndex?: number;
        bossFloorCheckpoint?: BossFloorCheckpoint | null;
        towerShortcuts?: Partial<Record<BossType, number>>;
        gameMode?: GameMode;
        difficulty?: DifficultyLevel;
        ownedPets?: Partial<Record<PetId, boolean>>;
        activePetId?: PetId | null;
        worldNumber?: number;
        openedChestIds?: number[];
        autoLearnSkills?: boolean;
        skillUpgradePattern?: SkillUpgradePatternStep[];
        autoLearnCursor?: number;
      };
      if (typeof p.worldNumber === 'number') {
        this.buildingManager.setWorldNumber(p.worldNumber);
        this.chestManager.setWorldNumber(p.worldNumber);
      }
      if (Array.isArray(p.openedChestIds)) {
        this.chestManager.restoreOpenedIds(p.openedChestIds);
      }
      if (p.playerPos) {
        this.playerPos.set(p.playerPos.x, p.playerPos.y, p.playerPos.z);
      }
      if (typeof p.maxHp === 'number') this.maxHp = p.maxHp;
      if (typeof p.hp === 'number') this.hp = Math.max(20, Math.min(this.maxHp, p.hp));
      if (typeof p.exp === 'number') this.exp = p.exp;
      if (typeof p.expToNext === 'number') this.expToNext = p.expToNext;
      if (typeof p.level === 'number') this.level = p.level;
      if (typeof p.skillPoints === 'number') this.skillPoints = p.skillPoints;
      if (p.stats) this.stats = { ...p.stats };
      if (typeof p.coins === 'number') this.coins = p.coins;
      if (typeof p.worldTimeSeconds === 'number') this.worldTimeSeconds = p.worldTimeSeconds;
      if (typeof p.elapsed === 'number') this.elapsed = p.elapsed;
      if (p.unlockedSkills) this.unlockedSkills = { ...p.unlockedSkills };
      let excessQuantityPoints = 0;
      const sanitizeSkillQty = (raw: unknown): number => {
        const parsed =
          typeof raw === 'number' && Number.isFinite(raw) ? Math.floor(raw) : 1;
        if (parsed > MAX_SKILL_QUANTITY_LEVEL) {
          excessQuantityPoints += parsed - MAX_SKILL_QUANTITY_LEVEL;
        }
        return Math.min(MAX_SKILL_QUANTITY_LEVEL, Math.max(1, parsed));
      };
      if (p.fireballUpgrades) {
        this.fireballUpgrades = {
          quantity: sanitizeSkillQty(p.fireballUpgrades.quantity),
          damage: Math.max(1, Math.floor(p.fireballUpgrades.damage ?? 1)),
          size: Math.max(1, Math.floor(p.fireballUpgrades.size ?? 1)),
        };
      }
      if (p.ivoryArrowUpgrades) {
        this.ivoryArrowUpgrades = {
          ...this.ivoryArrowUpgrades,
          ...p.ivoryArrowUpgrades,
          quantity: sanitizeSkillQty(p.ivoryArrowUpgrades.quantity),
        };
      }
      if (p.woodenShurikenUpgrades) {
        this.woodenShurikenUpgrades = {
          quantity: sanitizeSkillQty(p.woodenShurikenUpgrades.quantity),
          bounce: Math.max(1, Math.floor(p.woodenShurikenUpgrades.bounce ?? 1)),
          damage: Math.max(1, Math.floor(p.woodenShurikenUpgrades.damage ?? 1)),
        };
      }
      if (p.meteorUpgrades) {
        this.meteorUpgrades = {
          ...this.meteorUpgrades,
          ...p.meteorUpgrades,
          quantity: sanitizeSkillQty(p.meteorUpgrades.quantity),
        };
      }
      if (excessQuantityPoints > 0) {
        this.skillPoints += excessQuantityPoints;
      }
      if (typeof p.autoLearnSkills === 'boolean') {
        this.autoLearnSkills = p.autoLearnSkills;
      }
      if (Array.isArray(p.skillUpgradePattern)) {
        this.skillUpgradePattern = p.skillUpgradePattern.filter(
          (step): step is SkillUpgradePatternStep =>
            Boolean(step) &&
            typeof step === 'object' &&
            ((step.skill === 'fireball' &&
              (step.key === 'quantity' || step.key === 'damage' || step.key === 'size')) ||
              (step.skill === 'ivory_arrow' &&
                (step.key === 'quantity' ||
                  step.key === 'critChance' ||
                  step.key === 'size' ||
                  step.key === 'critDamage')) ||
              (step.skill === 'wooden_shuriken' &&
                (step.key === 'quantity' || step.key === 'bounce' || step.key === 'damage')) ||
              (step.skill === 'meteor' &&
                (step.key === 'quantity' ||
                  step.key === 'size' ||
                  step.key === 'damage' ||
                  step.key === 'critChance'))),
        );
      }
      if (typeof p.autoLearnCursor === 'number' && Number.isFinite(p.autoLearnCursor)) {
        this.autoLearnCursor = Math.max(0, Math.floor(p.autoLearnCursor));
      }
      if (p.tomeLevels) this.tomeLevels = { ...p.tomeLevels };
      if (p.unlockedCharacters) {
        this.unlockedCharacters = { ...this.unlockedCharacters, ...p.unlockedCharacters, wayfinder: true };
      }
      if (p.activeCharacterId && this.unlockedCharacters[p.activeCharacterId]) {
        this.activeCharacterId = p.activeCharacterId;
        this.character.setCharacterAppearance(getCharacterDef(this.activeCharacterId));
      }
      if (p.bossesDefeated) this.bossesDefeated = { ...p.bossesDefeated };
      if (p.bossLastSummonDay) this.bossLastSummonDay = { ...p.bossLastSummonDay };
      if (typeof p.enemiesDefeated === 'number') this.enemiesDefeated = p.enemiesDefeated;
      if (Array.isArray(p.inventory)) {
        const normalized: Array<InventorySlotItem | null> = [];
        const overflowTools: InventorySlotItem[] = [];
        let legacyBranchCount = 0;
        for (const slot of p.inventory) {
          if (!slot) {
            normalized.push(null);
            continue;
          }
          if (slot.itemId === 'branch') {
            legacyBranchCount += Math.max(0, slot.quantity);
            normalized.push(null);
            continue;
          }
          if (slot.category === 'tool' && slot.quantity > MAX_TOOL_STACK) {
            normalized.push({ ...slot, quantity: MAX_TOOL_STACK });
            let extra = slot.quantity - MAX_TOOL_STACK;
            while (extra > 0) {
              const take = Math.min(MAX_TOOL_STACK, extra);
              overflowTools.push({
                ...slot,
                uid: `${slot.itemId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                quantity: take,
              });
              extra -= take;
            }
          } else {
            normalized.push(slot);
          }
        }
        if (legacyBranchCount > 0) {
          const logIdx = normalized.findIndex((s) => s !== null && s.itemId === 'wood_log');
          if (logIdx !== -1 && normalized[logIdx]) {
            normalized[logIdx] = {
              ...normalized[logIdx]!,
              quantity: normalized[logIdx]!.quantity + legacyBranchCount,
            };
          } else {
            const logDef = RESOURCE_ITEMS.wood_log;
            const logSlot: InventorySlotItem = {
              uid: `wood_log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              itemId: logDef.itemId,
              name: logDef.name,
              category: logDef.category,
              rarity: logDef.rarity,
              description: logDef.description,
              colorHex: logDef.colorHex,
              accentHex: logDef.accentHex,
              quantity: legacyBranchCount,
            };
            const emptyIdx = normalized.findIndex((s) => s === null);
            if (emptyIdx !== -1) {
              normalized[emptyIdx] = logSlot;
            } else {
              normalized.push(logSlot);
            }
          }
        }
        for (const extraTool of overflowTools) {
          const emptyIdx = normalized.findIndex((s) => s === null);
          if (emptyIdx !== -1) {
            normalized[emptyIdx] = extraTool;
          } else {
            normalized.push(extraTool);
          }
        }
        while (normalized.length < 25 || normalized.length % 5 !== 0) {
          normalized.push(null);
        }
        this.inventory = normalized;
      }
      if (Array.isArray(p.hotkeyItemUids)) this.hotkeyItemUids = p.hotkeyItemUids;
      if (Array.isArray(p.structures)) {
        this.buildingManager.restoreSerializedStructures(p.structures);
      }
      if (Array.isArray(p.removedHarvestIds)) {
        for (const id of p.removedHarvestIds) {
          const node = this.world.harvestNodes.find((n) => n.id === id);
          if (node) this.world.removeHarvestNode(node);
        }
      }
      if (p.questProgress) this.questProgress = { ...p.questProgress };
      if (p.questClaimed) this.questClaimed = { ...p.questClaimed };
      if (typeof p.desertCheckpointIndex === 'number') {
        this.desertCheckpointIndex = p.desertCheckpointIndex;
        this.world.setActiveDesertCheckpoint(this.desertCheckpointIndex);
      }
      if (
        p.bossFloorCheckpoint &&
        typeof p.bossFloorCheckpoint.x === 'number' &&
        typeof p.bossFloorCheckpoint.y === 'number' &&
        typeof p.bossFloorCheckpoint.z === 'number' &&
        p.bossFloorCheckpoint.bossType &&
        p.bossFloorCheckpoint.towerName
      ) {
        this.bossFloorCheckpoint = {
          ...p.bossFloorCheckpoint,
          floor:
            typeof p.bossFloorCheckpoint.floor === 'number'
              ? p.bossFloorCheckpoint.floor
              : TOWER_FLOORS,
        };
      }
      if (p.towerShortcuts) {
        this.towerShortcuts = {
          deer: Number(p.towerShortcuts.deer) || 0,
          tree: Number(p.towerShortcuts.tree) || 0,
          golem: Number(p.towerShortcuts.golem) || 0,
        };
      }
      if (p.gameMode) this.gameMode = p.gameMode;
      if (p.difficulty) this.difficulty = p.difficulty;
      if (p.ownedPets) {
        this.ownedPets = { ...this.ownedPets, ...p.ownedPets };
      }
      if (p.activePetId && this.ownedPets[p.activePetId]) {
        this.activePetId = p.activePetId;
      }
    } catch {
      // Ignore corrupt save
    }
  }

  public interactNearbyBed(): boolean {
    const bed = this.buildingManager.getNearbyBed(this.playerPos);
    if (!bed || this.hp <= 0) return false;
    const info = this.getDayTimeInfo();
    this.hp = this.maxHp;

    if (info.isNight || info.hour24 >= 18) {
      // Skip night to next day dawn (06:45 AM)
      const currentDayIdx = Math.floor(this.worldTimeSeconds / this.dayLengthSeconds);
      const targetDayIdx = info.hour24 >= 18 ? currentDayIdx + 1 : currentDayIdx;
      this.worldTimeSeconds =
        targetDayIdx * this.dayLengthSeconds + (6.75 / 24) * this.dayLengthSeconds;
      this.updateSkyAndLighting();
      this.prevIsNight = false;
      this.triggerWorldBanner(
        `Day ${targetDayIdx + 1} Dawn · Progress Saved`,
        'You slept soundly until morning and restored full HP.',
        'save',
      );
    } else {
      this.triggerWorldBanner(
        'Progress Saved!',
        'Game progress, structures, and inventory saved locally.',
        'save',
      );
    }

    this.saveGameToStorage();
    this.sound.unlock();
    this.sound.playLevelUp();
    this.spawnDustBurst(this.playerPos, 10);
    this.pushHudState();
    return true;
  }

  public interactNearbyLampPost(): boolean {
    const lamp = this.buildingManager.getNearbyLampPost(this.playerPos);
    if (!lamp || this.hp <= 0) return false;
    const info = this.getDayTimeInfo();
    const currentDayIdx = Math.floor(this.worldTimeSeconds / this.dayLengthSeconds);
    if (!info.isNight) {
      // Skip day directly to nightfall (8:15 PM)
      this.worldTimeSeconds =
        currentDayIdx * this.dayLengthSeconds + (20.25 / 24) * this.dayLengthSeconds;
      this.updateSkyAndLighting();
      this.prevIsNight = true;
      this.nightWaveTimer = 45;
      this.triggerWorldBanner(
        'Night Has Fallen',
        'Lantern lit! Night monsters are faster, stronger, and hunting structures!',
        'night',
      );
    } else {
      this.triggerWorldBanner(
        'Lantern Glowing',
        'Rest in a Bed to skip night and save progress.',
        'night',
      );
    }
    this.sound.unlock();
    this.sound.playCollect(2);
    this.pushHudState();
    return true;
  }

  private applyPassiveLevelStatGrowth(levelsGained: number): void {
    if (levelsGained <= 0) return;
    const growth = getCharacterDef(this.activeCharacterId).growthPerLevel;
    const prevMax = this.maxHp;
    this.stats.vitality += growth.vitality * levelsGained;
    this.stats.strength += growth.strength * levelsGained;
    this.stats.agility += growth.agility * levelsGained;
    this.stats.spirit += growth.spirit * levelsGained;
    this.maxHp = 100 + (this.stats.vitality - 1) * 25;
    this.hp = Math.min(this.maxHp, this.hp + Math.max(0, this.maxHp - prevMax));
    this.hp = this.maxHp;
  }

  private getNearbyMerchant(): NpcMerchantInfo | null {
    const dist = Math.hypot(
      this.playerPos.x - MERCHANT_INFO.x,
      this.playerPos.z - MERCHANT_INFO.z,
    );
    return dist <= 4.5 ? MERCHANT_INFO : null;
  }

  private getNearbyQuestNpc(): QuestNpcInfo | null {
    const dist = Math.hypot(
      this.playerPos.x - QUEST_NPC_INFO.x,
      this.playerPos.z - QUEST_NPC_INFO.z,
    );
    return dist <= 4.5 ? QUEST_NPC_INFO : null;
  }

  public buyTomeUpgrade(key: TomeKey): boolean {
    if (key === 'lifesteal' && this.tomeLevels.lifesteal >= MAX_LIFESTEAL_RANK) {
      return false;
    }
    const def = getTomeDef(key);
    const cost = getTomeUpgradeCost(def, this.tomeLevels[key]);
    if (this.coins < cost) return false;
    this.coins -= cost;
    this.tomeLevels[key] += 1;
    this.advanceQuest('quest_trade_merchant', 1);
    this.sound.unlock();
    this.sound.playLevelUp();
    this.pushHudState();
    return true;
  }

  public buyShopSupply(supplyId: string, quantity = 1): boolean {
    const sup = SHOP_SUPPLIES.find((s) => s.id === supplyId);
    const qty = Math.max(1, Math.floor(quantity));
    if (!sup || this.coins < sup.cost * qty) return false;

    if (sup.kind === 'heal') {
      if (this.hp <= 0 || this.hp >= this.maxHp) return false;
      this.coins -= sup.cost;
      this.hp = Math.min(this.maxHp, this.hp + 60);
      this.advanceQuest('quest_trade_merchant', 1);
      this.sound.unlock();
      this.sound.playPowerUp();
      this.pushHudState();
      return true;
    }

    if (sup.kind === 'item' && sup.itemId) {
      const def = getItemDefById(sup.itemId);
      if (!def) return false;
      this.coins -= sup.cost * qty;
      this.addInventoryItem(def, (sup.quantity ?? 1) * qty);
      this.advanceQuest('quest_trade_merchant', 1);
      this.sound.unlock();
      this.sound.playCoinPickup();
      this.pushHudState();
      return true;
    }
    return false;
  }

  public sellInventoryItem(slotIdx: number, quantityOrAll: number | boolean = false): boolean {
    if (slotIdx < 0 || slotIdx >= this.inventory.length) return false;
    const slot = this.inventory[slotIdx];
    if (!slot) return false;

    const qty =
      typeof quantityOrAll === 'boolean'
        ? quantityOrAll
          ? slot.quantity
          : 1
        : Math.max(1, Math.min(slot.quantity, Math.floor(quantityOrAll)));
    const payout = getItemSellPrice(slot) * qty;
    const remaining = slot.quantity - qty;

    this.inventory[slotIdx] =
      remaining > 0 ? { ...slot, quantity: remaining } : null;

    if (remaining <= 0) {
      for (let i = 0; i < this.hotkeyItemUids.length; i++) {
        if (this.hotkeyItemUids[i] === slot.uid) {
          this.hotkeyItemUids[i] = null;
          this.activeHotkeys[i] = false;
        }
      }
      this.syncEquippedToolVisual();
    }

    this.coins += payout;
    this.sound.unlock();
    this.sound.playCoinPickup();
    this.pushHudState();
    return true;
  }

  public sellAllTrophies(): number {
    let totalEarned = 0;
    for (let i = 0; i < this.inventory.length; i++) {
      const slot = this.inventory[i];
      if (!slot || slot.category !== 'trophy') continue;
      totalEarned += getItemSellPrice(slot) * slot.quantity;
      this.inventory[i] = null;
    }
    if (totalEarned > 0) {
      this.coins += totalEarned;
      this.sound.unlock();
      this.sound.playCoinPickup();
      this.pushHudState();
    }
    return totalEarned;
  }

  public openNearbyStorage(): boolean {
    const chest = this.buildingManager.getNearbyStorage(this.playerPos);
    if (!chest) return false;
    this.activeStorageId = chest.id;
    this.sound.unlock();
    this.sound.playCollect(1);
    this.pushHudState();
    return true;
  }

  public closeActiveStorage(): boolean {
    if (this.activeStorageId === null) return false;
    this.activeStorageId = null;
    this.pushHudState();
    return true;
  }

  public depositToActiveStorage(inventorySlotIdx: number, depositAll = false): boolean {
    if (this.activeStorageId === null) return false;
    if (inventorySlotIdx < 0 || inventorySlotIdx >= this.inventory.length) return false;
    const slot = this.inventory[inventorySlotIdx];
    if (!slot) return false;

    const amount = depositAll ? slot.quantity : 1;
    const deposited = this.buildingManager.depositItemToStorage(
      this.activeStorageId,
      slot,
      amount,
    );
    if (deposited <= 0) return false;

    const remaining = slot.quantity - deposited;
    this.inventory[inventorySlotIdx] =
      remaining > 0 ? { ...slot, quantity: remaining } : null;

    if (remaining <= 0) {
      for (let i = 0; i < this.hotkeyItemUids.length; i++) {
        if (this.hotkeyItemUids[i] === slot.uid) {
          this.hotkeyItemUids[i] = null;
          this.activeHotkeys[i] = false;
        }
      }
      this.syncEquippedToolVisual();
    }

    this.sound.unlock();
    this.sound.playItemPickup();
    this.pushHudState();
    return true;
  }

  public buyOrEquipPet(petId: PetId): boolean {
    if (!PET_DEFS.some((p) => p.id === petId)) return false;
    const def = getPetDef(petId);

    if (!this.ownedPets[petId]) {
      if (this.coins < def.cost) return false;
      this.coins -= def.cost;
      this.ownedPets[petId] = true;
      this.activePetId = petId;
      this.petManager.setActivePet(petId, this.playerPos);
      this.sound.unlock();
      this.sound.playLevelUp();
      this.triggerWorldBanner(
        `${def.name} Pet Adopted!`,
        'Your companion now follows you and auto-loots nearby drops.',
        'save',
      );
      this.pushHudState();
      return true;
    }

    if (this.activePetId === petId) {
      this.activePetId = null;
      this.petManager.setActivePet(null, this.playerPos);
    } else {
      this.activePetId = petId;
      this.petManager.setActivePet(petId, this.playerPos);
    }
    this.sound.unlock();
    this.sound.playCollect(1);
    this.pushHudState();
    return true;
  }

  public withdrawFromActiveStorage(storageSlotIdx: number, takeAll = false): boolean {
    if (this.activeStorageId === null) return false;
    const chest = this.buildingManager.getStorageById(this.activeStorageId);
    if (!chest) return false;
    const chestSlot = chest.items[storageSlotIdx];
    if (!chestSlot) return false;

    let amount = takeAll ? chestSlot.quantity : 1;
    if (chestSlot.itemId === 'jump_feather') {
      const currentInBag = this.getItemCount('jump_feather');
      const allowed = Math.max(0, 3 - currentInBag);
      if (allowed <= 0) {
        this.triggerWorldBanner(
          'Wind Feather Limit (3/3)',
          'Inventory already holds the maximum of 3 Wind Feathers.',
          'checkpoint',
        );
        this.pushHudState();
        return false;
      }
      amount = Math.min(amount, allowed);
    }

    const res = this.buildingManager.takeItemFromStorage(
      this.activeStorageId,
      storageSlotIdx,
      amount,
    );
    if (!res) return false;

    const def = getItemDefById(res.item.itemId) ?? {
      itemId: res.item.itemId,
      name: res.item.name,
      category: res.item.category,
      species: res.item.species,
      rarity: res.item.rarity,
      description: res.item.description,
      colorHex: res.item.colorHex,
      accentHex: res.item.accentHex,
      toolKind: res.item.toolKind,
      toolTier: res.item.toolTier,
    };
    this.addInventoryItem(def, res.taken, false);
    this.sound.unlock();
    this.sound.playItemPickup();
    this.pushHudState();
    return true;
  }

  public upgradeNearbyTotem(): boolean {
    if (this.hp <= 0 || this.level <= 1) return false;
    const nearby = this.buildingManager.getNearbyTotem(this.playerPos);
    if (!nearby) return false;

    // Deduct 1 character level & EXP (reclaim skill points / skill levels only — character stats NEVER decrease)
    this.level -= 1;
    this.expToNext = this.computeExpToNextForLevel(this.level);
    this.exp = Math.min(this.exp, Math.max(0, this.expToNext - 1));
    this.skillPoints -= 2;

    while (this.skillPoints < 0) {
      const skillIdx = (() => {
        for (let i = this.allocationHistory.length - 1; i >= 0; i--) {
          if (this.allocationHistory[i].kind !== 'stat') return i;
        }
        return -1;
      })();
      if (skillIdx === -1) break;
      const [last] = this.allocationHistory.splice(skillIdx, 1);
      if (last.kind === 'fireball') {
        this.fireballUpgrades[last.key] = Math.max(
          1,
          this.fireballUpgrades[last.key] - 1,
        );
      } else if (last.kind === 'ivory_arrow') {
        this.ivoryArrowUpgrades[last.key] = Math.max(
          1,
          this.ivoryArrowUpgrades[last.key] - 1,
        );
      } else if (last.kind === 'wooden_shuriken') {
        this.woodenShurikenUpgrades[last.key] = Math.max(
          1,
          this.woodenShurikenUpgrades[last.key] - 1,
        );
      } else if (last.kind === 'meteor') {
        this.meteorUpgrades[last.key] = Math.max(
          1,
          this.meteorUpgrades[last.key] - 1,
        );
      }
      this.skillPoints += 1;
    }
    this.skillPoints = Math.max(0, this.skillPoints);

    this.buildingManager.upgradeTotem(nearby.id);
    this.sound.unlock();
    this.sound.playLevelUp();
    this.spawnDustBurst(new THREE.Vector3(nearby.x, this.playerPos.y, nearby.z), 12);
    this.pushHudState();
    return true;
  }

  private getNearbyAltar(): BossAltarInfo | null {
    for (const altar of BOSS_ALTARS) {
      const dist = Math.hypot(this.playerPos.x - altar.x, this.playerPos.z - altar.z);
      const roofY = getTowerRooftopY(altar);
      if (dist <= 8.0 && Math.abs(this.playerPos.y - roofY) <= 4.0) return altar;
    }
    return null;
  }

  private getNearbyWindLift(): {
    altar: BossAltarInfo;
    spot: TowerWindLiftSpot;
    unlocked: boolean;
  } | null {
    const tower = this.getActiveTowerHud();
    if (!tower) return null;
    const altar = BOSS_ALTARS.find((a) => a.id === tower.bossType);
    if (!altar) return null;
    const spots = getTowerWindLiftSpots(altar);
    let best: { altar: BossAltarInfo; spot: TowerWindLiftSpot; unlocked: boolean } | null = null;
    let bestDist = 3.6;
    for (const spot of spots) {
      if (spot.sourceFloor !== tower.floor) continue;
      if (Math.abs(this.playerPos.y - spot.y) > 2.8) continue;
      const d = Math.hypot(this.playerPos.x - spot.x, this.playerPos.z - spot.z);
      if (d <= bestDist) {
        bestDist = d;
        best = {
          altar,
          spot,
          unlocked: this.towerShortcuts[altar.id] >= spot.targetFloor,
        };
      }
    }
    return best;
  }

  public useNearbyWindLift(): boolean {
    const match = this.getNearbyWindLift();
    if (!match || this.hp <= 0) return false;
    if (!match.unlocked) {
      this.triggerWorldBanner(
        `Wind-Lift Locked (Floor ${match.spot.targetFloor})`,
        `Reach Floor ${match.spot.targetFloor} of ${match.spot.towerName} once to awaken this Wind-Lift.`,
        'checkpoint',
      );
      return false;
    }
    const dest = getTowerRestLanding(match.altar, match.spot.targetFloor);
    this.playerPos.set(dest.x, dest.y + 0.35, dest.z);
    this.playerVel.set(0, 5.5, 0);
    this.isGrounded = false;
    this.invulnTimer = 1.25;
    this.lastCheckpointFloorKey = `${match.altar.id}:${match.spot.targetFloor}`;
    this.bossFloorCheckpoint = {
      bossType: match.altar.id,
      towerName: match.spot.towerName,
      floor: match.spot.targetFloor,
      x: dest.x,
      y: dest.y + 0.35,
      z: dest.z,
    };
    this.saveGameToStorage();
    this.sound.unlock();
    this.sound.playLevelUp();
    this.spawnDustBurst(this.playerPos, 18);
    this.triggerWorldBanner(
      `Wind-Lift Ascent · Floor ${match.spot.targetFloor}`,
      `Soared to ${match.spot.towerName} Floor ${match.spot.targetFloor} Rest Landing.`,
      'checkpoint',
    );
    this.pushHudState();
    return true;
  }

  private getActiveTowerHud(): ActiveTowerHud | null {
    const altar = getTowerAtPoint(this.playerPos.x, this.playerPos.z, 3.0);
    if (!altar) return null;
    const baseY = getTowerBaseY(altar);
    const roofY = getTowerRooftopY(altar);
    if (this.playerPos.y < baseY - 1.5 || this.playerPos.y > roofY + 8.0) return null;
    const heightAboveBase = Math.max(0, this.playerPos.y - baseY);
    const floor = Math.min(TOWER_FLOORS, Math.floor(heightAboveBase / TOWER_FLOOR_HEIGHT) + 1);
    const theme = getTowerFloorTheme(altar.id, floor);
    const rest = getTowerRestLanding(altar, floor);
    const isInRestLanding =
      Math.hypot(this.playerPos.x - rest.x, this.playerPos.z - rest.z) <=
        TOWER_REST_LANDING_RADIUS &&
      Math.abs(this.playerPos.y - rest.y) <= 2.6;
    const difficultyInfo = getTowerDifficultyInfo(altar.id);
    return {
      bossType: altar.id,
      towerName: `${altar.bossName} Tower`,
      floor,
      totalFloors: TOWER_FLOORS,
      challengeName: `${theme.name} · ${theme.subtitle}`,
      accentHex: altar.accentHex,
      difficultyTier: difficultyInfo.tier,
      difficultyLabel: difficultyInfo.label,
      isInRestLanding,
      unlockedShortcutFloor: this.towerShortcuts[altar.id] ?? 0,
    };
  }

  private estimatePlayerCombatDps(): number {
    const tomes = computeTomeBonuses(this.tomeLevels);
    let dps = 0;

    if (this.unlockedSkills.fireball) {
      const fb = computeFireballStats(this.fireballUpgrades, tomes);
      dps += fb.damage * fb.quantity * fb.fireRate;
    }
    if (this.unlockedSkills.ivory_arrow) {
      const ia = computeIvoryArrowStats(this.ivoryArrowUpgrades, tomes);
      const c = Math.min(1, ia.critChance);
      const expectedMult = (1 - c) + c * ia.effectiveCritMultiplier;
      dps += ia.baseDamage * expectedMult * ia.quantity * ia.fireRate;
    }
    if (this.unlockedSkills.wooden_shuriken) {
      const ws = computeWoodenShurikenStats(this.woodenShurikenUpgrades, tomes);
      dps += ws.damage * ws.quantity * ws.fireRate;
    }
    if (this.unlockedSkills.meteor) {
      const mt = computeMeteorStats(this.meteorUpgrades, tomes);
      const c = Math.min(1, mt.critChance);
      const expectedMult = (1 - c) + c * mt.effectiveCritMultiplier;
      dps += mt.damage * expectedMult * mt.quantity * mt.fireRate;
    }

    return Math.max(15, Math.round(dps));
  }

  public summonNearbyBoss(): boolean {
    if (this.hp <= 0 || this.bossManager.getActiveBoss()) return false;
    const altar = this.getNearbyAltar();
    if (!altar) return false;

    const currentDay = this.getDayTimeInfo().day;
    if (this.bossLastSummonDay[altar.id] >= currentDay) {
      return false;
    }

    const summoned = this.bossManager.summonBoss(
      altar.id,
      this.level,
      this.getDifficultyMultiplier(),
      {
        estimatedDps: this.estimatePlayerCombatDps(),
        playerMaxHp: this.maxHp,
      },
    );
    if (summoned) {
      this.bossLastSummonDay[altar.id] = currentDay;
      this.sound.unlock();
      this.sound.playLevelUp();
      this.spawnDustBurst(
        new THREE.Vector3(altar.x, getTowerRooftopY(altar), altar.z),
        12,
      );
      this.pushHudState();
    }
    return summoned;
  }

  private handleBossDefeated(pos: THREE.Vector3, bossType: BossType): void {
    this.bossesDefeated[bossType] += 1;

    for (let i = 0; i < 6; i++) {
      this.dropManager.spawnExpOrb(pos, 32);
    }
    for (let c = 0; c < 6; c++) {
      this.dropManager.spawnCoin(pos, 3);
    }
    this.dropManager.spawnPowerUp(pos, 'magnet');
    if (this.getItemCount('jump_feather') < 3) {
      this.dropManager.spawnItemDrop(pos, RESOURCE_ITEMS.jump_feather, 1, 0.35);
    }
    this.dropManager.spawnItemDrop(pos, BOSS_ITEMS[bossType], 1, 0.3);
    this.dropManager.spawnItemDrop(pos, RESOURCE_ITEMS.gold_ore, 2, 0.4);

    const skillDrop = BOSS_SKILL_DROPS[bossType];
    if (!this.unlockedSkills[skillDrop.skillId]) {
      this.dropManager.spawnSkillDrop(pos, skillDrop.skillId, skillDrop.colorHex);
    } else {
      // Bonus skill point & EXP when defeating a boss whose skill is already unlocked
      this.skillPoints += 1;
      this.grantExp(80);
      this.runAutoLearnPass(false);
    }

    // Unlock Wild Warden character once all 3 biome bosses have been defeated
    const uniqueBossCount =
      (this.bossesDefeated.tree >= 1 ? 1 : 0) +
      (this.bossesDefeated.deer >= 1 ? 1 : 0) +
      (this.bossesDefeated.golem >= 1 ? 1 : 0);
    this.advanceQuest('quest_slay_bosses', uniqueBossCount, true);

    if (
      !this.unlockedCharacters.warden &&
      this.bossesDefeated.tree >= 1 &&
      this.bossesDefeated.deer >= 1 &&
      this.bossesDefeated.golem >= 1
    ) {
      this.unlockedCharacters.warden = true;
      this.saveUnlockedCharacters();
      this.characterUnlockNotice =
        'All Biome Bosses Defeated! Kaelen (Wild Warden) unlocked in Characters.';
      this.triggerUnlockCelebration(
        'character',
        'Hero Unlocked: Kaelen!',
        'Wild Warden',
        'All 3 Biome Bosses defeated! +1 VIT, +2 STR, +2 AGI, +1 SPI passively per level.',
        '#10b981',
      );
    }

    this.sound.playLevelUp();
    this.spawnDustBurst(pos, 12);
    this.pushHudState();
  }

  private handleEnemyDefeated(
    pos: THREE.Vector3,
    species: EnemyType,
    expValue: number,
  ): void {
    this.enemiesDefeated += 1;

    // 1. Drop EXP orbs (split larger rewards into 2-3 glowing orbs)
    const orbCount = expValue >= 55 ? 3 : expValue >= 36 ? 2 : 1;
    const perOrb = Math.max(10, Math.round(expValue / orbCount));
    for (let i = 0; i < orbCount; i++) {
      this.dropManager.spawnExpOrb(pos, perOrb);
    }

    // 2. Drop Coins (85% chance for 1-3 coins)
    if (Math.random() < 0.85) {
      const coinCount = Math.random() < 0.25 ? 2 : 1;
      for (let c = 0; c < coinCount; c++) {
        this.dropManager.spawnCoin(pos, Math.random() < 0.2 ? 3 : 1);
      }
    }

    // 3. Drop Monster Item (45% chance)
    if (Math.random() < 0.45) {
      this.dropManager.spawnItemDrop(pos, MONSTER_ITEMS[species], 1, 0.35);
    }

    // 4. Drop Wind Feather item ONLY if player holds fewer than 3 in inventory
    if (this.getItemCount('jump_feather') < 3 && Math.random() < 0.1) {
      this.dropManager.spawnItemDrop(pos, RESOURCE_ITEMS.jump_feather, 1, 0.3);
    }

    // 5. Drop Power-Up (~15% chance: Coin/EXP Magnet or Heal)
    if (Math.random() < 0.15) {
      const powerUp = Math.random() < 0.62 ? 'magnet' : 'heal';
      this.dropManager.spawnPowerUp(pos, powerUp);
    }

    this.pushHudState();
  }

  public upgradeStat(stat: StatKey): void {
    if (this.skillPoints <= 0) return;
    this.skillPoints -= 1;
    this.stats[stat] += 1;
    this.allocationHistory.push({ kind: 'stat', key: stat });

    if (stat === 'vitality') {
      const prevMax = this.maxHp;
      this.maxHp = 100 + (this.stats.vitality - 1) * 25;
      this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - prevMax));
    }

    this.sound.unlock();
    this.sound.playCollect(2);
    this.pushHudState();
  }

  private recordSkillPatternStep(step: SkillUpgradePatternStep): void {
    this.skillUpgradePattern.push(step);
    if (this.skillUpgradePattern.length > 24) {
      this.skillUpgradePattern.shift();
    }
    this.autoLearnCursor = 0;
  }

  private seedPatternFromExistingUpgrades(): void {
    const pools: SkillUpgradePatternStep[][] = [];

    const fbSteps: SkillUpgradePatternStep[] = [];
    (['damage', 'quantity', 'size'] as FireballUpgradeKey[]).forEach((key) => {
      const extra = Math.max(0, this.fireballUpgrades[key] - 1);
      for (let i = 0; i < extra; i++) fbSteps.push({ skill: 'fireball', key });
    });
    if (fbSteps.length > 0) pools.push(fbSteps);

    if (this.unlockedSkills.ivory_arrow) {
      const iaSteps: SkillUpgradePatternStep[] = [];
      (['critChance', 'critDamage', 'quantity', 'size'] as IvoryArrowUpgradeKey[]).forEach(
        (key) => {
          const extra = Math.max(0, this.ivoryArrowUpgrades[key] - 1);
          for (let i = 0; i < extra; i++) iaSteps.push({ skill: 'ivory_arrow', key });
        },
      );
      if (iaSteps.length > 0) pools.push(iaSteps);
    }

    if (this.unlockedSkills.wooden_shuriken) {
      const wsSteps: SkillUpgradePatternStep[] = [];
      (['damage', 'bounce', 'quantity'] as WoodenShurikenUpgradeKey[]).forEach((key) => {
        const extra = Math.max(0, this.woodenShurikenUpgrades[key] - 1);
        for (let i = 0; i < extra; i++) wsSteps.push({ skill: 'wooden_shuriken', key });
      });
      if (wsSteps.length > 0) pools.push(wsSteps);
    }

    if (this.unlockedSkills.meteor) {
      const mtSteps: SkillUpgradePatternStep[] = [];
      (['damage', 'size', 'critChance', 'quantity'] as MeteorUpgradeKey[]).forEach(
        (key) => {
          const extra = Math.max(0, this.meteorUpgrades[key] - 1);
          for (let i = 0; i < extra; i++) mtSteps.push({ skill: 'meteor', key });
        },
      );
      if (mtSteps.length > 0) pools.push(mtSteps);
    }

    const seeded: SkillUpgradePatternStep[] = [];
    let idx = 0;
    while (seeded.length < 24) {
      let added = false;
      for (const pool of pools) {
        if (idx < pool.length && seeded.length < 24) {
          seeded.push(pool[idx]);
          added = true;
        }
      }
      if (!added) break;
      idx++;
    }
    if (seeded.length > 0) {
      this.skillUpgradePattern = seeded;
      this.autoLearnCursor = 0;
    }
  }

  private isSkillPatternStepEligible(step: SkillUpgradePatternStep): boolean {
    if (step.skill === 'fireball') {
      if (!this.unlockedSkills.fireball) return false;
      return step.key !== 'quantity' || this.fireballUpgrades.quantity < MAX_SKILL_QUANTITY_LEVEL;
    }
    if (step.skill === 'ivory_arrow') {
      if (!this.unlockedSkills.ivory_arrow) return false;
      return step.key !== 'quantity' || this.ivoryArrowUpgrades.quantity < MAX_SKILL_QUANTITY_LEVEL;
    }
    if (step.skill === 'wooden_shuriken') {
      if (!this.unlockedSkills.wooden_shuriken) return false;
      return step.key !== 'quantity' || this.woodenShurikenUpgrades.quantity < MAX_SKILL_QUANTITY_LEVEL;
    }
    if (step.skill === 'meteor') {
      if (!this.unlockedSkills.meteor) return false;
      return step.key !== 'quantity' || this.meteorUpgrades.quantity < MAX_SKILL_QUANTITY_LEVEL;
    }
    return false;
  }

  private runAutoLearnPass(playSound = false): number {
    if (!this.autoLearnSkills || this.skillPoints <= 0) return 0;
    if (this.skillUpgradePattern.length === 0) {
      this.seedPatternFromExistingUpgrades();
    }
    if (this.skillUpgradePattern.length === 0) return 0;

    let spent = 0;
    while (this.skillPoints > 0) {
      const len = this.skillUpgradePattern.length;
      let chosenIdx = -1;
      for (let offset = 0; offset < len; offset++) {
        const idx = (this.autoLearnCursor + offset) % len;
        if (this.isSkillPatternStepEligible(this.skillUpgradePattern[idx])) {
          chosenIdx = idx;
          break;
        }
      }
      if (chosenIdx === -1) break;

      const step = this.skillUpgradePattern[chosenIdx];
      let applied = false;
      if (step.skill === 'fireball') {
        applied = this.upgradeFireball(step.key, false);
      } else if (step.skill === 'ivory_arrow') {
        applied = this.upgradeIvoryArrow(step.key, false);
      } else if (step.skill === 'wooden_shuriken') {
        applied = this.upgradeWoodenShuriken(step.key, false);
      } else if (step.skill === 'meteor') {
        applied = this.upgradeMeteor(step.key, false);
      }
      if (!applied) break;
      this.autoLearnCursor = (chosenIdx + 1) % len;
      spent += 1;
    }

    if (spent > 0 && playSound) {
      this.sound.unlock();
      this.sound.playCollect(3);
    }
    return spent;
  }

  public setAutoLearnSkills(enabled: boolean): void {
    this.autoLearnSkills = enabled;
    if (enabled) {
      if (this.skillUpgradePattern.length === 0) {
        this.seedPatternFromExistingUpgrades();
      }
      this.runAutoLearnPass(true);
    }
    this.pushHudState();
  }

  private formatSkillPatternLabels(): string[] {
    return this.skillUpgradePattern.map((step) => {
      if (step.skill === 'fireball') {
        return step.key === 'quantity'
          ? 'Fireball · Qty'
          : step.key === 'damage'
            ? 'Fireball · Dmg'
            : 'Fireball · Size';
      }
      if (step.skill === 'ivory_arrow') {
        return step.key === 'quantity'
          ? 'Arrow · Qty'
          : step.key === 'critChance'
            ? 'Arrow · Crit%'
            : step.key === 'critDamage'
              ? 'Arrow · CritDmg'
              : 'Arrow · Size';
      }
      if (step.skill === 'wooden_shuriken') {
        return step.key === 'quantity'
          ? 'Shuriken · Qty'
          : step.key === 'bounce'
            ? 'Shuriken · Bounce'
            : 'Shuriken · Dmg';
      }
      return step.key === 'quantity'
        ? 'Meteor · Qty'
        : step.key === 'size'
          ? 'Meteor · Size'
          : step.key === 'critChance'
            ? 'Meteor · Crit%'
            : 'Meteor · Dmg';
    });
  }

  public upgradeFireball(upgrade: FireballUpgradeKey, recordPattern = true): boolean {
    if (this.skillPoints <= 0) return false;
    if (
      upgrade === 'quantity' &&
      this.fireballUpgrades.quantity >= MAX_SKILL_QUANTITY_LEVEL
    ) {
      return false;
    }
    this.skillPoints -= 1;
    this.fireballUpgrades[upgrade] += 1;
    this.allocationHistory.push({ kind: 'fireball', key: upgrade });
    if (recordPattern) {
      this.recordSkillPatternStep({ skill: 'fireball', key: upgrade });
      this.sound.unlock();
      this.sound.playCollect(3);
      this.pushHudState();
    }
    return true;
  }

  public upgradeIvoryArrow(upgrade: IvoryArrowUpgradeKey, recordPattern = true): boolean {
    if (!this.unlockedSkills.ivory_arrow || this.skillPoints <= 0) return false;
    if (
      upgrade === 'quantity' &&
      this.ivoryArrowUpgrades.quantity >= MAX_SKILL_QUANTITY_LEVEL
    ) {
      return false;
    }
    this.skillPoints -= 1;
    this.ivoryArrowUpgrades[upgrade] += 1;
    this.allocationHistory.push({ kind: 'ivory_arrow', key: upgrade });
    if (recordPattern) {
      this.recordSkillPatternStep({ skill: 'ivory_arrow', key: upgrade });
      this.sound.unlock();
      this.sound.playCollect(3);
      this.pushHudState();
    }
    return true;
  }

  public upgradeWoodenShuriken(
    upgrade: WoodenShurikenUpgradeKey,
    recordPattern = true,
  ): boolean {
    if (!this.unlockedSkills.wooden_shuriken || this.skillPoints <= 0) return false;
    if (
      upgrade === 'quantity' &&
      this.woodenShurikenUpgrades.quantity >= MAX_SKILL_QUANTITY_LEVEL
    ) {
      return false;
    }
    this.skillPoints -= 1;
    this.woodenShurikenUpgrades[upgrade] += 1;
    this.allocationHistory.push({ kind: 'wooden_shuriken', key: upgrade });
    if (recordPattern) {
      this.recordSkillPatternStep({ skill: 'wooden_shuriken', key: upgrade });
      this.sound.unlock();
      this.sound.playCollect(3);
      this.pushHudState();
    }
    return true;
  }

  public upgradeMeteor(upgrade: MeteorUpgradeKey, recordPattern = true): boolean {
    if (!this.unlockedSkills.meteor || this.skillPoints <= 0) return false;
    if (
      upgrade === 'quantity' &&
      this.meteorUpgrades.quantity >= MAX_SKILL_QUANTITY_LEVEL
    ) {
      return false;
    }
    this.skillPoints -= 1;
    this.meteorUpgrades[upgrade] += 1;
    this.allocationHistory.push({ kind: 'meteor', key: upgrade });
    if (recordPattern) {
      this.recordSkillPatternStep({ skill: 'meteor', key: upgrade });
      this.sound.unlock();
      this.sound.playCollect(3);
      this.pushHudState();
    }
    return true;
  }

  public getAttackDamage(): number {
    const tomes = computeTomeBonuses(this.tomeLevels);
    return Math.round((20 + (this.stats.strength - 1) * 8) * tomes.damageMult);
  }

  public getMoveSpeedMultiplier(): number {
    // Scales smoothly from 1.0x at Lv.1 up to 3.0x max at Lv.100
    const clampedLevel = Math.min(100, Math.max(1, this.level));
    return 1 + ((clampedLevel - 1) / 99) * 2.0;
  }

  public getExpMultiplier(): number {
    const tomes = computeTomeBonuses(this.tomeLevels);
    return 1 + (this.stats.spirit - 1) * 0.15 + tomes.expMultBonus;
  }

  private applyLifesteal(damageDealt: number): void {
    const tomes = computeTomeBonuses(this.tomeLevels);
    if (tomes.lifestealPct <= 0 || this.hp <= 0 || this.hp >= this.maxHp) return;
    if (this.lifestealHealPool <= 0) return;
    const rawHeal = damageDealt * tomes.lifestealPct;
    const clampedHeal = Math.min(rawHeal, this.lifestealHealPool);
    if (clampedHeal <= 0) return;
    this.lifestealHealPool -= clampedHeal;
    this.hp = Math.min(this.maxHp, this.hp + clampedHeal);
  }

  private grantExp(baseAmount: number): void {
    if (this.hp <= 0) return;
    const gained = Math.round(baseAmount * this.getExpMultiplier());
    this.exp += gained;

    let leveledUp = false;
    while (this.exp >= this.expToNext) {
      this.exp -= this.expToNext;
      this.level += 1;
      this.skillPoints += 2;
      this.expToNext = this.computeExpToNextForLevel(this.level);
      this.applyPassiveLevelStatGrowth(1);
      leveledUp = true;
    }

    if (leveledUp) {
      this.sound.playLevelUp();
      this.spawnDustBurst(this.playerPos, 10);
      this.runAutoLearnPass(false);
    }
  }

  public triggerAttack(): void {
    // Melee Strike removed per gameplay redesign; skills & tools operate automatically.
  }

  public upgradeStructureTierById(structId: number): boolean {
    if (this.hp <= 0) return false;
    const nearby = this.buildingManager.getNearbyUpgradeableStructure(this.playerPos, false);
    if (!nearby || nearby.id !== structId || !nearby.nextTier) return false;

    if (this.gameMode !== 'creative') {
      const canAfford = nearby.upgradeCosts.every(
        (c) => this.getItemCount(c.itemId) >= c.count,
      );
      if (!canAfford) {
        this.triggerWorldBanner(
          `Need ${nearby.upgradeCosts.map((c) => `${c.count}x ${c.name}`).join(', ')}`,
          `Gather materials to fortify to ${nearby.nextTierLabel}.`,
          'checkpoint',
        );
        this.pushHudState();
        return false;
      }
      for (const c of nearby.upgradeCosts) {
        this.consumeItemCount(c.itemId, c.count);
      }
    }

    const upgraded = this.buildingManager.upgradeStructureTier(structId);
    if (!upgraded) return false;
    this.sound.unlock();
    this.sound.playLevelUp();
    this.spawnDustBurst(new THREE.Vector3(upgraded.x, this.playerPos.y, upgraded.z), 12);
    this.triggerWorldBanner(
      `Fortified: ${upgraded.name}!`,
      `Max HP boosted to ${upgraded.maxHp} HP.`,
      'save',
    );
    this.pushHudState();
    return true;
  }

  public dismissChestLootNotice(): void {
    this.chestLootNotice = null;
    this.chestLootNoticeTimer = 0;
    this.pushHudState();
  }

  public interactNearbyChest(): boolean {
    const chest = this.chestManager.getNearbyUnopenedChest(this.playerPos);
    if (!chest || this.hp <= 0) return false;
    const result = this.chestManager.openChest(
      chest,
      this.dropManager,
      this.getItemCount('jump_feather') < 3,
    );
    if (!result) return false;
    this.sound.unlock();
    this.sound.playCoinPickup();
    if (
      chest.tier === 'gold' ||
      chest.tier === 'diamond' ||
      chest.tier === 'platinum'
    ) {
      this.sound.playLevelUp();
    }
    this.spawnDustBurst(new THREE.Vector3(chest.x, chest.y + 0.45, chest.z), 14);
    this.chestLootNotice = {
      id: this.chestLootCounter++,
      chestName: chest.name,
      tier: chest.tier,
      tierLabel: result.meta.tierLabel,
      coins: result.coinAmount,
      exp: result.expAmount,
      powerUpLabel: result.powerUpLabel,
      items: result.items,
    };
    this.chestLootNoticeTimer = 8.0;
    this.saveGameToStorage();
    this.pushHudState();
    return true;
  }

  public triggerInteract(upgradeModifier = false): boolean {
    if (this.hp <= 0) return false;
    if (upgradeModifier) {
      const anyUpgradeable = this.buildingManager.getNearbyUpgradeableStructure(
        this.playerPos,
        false,
      );
      if (anyUpgradeable) {
        return this.upgradeStructureTierById(anyUpgradeable.id);
      }
    }
    const altar = this.getNearbyAltar();
    if (altar) {
      return this.summonNearbyBoss();
    }
    if (this.getNearbyWindLift()) {
      return this.useNearbyWindLift();
    }
    if (this.buildingManager.getNearbyTotem(this.playerPos)) {
      return this.upgradeNearbyTotem();
    }
    if (this.chestManager.getNearbyUnopenedChest(this.playerPos)) {
      return this.interactNearbyChest();
    }
    if (this.buildingManager.getNearbyStorage(this.playerPos)) {
      return this.openNearbyStorage();
    }
    if (this.buildingManager.getNearbyBed(this.playerPos)) {
      return this.interactNearbyBed();
    }
    if (this.buildingManager.getNearbyLampPost(this.playerPos)) {
      return this.interactNearbyLampPost();
    }
    if (this.getNearbyMerchant()) {
      this.onOpenMerchant?.();
      return true;
    }
    if (this.getNearbyQuestNpc()) {
      this.advanceQuest('quest_meet_elder', 1, true);
      this.onOpenQuests?.();
      this.pushHudState();
      return true;
    }
    const structural = this.buildingManager.getNearbyUpgradeableStructure(
      this.playerPos,
      true,
    );
    if (structural) {
      return this.upgradeStructureTierById(structural.id);
    }
    return false;
  }

  private getPriorityInteractable(): InteractableTarget | null {
    const key = formatKeyCodeLabel(this.hotkeyBindings.interact);
    const altar = this.getNearbyAltar();
    if (altar) {
      return {
        kind: 'altar',
        label: `[${key}] Summon ${altar.bossName}`,
        sublabel: altar.altarName,
      };
    }
    const windLift = this.getNearbyWindLift();
    if (windLift) {
      return {
        kind: 'wind_lift',
        label: windLift.unlocked
          ? `[${key}] Ascend Wind-Lift to Floor ${windLift.spot.targetFloor}`
          : `[Locked] Wind-Lift · Floor ${windLift.spot.targetFloor}`,
        sublabel: windLift.unlocked
          ? `${windLift.spot.towerName} · Instant Rest Landing Shortcut`
          : `Climb to Floor ${windLift.spot.targetFloor} once to awaken`,
      };
    }
    const totem = this.buildingManager.getNearbyTotem(this.playerPos);
    if (totem) {
      return {
        kind: 'totem',
        label: `[${key}] Upgrade ${totem.name} (Lv.${totem.level})`,
        sublabel: 'Costs 1 Character Level · Shift+E or click Fortify for Material Tier',
      };
    }
    const worldChest = this.chestManager.getNearbyUnopenedChest(this.playerPos);
    if (worldChest) {
      const meta = CHEST_TIER_META[worldChest.tier];
      return {
        kind: 'treasure_chest',
        label: `[${key}] Open ${worldChest.name}`,
        sublabel: `${meta.tierLabel} · ${meta.lootHint}`,
      };
    }
    const chest = this.buildingManager.getNearbyStorage(this.playerPos);
    if (chest) {
      return {
        kind: 'storage',
        label: `[${key}] Open ${chest.name}`,
        sublabel: 'Store or withdraw items · Shift+E to Fortify Tier',
      };
    }
    const bed = this.buildingManager.getNearbyBed(this.playerPos);
    if (bed) {
      return {
        kind: 'bed',
        label: `[${key}] Rest in Bed`,
        sublabel: this.getDayTimeInfo().isNight ? 'Save & skip night to dawn' : 'Save progress',
      };
    }
    const lamp = this.buildingManager.getNearbyLampPost(this.playerPos);
    if (lamp) {
      return {
        kind: 'lamp_post',
        label: `[${key}] Lamp Post`,
        sublabel: this.getDayTimeInfo().isNight ? 'Glowing in the dark' : 'Skip day to nightfall',
      };
    }
    const merchant = this.getNearbyMerchant();
    if (merchant) {
      return {
        kind: 'merchant',
        label: `[${key}] Trade with ${merchant.name}`,
        sublabel: 'Open Tomes, Supplies & Pets Shop',
      };
    }
    const questNpc = this.getNearbyQuestNpc();
    if (questNpc) {
      return {
        kind: 'quest_npc',
        label: `[${key}] Talk to ${questNpc.name}`,
        sublabel: 'Tutorial & Realm Quests',
      };
    }
    const structural = this.buildingManager.getNearbyUpgradeableStructure(
      this.playerPos,
      true,
    );
    if (structural && structural.nextTierLabel) {
      const costText =
        this.gameMode === 'creative'
          ? 'Creative: Free'
          : structural.upgradeCosts.map((c) => `${c.count}× ${c.name}`).join(', ');
      return {
        kind: 'structure',
        label: `[${key}] Upgrade ${structural.name} → ${structural.nextTierLabel}`,
        sublabel: `${structural.hp}/${structural.maxHp} HP → ${structural.nextTierMaxHp} Max HP (${costText})`,
      };
    }
    return null;
  }

  private safeRequestPointerLock(): void {
    const canvas = this.renderer.domElement;
    if (document.pointerLockElement === canvas) return;
    try {
      const maybePromise = canvas.requestPointerLock?.() as unknown as
        | Promise<void>
        | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Ignore browser user-gesture / re-lock cooldown rejections; drag-look remains active.
        });
      }
    } catch {
      // Ignore synchronous SecurityError in restricted contexts
    }
  }

  public togglePointerLock(): void {
    const canvas = this.renderer.domElement;
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock?.();
    } else {
      this.safeRequestPointerLock();
    }
  }

  private bindEvents(): void {
    const canvas = this.renderer.domElement;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);

    canvas.addEventListener('click', this.handleCanvasClick);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('auxclick', this.handleAuxClick);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private unbindEvents(): void {
    const canvas = this.renderer.domElement;

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('pointerlockerror', this.handlePointerLockError);

    canvas.removeEventListener('click', this.handleCanvasClick);
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('auxclick', this.handleAuxClick);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('wheel', this.handleWheel);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextLost?.(true);
  };

  private handleContextRestored = (): void => {
    this.onContextLost?.(false);
  };

  private handlePointerLockChange = (): void => {
    const wasLocked = this.pointerLocked;
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (this.pointerLocked) {
      this.unlockedMouseLook = false;
    } else if (
      wasLocked &&
      this.selectedBuildKind !== null &&
      !this.hasOpenModal &&
      !this.isPaused
    ) {
      this.lastBuildCancelAt = performance.now();
      this.cancelBuildMode(true);
    }
    this.pushHudState();
  };

  private handlePointerLockError = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private handleCanvasClick = (e: MouseEvent): void => {
    if (this.isPaused || this.hasOpenModal || this.hp <= 0 || this.unlockCelebration !== null) return;
    if (e.button !== 0 || this.dragDist >= 6) return;
    this.sound.unlock();
    this.renderer.domElement.focus();
    if (!this.pointerLocked) {
      this.safeRequestPointerLock();
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const activeEl = document.activeElement as HTMLElement | null;
    if (
      activeEl &&
      (activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.tagName === 'SELECT' ||
        activeEl.isContentEditable)
    ) {
      return;
    }

    if (this.isPaused || this.unlockCelebration !== null) {
      return;
    }

    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    this.sound.unlock();

    if (code === 'Space' && !this.keys[code] && this.hp > 0) {
      this.jumpBufferTimer = 0.14;
      this.jumpHeld = true;
    }

    if (!e.repeat) {
      if ((code === 'ControlLeft' || code === 'ControlRight') && this.selectedBuildKind !== null) {
        e.preventDefault();
        this.toggleUtilitySnap();
      } else if (code === this.hotkeyBindings.interact) {
        this.triggerInteract(e.shiftKey);
      } else if (code === this.hotkeyBindings.autoShoot) {
        this.toggleAutoShoot();
      } else if (code === this.hotkeyBindings.hotkey1) {
        this.toggleHotkey(0);
      } else if (code === this.hotkeyBindings.hotkey2) {
        this.toggleHotkey(1);
      } else if (code === this.hotkeyBindings.hotkey3) {
        this.toggleHotkey(2);
      } else if (code === this.hotkeyBindings.hotkey4) {
        this.toggleHotkey(3);
      } else if (code === 'KeyR' && this.selectedBuildKind !== null) {
        this.rotateBuildPiece();
      }
    }

    this.keys[code] = true;
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Space') {
      this.jumpHeld = false;
    }
    this.keys[e.code] = false;
  };

  private handleBlur = (): void => {
    this.keys = {};
    this.isDragging = false;
    this.jumpHeld = false;
    this.unlockedMouseLook = false;
  };

  private handleAuxClick = (e: MouseEvent): void => {
    if (e.button === 1) {
      e.preventDefault();
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.isPaused || this.hasOpenModal || this.hp <= 0 || this.unlockCelebration !== null) return;
    this.sound.unlock();
    this.renderer.domElement.focus();

    if (e.button === 1) {
      e.preventDefault();
      this.tryRemoveTargetedBuild(e.clientX, e.clientY);
      return;
    }

    if (e.button === 2 && this.selectedBuildKind) {
      e.preventDefault();
      this.cancelBuildMode(false);
      this.onOpenBuildMenu?.();
      return;
    }

    if (this.pointerLocked && e.button === 0 && this.selectedBuildKind) {
      this.tryPlaceSelectedBuild();
      return;
    }
    this.isDragging = true;
    this.dragDist = 0;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const sens = this.settings.mouseSensitivity;
    if (this.pointerLocked && !this.isPaused && !this.hasOpenModal && this.unlockCelebration === null) {
      this.camYaw -= e.movementX * 0.0032 * sens;
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + e.movementY * 0.0028 * sens,
        -1.45,
        1.48,
      );
      return;
    }
    if (
      this.unlockedMouseLook &&
      !this.isPaused &&
      !this.hasOpenModal &&
      this.unlockCelebration === null &&
      this.hp > 0 &&
      !this.selectedBuildKind &&
      !this.isDragging
    ) {
      if (e.target === this.renderer.domElement) {
        if (this.lastPointerX >= 0) {
          const dx = e.clientX - this.lastPointerX;
          const dy = e.clientY - this.lastPointerY;
          this.camYaw -= dx * 0.0045 * sens;
          this.camPitch = THREE.MathUtils.clamp(
            this.camPitch + dy * 0.004 * sens,
            -1.45,
            1.48,
          );
        }
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      } else {
        this.lastPointerX = -1;
        this.lastPointerY = -1;
      }
      return;
    }
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.dragDist += Math.hypot(dx, dy);
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    this.camYaw -= dx * 0.006 * sens;
    this.camPitch = THREE.MathUtils.clamp(
      this.camPitch + dy * 0.005 * sens,
      -1.45,
      1.48,
    );
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.isDragging && e.button === 0 && this.dragDist < 6 && this.selectedBuildKind) {
      this.tryPlaceSelectedBuild();
    }
    this.isDragging = false;
  };

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    if (
      this.selectedBuildKind === 'wooden_base' &&
      !this.isPaused &&
      !this.hasOpenModal &&
      this.unlockCelebration === null
    ) {
      const dir = e.deltaY < 0 ? 1 : -1;
      this.adjustBaseHeight(dir * 0.25);
      return;
    }
    this.camDistance = THREE.MathUtils.clamp(
      this.camDistance + e.deltaY * 0.005,
      3.5,
      13.5,
    );
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5),
    );
  };

  private spawnDustBurst(pos: THREE.Vector3, count: number): void {
    let spawned = 0;
    for (const p of this.dustPool) {
      if (p.life <= 0) {
        const angle = (spawned / count) * Math.PI * 2 + Math.random() * 0.4;
        const speed = 1.1 + Math.random() * 1.4;
        p.mesh.position.set(
          pos.x + Math.cos(angle) * 0.18,
          pos.y + 0.08,
          pos.z + Math.sin(angle) * 0.18,
        );
        p.vel.set(Math.cos(angle) * speed, 0.6 + Math.random() * 0.7, Math.sin(angle) * speed);
        p.life = p.maxLife;
        p.mesh.scale.setScalar(1);
        p.mesh.visible = true;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private spawnHarvestParticles(
    pos: THREE.Vector3,
    kind: 'wood' | 'stone',
    count = 14,
  ): void {
    const palette =
      kind === 'wood'
        ? [0x7c4a21, 0x5c3618, 0x9c6635, 0x4f3016]
        : [0x7c848d, 0x9aa2ab, 0x5b626b, 0x6c737c];

    let spawned = 0;
    for (const p of this.harvestChipPool) {
      if (p.life <= 0) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.8 + Math.random() * 2.8;
        p.mesh.position.set(
          pos.x + (Math.random() - 0.5) * 0.55,
          pos.y + 0.25 + Math.random() * 0.7,
          pos.z + (Math.random() - 0.5) * 0.55,
        );
        p.vel.set(
          Math.cos(angle) * speed,
          2.6 + Math.random() * 3.1,
          Math.sin(angle) * speed,
        );
        p.spin.set(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
        );
        const mat = p.mesh.material as THREE.MeshStandardMaterial;
        mat.color.setHex(palette[spawned % palette.length]);
        p.life = p.maxLife;
        p.mesh.scale.setScalar(0.8 + Math.random() * 0.65);
        p.mesh.visible = true;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private getSurfaceHeightAt(x: number, z: number, currentFootY: number): number {
    let bestY = groundHeightAt(x, z);
    const radius = 0.3;
    const stepTol = 0.28;

    this.world.colliderHash.queryBox(
      x - radius - 1.5,
      x + radius + 1.5,
      z - radius - 1.5,
      z + radius + 1.5,
      _engineColliderQuery,
    );

    for (let cIdx = 0; cIdx < _engineColliderQuery.length; cIdx++) {
      const col = _engineColliderQuery[cIdx];
      if (col.type === 'box') {
        if (
          x + radius > col.minX &&
          x - radius < col.maxX &&
          z + radius > col.minZ &&
          z - radius < col.maxZ &&
          currentFootY >= col.maxY - stepTol
        ) {
          if (col.maxY > bestY) bestY = col.maxY;
        }
      } else if (col.type === 'cylinder') {
        const dist = Math.hypot(x - col.x, z - col.z);
        if (dist < col.radius + radius * 0.75 && currentFootY >= col.maxY - stepTol) {
          if (col.maxY > bestY) bestY = col.maxY;
        }
      } else if (col.type === 'rotated_box') {
        if (currentFootY >= col.maxY - stepTol) {
          const dx = x - col.cx;
          const dz = z - col.cz;
          const cosR = Math.cos(col.rotY);
          const sinR = Math.sin(col.rotY);
          const lx = dx * cosR - dz * sinR;
          const lz = dx * sinR + dz * cosR;
          if (
            Math.abs(lx) < col.halfW + radius &&
            Math.abs(lz) < col.halfD + radius &&
            col.maxY > bestY
          ) {
            bestY = col.maxY;
          }
        }
      }
    }

    const structs = this.buildingManager.getStructures();
    for (let sIdx = 0; sIdx < structs.length; sIdx++) {
      const fc = structs[sIdx].frameColliders;
      for (let k = 0; k < fc.length; k++) {
        const col = fc[k];
        if (
          x + radius > col.minX &&
          x - radius < col.maxX &&
          z + radius > col.minZ &&
          z - radius < col.maxZ &&
          currentFootY >= col.maxY - stepTol
        ) {
          if (col.maxY > bestY) bestY = col.maxY;
        }
      }
    }
    return bestY;
  }

  private getCeilingHeightAt(
    x: number,
    z: number,
    prevHeadY: number,
    nextHeadY: number,
  ): number {
    let lowestCeiling = Infinity;
    const radius = 0.24;
    const headTol = 0.16;

    const considerBox = (col: BoxCollider) => {
      if (
        x + radius > col.minX &&
        x - radius < col.maxX &&
        z + radius > col.minZ &&
        z - radius < col.maxZ &&
        prevHeadY <= col.minY + headTol &&
        nextHeadY >= col.minY &&
        col.maxY > prevHeadY - 0.25
      ) {
        if (col.minY < lowestCeiling) lowestCeiling = col.minY;
      }
    };

    this.world.colliderHash.queryBox(
      x - radius - 1.5,
      x + radius + 1.5,
      z - radius - 1.5,
      z + radius + 1.5,
      _engineColliderQuery,
    );

    for (let cIdx = 0; cIdx < _engineColliderQuery.length; cIdx++) {
      const col = _engineColliderQuery[cIdx];
      if (col.type === 'box') {
        considerBox(col);
      } else if (col.type === 'cylinder') {
        const dist = Math.hypot(x - col.x, z - col.z);
        if (
          dist < col.radius + radius * 0.75 &&
          prevHeadY <= col.minY + headTol &&
          nextHeadY >= col.minY &&
          col.maxY > prevHeadY - 0.25
        ) {
          if (col.minY < lowestCeiling) lowestCeiling = col.minY;
        }
      } else if (col.type === 'rotated_box') {
        if (
          prevHeadY <= col.minY + headTol &&
          nextHeadY >= col.minY &&
          col.maxY > prevHeadY - 0.25
        ) {
          const dx = x - col.cx;
          const dz = z - col.cz;
          const cosR = Math.cos(col.rotY);
          const sinR = Math.sin(col.rotY);
          const lx = dx * cosR - dz * sinR;
          const lz = dx * sinR + dz * cosR;
          if (Math.abs(lx) < col.halfW + radius && Math.abs(lz) < col.halfD + radius) {
            if (col.minY < lowestCeiling) lowestCeiling = col.minY;
          }
        }
      }
    }

    const structs = this.buildingManager.getStructures();
    for (let sIdx = 0; sIdx < structs.length; sIdx++) {
      const s = structs[sIdx];
      const fc = s.frameColliders;
      for (let k = 0; k < fc.length; k++) {
        considerBox(fc[k]);
      }
      if (s.doorLeafCollider && s.doorOpenAmount <= 0.35) {
        considerBox(s.doorLeafCollider);
      }
    }

    return lowestCeiling;
  }

  private resolveHorizontalCollisions(pos: THREE.Vector3): void {
    const playerRadius = 0.34;
    const playerHeight = 1.62;
    let anyPush = false;

    const resolveBox = (col: BoxCollider) => {
      if (pos.y >= col.maxY - 0.26 || pos.y + playerHeight <= col.minY + 0.05) {
        return;
      }
      const closestX = THREE.MathUtils.clamp(pos.x, col.minX, col.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, col.minZ, col.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < playerRadius * playerRadius) {
        anyPush = true;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const overlap = playerRadius - dist;
          pos.x += (dx / dist) * overlap;
          pos.z += (dz / dist) * overlap;
        } else {
          const penLeft = Math.abs(pos.x - col.minX);
          const penRight = Math.abs(col.maxX - pos.x);
          const penFront = Math.abs(pos.z - col.minZ);
          const penBack = Math.abs(col.maxZ - pos.z);
          const minPen = Math.min(penLeft, penRight, penFront, penBack);
          if (minPen === penLeft) pos.x = col.minX - playerRadius;
          else if (minPen === penRight) pos.x = col.maxX + playerRadius;
          else if (minPen === penFront) pos.z = col.minZ - playerRadius;
          else pos.z = col.maxZ + playerRadius;
        }
      }
    };

    this.world.colliderHash.queryBox(
      pos.x - 2.8,
      pos.x + 2.8,
      pos.z - 2.8,
      pos.z + 2.8,
      _engineColliderQuery,
    );

    const structs = this.buildingManager.getStructures();
    for (let pass = 0; pass < 2; pass++) {
      anyPush = false;

      for (let cIdx = 0; cIdx < _engineColliderQuery.length; cIdx++) {
        const col = _engineColliderQuery[cIdx];
        if (col.type === 'box') {
          resolveBox(col);
        } else if (col.type === 'cylinder') {
          if (pos.y >= col.maxY - 0.26 || pos.y + playerHeight <= col.minY + 0.05) {
            continue;
          }
          const dx = pos.x - col.x;
          const dz = pos.z - col.z;
          const dist = Math.hypot(dx, dz);
          const minDist = col.radius + playerRadius;
          if (dist < minDist) {
            anyPush = true;
            if (dist > 0.0001) {
              const push = minDist - dist;
              pos.x += (dx / dist) * push;
              pos.z += (dz / dist) * push;
            } else {
              pos.z += minDist;
            }
          }
        } else if (col.type === 'rotated_box') {
          if (pos.y >= col.maxY - 0.26 || pos.y + playerHeight <= col.minY + 0.05) {
            continue;
          }
          const dx = pos.x - col.cx;
          const dz = pos.z - col.cz;
          const cosR = Math.cos(col.rotY);
          const sinR = Math.sin(col.rotY);
          const lx = dx * cosR - dz * sinR;
          const lz = dx * sinR + dz * cosR;

          const closestX = THREE.MathUtils.clamp(lx, -col.halfW, col.halfW);
          const closestZ = THREE.MathUtils.clamp(lz, -col.halfD, col.halfD);
          const pdx = lx - closestX;
          const pdz = lz - closestZ;
          const distSq = pdx * pdx + pdz * pdz;

          if (distSq < playerRadius * playerRadius) {
            anyPush = true;
            let pushLX = 0;
            let pushLZ = 0;
            if (distSq > 0.00001) {
              const dist = Math.sqrt(distSq);
              const overlap = playerRadius - dist;
              pushLX = (pdx / dist) * overlap;
              pushLZ = (pdz / dist) * overlap;
            } else {
              const penLeft = Math.abs(lx + col.halfW);
              const penRight = Math.abs(col.halfW - lx);
              const penFront = Math.abs(lz + col.halfD);
              const penBack = Math.abs(col.halfD - lz);
              const minPen = Math.min(penLeft, penRight, penFront, penBack);
              if (minPen === penLeft) pushLX = -(penLeft + playerRadius);
              else if (minPen === penRight) pushLX = penRight + playerRadius;
              else if (minPen === penFront) pushLZ = -(penFront + playerRadius);
              else pushLZ = penBack + playerRadius;
            }
            pos.x += pushLX * cosR + pushLZ * sinR;
            pos.z += -pushLX * sinR + pushLZ * cosR;
          }
        }
      }

      for (let sIdx = 0; sIdx < structs.length; sIdx++) {
        const s = structs[sIdx];
        const fc = s.frameColliders;
        for (let k = 0; k < fc.length; k++) {
          resolveBox(fc[k]);
        }
        // Door leaf only blocks while closed; doorposts remain solid
        if (s.doorLeafCollider && s.doorOpenAmount <= 0.35) {
          resolveBox(s.doorLeafCollider);
        }
      }

      if (!anyPush) break;
    }

    // World perimeter boundary (square clamped to WORLD_PLAYABLE_LIMIT)
    pos.x = THREE.MathUtils.clamp(pos.x, -WORLD_PLAYABLE_LIMIT, WORLD_PLAYABLE_LIMIT);
    pos.z = THREE.MathUtils.clamp(pos.z, -WORLD_PLAYABLE_LIMIT, WORLD_PLAYABLE_LIMIT);
  }

  private getOccludedMaterial(orig: THREE.Material, bucket: number): THREE.Material {
    let byBucket = this.occludedMatMap.get(orig);
    if (!byBucket) {
      byBucket = new Map<number, THREE.Material>();
      this.occludedMatMap.set(orig, byBucket);
    }
    let occluded = byBucket.get(bucket);
    const opacityVal = bucket <= 2 ? 0.16 : bucket * 0.1;
    if (!occluded) {
      occluded = orig.clone();
      occluded.transparent = true;
      occluded.opacity = opacityVal;
      occluded.depthWrite = false;
      occluded.side = THREE.FrontSide;
      occluded.needsUpdate = true;
      byBucket.set(bucket, occluded);
    }
    if (
      orig instanceof THREE.MeshStandardMaterial &&
      occluded instanceof THREE.MeshStandardMaterial
    ) {
      occluded.color.copy(orig.color);
      occluded.emissive.copy(orig.emissive);
      occluded.emissiveIntensity = orig.emissiveIntensity;
    }
    return occluded;
  }

  private markCameraOccludedMesh(mesh: THREE.Mesh): void {
    const existing = this.fadedCamMeshes.get(mesh);
    if (existing) {
      existing.holdTimer = 0.2;
      return;
    }
    this.fadedCamMeshes.set(mesh, {
      origMat: mesh.material,
      holdTimer: 0.2,
      alpha: 1.0,
      lastBucket: 10,
    });
  }

  private restoreCameraOccludedMeshes(): void {
    if (this.fadedCamMeshes.size === 0) return;
    this.fadedCamMeshes.forEach((state, mesh) => {
      mesh.material = state.origMat;
    });
    this.fadedCamMeshes.clear();
  }

  private updateCameraOcclusion(dt: number): void {
    _camRayOrigin.set(this.playerPos.x, this.playerPos.y + 1.15, this.playerPos.z);
    _camRayDir.subVectors(this.camCurrentPos, _camRayOrigin);
    const rayDist = _camRayDir.length();

    if (rayDist > 0.35) {
      _camRayDir.divideScalar(rayDist);
      // Construct orthonormal camera cross-bundle axes around ray direction
      if (Math.abs(_camRayDir.y) > 0.96) {
        _camRightVec.crossVectors(_camRayDir, _camWorldRightFallback).normalize();
      } else {
        _camRightVec.crossVectors(_camRayDir, _camWorldUp).normalize();
      }
      _camUpVec.crossVectors(_camRightVec, _camRayDir).normalize();

      const midX = (_camRayOrigin.x + this.camCurrentPos.x) * 0.5;
      const midZ = (_camRayOrigin.z + this.camCurrentPos.z) * 0.5;
      const maxStructReach = rayDist * 0.5 + 8.0;

      _camDynamicTargets.length = 0;
      const structs = this.buildingManager.getStructures();
      for (let sIdx = 0; sIdx < structs.length; sIdx++) {
        const s = structs[sIdx];
        if (
          Math.abs(s.position.x - midX) <= maxStructReach &&
          Math.abs(s.position.z - midZ) <= maxStructReach
        ) {
          _camDynamicTargets.push(s.group);
        }
      }

      this.world.cameraBlockerHash.queryBox(
        Math.min(_camRayOrigin.x, this.camCurrentPos.x) - 3.2,
        Math.max(_camRayOrigin.x, this.camCurrentPos.x) + 3.2,
        Math.min(_camRayOrigin.z, this.camCurrentPos.z) - 3.2,
        Math.max(_camRayOrigin.z, this.camCurrentPos.z) + 3.2,
        _camBlockerQuery,
      );

      const offsetsR = [0, -0.52, 0.52, 0, 0];
      const offsetsU = [0, 0, 0, -0.35, 0.45];

      for (let i = 0; i < 5; i++) {
        _camSampleOrigin
          .copy(_camRayOrigin)
          .addScaledVector(_camRightVec, offsetsR[i])
          .addScaledVector(_camUpVec, offsetsU[i]);
        _camSampleDir.subVectors(this.camCurrentPos, _camSampleOrigin);
        const sampleDist = _camSampleDir.length();
        if (sampleDist <= 0.25) continue;

        _camSampleDir.divideScalar(sampleDist);
        this.camRaycaster.set(_camSampleOrigin, _camSampleDir);
        this.camRaycaster.near = 0.08;
        this.camRaycaster.far = Math.max(0.15, sampleDist - 0.12);

        _camHitResults.length = 0;
        if (_camBlockerQuery.length > 0) {
          this.camRaycaster.intersectObjects(
            _camBlockerQuery,
            false,
            _camHitResults,
          );
        }
        if (_camDynamicTargets.length > 0) {
          this.camRaycaster.intersectObjects(_camDynamicTargets, true, _camHitResults);
        }

        for (let h = 0; h < _camHitResults.length; h++) {
          const obj = _camHitResults[h].object;
          if (obj instanceof THREE.Mesh && obj.visible) {
            this.markCameraOccludedMesh(obj);
          }
        }
      }
    }

    if (this.fadedCamMeshes.size === 0) return;
    _camRestoreQueue.length = 0;

    this.fadedCamMeshes.forEach((state, mesh) => {
      state.holdTimer = Math.max(0, state.holdTimer - dt);
      const targetAlpha = state.holdTimer > 0 ? 0.16 : 1.0;
      state.alpha = THREE.MathUtils.damp(
        state.alpha,
        targetAlpha,
        state.holdTimer > 0 ? 22 : 12,
        dt,
      );

      if (state.holdTimer <= 0 && state.alpha >= 0.94) {
        mesh.material = state.origMat;
        _camRestoreQueue.push(mesh);
        return;
      }

      const bucket = Math.max(2, Math.min(9, Math.round(state.alpha * 10)));
      if (bucket !== state.lastBucket) {
        state.lastBucket = bucket;
        if (Array.isArray(state.origMat)) {
          mesh.material = state.origMat.map((m) => this.getOccludedMaterial(m, bucket));
        } else {
          mesh.material = this.getOccludedMaterial(state.origMat, bucket);
        }
      }
    });

    for (let i = 0; i < _camRestoreQueue.length; i++) {
      this.fadedCamMeshes.delete(_camRestoreQueue[i]);
    }
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;
    this.worldTimeSeconds += dt;
    this.updateSkyAndLighting();
    const dayInfoNow = this.getDayTimeInfo();
    const isDead = this.hp <= 0;

    // World Banner, Chest Loot & Item Acquired Notice Timers
    if (this.worldBannerTimer > 0) {
      this.worldBannerTimer = Math.max(0, this.worldBannerTimer - dt);
      if (this.worldBannerTimer === 0) {
        this.worldBanner = null;
      }
    }
    if (this.chestLootNoticeTimer > 0) {
      this.chestLootNoticeTimer = Math.max(0, this.chestLootNoticeTimer - dt);
      if (this.chestLootNoticeTimer === 0) {
        this.chestLootNotice = null;
      }
    }
    if (this.itemAcquiredTimer > 0) {
      this.itemAcquiredTimer = Math.max(0, this.itemAcquiredTimer - dt);
      if (this.itemAcquiredTimer === 0) {
        this.itemAcquiredNotice = null;
      }
    }
    if (dayInfoNow.isNight !== this.prevIsNight) {
      this.prevIsNight = dayInfoNow.isNight;
      if (dayInfoNow.isNight) {
        this.nightWaveTimer = 42;
        this.triggerWorldBanner(
          'Night Has Fallen',
          'Monsters move faster, gain HP, and target your structures!',
          'night',
        );
      } else {
        this.triggerWorldBanner(
          `Day ${dayInfoNow.day} Dawn`,
          'Sunlight returns. Biome monsters calm unless approached.',
          'day',
        );
      }
    }
    if (dayInfoNow.isNight && !isDead) {
      this.nightWaveTimer -= dt;
      if (this.nightWaveTimer <= 0) {
        this.nightWaveTimer = 50;
        this.triggerWorldBanner(
          'Night Wave Incoming!',
          'Hordes are converging on your Defense Totems and Base!',
          'wave',
        );
      }
    }

    // Track Biome exploration & wave banners
    const curBiome = biomeAt(this.playerPos.x, this.playerPos.z);
    if (curBiome === 'deep_forest') {
      this.advanceQuest('quest_explore_forest', 1, true);
    } else if (curBiome === 'desert') {
      this.advanceQuest('quest_cross_desert', 1, true);
    }
    if (
      Math.hypot(this.playerPos.x, this.playerPos.z) > 34 &&
      curBiome !== this.prevWaveBiome
    ) {
      this.prevWaveBiome = curBiome;
      const biomeBoss: BossType =
        curBiome === 'grassland' ? 'deer' : curBiome === 'deep_forest' ? 'tree' : 'golem';
      if (!dayInfoNow.isNight && this.bossesDefeated[biomeBoss] === 0) {
        this.triggerWorldBanner(
          `Entering ${BIOMES[curBiome].name}`,
          'Biome monsters awakened! Defeat the region boss to calm daytime waves.',
          'wave',
        );
      }
    }

    // Combat & status timers
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt * 4.5);
      if (this.attackTimer === 0) {
        this.slashMesh.visible = false;
      } else {
        this.materials.slashRing.opacity = this.attackTimer * 0.78;
      }
    }

    // Gentle passive health recovery + accelerated Sanctuary Rest Landing recovery
    const activeTowerSnapshot = this.getActiveTowerHud();
    if (!isDead && this.hp < this.maxHp) {
      this.outOfCombatTimer += dt;
      if (activeTowerSnapshot?.isInRestLanding && !this.bossManager.getActiveBossHud()) {
        this.hp = Math.min(this.maxHp, this.hp + 4.0 * dt);
      } else if (this.outOfCombatTimer > 6.0) {
        this.hp = Math.min(this.maxHp, this.hp + (1.2 + this.stats.vitality * 0.4) * dt);
      }
    }

    // Update 7-floor tower automatic doors, moving/rotating/trap platforms, & trap hazards
    const towerTrapRes = this.world.updateTowers(
      dt,
      this.elapsed,
      this.playerPos,
      this.isGrounded,
      isDead,
    );
    let trapSlowFactor = 1;
    if (!isDead) {
      if (towerTrapRes.slowFactor < 1) {
        trapSlowFactor = towerTrapRes.slowFactor;
      }
      if (this.isGrounded) {
        const carry = this.world.getMovingPlatformDeltaAt(
          this.playerPos.x,
          this.playerPos.z,
          this.playerPos.y,
        );
        const totalDx = carry.dx + towerTrapRes.carryDx + towerTrapRes.pushX;
        const totalDz = carry.dz + towerTrapRes.carryDz + towerTrapRes.pushZ;
        if (totalDx !== 0 || totalDz !== 0) {
          this.playerPos.x += totalDx;
          this.playerPos.z += totalDz;
          this.resolveHorizontalCollisions(this.playerPos);
        }
      } else if (towerTrapRes.pushX !== 0 || towerTrapRes.pushZ !== 0) {
        this.playerPos.x += towerTrapRes.pushX;
        this.playerPos.z += towerTrapRes.pushZ;
        this.resolveHorizontalCollisions(this.playerPos);
      }

      if (towerTrapRes.bounceVy > 0) {
        this.playerVel.y = towerTrapRes.bounceVy;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.trimJumpApplied = true;
        this.jumpImpulse = 1.0;
        this.airJumpsRemaining = Math.min(3, this.getItemCount('jump_feather'));
        this.sound.playJump();
        this.spawnDustBurst(this.playerPos, 7);
      }

      if (towerTrapRes.knockX !== 0 || towerTrapRes.knockZ !== 0) {
        this.playerVel.x += towerTrapRes.knockX;
        this.playerVel.z += towerTrapRes.knockZ;
      }

      if (towerTrapRes.hitDamage > 0 && this.invulnTimer <= 0 && this.hp > 0) {
        const dmgRatio = Math.max(0.05, Math.min(0.85, towerTrapRes.hitDamage / 100));
        const trapDamage = Math.max(1, Math.round(this.maxHp * dmgRatio));
        this.hp = Math.max(0, this.hp - trapDamage);
        this.invulnTimer = 0.75;
        this.damageFlash = 1.0;
        this.outOfCombatTimer = 0;
        if (towerTrapRes.knockY > 0) {
          this.playerVel.y = Math.max(this.playerVel.y, towerTrapRes.knockY);
          this.isGrounded = false;
        }
        this.sound.playPlayerHurt();
        this.spawnDustBurst(this.playerPos, 8);
        if (this.hp <= 0) {
          this.keys = {};
          this.isDragging = false;
          this.jumpHeld = false;
          this.pointerLocked = false;
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
        }
        this.pushHudState();
      }
    }

    // Keyboard directional input (WASD + Arrows)
    const forwardInput = isDead
      ? 0
      : (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
        (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const strafeInput = isDead
      ? 0
      : (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
        (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

    // Camera Q orbit key (KeyE reserved exclusively for Interact!)
    if (this.keys['KeyQ']) {
      this.camYaw += 2.1 * dt;
    }

    const isSprinting = Boolean(
      !isDead &&
        (this.keys['ShiftLeft'] || this.keys['ShiftRight']) &&
        (forwardInput !== 0 || strafeInput !== 0),
    );

    // Camera-relative planar movement axes
    _camForward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    _camRight.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

    _moveDir.set(0, 0, 0);
    _moveDir.addScaledVector(_camForward, forwardInput);
    _moveDir.addScaledVector(_camRight, strafeInput);

    const hasMoveInput = _moveDir.lengthSq() > 0.001;
    if (hasMoveInput) {
      _moveDir.normalize();
    }

    if (hasMoveInput && !isDead) {
      this.walkAccelTimer = Math.min(3.0, this.walkAccelTimer + dt);
    } else {
      this.walkAccelTimer = 0;
    }

    const topSpeedMult = this.getMoveSpeedMultiplier();
    const accelRamp = Math.min(1, this.walkAccelTimer / 3.0);
    this.currentWalkSpeedMult = 1 + (topSpeedMult - 1) * accelRamp;
    const baseWalkSpeed = isSprinting ? 7.8 : 5.8;
    const maxSpeed = baseWalkSpeed * this.currentWalkSpeedMult * trapSlowFactor;
    const accel = this.isGrounded ? 42 : 18;
    const decel = this.isGrounded ? 34 : 5;

    if (hasMoveInput) {
      this.playerVel.x = THREE.MathUtils.damp(
        this.playerVel.x,
        _moveDir.x * maxSpeed,
        accel * 0.25,
        dt,
      );
      this.playerVel.z = THREE.MathUtils.damp(
        this.playerVel.z,
        _moveDir.z * maxSpeed,
        accel * 0.25,
        dt,
      );

      // Smoothly rotate character toward movement direction (shortest angle)
      const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-14 * dt));
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, decel * 0.32, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, decel * 0.32, dt);
    }

    // Coyote time & jump buffer timers + passive inventory Wind Feather air jumps (max 3)
    const maxAirJumps = Math.min(3, this.getItemCount('jump_feather'));
    if (this.isGrounded) {
      this.coyoteTimer = 0.12;
      this.airJumpsRemaining = maxAirJumps;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      if (this.airJumpsRemaining > maxAirJumps) {
        this.airJumpsRemaining = maxAirJumps;
      }
    }
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    // Execute Spacebar Jump (Ground jump + Extra Air Jumps from power-up)
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.playerVel.y = 9.75;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.trimJumpApplied = false;
      this.jumpImpulse = 1.0;
      this.sound.playJump();
      this.spawnDustBurst(this.playerPos, 5);
    } else if (
      this.jumpBufferTimer > 0 &&
      !this.isGrounded &&
      this.airJumpsRemaining > 0
    ) {
      this.airJumpsRemaining -= 1;
      this.playerVel.y = 9.4;
      this.jumpBufferTimer = 0;
      this.trimJumpApplied = false;
      this.jumpImpulse = 1.0;
      this.sound.playJump();
      this.spawnDustBurst(this.playerPos, 7);
    }

    // Variable jump height (short hop when Space released early)
    if (!this.jumpHeld && this.playerVel.y > 3.2 && !this.trimJumpApplied) {
      this.playerVel.y *= 0.62;
      this.trimJumpApplied = true;
    }

    // Apply gravity
    this.playerVel.y -= 24.0 * dt;
    this.playerVel.y = Math.max(this.playerVel.y, -28);

    // Continuous substepped swept integration to prevent horizontal/vertical tunneling at any speed
    const prevGrounded = this.isGrounded;
    const prevVelY = this.playerVel.y;
    const horizDisp = Math.hypot(this.playerVel.x * dt, this.playerVel.z * dt);
    const vertDisp = Math.abs(this.playerVel.y * dt);
    const substeps = Math.min(
      80,
      Math.max(1, Math.ceil(Math.max(horizDisp / 0.1, vertDisp / 0.12))),
    );
    const subDt = dt / substeps;
    let supportY = this.getSurfaceHeightAt(
      this.playerPos.x,
      this.playerPos.z,
      this.playerPos.y,
    );
    let landedThisFrame = false;
    let landedImpactVel = 0;

    for (let step = 0; step < substeps; step++) {
      // 1. Substepped horizontal integration + multi-pass wall push-out
      this.playerPos.x += this.playerVel.x * subDt;
      this.playerPos.z += this.playerVel.z * subDt;
      const preResX = this.playerPos.x;
      const preResZ = this.playerPos.z;
      this.resolveHorizontalCollisions(this.playerPos);

      // Strip inward normal velocity on wall impact so fast movement/knockback slides cleanly along walls
      const pushX = this.playerPos.x - preResX;
      const pushZ = this.playerPos.z - preResZ;
      const pushLen = Math.hypot(pushX, pushZ);
      if (pushLen > 0.0001) {
        const nx = pushX / pushLen;
        const nz = pushZ / pushLen;
        const vn = this.playerVel.x * nx + this.playerVel.z * nz;
        if (vn < 0) {
          this.playerVel.x -= vn * nx;
          this.playerVel.z -= vn * nz;
        }
      }

      // 2. Swept vertical integration (ceiling + floor)
      const prevFootY = this.playerPos.y;
      const nextFootY = prevFootY + this.playerVel.y * subDt;
      const playerHeight = 1.62;

      if (this.playerVel.y > 0) {
        const ceilingY = this.getCeilingHeightAt(
          this.playerPos.x,
          this.playerPos.z,
          prevFootY + playerHeight,
          nextFootY + playerHeight,
        );
        if (ceilingY < Infinity && nextFootY + playerHeight > ceilingY) {
          this.playerPos.y = Math.max(prevFootY - 0.12, ceilingY - playerHeight);
          this.playerVel.y = 0;
        } else {
          this.playerPos.y = nextFootY;
        }
      } else {
        this.playerPos.y = nextFootY;
      }

      // Query floor support using pre-step foot height so fast falls cannot skip past thin floor/roof slabs
      supportY = this.getSurfaceHeightAt(
        this.playerPos.x,
        this.playerPos.z,
        Math.max(prevFootY, this.playerPos.y),
      );

      if (this.playerPos.y <= supportY + 0.01 && this.playerVel.y <= 0.1) {
        if (!this.isGrounded && this.playerVel.y < -3.2) {
          landedThisFrame = true;
          landedImpactVel = Math.min(landedImpactVel, this.playerVel.y);
        }
        this.playerPos.y = supportY;
        this.playerVel.y = 0;
        this.isGrounded = true;
      } else {
        const terrainY = groundHeightAt(this.playerPos.x, this.playerPos.z);
        if (this.playerPos.y < terrainY) {
          this.playerPos.y = terrainY;
          if (this.playerVel.y <= 0.1) {
            if (this.playerVel.y < 0) this.playerVel.y = 0;
            this.isGrounded = true;
          }
        } else if (this.playerPos.y > supportY + 0.14) {
          this.isGrounded = false;
        }
      }
    }

    if (landedThisFrame || (!prevGrounded && this.isGrounded && prevVelY < -3.2)) {
      const impact = Math.max(-landedImpactVel, -prevVelY);
      if (impact > 3.2) {
        this.landingImpulse = THREE.MathUtils.clamp(impact / 13, 0.3, 1.0);
        this.sound.playLand(impact);
        this.spawnDustBurst(this.playerPos, 7);
      }
    }

    // Decay squash/stretch impulses
    this.landingImpulse = THREE.MathUtils.damp(this.landingImpulse, 0, 14, dt);
    this.jumpImpulse = THREE.MathUtils.damp(this.jumpImpulse, 0, 12, dt);

    // Footstep cadence audio
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.isGrounded && horizSpeed > 1.2) {
      this.stepTimer -= dt * (isSprinting ? 1.45 : 1.0);
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.34;
        this.sound.playFootstep(isSprinting);
      }
    } else {
      this.stepTimer = 0.08;
    }

    // Auto-use active hovering hotkey tools (each stacked copy orbits & swings independently)
    this.harvestSoundCooldown = Math.max(0, this.harvestSoundCooldown - dt);
    if (this.activeHarvestHudTimer > 0) {
      this.activeHarvestHudTimer = Math.max(0, this.activeHarvestHudTimer - dt);
      if (this.activeHarvestHudTimer <= 0) {
        this.activeHarvestHud = null;
      }
    }

    const tierInterval: Record<ToolTier, number> = {
      stone: 0.95,
      bronze: 0.78,
      iron: 0.64,
      gold: 0.52,
      diamond: 0.42,
      platinum: 0.34,
    };
    for (let i = 0; i < 4; i++) {
      if (!isDead && this.activeHotkeys[i]) {
        const toolItem = this.getHotkeyItem(i);
        if (toolItem && toolItem.toolKind) {
          const baseInterval = tierInterval[toolItem.toolTier ?? 'stone'];
          const stackCount = Math.max(1, Math.min(MAX_TOOL_STACK, toolItem.quantity));
          const hitInterval = baseInterval / stackCount;
          this.toolSwingPhases[i] = (this.toolSwingPhases[i] + dt / baseInterval) % 1;
          this.toolUseTimers[i] -= dt;
          let hitsThisFrame = 0;
          while (this.toolUseTimers[i] <= 0 && hitsThisFrame < 4) {
            this.toolUseTimers[i] += hitInterval;
            this.performAutoToolHarvest(toolItem);
            hitsThisFrame++;
          }
          if (this.toolUseTimers[i] < 0) {
            this.toolUseTimers[i] = 0;
          }
        }
      } else {
        this.toolSwingPhases[i] = 0;
        this.toolUseTimers[i] = 0;
      }
    }
    this.syncEquippedToolVisual();

    // Update character transform & articulated limbs (hands remain free)
    this.character.root.position.copy(this.playerPos);
    this.character.root.rotation.y = this.playerYaw;
    updateCharacterAnimation(this.character, {
      dt,
      elapsed: this.elapsed,
      horizontalSpeed: horizSpeed,
      verticalVelocity: this.playerVel.y,
      isGrounded: this.isGrounded,
      isSprinting,
      landingImpulse: this.landingImpulse,
      jumpImpulse: this.jumpImpulse,
      attackTimer: this.attackTimer,
    });

    // Position contact shadow right onto surface below player
    const heightAboveSurface = Math.max(0, this.playerPos.y - supportY);
    this.character.contactShadow.position.set(
      this.playerPos.x,
      supportY + 0.025,
      this.playerPos.z,
    );
    const shadowScale = THREE.MathUtils.clamp(1.0 - heightAboveSurface * 0.14, 0.38, 1.0);
    this.character.contactShadow.scale.setScalar(shadowScale);
    this.materials.contactShadow.opacity =
      THREE.MathUtils.clamp(0.62 - heightAboveSurface * 0.14, 0.12, 0.62);

    // Move directional sun/moon shadow frustum with the player for crisp shadows everywhere
    this.sunLight.position.set(
      this.playerPos.x + this.currentSunPos.x,
      this.playerPos.y + this.currentSunPos.y,
      this.playerPos.z + this.currentSunPos.z,
    );
    this.sunLight.target.position.copy(this.playerPos);

    // Animate Boss Altar Sigils, Waterfalls & Windmill Sails
    for (let i = 0; i < this.world.altarSigils.length; i++) {
      const sigil = this.world.altarSigils[i];
      sigil.rotation.z += dt * (0.45 + i * 0.08);
    }
    for (let i = 0; i < this.world.waterfallMeshes.length; i++) {
      const wf = this.world.waterfallMeshes[i];
      wf.scale.x = 1 + Math.sin(this.elapsed * 6.5 + i) * 0.03;
    }
    for (let i = 0; i < this.world.windRotors.length; i++) {
      this.world.windRotors[i].rotation.z += dt * (0.62 + i * 0.08);
    }

    // Desert River Platformer Checkpoints & Falling Hazard
    if (!isDead) {
      for (const cp of DESERT_CHECKPOINTS) {
        const dCp = Math.hypot(this.playerPos.x - cp.x, this.playerPos.z - cp.z);
        if (
          this.isGrounded &&
          dCp <= cp.radius + 0.45 &&
          Math.abs(this.playerPos.y - cp.y) < 1.35 &&
          cp.index > this.desertCheckpointIndex
        ) {
          this.desertCheckpointIndex = cp.index;
          this.world.setActiveDesertCheckpoint(cp.index);
          this.sound.playCollect(2);
          this.spawnDustBurst(this.playerPos, 10);
          this.triggerWorldBanner(
            `River Checkpoint ${cp.index + 1} / ${DESERT_CHECKPOINTS.length}`,
            cp.index === DESERT_CHECKPOINTS.length - 1
              ? 'You crossed the river! Welcome to the Desert.'
              : 'Safe stone activated! Keep jumping across.',
            'checkpoint',
          );
        }
      }

      // Tower Floor Entry: Save Floor Checkpoints (Floors 1-7) & Awaken Wind-Lift Shortcuts (3 / 5 / 7)
      const towerHud = this.getActiveTowerHud();
      if (towerHud) {
        const floorKey = `${towerHud.bossType}:${towerHud.floor}`;
        if (this.lastCheckpointFloorKey !== floorKey && this.isGrounded) {
          this.lastCheckpointFloorKey = floorKey;
          this.bossFloorCheckpoint = {
            bossType: towerHud.bossType,
            towerName: towerHud.towerName,
            floor: towerHud.floor,
            x: this.playerPos.x,
            y: this.playerPos.y,
            z: this.playerPos.z,
          };
          const milestone =
            towerHud.floor >= 7
              ? 7
              : towerHud.floor >= 5
                ? 5
                : towerHud.floor >= 3
                  ? 3
                  : 0;
          let awakenedMilestone = 0;
          if (milestone > (this.towerShortcuts[towerHud.bossType] ?? 0)) {
            this.towerShortcuts[towerHud.bossType] = milestone;
            this.world.syncTowerShortcuts(this.towerShortcuts);
            awakenedMilestone = milestone;
          }
          this.saveGameToStorage();
          if (awakenedMilestone > 0) {
            this.sound.playLevelUp();
          } else {
            this.sound.playCollect(2);
          }
          this.spawnDustBurst(this.playerPos, awakenedMilestone > 0 ? 18 : 10);
          this.triggerWorldBanner(
            awakenedMilestone > 0
              ? `Wind-Lift Shortcut Awakened (Floor ${awakenedMilestone})`
              : towerHud.floor === TOWER_FLOORS
                ? 'Boss Floor Checkpoint Saved'
                : `Floor ${towerHud.floor} Checkpoint Saved`,
            awakenedMilestone > 0
              ? `${towerHud.towerName} · Floor ${awakenedMilestone} Wind-Lift is now active at lower landings!`
              : towerHud.floor === TOWER_FLOORS
                ? `${towerHud.towerName} · Floor ${TOWER_FLOORS} progress saved!`
                : `${towerHud.towerName} · Floor ${towerHud.floor} saved!`,
            awakenedMilestone > 0 ? 'checkpoint' : 'save',
          );
          this.pushHudState();
        }
      } else {
        this.lastCheckpointFloorKey = null;
      }

      if (isInDesertRiverHazard(this.playerPos.x, this.playerPos.y, this.playerPos.z)) {
        this.hp = Math.max(0, this.hp - 20);
        this.damageFlash = 1.0;
        this.invulnTimer = 0.9;
        this.sound.playPlayerHurt();
        if (this.hp > 0) {
          const cp =
            DESERT_CHECKPOINTS[this.desertCheckpointIndex] ?? DESERT_CHECKPOINTS[0];
          this.playerPos.set(cp.x, cp.y + 0.35, cp.z);
          this.playerVel.set(0, 0, 0);
          this.isGrounded = false;
          this.triggerWorldBanner(
            'Fell Into Canyon River! (-20 HP)',
            `Returned to Checkpoint ${cp.index + 1} / ${DESERT_CHECKPOINTS.length}`,
            'checkpoint',
          );
        } else {
          this.keys = {};
          this.isDragging = false;
          this.jumpHeld = false;
          this.pointerLocked = false;
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
        }
        this.pushHudState();
      }
    }

    // Ground resource respawn (harvested trees & boulders remain permanently removed)
    this.resourceRegenTimer += dt;
    if (this.resourceRegenTimer >= 12) {
      this.resourceRegenTimer = 0;
      this.dropManager.scatterGroundResources(26);
    }

    // Update dust particles
    for (const p of this.dustPool) {
      if (p.life > 0) {
        p.life -= dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(Math.exp(-4 * dt));
        const t = Math.max(0, p.life / p.maxLife);
        p.mesh.scale.setScalar(0.3 + (1 - t) * 1.15);
        if (p.life <= 0) {
          p.mesh.visible = false;
        }
      }
    }

    // Update harvest wood & stone chip particles
    for (const p of this.harvestChipPool) {
      if (p.life > 0) {
        p.life -= dt;
        p.vel.y -= p.gravity * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.rotation.x += p.spin.x * dt;
        p.mesh.rotation.y += p.spin.y * dt;
        p.mesh.rotation.z += p.spin.z * dt;
        const t = Math.max(0, p.life / p.maxLife);
        p.mesh.scale.setScalar(Math.max(0.1, t));
        if (p.life <= 0) {
          p.mesh.visible = false;
        }
      }
    }

    // Power-up countdowns & lifesteal per-second sustain budget (max 2.5% maxHp/s)
    this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    const maxLifestealPerSec = Math.max(2, this.maxHp * 0.025);
    this.lifestealHealPool = Math.min(
      maxLifestealPerSec,
      this.lifestealHealPool + maxLifestealPerSec * dt,
    );

    // Update Auto-Cast Skills (Fireball + Boss-dropped Ivory Arrow, Wooden Shuriken, Meteor)
    const tomeBonuses = computeTomeBonuses(this.tomeLevels);
    this.skillManager.update(
      dt,
      this.playerPos,
      this.playerYaw,
      this.unlockedSkills,
      {
        fireball: this.fireballUpgrades,
        ivoryArrow: this.ivoryArrowUpgrades,
        woodenShuriken: this.woodenShurikenUpgrades,
        meteor: this.meteorUpgrades,
      },
      tomeBonuses,
      this.enemyManager,
      this.bossManager,
      isDead,
      this.autoShootEnabled,
      () => {
        this.sound.playFireball();
      },
      (hitPos, defeated, species, expValue, damageDealt) => {
        this.applyLifesteal(damageDealt);
        this.sound.playEnemyHit(defeated);
        this.spawnDustBurst(hitPos, defeated ? 9 : 4);
        if (defeated) {
          this.handleEnemyDefeated(hitPos, species, expValue);
        }
      },
      (hitPos, defeated, bossType, damageDealt) => {
        this.applyLifesteal(damageDealt);
        this.sound.playEnemyHit(defeated);
        this.spawnDustBurst(hitPos, defeated ? 12 : 5);
        if (defeated) {
          this.handleBossDefeated(hitPos, bossType);
        }
      },
    );

    const applyPlayerHit = (dmg: number, hitDir: THREE.Vector3) => {
      if (this.invulnTimer > 0 || this.hp <= 0) return;
      this.hp = Math.max(0, this.hp - dmg);
      this.invulnTimer = 0.85;
      this.damageFlash = 1.0;
      this.outOfCombatTimer = 0;
      this.playerVel.x += hitDir.x * 5.2;
      this.playerVel.z += hitDir.z * 5.2;
      this.sound.playPlayerHurt();
      if (this.hp <= 0) {
        this.keys = {};
        this.isDragging = false;
        this.jumpHeld = false;
        this.pointerLocked = false;
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
      }
      this.pushHudState();
    };

    // Update Biome Enemies (roaming AI, biome & night spawn rules, night structure targeting, Deep Forest dual attacks)
    this.enemyManager.update(
      dt,
      this.elapsed,
      this.playerPos,
      this.level,
      this.camCurrentPos,
      isDead,
      (dmg, hitDir) => {
        if (this.invulnTimer > 0 || this.hp <= 0) return;

        // Jump-stomp from above damages the enemy instead
        if (!this.isGrounded && this.playerVel.y < -1.5) {
          this.playerVel.y = 7.4;
          const stompTarget = this.enemyManager.getEnemies().find((e) => {
            return (
              Math.hypot(
                e.group.position.x - this.playerPos.x,
                e.group.position.z - this.playerPos.z,
              ) <
              e.hitRadius + 0.85
            );
          });
          if (stompTarget) {
            _tmpVec.copy(stompTarget.group.position);
            const defeated = this.enemyManager.damageEnemy(
              stompTarget,
              this.getAttackDamage(),
              hitDir,
              7.5,
            );
            this.sound.playEnemyHit(defeated);
            this.spawnDustBurst(_tmpVec, defeated ? 9 : 4);
            if (defeated) {
              this.handleEnemyDefeated(_tmpVec, stompTarget.species, stompTarget.expValue);
            }
          }
          return;
        }

        applyPlayerHit(dmg, hitDir);
      },
      this.buildingManager,
      this.getDifficultyMultiplier(),
      dayInfoNow.isNight,
      this.bossesDefeated,
      dayInfoNow.day,
      dayInfoNow.phase,
      this.world.colliders,
      this.world.colliderHash,
    );

    // Update Active Biome Boss (percentage damage by difficulty + attack-pattern bonus)
    this.bossManager.update(
      dt,
      this.elapsed,
      this.playerPos,
      this.isGrounded,
      isDead,
      (dmg, hitDir) => {
        applyPlayerHit(dmg, hitDir);
      },
      this.buildingManager,
      this.difficulty,
      this.maxHp,
    );

    // Update Placed Structures (doors, Defense Totems auto-firing, destroyed chest drops) & Build Ghost Preview
    this.buildingManager.update(
      dt,
      this.elapsed,
      this.playerPos,
      this.camCurrentPos,
      this.enemyManager,
      this.bossManager,
      (hitPos, defeated, species, expValue) => {
        this.sound.playEnemyHit(defeated);
        this.spawnDustBurst(hitPos, defeated ? 9 : 4);
        if (defeated) {
          this.handleEnemyDefeated(hitPos, species, expValue);
        }
      },
      (hitPos, defeated, bossType) => {
        this.sound.playEnemyHit(defeated);
        this.spawnDustBurst(hitPos, defeated ? 12 : 5);
        if (defeated) {
          this.handleBossDefeated(hitPos, bossType);
        }
      },
    );

    const destroyedChestDrops = this.buildingManager.drainDestroyedStorageDrops();
    if (destroyedChestDrops.length > 0) {
      for (const batch of destroyedChestDrops) {
        for (const item of batch.items) {
          const def = getItemDefById(item.itemId);
          if (def) {
            this.dropManager.spawnItemDrop(batch.pos, def, item.quantity, 0.35);
          }
        }
      }
    }
    if (
      this.activeStorageId !== null &&
      !this.buildingManager.getStorageById(this.activeStorageId)
    ) {
      this.activeStorageId = null;
    }

    const preview = this.buildingManager.updateGhostPreview(
      this.camera,
      !isDead ? this.selectedBuildKind : null,
      this.buildRotationStep,
      this.selectedBuildKind ? this.canAffordBuild(this.selectedBuildKind) : false,
      this.buildBaseHeightOffset,
      this.utilitySnapEnabled,
    );
    this.buildCanPlace = preview.canPlace;
    this.buildStatusText = preview.statusText;

    const dropCallbacks = {
      onAbsorbExp: (amount: number) => {
        this.grantExp(amount);
        this.sound.playExpPickup();
        this.pushHudState();
      },
      onAbsorbCoin: (amount: number) => {
        this.coins += amount;
        this.sound.playCoinPickup();
        this.pushHudState();
      },
      onActivatePowerUp: (type: 'magnet' | 'heal') => {
        if (type === 'magnet') {
          this.magnetTimer = 6.5;
        } else {
          this.hp = Math.min(this.maxHp, this.hp + 35);
        }
        this.sound.playPowerUp();
        this.spawnDustBurst(this.playerPos, 10);
        this.pushHudState();
      },
      onCollectItem: (def: MonsterItemDef, quantity: number) => {
        const accepted = this.addInventoryItem(def, quantity);
        if (accepted) {
          this.sound.playItemPickup();
          if (
            def.itemId === 'wood_log' ||
            def.itemId === 'stone' ||
            def.itemId === 'wild_herb'
          ) {
            this.advanceQuest('quest_gather_forage', quantity);
          }
        }
        return accepted;
      },
      onUnlockSkill: (skillId: 'fireball' | 'ivory_arrow' | 'wooden_shuriken' | 'meteor') => {
        const alreadyUnlocked = this.unlockedSkills[skillId];
        this.unlockedSkills[skillId] = true;
        this.sound.playLevelUp();
        this.spawnDustBurst(this.playerPos, 12);
        if (!alreadyUnlocked) {
          const skillMeta: Record<string, { title: string; desc: string; hex: string }> = {
            ivory_arrow: {
              title: 'Skill Learned: Ivory Arrow!',
              desc: 'Burst volley of piercing ivory arrows with Crit Overflow.',
              hex: '#f59e0b',
            },
            wooden_shuriken: {
              title: 'Skill Learned: Wooden Shuriken!',
              desc: 'Rapid shurikens thrown in straight lines that ricochet between foes.',
              hex: '#22c55e',
            },
            meteor: {
              title: 'Skill Learned: Meteor!',
              desc: 'Calls down devastating sky meteors with AoE shockwaves & Crit Overflow.',
              hex: '#38bdf8',
            },
            fireball: {
              title: 'Skill Learned: Fireball!',
              desc: 'Blazing ember spheres fired in straight paths at nearby monsters.',
              hex: '#f97316',
            },
          };
          const meta = skillMeta[skillId];
          if (meta) {
            this.triggerUnlockCelebration(
              'skill',
              meta.title,
              'New Active Combat Skill',
              meta.desc,
              meta.hex,
            );
          }
        }
        this.pushHudState();
      },
    };

    // Update World & Tower Treasure Chests (lid open animations & beacon pulse)
    this.chestManager.update(dt, this.elapsed, this.playerPos);

    // Update Ground Drops (EXP orbs, coins, magnet/heal power-ups, monster & resource items)
    this.dropManager.update(
      dt,
      this.elapsed,
      this.playerPos,
      this.magnetTimer > 0,
      isDead,
      dropCallbacks,
      this.getItemCount('jump_feather') < 3,
    );

    // Update Active Auto-Loot Pet Companion
    this.petManager.update(
      dt,
      this.elapsed,
      this.playerPos,
      this.playerYaw,
      isDead,
      this.getItemCount('jump_feather') < 3,
      this.dropManager,
      dropCallbacks,
    );

    // Animate & check Collectible Sun Shards
    for (const shard of this.world.shards) {
      if (shard.collected) continue;
      shard.group.position.y =
        shard.basePosition.y + Math.sin(this.elapsed * 2.3 + shard.phase) * 0.16;
      shard.coreMesh.rotation.y += dt * 1.45;
      shard.ringMesh.rotation.z += dt * 1.8;
      shard.ringMesh.rotation.y -= dt * 0.9;

      // Pickup check against player torso center
      _tmpVec.set(this.playerPos.x, this.playerPos.y + 0.95, this.playerPos.z);
      if (!isDead && _tmpVec.distanceTo(shard.group.position) < 1.15) {
        shard.collected = true;
        shard.group.visible = false;
        this.shardsCollected++;
        this.hp = Math.min(this.maxHp, this.hp + 20);
        this.grantExp(25);
        this.sound.playCollect(this.shardsCollected - 1);
        this.spawnDustBurst(shard.group.position, 8);
        this.pushHudState();
      }
    }

    // Smooth Third-Person Follow Camera with terrain clearance & unrestricted look-up
    let effDist = this.camDistance;
    let horizDist = Math.cos(this.camPitch) * effDist;
    let vertOffset = Math.sin(this.camPitch) * effDist + 1.45;
    let desiredX = this.playerPos.x + Math.sin(this.camYaw) * horizDist;
    let desiredZ = this.playerPos.z + Math.cos(this.camYaw) * horizDist;
    let desiredY = this.playerPos.y + vertOffset;
    let minCamY = groundHeightAt(desiredX, desiredZ) + 0.45;

    if (desiredY < minCamY && this.camPitch < 0) {
      const lookUpT = THREE.MathUtils.clamp(-this.camPitch / 1.45, 0, 1);
      effDist = THREE.MathUtils.lerp(
        this.camDistance,
        Math.min(this.camDistance, 2.0),
        lookUpT,
      );
      horizDist = Math.cos(this.camPitch) * effDist;
      vertOffset = Math.sin(this.camPitch) * effDist + 1.45;
      desiredX = this.playerPos.x + Math.sin(this.camYaw) * horizDist;
      desiredZ = this.playerPos.z + Math.cos(this.camYaw) * horizDist;
      desiredY = this.playerPos.y + vertOffset;
      minCamY = groundHeightAt(desiredX, desiredZ) + 0.45;
    }

    if (desiredY < minCamY) {
      desiredY = minCamY;
    }

    _desiredCamPos.set(desiredX, desiredY, desiredZ);

    const baseLookY = this.playerPos.y + 1.35;
    const pitchLiftY =
      this.camPitch < 0
        ? desiredY + Math.sin(-this.camPitch) * effDist
        : baseLookY;

    _lookTarget.set(
      this.playerPos.x,
      Math.max(baseLookY, pitchLiftY),
      this.playerPos.z,
    );

    this.camCurrentPos.x = THREE.MathUtils.damp(this.camCurrentPos.x, _desiredCamPos.x, 11, dt);
    this.camCurrentPos.y = THREE.MathUtils.damp(this.camCurrentPos.y, _desiredCamPos.y, 10, dt);
    this.camCurrentPos.z = THREE.MathUtils.damp(this.camCurrentPos.z, _desiredCamPos.z, 11, dt);

    this.camCurrentLook.x = THREE.MathUtils.damp(this.camCurrentLook.x, _lookTarget.x, 14, dt);
    this.camCurrentLook.y = THREE.MathUtils.damp(this.camCurrentLook.y, _lookTarget.y, 12, dt);
    this.camCurrentLook.z = THREE.MathUtils.damp(this.camCurrentLook.z, _lookTarget.z, 14, dt);

    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
    this.updateCameraOcclusion(dt);
    this.updatePooledPointLights();

    // Subtle dynamic FOV boost when sprinting
    const targetFov =
      isSprinting && horizSpeed > 7 ? this.settings.fov + 6 : this.settings.fov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    // Throttled HUD updates (10 Hz)
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.1) {
      this.hudThrottle = 0;
      this.pushHudState();
    }
  }

  private performAutoToolHarvest(tool: InventorySlotItem): void {
    const kind = tool.toolKind;
    if (!kind) return;
    const tier = tool.toolTier ?? 'stone';
    const yieldBonus =
      tier === 'platinum'
        ? 4
        : tier === 'diamond'
          ? 3
          : tier === 'gold' || tier === 'iron'
            ? 2
            : 1;

    if (kind === 'axe' || kind === 'pickaxe') {
      const targetKind = kind === 'axe' ? 'tree' : 'rock';
      let nearestNode: (typeof this.world.harvestNodes)[number] | null = null;
      let bestDist = 4.0;
      for (const node of this.world.harvestNodes) {
        if (node.kind !== targetKind || node.removed) continue;
        const d = Math.hypot(
          node.x - this.playerPos.x,
          node.z - this.playerPos.z,
        );
        if (d < bestDist + node.radius * 0.45) {
          bestDist = d;
          nearestNode = node;
        }
      }
      if (!nearestNode) return;

      const nodeDmg = getToolNodeDamage(tier);
      const felled = this.world.damageHarvestNode(nearestNode, nodeDmg);
      this.activeHarvestHud = {
        kind: targetKind,
        biome: nearestNode.biome,
        hp: nearestNode.hp,
        maxHp: nearestNode.maxHp,
        toolDamage: nodeDmg,
      };
      this.activeHarvestHudTimer = felled ? 0.85 : 1.75;

      if (this.harvestSoundCooldown <= 0) {
        this.sound.playAttack();
        this.harvestSoundCooldown = 0.08;
      }

      const nodePos = new THREE.Vector3(
        nearestNode.x,
        nearestNode.y + 0.85,
        nearestNode.z,
      );
      this.spawnHarvestParticles(
        nodePos,
        targetKind === 'tree' ? 'wood' : 'stone',
        felled ? 14 : 4,
      );

      if (!felled) {
        this.pushHudState();
        return;
      }

      this.advanceQuest('quest_harvest_nodes', 1);
      this.spawnDustBurst(nodePos, 6);

      if (targetKind === 'tree') {
        const bonusLogs = Math.random() < 0.65 ? yieldBonus : 0;
        this.addInventoryItem(RESOURCE_ITEMS.wood_log, 10 + bonusLogs);
      } else {
        this.addInventoryItem(RESOURCE_ITEMS.stone, 10);
        const oreRoll = Math.random();
        if (
          (tier === 'diamond' || tier === 'platinum') &&
          oreRoll < 0.25
        ) {
          this.addInventoryItem(RESOURCE_ITEMS.platinum_ore, 1);
        } else if (
          (tier === 'gold' || tier === 'diamond' || tier === 'platinum') &&
          oreRoll < 0.48
        ) {
          this.addInventoryItem(RESOURCE_ITEMS.diamond_gem, 1);
        } else if (
          (tier === 'iron' ||
            tier === 'gold' ||
            tier === 'diamond' ||
            tier === 'platinum') &&
          oreRoll < 0.68
        ) {
          this.addInventoryItem(RESOURCE_ITEMS.gold_ore, 1);
        } else if (oreRoll < 0.82) {
          this.addInventoryItem(RESOURCE_ITEMS.iron_ore, 1);
        } else {
          this.addInventoryItem(RESOURCE_ITEMS.bronze_ore, 1);
        }
      }
      this.sound.playItemPickup();
      return;
    }

    if (kind === 'hoe') {
      this.spawnDustBurst(this.playerPos, 3);
      const roll = Math.random();
      if (roll < 0.45) {
        this.addInventoryItem(RESOURCE_ITEMS.wild_herb, 1);
        if (this.harvestSoundCooldown <= 0) {
          this.sound.playItemPickup();
          this.harvestSoundCooldown = 0.08;
        }
      } else if (roll < 0.68) {
        this.addInventoryItem(RESOURCE_ITEMS.wood_log, 1);
        if (this.harvestSoundCooldown <= 0) {
          this.sound.playItemPickup();
          this.harvestSoundCooldown = 0.08;
        }
      }
    } else if (kind === 'shovel') {
      this.spawnDustBurst(this.playerPos, 3);
      const roll = Math.random();
      if (roll < 0.3) {
        this.addInventoryItem(RESOURCE_ITEMS.stone, 2);
        if (this.harvestSoundCooldown <= 0) {
          this.sound.playItemPickup();
          this.harvestSoundCooldown = 0.08;
        }
      } else if (roll < 0.55) {
        this.addInventoryItem(RESOURCE_ITEMS.bronze_ore, 1);
        if (this.harvestSoundCooldown <= 0) {
          this.sound.playItemPickup();
          this.harvestSoundCooldown = 0.08;
        }
      } else if (roll < 0.72) {
        this.addInventoryItem(RESOURCE_ITEMS.gold_ore, 1);
        if (this.harvestSoundCooldown <= 0) {
          this.sound.playItemPickup();
          this.harvestSoundCooldown = 0.08;
        }
      } else if (roll < 0.86) {
        this.coins += yieldBonus;
        if (this.harvestSoundCooldown <= 0) {
          this.sound.playCoinPickup();
          this.harvestSoundCooldown = 0.08;
        }
        this.pushHudState();
      }
    } else if (kind === 'watering_can') {
      this.spawnDustBurst(this.playerPos, 3);
      if (this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + yieldBonus * 2);
      }
      if (Math.random() < 0.35) {
        this.addInventoryItem(RESOURCE_ITEMS.wild_herb, 1);
        if (this.harvestSoundCooldown <= 0) {
          this.sound.playItemPickup();
          this.harvestSoundCooldown = 0.08;
        }
      }
      this.pushHudState();
    }
  }

  private pushHudState(): void {
    const speed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const isSprinting = Boolean(
      (this.keys['ShiftLeft'] || this.keys['ShiftRight']) && speed > 6.5,
    );
    const currentBiome = biomeAt(this.playerPos.x, this.playerPos.z);
    const hotkeys: HotkeySlotView[] = this.hotkeyItemUids.map((uid, idx) => {
      const item = uid
        ? (this.inventory.find((s) => s !== null && s.uid === uid) ?? null)
        : null;
      return {
        slotIndex: idx,
        itemUid: item ? uid : null,
        item,
        isActive: this.activeHotkeys[idx] && item !== null,
      };
    });

    const tomeBonuses = computeTomeBonuses(this.tomeLevels);
    const activeStorage =
      this.activeStorageId !== null
        ? this.buildingManager.getStorageById(this.activeStorageId)
        : null;

    const quests: QuestHudEntry[] = QUEST_DEFS.map((q) => {
      const progress = Math.min(q.targetCount, this.questProgress[q.id] ?? 0);
      return {
        id: q.id,
        title: q.title,
        category: q.category,
        description: q.description,
        objectiveLabel: q.objectiveLabel,
        progress,
        targetCount: q.targetCount,
        completed: progress >= q.targetCount,
        claimed: Boolean(this.questClaimed[q.id]),
        rewardCoins: q.rewardCoins,
        rewardExp: q.rewardExp,
      };
    });

    this.onHudUpdate({
      shardsCollected: this.shardsCollected,
      totalShards: this.world.shards.length,
      isGrounded: this.isGrounded,
      isSprinting,
      speed,
      altitude: this.playerPos.y,
      pointerLocked: this.pointerLocked,
      timeOfDay: this.timeOfDay,
      dayInfo: this.getDayTimeInfo(),
      currentBiome,
      currentBiomeName: BIOMES[currentBiome].name,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      playerYaw: this.playerYaw,
      nearbyAltar: this.getNearbyAltar(),
      bossLastSummonDay: { ...this.bossLastSummonDay },
      activeBoss: this.bossManager.getActiveBossHud(),
      bossesDefeated: { ...this.bossesDefeated },
      activeTower: this.getActiveTowerHud(),
      selectedBuildKind: this.selectedBuildKind,
      buildCanPlace: this.buildCanPlace,
      buildStatusText: this.buildStatusText,
      buildBaseHeightOffset: this.buildBaseHeightOffset,
      utilitySnapEnabled: this.utilitySnapEnabled,
      placedStructuresCount: this.buildingManager.getStructures().length,
      nearbyTotem: this.buildingManager.getNearbyTotem(this.playerPos),
      nearbyStorage: this.buildingManager.getNearbyStorage(this.playerPos),
      activeStorage,
      nearbyBed: this.buildingManager.getNearbyBed(this.playerPos),
      nearbyLampPost: this.buildingManager.getNearbyLampPost(this.playerPos),
      nearbyUpgradeableStructure: this.buildingManager.getNearbyUpgradeableStructure(
        this.playerPos,
        false,
      ),
      nearbyMerchant: this.getNearbyMerchant(),
      merchantCoords: MERCHANT_INFO,
      nearbyQuestNpc: this.getNearbyQuestNpc(),
      questNpcCoords: QUEST_NPC_INFO,
      nearbyInteractable: this.getPriorityInteractable(),
      quests,
      tomeLevels: { ...this.tomeLevels },
      tomeBonuses,
      ownedPets: { ...this.ownedPets },
      activePetId: this.activePetId,
      activeCharacterId: this.activeCharacterId,
      unlockedCharacters: { ...this.unlockedCharacters },
      characterUnlockNotice: this.characterUnlockNotice,
      unlockCelebration: this.unlockCelebration ? { ...this.unlockCelebration } : null,
      worldBanner: this.worldBanner ? { ...this.worldBanner } : null,
      chestLootNotice: this.chestLootNotice
        ? { ...this.chestLootNotice, items: [...this.chestLootNotice.items] }
        : null,
      itemAcquiredNotice: this.itemAcquiredNotice
        ? { ...this.itemAcquiredNotice }
        : null,
      desertCheckpointIndex: this.desertCheckpointIndex,
      totalDesertCheckpoints: DESERT_CHECKPOINTS.length,
      bossFloorCheckpoint: this.bossFloorCheckpoint
        ? { ...this.bossFloorCheckpoint }
        : null,
      towerShortcuts: { ...this.towerShortcuts },
      coins: this.coins,
      magnetTimer: this.magnetTimer,
      airJumpsRemaining: this.airJumpsRemaining,
      maxAirJumps: Math.min(3, this.getItemCount('jump_feather')),
      inventory: [...this.inventory],
      inventoryCapacity: this.inventory.length,
      hotkeys,
      hotkeyBindings: { ...this.hotkeyBindings },
      activeHarvestNode: this.activeHarvestHud ? { ...this.activeHarvestHud } : null,
      gameMode: this.gameMode,
      difficulty: this.difficulty,
      autoShootEnabled: this.autoShootEnabled,
      settings: { ...this.settings },
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      exp: this.exp,
      expToNext: this.expToNext,
      level: this.level,
      skillPoints: this.skillPoints,
      stats: { ...this.stats },
      attackDamage: this.getAttackDamage(),
      moveSpeedMultiplier: this.getMoveSpeedMultiplier(),
      currentWalkSpeedMultiplier: this.currentWalkSpeedMult,
      expMultiplier: this.getExpMultiplier(),
      enemiesDefeated: this.enemiesDefeated,
      activeEnemies: this.enemyManager.getActiveCount(),
      elapsedSeconds: Math.floor(this.elapsed),
      threatLevel: 1 + Math.floor(this.elapsed / 30),
      isDead: this.hp <= 0,
      damageFlash: this.damageFlash,
      isPaused: this.isPaused,
      unlockedSkills: { ...this.unlockedSkills },
      fireballUpgrades: { ...this.fireballUpgrades },
      fireballStats: computeFireballStats(this.fireballUpgrades, tomeBonuses),
      ivoryArrowUpgrades: { ...this.ivoryArrowUpgrades },
      ivoryArrowStats: computeIvoryArrowStats(this.ivoryArrowUpgrades, tomeBonuses),
      woodenShurikenUpgrades: { ...this.woodenShurikenUpgrades },
      woodenShurikenStats: computeWoodenShurikenStats(
        this.woodenShurikenUpgrades,
        tomeBonuses,
      ),
      meteorUpgrades: { ...this.meteorUpgrades },
      meteorStats: computeMeteorStats(this.meteorUpgrades, tomeBonuses),
      autoLearnSkills: this.autoLearnSkills,
      skillPatternLabels: this.formatSkillPatternLabels(),
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      // Clamp dt so tab-switching never causes huge physics jumps
      const dt = Math.min(rawDt, 0.05);

      if (!this.isPaused && !this.unlockCelebration) {
        this.stepSimulation(dt);
      }
      const dayInfo = this.getDayTimeInfo();
      this.music.update({
        biome: biomeAt(this.playerPos.x, this.playerPos.z),
        isNight: dayInfo.isNight,
        hasActiveBoss: this.bossManager.getActiveBossHud() !== null,
        isOnBossFloor: this.getActiveTowerHud()?.floor === TOWER_FLOORS,
        isPaused: this.isPaused || this.hasOpenModal || this.unlockCelebration !== null,
        isDead: this.hp <= 0,
      });
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public releaseCaptureForEscape(): void {
    this.keys = {};
    this.isDragging = false;
    this.jumpHeld = false;
    this.pointerLocked = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.pushHudState();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    this.restoreCameraOccludedMeshes();
    this.occludedMatMap.forEach((byBucket) => {
      byBucket.forEach((mat) => mat.dispose());
      byBucket.clear();
    });
    this.occludedMatMap.clear();
    this.sound.dispose();
    this.music.dispose();
    this.dustGeo.dispose();
    this.harvestChipGeo.dispose();
    this.harvestChipPool.forEach((p) => {
      if (p.mesh.material instanceof THREE.Material) {
        p.mesh.material.dispose();
      }
    });
    this.slashGeo.dispose();
    this.petManager.dispose();
    this.chestManager.dispose();
    this.enemyManager.dispose();
    this.bossManager.dispose();
    this.buildingManager.dispose();
    this.dropManager.dispose();
    this.skillManager.dispose();
    this.character.dispose();
    this.world.dispose();
    this.materials.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
