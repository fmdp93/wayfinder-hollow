/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Archive,
  ArrowDownToLine,
  ArrowUpDown,
  Backpack,
  Bed,
  Building2,
  Check,
  Coins,
  Flame,
  Gamepad2,
  Hammer,
  Keyboard,
  LampFloor,
  Lock,
  Magnet,
  Map as MapIcon,
  Menu,
  Moon,
  Music,
  PackageOpen,
  Plus,
  RotateCcw,
  RotateCw,
  ScrollText,
  Settings,
  Shield,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Store,
  Sun,
  Terminal,
  Trophy,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
  Trash2,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  BrassCornerFiligree,
  BrassDivider,
  FolioModal,
} from './components/FolioUI';
import {
  BuildIcon,
  ItemIcon,
  PetIcon,
  SkillIcon,
  TomeIcon,
} from './components/ItemIcon';
import { BUILD_RECIPES, getBuildRecipe } from './game/building';
import { GameEngine } from './game/GameEngine';
import { BOSS_SKILL_DROPS, CRAFT_RECIPES } from './game/items';
import {
  CHARACTER_DEFS,
  DEFAULT_HOTKEY_BINDINGS,
  HOTKEY_ACTION_LABELS,
  PET_DEFS,
  SHOP_SUPPLIES,
  TOME_DEFS,
  formatKeyCodeLabel,
  getCharacterDef,
  getItemSellPrice,
  getPetDef,
  getTomeUpgradeCost,
  MAX_LIFESTEAL_RANK,
} from './game/progression';
import {
  BOSS_ALTARS,
  DESERT_CHECKPOINTS,
  DESERT_RIVER_CENTER_X,
  DESERT_STEPPING_STONES,
  MERCHANT_INFO,
  QUEST_NPC_INFO,
  WORLD_LAKES,
  WORLD_PLAYABLE_LIMIT,
} from './game/terrain';
import {
  BuildCategory,
  BuildPieceDef,
  BuildPieceKind,
  CharacterId,
  DifficultyLevel,
  FireballUpgradeKey,
  GameHUDState,
  GameMode,
  HotkeyAction,
  InventorySlotItem,
  IvoryArrowUpgradeKey,
  MAX_SKILL_QUANTITY_LEVEL,
  MAX_TOOL_STACK,
  MeteorUpgradeKey,
  PetDef,
  PetId,
  ShopSupplyDef,
  SkillId,
  StatKey,
  TimeOfDay,
  TomeDef,
  TomeKey,
  ToolTier,
  WoodenShurikenUpgradeKey,
} from './game/types';

interface NavigatorKeyboardLock {
  lock?: (keyCodes?: string[]) => Promise<void>;
  unlock?: () => void;
}

const LOCKED_GAME_KEYS = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'Space',
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'Tab',
  'Escape',
  'KeyR',
  'KeyE',
  'KeyB',
  'KeyI',
  'KeyK',
  'KeyQ',
  'KeyM',
  'KeyH',
  'KeyC',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
];

const BROWSER_GUARDED_CTRL_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyR',
  'KeyE',
  'KeyB',
  'KeyI',
  'KeyK',
  'KeyQ',
  'KeyM',
  'KeyH',
  'KeyC',
  'Space',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
]);

const INITIAL_HUD: GameHUDState = {
  shardsCollected: 0,
  totalShards: 10,
  isGrounded: true,
  isSprinting: false,
  speed: 0,
  altitude: 0,
  pointerLocked: false,
  timeOfDay: 'golden',
  dayInfo: {
    day: 1,
    hour24: 6.9,
    timeFormatted: '6:56 AM',
    phase: 'Dawn',
    isNight: false,
  },
  currentBiome: 'grassland',
  currentBiomeName: 'Grassland',
  playerX: 0,
  playerZ: 2.5,
  playerYaw: Math.PI,
  nearbyAltar: null,
  bossLastSummonDay: { tree: 0, deer: 0, golem: 0 },
  activeBoss: null,
  bossesDefeated: { tree: 0, deer: 0, golem: 0 },
  activeTower: null,
  towerShortcuts: { deer: 0, tree: 0, golem: 0 },
  selectedBuildKind: null,
  buildCanPlace: false,
  buildStatusText: '',
  buildBaseHeightOffset: 0,
  utilitySnapEnabled: true,
  placedStructuresCount: 0,
  nearbyTotem: null,
  nearbyStorage: null,
  activeStorage: null,
  nearbyBed: null,
  nearbyLampPost: null,
  nearbyUpgradeableStructure: null,
  nearbyMerchant: null,
  merchantCoords: MERCHANT_INFO,
  nearbyQuestNpc: null,
  questNpcCoords: QUEST_NPC_INFO,
  nearbyInteractable: null,
  quests: [],
  tomeLevels: {
    lifesteal: 0,
    attack_speed: 0,
    crit_chance: 0,
    damage: 0,
    exp: 0,
  },
  tomeBonuses: {
    lifestealPct: 0,
    attackSpeedMult: 1,
    critChanceBonus: 0,
    damageMult: 1,
    expMultBonus: 0,
  },
  ownedPets: {
    tiger: false,
    dog: false,
    cat: false,
    bat: false,
    panda: false,
  },
  activePetId: null,
  activeCharacterId: 'wayfinder',
  unlockedCharacters: {
    wayfinder: true,
    warden: false,
    astral: false,
    bastion: false,
  },
  characterUnlockNotice: null,
  unlockCelebration: null,
  worldBanner: null,
  chestLootNotice: null,
  itemAcquiredNotice: null,
  desertCheckpointIndex: 0,
  totalDesertCheckpoints: DESERT_CHECKPOINTS.length,
  bossFloorCheckpoint: null,
  coins: 0,
  magnetTimer: 0,
  airJumpsRemaining: 0,
  maxAirJumps: 0,
  inventory: Array.from({ length: 25 }, () => null),
  inventoryCapacity: 25,
  hotkeys: [0, 1, 2, 3].map((slotIndex) => ({
    slotIndex,
    itemUid: null,
    item: null,
    isActive: false,
  })),
  hotkeyBindings: { ...DEFAULT_HOTKEY_BINDINGS },
  activeHarvestNode: null,
  gameMode: 'survival',
  difficulty: 'normal',
  autoShootEnabled: true,
  settings: {
    mouseSensitivity: 1.0,
    fov: 58,
    shadowsEnabled: true,
    audioVolume: 1.0,
    musicVolume: 0.55,
    musicEnabled: true,
    muted: false,
  },
  hp: 100,
  maxHp: 100,
  exp: 0,
  expToNext: 100,
  level: 1,
  skillPoints: 1,
  stats: {
    vitality: 1,
    strength: 1,
    agility: 1,
    spirit: 1,
  },
  attackDamage: 20,
  moveSpeedMultiplier: 1,
  currentWalkSpeedMultiplier: 1,
  expMultiplier: 1,
  enemiesDefeated: 0,
  activeEnemies: 0,
  elapsedSeconds: 0,
  threatLevel: 1,
  isDead: false,
  damageFlash: 0,
  isPaused: false,
  unlockedSkills: {
    fireball: true,
    ivory_arrow: false,
    wooden_shuriken: false,
    meteor: false,
  },
  fireballUpgrades: {
    quantity: 1,
    damage: 1,
    size: 1,
  },
  fireballStats: {
    fireRate: 1,
    interval: 1,
    quantity: 1,
    damage: 22,
    radius: 0.22,
    maxTargets: 1,
  },
  ivoryArrowUpgrades: {
    quantity: 1,
    critChance: 1,
    size: 1,
    critDamage: 1,
  },
  ivoryArrowStats: {
    fireRate: 1 / 1.35,
    interval: 1.35,
    quantity: 2,
    baseDamage: 18,
    critChance: 0.2,
    critMultiplier: 1.8,
    effectiveCritMultiplier: 1.8,
    overflowBonusPct: 0,
    radius: 0.36,
  },
  woodenShurikenUpgrades: {
    quantity: 1,
    bounce: 1,
    damage: 1,
  },
  woodenShurikenStats: {
    fireRate: 1.05,
    interval: 1 / 1.05,
    quantity: 1,
    bounces: 1,
    damage: 18,
  },
  meteorUpgrades: {
    quantity: 1,
    size: 1,
    damage: 1,
    critChance: 1,
  },
  meteorStats: {
    fireRate: 1 / 2.4,
    interval: 2.4,
    quantity: 1,
    blastRadius: 1.35,
    damage: 44,
    critChance: 0.22,
    critMultiplier: 2.0,
    effectiveCritMultiplier: 2.0,
    overflowBonusPct: 0,
  },
  autoLearnSkills: false,
  skillPatternLabels: [],
};

const TIME_OPTIONS: Array<{ id: TimeOfDay; label: string }> = [
  { id: 'golden', label: 'Dawn' },
  { id: 'midday', label: 'Midday' },
  { id: 'twilight', label: 'Night' },
];

const TIER_TABS: Array<{ id: ToolTier; label: string }> = [
  { id: 'stone', label: 'Stone' },
  { id: 'bronze', label: 'Bronze' },
  { id: 'iron', label: 'Iron' },
  { id: 'gold', label: 'Gold' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'platinum', label: 'Platinum' },
];

const DIFFICULTY_OPTIONS: Array<{
  id: DifficultyLevel;
  label: string;
  desc: string;
}> = [
  { id: 'easy', label: 'Easy', desc: '0.7× Enemy & Boss stats' },
  { id: 'normal', label: 'Normal', desc: '1.0× Standard balance' },
  { id: 'hard', label: 'Hard', desc: '1.45× Fiercer spawns' },
  { id: 'nightmare', label: 'Nightmare', desc: '2.0× Extreme survival' },
];

const SKILL_META: Array<{
  id: SkillId;
  label: string;
  source: string;
  summary: string;
  accentHex: string;
  accentClass: string;
}> = [
  {
    id: 'fireball',
    label: 'Fireball',
    source: 'Starter Skill',
    summary: 'Auto-fires molten orbs evenly per second toward nearby foes.',
    accentHex: '#fb923c',
    accentClass: 'text-orange-400',
  },
  {
    id: 'ivory_arrow',
    label: 'Ivory Arrow',
    source: 'Giant Deer (Grassland)',
    summary: 'Simultaneous arrow fan; crit above 100% overflows into bonus damage.',
    accentHex: '#fbbf24',
    accentClass: 'text-amber-300',
  },
  {
    id: 'wooden_shuriken',
    label: 'Wooden Shuriken',
    source: 'Giant Tree (Deep Forest)',
    summary: 'Fires evenly per second and ricochets between multiple targets.',
    accentHex: '#4ade80',
    accentClass: 'text-emerald-400',
  },
  {
    id: 'meteor',
    label: 'Meteor',
    source: 'Giant Golem (Desert)',
    summary: 'Drops explosive skyfalls on enemies with AoE critical overflow.',
    accentHex: '#f97316',
    accentClass: 'text-orange-300',
  },
];

type ShopCategoryTab = 'all' | 'tomes' | 'supplies' | 'pets';

type ShopEntryRef =
  | { kind: 'tome'; tome: TomeDef }
  | { kind: 'supply'; supply: ShopSupplyDef }
  | { kind: 'pet'; pet: PetDef }
  | { kind: 'bag'; slot: InventorySlotItem; idx: number };

type TradeDialogState =
  | { kind: 'buy_supply'; supply: ShopSupplyDef; maxQty: number }
  | { kind: 'sell_bag'; slot: InventorySlotItem; idx: number; maxQty: number };

type ModalKind =
  | 'skills'
  | 'inventory'
  | 'build'
  | 'shop'
  | 'quests'
  | 'characters'
  | 'menu'
  | 'none';

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatSpeciesLabel(species?: string): string {
  if (!species) return 'Item';
  return species.charAt(0).toUpperCase() + species.slice(1);
}

function countInventoryItem(
  inventory: Array<InventorySlotItem | null>,
  itemId: string,
): number {
  let total = 0;
  for (const s of inventory) {
    if (s && s.itemId === itemId) total += s.quantity;
  }
  return total;
}

function tomePerRankPct(key: TomeKey): number {
  switch (key) {
    case 'lifesteal':
      return 0.5;
    case 'attack_speed':
      return 12;
    case 'crit_chance':
      return 8;
    case 'damage':
      return 15;
    case 'exp':
      return 20;
  }
}

interface UpgradeButtonProps {
  disabled: boolean;
  isMaxed?: boolean;
  onUpgrade: () => void;
  className?: string;
}

const UpgradeButton: React.FC<UpgradeButtonProps> = ({
  disabled,
  isMaxed = false,
  onUpgrade,
  className,
}) => {
  const isHoldingRef = useRef(false);
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const startTimeRef = useRef(0);
  const lastTriggerTimeRef = useRef(0);
  const animFrameRef = useRef<number | null>(null);

  const stop = useCallback(() => {
    isHoldingRef.current = false;
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (disabled) stop();
  }, [disabled, stop]);

  const start = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      e.preventDefault();
      if (disabledRef.current || isHoldingRef.current) return;
      isHoldingRef.current = true;
      onUpgrade(); // immediate first upgrade

      startTimeRef.current = performance.now();
      lastTriggerTimeRef.current = startTimeRef.current;

      const loop = (now: number) => {
        if (!isHoldingRef.current || disabledRef.current) {
          stop();
          return;
        }

        const heldSeconds = (now - startTimeRef.current) / 1000;

        // Target intervals based on hold duration:
        // t = 0s: ~250ms (~4 upgrades/sec)
        // t = 3s: 100ms (10 upgrades/sec)
        // t = 5s: 50ms (20 upgrades/sec)
        let targetInterval = 250;
        if (heldSeconds >= 5) {
          targetInterval = 50; // 20 upgrades/sec
        } else if (heldSeconds >= 3) {
          const p = (heldSeconds - 3) / 2;
          targetInterval = 100 - p * 50;
        } else if (heldSeconds > 0) {
          const p = heldSeconds / 3;
          targetInterval = 250 - p * 150;
        }

        const timeSinceLast = now - lastTriggerTimeRef.current;
        if (timeSinceLast >= targetInterval) {
          if (!disabledRef.current) {
            onUpgrade();
            lastTriggerTimeRef.current = now;
          } else {
            stop();
            return;
          }
        }

        animFrameRef.current = requestAnimationFrame(loop);
      };

      animFrameRef.current = requestAnimationFrame(loop);
    },
    [onUpgrade, stop],
  );

  useEffect(() => () => stop(), [stop]);

  return (
    <button
      type="button"
      disabled={disabled}
      onMouseDown={start}
      onMouseUp={stop}
      onMouseLeave={stop}
      onTouchStart={start}
      onTouchEnd={stop}
      className={className}
    >
      {isMaxed ? (
        <span>Maxed</span>
      ) : (
        <>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Upgrade</span>
        </>
      )}
    </button>
  );
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<GameHUDState>(INITIAL_HUD);
  const [statsOpen, setStatsOpen] = useState(false);

  const [skillsOpen, setSkillsOpen] = useState(false);
  const [activeSkillTab, setActiveSkillTab] = useState<SkillId>('fireball');
  const [hoveredSkill, setHoveredSkill] = useState<SkillId | null>(null);

  const [questsOpen, setQuestsOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [buildMenuOpen, setBuildMenuOpen] = useState(false);
  const [buildCategory, setBuildCategory] = useState<'all' | BuildCategory>('all');
  const [hoveredBuildPiece, setHoveredBuildPiece] = useState<BuildPieceDef | null>(null);
  const [hoveredSlotIdx, setHoveredSlotIdx] = useState<number | null>(null);
  const [shopOpen, setShopOpen] = useState(false);
  const [charactersOpen, setCharactersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTab, setMenuTab] = useState<'mode' | 'settings' | 'hotkeys' | 'console'>('mode');
  const [rebindingAction, setRebindingAction] = useState<HotkeyAction | null>(null);

  // Shop states
  const [shopCategory, setShopCategory] = useState<ShopCategoryTab>('all');
  const [shopHovered, setShopHovered] = useState<ShopEntryRef | null>(null);
  const [shopSelected, setShopSelected] = useState<ShopEntryRef | null>(null);
  const [tradeDialog, setTradeDialog] = useState<TradeDialogState | null>(null);
  const [tradeQty, setTradeQty] = useState(1);
  const [shopDragItem, setShopDragItem] = useState<
    | { from: 'shop_tome'; tomeKey: TomeKey }
    | { from: 'shop_supply'; supply: ShopSupplyDef }
    | { from: 'shop_pet'; petId: PetId }
    | { from: 'bag'; idx: number }
    | null
  >(null);
  const [shopDropTarget, setShopDropTarget] = useState<'shop' | 'bag' | null>(null);

  // Debug console
  const [consoleInput, setConsoleInput] = useState('');
  const [consoleLogs, setConsoleLogs] = useState<
    Array<{ ok: boolean; text: string }>
  >([
    {
      ok: true,
      text: 'Debug console ready. Try: spawn axe 1000, gamemode creative, difficulty hard, help',
    },
  ]);

  const [mapOpen, setMapOpen] = useState(false);
  const [craftTier, setCraftTier] = useState<ToolTier>('stone');
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [dragSourceSlot, setDragSourceSlot] = useState<number | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [dragOverHotkey, setDragOverHotkey] = useState<number | null>(null);
  const dragSourceHotkeyRef = useRef<number | null>(null);
  const hotkeyDroppedInsideRef = useRef(false);
  const [contextLost, setContextLost] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [keyLockActive, setKeyLockActive] = useState(false);
  const [keyLockStatusNote, setKeyLockStatusNote] = useState<string | null>(null);
  const keyLockActiveRef = useRef(keyLockActive);
  keyLockActiveRef.current = keyLockActive;
  const [deleteFadePhase, setDeleteFadePhase] = useState<'idle' | 'fading' | 'recovering'>('idle');
  const [fadeToBlack, setFadeToBlack] = useState(false);
  const [deleteCountdown, setDeleteCountdown] = useState(3);
  const deleteTimersRef = useRef<number[]>([]);
  const deleteFadePhaseRef = useRef(deleteFadePhase);
  deleteFadePhaseRef.current = deleteFadePhase;

  const storageModalOpen = hud.activeStorage !== null;
  const anyModalOpen =
    skillsOpen ||
    questsOpen ||
    inventoryOpen ||
    buildMenuOpen ||
    shopOpen ||
    charactersOpen ||
    storageModalOpen ||
    menuOpen ||
    deleteFadePhase === 'fading';

  const hotkeyBindingsRef = useRef(hud.hotkeyBindings);
  hotkeyBindingsRef.current = hud.hotkeyBindings;

  const rebindingActionRef = useRef(rebindingAction);
  rebindingActionRef.current = rebindingAction;

  const modalStatesRef = useRef({
    skillsOpen: false,
    questsOpen: false,
    inventoryOpen: false,
    buildMenuOpen: false,
    shopOpen: false,
    charactersOpen: false,
    menuOpen: false,
  });
  modalStatesRef.current = {
    skillsOpen,
    questsOpen,
    inventoryOpen,
    buildMenuOpen,
    shopOpen,
    charactersOpen,
    menuOpen,
  };

  const openModal = (which: ModalKind) => {
    setSkillsOpen(which === 'skills');
    setQuestsOpen(which === 'quests');
    setInventoryOpen(which === 'inventory');
    setBuildMenuOpen(which === 'build');
    setShopOpen(which === 'shop');
    setCharactersOpen(which === 'characters');
    setMenuOpen(which === 'menu');
    setTradeDialog(null);
    setRebindingAction(null);
    setHoveredBuildPiece(null);
    setHoveredSlotIdx(null);
    if (which !== 'none') {
      engineRef.current?.closeActiveStorage();
    }
    engineRef.current?.setModalOpen(which !== 'none');
  };

  const openModalRef = useRef(openModal);
  openModalRef.current = openModal;

  useEffect(() => {
    engineRef.current?.setModalOpen(anyModalOpen);
  }, [anyModalOpen]);

  const enableKeyboardLock = useCallback(async () => {
    const navKb = (
      navigator as Navigator & { keyboard?: NavigatorKeyboardLock }
    ).keyboard;
    let enteredFullscreen = Boolean(document.fullscreenElement);
    if (!enteredFullscreen && document.documentElement.requestFullscreen) {
      try {
        await document.documentElement.requestFullscreen();
        enteredFullscreen = Boolean(document.fullscreenElement);
      } catch {
        enteredFullscreen = false;
      }
    }

    let hardwareLocked = false;
    if (navKb?.lock) {
      try {
        await navKb.lock(LOCKED_GAME_KEYS);
        hardwareLocked = true;
      } catch {
        hardwareLocked = false;
      }
    }

    setKeyLockActive(true);
    if (hardwareLocked && enteredFullscreen) {
      setKeyLockStatusNote('Fullscreen + Keyboard Lock active. Press Shift+Esc to exit fullscreen (Esc opens Menu).');
    } else if (hardwareLocked) {
      setKeyLockStatusNote('Keyboard Lock active. Press Shift+Esc or Unlock Keys to release.');
    } else {
      setKeyLockStatusNote('Hotkey guard active. Press Shift+Esc to exit fullscreen (Esc opens Menu).');
    }
  }, []);

  const exitFullscreenWithShiftEsc = useCallback(() => {
    const navKb = (
      navigator as Navigator & { keyboard?: NavigatorKeyboardLock }
    ).keyboard;
    try {
      navKb?.unlock?.();
    } catch {
      // Ignore if already unlocked
    }
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    setKeyLockActive(false);
    setKeyLockStatusNote(null);
    engineRef.current?.releaseCaptureForEscape();
  }, []);

  const exitFullscreenWithShiftEscRef = useRef(exitFullscreenWithShiftEsc);
  exitFullscreenWithShiftEscRef.current = exitFullscreenWithShiftEsc;

  const releaseKeyboardLockAndEscape = useCallback(() => {
    exitFullscreenWithShiftEsc();
    openModalRef.current('menu');
  }, [exitFullscreenWithShiftEsc]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && keyLockActiveRef.current) {
        const navKb = (
          navigator as Navigator & { keyboard?: NavigatorKeyboardLock }
        ).keyboard;
        try {
          navKb?.unlock?.();
        } catch {
          // Ignore
        }
        setKeyLockActive(false);
        setKeyLockStatusNote(null);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleModal = (target: Exclude<ModalKind, 'none'>) => {
    const isCurrentlyOpen =
      (target === 'skills' && skillsOpen) ||
      (target === 'quests' && questsOpen) ||
      (target === 'inventory' && inventoryOpen) ||
      (target === 'build' && buildMenuOpen) ||
      (target === 'shop' && shopOpen) ||
      (target === 'characters' && charactersOpen) ||
      (target === 'menu' && menuOpen);

    if (target === 'build' && hud.selectedBuildKind !== null) {
      openModal('none');
      engineRef.current?.cancelBuildMode(true);
      return;
    }

    openModal(isCurrentlyOpen ? 'none' : target);
    if (isCurrentlyOpen && target === 'build') {
      engineRef.current?.returnToGameOnly();
    }
  };

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, {
      onHudUpdate: (nextState) => setHud(nextState),
      onContextLost: (lost) => setContextLost(lost),
      onOpenMerchant: () => openModalRef.current('shop'),
      onOpenQuests: () => openModalRef.current('quests'),
      onOpenBuildMenu: () => openModalRef.current('build'),
    });
    engineRef.current = engine;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Custom hotkey rebinding capture
      const pendingRebind = rebindingActionRef.current;
      if (pendingRebind) {
        e.preventDefault();
        e.stopPropagation();
        if (e.code !== 'Escape') {
          engine.updateHotkeyBinding(pendingRebind, e.code);
        }
        setRebindingAction(null);
        return;
      }

      if (e.code === 'Escape' && e.shiftKey && !e.repeat) {
        e.preventDefault();
        e.stopPropagation();
        exitFullscreenWithShiftEscRef.current();
        return;
      }

      const targetTag = (e.target as HTMLElement | null)?.tagName;
      if (
        (targetTag === 'INPUT' || targetTag === 'TEXTAREA') &&
        e.code !== 'Escape'
      ) {
        return;
      }

      if (deleteFadePhaseRef.current === 'fading') {
        e.preventDefault();
        return;
      }

      // Override browser shortcuts (Tab, Ctrl+W/R/S/D/A, Alt combinations) when Keyboard Lock mode is enabled
      if (keyLockActiveRef.current) {
        if (
          e.code === 'Tab' ||
          ((e.ctrlKey || e.metaKey) && BROWSER_GUARDED_CTRL_CODES.has(e.code)) ||
          (e.altKey && e.code !== 'F4')
        ) {
          e.preventDefault();
        }
      }

      const b = hotkeyBindingsRef.current;

      if (e.code === b.map) {
        e.preventDefault();
        setMapOpen(true);
        return;
      }

      if (e.repeat) return;

      if (e.code === 'KeyC') {
        setStatsOpen((prev) => !prev);
      } else if (e.code === b.skills) {
        engine.closeActiveStorage();
        setSkillsOpen((prev) => {
          const next = !prev;
          setQuestsOpen(false);
          setInventoryOpen(false);
          setBuildMenuOpen(false);
          setShopOpen(false);
          setCharactersOpen(false);
          setMenuOpen(false);
          setTradeDialog(null);
          engine.setModalOpen(next);
          return next;
        });
      } else if (e.code === b.quests) {
        engine.closeActiveStorage();
        setQuestsOpen((prev) => {
          const next = !prev;
          setSkillsOpen(false);
          setInventoryOpen(false);
          setBuildMenuOpen(false);
          setShopOpen(false);
          setCharactersOpen(false);
          setMenuOpen(false);
          setTradeDialog(null);
          engine.setModalOpen(next);
          return next;
        });
      } else if (e.code === b.inventory) {
        engine.closeActiveStorage();
        setInventoryOpen((prev) => {
          const next = !prev;
          setSkillsOpen(false);
          setQuestsOpen(false);
          setBuildMenuOpen(false);
          setShopOpen(false);
          setCharactersOpen(false);
          setMenuOpen(false);
          setTradeDialog(null);
          engine.setModalOpen(next);
          return next;
        });
      } else if (e.code === b.build) {
        engine.closeActiveStorage();
        if (engine.cancelBuildMode(true)) {
          setBuildMenuOpen(false);
          engine.setModalOpen(false);
          return;
        }
        const nextBuild = !modalStatesRef.current.buildMenuOpen;
        setBuildMenuOpen(nextBuild);
        setSkillsOpen(false);
        setQuestsOpen(false);
        setInventoryOpen(false);
        setShopOpen(false);
        setCharactersOpen(false);
        setMenuOpen(false);
        setTradeDialog(null);
        engine.setModalOpen(nextBuild);
        if (!nextBuild) {
          engine.returnToGameOnly();
        }
      } else if (e.code === b.heroes) {
        engine.closeActiveStorage();
        setCharactersOpen((prev) => {
          const next = !prev;
          setSkillsOpen(false);
          setQuestsOpen(false);
          setInventoryOpen(false);
          setBuildMenuOpen(false);
          setShopOpen(false);
          setMenuOpen(false);
          setTradeDialog(null);
          engine.setModalOpen(next);
          return next;
        });
      } else if (e.code === 'Escape') {
        const closedStorage = engine.closeActiveStorage();
        setTradeDialog(null);
        const ms = modalStatesRef.current;
        const hadSubModal =
          ms.skillsOpen ||
          ms.questsOpen ||
          ms.inventoryOpen ||
          ms.buildMenuOpen ||
          ms.shopOpen ||
          ms.charactersOpen ||
          closedStorage;

        setSkillsOpen(false);
        setQuestsOpen(false);
        setInventoryOpen(false);
        setBuildMenuOpen(false);
        setShopOpen(false);
        setCharactersOpen(false);

        if (hadSubModal) {
          setMenuOpen(false);
          engine.setModalOpen(false);
          if (ms.buildMenuOpen) {
            engine.returnToGameOnly();
          }
        } else if (ms.menuOpen) {
          setMenuOpen(false);
          engine.setModalOpen(false);
        } else if (
          engine.cancelBuildMode(true) ||
          engine.recentlyCanceledBuildViaPointerLock()
        ) {
          // Pressing Escape while in Build mode cancels building and returns to Game Only mouse-look
          setMenuOpen(false);
          engine.setModalOpen(false);
        } else {
          setMenuOpen(true);
          engine.setModalOpen(true);
        }
      }
    };

    const handleGlobalKeyUp = (e: KeyboardEvent) => {
      if (e.code === hotkeyBindingsRef.current.map) {
        e.preventDefault();
        setMapOpen(false);
      }
    };

    const handleWindowBlur = () => {
      setMapOpen(false);
    };

    const handleGlobalContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    window.addEventListener('keyup', handleGlobalKeyUp);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('contextmenu', handleGlobalContextMenu, { capture: true });

    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
      window.removeEventListener('keyup', handleGlobalKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('contextmenu', handleGlobalContextMenu, { capture: true });
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleToggleMute = () => {
    engineRef.current?.setMuted(!hud.settings.muted);
  };

  const handleToggleMusic = () => {
    engineRef.current?.toggleMusic();
  };

  const handleTimeChange = (preset: TimeOfDay) => {
    engineRef.current?.applyTimeOfDay(preset);
  };

  const handleReset = () => {
    engineRef.current?.resetPlayer();
  };

  const handleRespawnAtBossFloor = () => {
    engineRef.current?.respawnAtBossCheckpoint();
  };

  useEffect(() => {
    return () => {
      for (const id of deleteTimersRef.current) {
        window.clearTimeout(id);
      }
      deleteTimersRef.current = [];
    };
  }, []);

  const handleDeleteSaveWithFade = () => {
    if (deleteFadePhaseRef.current !== 'idle') return;
    for (const id of deleteTimersRef.current) {
      window.clearTimeout(id);
    }
    deleteTimersRef.current = [];

    engineRef.current?.clearSaveStorage();
    openModal('none');
    setMapOpen(false);
    setStatsOpen(false);
    setDeleteCountdown(3);
    setFadeToBlack(false);
    setDeleteFadePhase('fading');

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setFadeToBlack(true);
      });
    });

    const t1 = window.setTimeout(() => setDeleteCountdown(2), 1000);
    const t2 = window.setTimeout(() => setDeleteCountdown(1), 2000);
    const t3 = window.setTimeout(() => {
      engineRef.current?.deleteSaveFile();
      setSelectedSlot(null);
      setActiveSkillTab('fireball');
      setMenuTab('mode');
      setBannerDismissed(false);
      setDeleteFadePhase('recovering');
      setFadeToBlack(false);
    }, 3000);
    const t4 = window.setTimeout(() => {
      setDeleteFadePhase('idle');
    }, 3500);

    deleteTimersRef.current = [t1, t2, t3, t4];
  };

  const handleUpgradeFireball = (upgrade: FireballUpgradeKey) => {
    engineRef.current?.upgradeFireball(upgrade);
  };

  const handleUpgradeIvoryArrow = (upgrade: IvoryArrowUpgradeKey) => {
    engineRef.current?.upgradeIvoryArrow(upgrade);
  };

  const handleUpgradeWoodenShuriken = (upgrade: WoodenShurikenUpgradeKey) => {
    engineRef.current?.upgradeWoodenShuriken(upgrade);
  };

  const handleUpgradeMeteor = (upgrade: MeteorUpgradeKey) => {
    engineRef.current?.upgradeMeteor(upgrade);
  };

  const handleToggleAutoLearnSkills = (enabled: boolean) => {
    engineRef.current?.setAutoLearnSkills(enabled);
  };

  const handleSelectBuildPiece = (kind: BuildPieceKind) => {
    openModal('none');
    engineRef.current?.selectBuildPiece(kind);
  };

  const handleCraftTool = (recipeId: string) => {
    engineRef.current?.craftTool(recipeId);
  };

  const handleToggleHotkey = (hotkeyIdx: number) => {
    engineRef.current?.toggleHotkey(hotkeyIdx);
  };

  const handleDropToHotkey = (hotkeyIdx: number) => {
    const srcHk = dragSourceHotkeyRef.current;
    if (srcHk !== null) {
      hotkeyDroppedInsideRef.current = true;
      dragSourceHotkeyRef.current = null;
      setDragOverHotkey(null);
      if (srcHk !== hotkeyIdx) {
        const srcItem = hud.hotkeys[srcHk]?.item;
        if (srcItem) {
          const invIdx = hud.inventory.findIndex((s) => s?.uid === srcItem.uid);
          if (invIdx >= 0) {
            engineRef.current?.clearHotkey(srcHk);
            engineRef.current?.assignItemToHotkey(invIdx, hotkeyIdx);
          }
        }
      }
      return;
    }
    if (dragSourceSlot === null) return;
    engineRef.current?.assignItemToHotkey(dragSourceSlot, hotkeyIdx);
    setDragSourceSlot(null);
    setDragOverHotkey(null);
  };

  const handleRunDebugCommand = (rawCmd: string) => {
    const trimmed = rawCmd.trim();
    if (!trimmed) return;
    const res = engineRef.current?.executeDebugCommand(trimmed);
    setConsoleLogs((prev) => [
      ...prev.slice(-24),
      { ok: true, text: `> ${trimmed}` },
      { ok: res?.ok ?? false, text: res?.message ?? 'Engine unavailable.' },
    ]);
  };

  const handleConsoleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleRunDebugCommand(consoleInput);
    setConsoleInput('');
  };

  const handleSlotClick = (idx: number) => {
    const clickedItem = hud.inventory[idx];
    if (!clickedItem) {
      setSelectedSlot(null);
      return;
    }
    setSelectedSlot(idx);
  };

  const handleDropSlot = (idx: number, dropAll: boolean) => {
    engineRef.current?.dropInventoryItem(idx, dropAll);
    const current = hud.inventory[idx];
    if (current && (dropAll || current.quantity <= 1)) {
      setSelectedSlot(null);
    }
  };

  const handleSortInventory = () => {
    engineRef.current?.sortInventory();
    setSelectedSlot(null);
  };

  // Shop Buy / Sell helpers with Quantity Dialog
  const openBuySupplyDialog = (supply: ShopSupplyDef) => {
    const maxAffordable =
      supply.kind === 'heal'
        ? hud.coins >= supply.cost && hud.hp < hud.maxHp
          ? 1
          : 0
        : Math.floor(hud.coins / supply.cost);
    if (maxAffordable <= 0) return;
    setTradeQty(1);
    setTradeDialog({
      kind: 'buy_supply',
      supply,
      maxQty: Math.max(1, maxAffordable),
    });
  };

  const openSellBagDialog = (slot: InventorySlotItem, idx: number) => {
    setTradeQty(1);
    setTradeDialog({
      kind: 'sell_bag',
      slot,
      idx,
      maxQty: slot.quantity,
    });
  };

  const handleConfirmTradeDialog = () => {
    if (!tradeDialog) return;
    const qty = Math.max(1, Math.min(tradeDialog.maxQty, Math.floor(tradeQty)));
    if (tradeDialog.kind === 'buy_supply') {
      engineRef.current?.buyShopSupply(tradeDialog.supply.id, qty);
    } else {
      engineRef.current?.sellInventoryItem(tradeDialog.idx, qty);
      setShopSelected(null);
    }
    setTradeDialog(null);
  };

  const handlePurchaseTome = (tomeKey: TomeKey) => {
    engineRef.current?.buyTomeUpgrade(tomeKey);
  };

  const allCollected =
    hud.totalShards > 0 && hud.shardsCollected >= hud.totalShards;

  const hpPercent = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const expPercent = Math.max(
    0,
    Math.min(100, (hud.exp / hud.expToNext) * 100),
  );
  const bossHpPercent = hud.activeBoss
    ? Math.max(
        0,
        Math.min(100, (hud.activeBoss.hp / hud.activeBoss.maxHp) * 100),
      )
    : 0;

  // Dynamic inventory sizing (scales automatically based on what the player carries)
  let highestUsedIdx = -1;
  for (let i = hud.inventory.length - 1; i >= 0; i--) {
    if (hud.inventory[i] !== null) {
      highestUsedIdx = i;
      break;
    }
  }
  const visibleInventorySlots = Math.min(
    hud.inventory.length,
    Math.max(15, Math.ceil((highestUsedIdx + 6) / 5) * 5),
  );
  const usedSlots = hud.inventory.filter(Boolean).length;
  const displaySlotIdx =
    hoveredSlotIdx !== null && hud.inventory[hoveredSlotIdx]
      ? hoveredSlotIdx
      : selectedSlot;
  const inspectedItem: InventorySlotItem | null =
    displaySlotIdx !== null ? hud.inventory[displaySlotIdx] : null;
  const selectedSlotItem: InventorySlotItem | null =
    selectedSlot !== null ? hud.inventory[selectedSlot] : null;

  const tierRecipes = CRAFT_RECIPES.filter((r) => r.tier === craftTier);
  const activeCharacter = getCharacterDef(hud.activeCharacterId);

  const statRows: Array<{
    key: StatKey;
    label: string;
    detail: string;
    perLevel: number;
  }> = [
    {
      key: 'vitality',
      label: 'Vitality',
      detail: `${hud.maxHp} Max HP`,
      perLevel: activeCharacter.growthPerLevel.vitality,
    },
    {
      key: 'strength',
      label: 'Strength',
      detail: `${hud.attackDamage} Attack`,
      perLevel: activeCharacter.growthPerLevel.strength,
    },
    {
      key: 'agility',
      label: 'Agility',
      detail: `Walk ×${hud.currentWalkSpeedMultiplier.toFixed(2)} (Max ×${hud.moveSpeedMultiplier.toFixed(2)} at 3s)`,
      perLevel: activeCharacter.growthPerLevel.agility,
    },
    {
      key: 'spirit',
      label: 'Spirit',
      detail: `${Math.round(hud.expMultiplier * 100)}% EXP`,
      perLevel: activeCharacter.growthPerLevel.spirit,
    },
  ];

  const handleSwitchCharacter = (id: CharacterId) => {
    engineRef.current?.switchCharacter(id);
  };

  const getHotkeyNumberForItem = (uid: string): number | null => {
    const match = hud.hotkeys.find((h) => h.itemUid === uid);
    return match ? match.slotIndex + 1 : null;
  };

  // World Map coordinates: [-380..+380] -> [3%..97%]
  const mapSpan = WORLD_PLAYABLE_LIMIT + 5;
  const toMapPct = (coord: number) =>
    Math.max(3, Math.min(97, ((coord + mapSpan) / (mapSpan * 2)) * 100));
  const playerYawDeg =
    (Math.atan2(Math.sin(hud.playerYaw), -Math.cos(hud.playerYaw)) * 180) /
    Math.PI;

  const hideCursor = !anyModalOpen && !hud.isDead && hud.pointerLocked && !hud.unlockCelebration;

  const claimableQuestsCount = hud.quests.filter(
    (q) => q.completed && !q.claimed,
  ).length;

  const hotkeyKeyLabels = [
    formatKeyCodeLabel(hud.hotkeyBindings.hotkey1),
    formatKeyCodeLabel(hud.hotkeyBindings.hotkey2),
    formatKeyCodeLabel(hud.hotkeyBindings.hotkey3),
    formatKeyCodeLabel(hud.hotkeyBindings.hotkey4),
  ];

  // Unified shop stock items filtered by top category tab
  const unifiedShopEntries: Array<
    | { id: string; kind: 'tome'; tome: TomeDef }
    | { id: string; kind: 'supply'; supply: ShopSupplyDef }
    | { id: string; kind: 'pet'; pet: PetDef }
  > = [
    ...(shopCategory === 'all' || shopCategory === 'tomes'
      ? TOME_DEFS.map((tome) => ({
          id: `tome_${tome.key}`,
          kind: 'tome' as const,
          tome,
        }))
      : []),
    ...(shopCategory === 'all' || shopCategory === 'supplies'
      ? SHOP_SUPPLIES.map((supply) => ({
          id: supply.id,
          kind: 'supply' as const,
          supply,
        }))
      : []),
    ...(shopCategory === 'all' || shopCategory === 'pets'
      ? PET_DEFS.map((pet) => ({
          id: `pet_${pet.id}`,
          kind: 'pet' as const,
          pet,
        }))
      : []),
  ];

  const activeSkillPreview = hoveredSkill ?? activeSkillTab;

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#13100E]"
      onContextMenu={(e) => e.preventDefault()}
      onDragOver={(e) => {
        if (dragSourceHotkeyRef.current !== null) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }
      }}
      onDrop={(e) => {
        if (dragSourceHotkeyRef.current !== null) {
          e.preventDefault();
          const srcIdx = dragSourceHotkeyRef.current;
          dragSourceHotkeyRef.current = null;
          hotkeyDroppedInsideRef.current = false;
          setDragOverHotkey(null);
          engineRef.current?.clearHotkey(srcIdx);
        }
      }}
    >
      {/* Dedicated Empty WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        className={`w-full h-full ${hideCursor ? 'cursor-none' : 'cursor-crosshair'}`}
        aria-label="Wayfinder Hollow 3D game viewport"
      />

      {/* Damage Hit Vignette Flash */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none absolute inset-0 z-10 border-4 border-[#C94A42]/70 bg-[#C94A42]/16 transition-opacity"
          style={{ opacity: hud.damageFlash }}
          aria-hidden="true"
        />
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0B0908]/92 p-6">
          <div className="folio-surface relative max-w-md rounded-xl p-7 text-center">
            <BrassCornerFiligree />
            <h2 className="font-display text-xl font-semibold text-[#F2E9DA]">
              Graphics Context Paused
            </h2>
            <BrassDivider className="my-3" />
            <p className="text-sm text-[#A99B88]">
              WebGL rendering was interrupted by the browser. Reload the page to
              resume playing.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-lg bg-gradient-to-b from-[#E5B454] to-[#C88E2B] px-5 py-2 text-sm font-semibold text-[#1A130C] shadow hover:brightness-110 transition-all"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {/* Fallen / Respawn Overlay */}
      {hud.isDead && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0B0908]/80 backdrop-blur-[3px] p-6">
          <div className="folio-surface relative max-w-md rounded-xl border-[#C94A42]/45 p-7 text-center">
            <BrassCornerFiligree />
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-[#C94A42]/40 bg-[#C94A42]/15 text-[#E5736B]">
              <Skull className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#F2E9DA]">
              You Were Overwhelmed
            </h2>
            <p className="mt-2 text-xs text-[#A99B88] font-mono-num">
              Lv.{hud.level} · {formatDuration(hud.elapsedSeconds)} · Threat{' '}
              {hud.threatLevel} · {hud.enemiesDefeated} Slain
            </p>
            <BrassDivider className="my-4" />
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {hud.bossFloorCheckpoint && (
                <button
                  type="button"
                  onClick={handleRespawnAtBossFloor}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#4E9F6E] px-4 py-2 text-sm font-semibold text-[#0B140E] hover:brightness-110 transition-all"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Respawn at {hud.bossFloorCheckpoint.towerName} (
                    {hud.bossFloorCheckpoint.floor >= 7
                      ? 'Boss Floor'
                      : `Floor ${hud.bossFloorCheckpoint.floor}`}
                    )
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-b from-[#E5B454] to-[#C88E2B] px-4 py-2 text-sm font-semibold text-[#1A130C] hover:brightness-110 transition-all"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Respawn at Courtyard</span>
              </button>
              <button
                type="button"
                onClick={handleDeleteSaveWithFade}
                className="inline-flex items-center gap-2 rounded-lg border border-[#C94A42]/45 bg-[#C94A42]/15 px-3.5 py-2 text-sm font-semibold text-[#E89B95] hover:bg-[#C94A42]/25 transition-colors"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Delete Save</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Save 3-Second Fade-Out & Restart Countdown Overlay */}
      {deleteFadePhase !== 'idle' && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Restarting game after deleting save"
          className={`fixed inset-0 z-[80] flex items-center justify-center ${
            deleteFadePhase === 'fading' ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div
            className={`absolute inset-0 bg-[#070504] transition-opacity ease-in-out ${
              deleteFadePhase === 'fading' ? 'duration-[3000ms]' : 'duration-500'
            } ${fadeToBlack ? 'opacity-100' : 'opacity-0'}`}
          />
          {deleteFadePhase === 'fading' && (
            <div className="folio-surface relative z-10 max-w-sm rounded-xl border-[#C94A42]/45 px-8 py-7 text-center">
              <BrassCornerFiligree />
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-[#C94A42]/45 bg-[#C94A42]/15 text-[#E89B95]">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="font-display text-xl font-semibold text-[#F2E9DA]">
                Save File Deleted
              </h2>
              <p className="mt-2 text-sm text-[#A99B88]">
                The game is restarting in...
              </p>
              <div className="mt-3 font-mono-num text-5xl font-bold text-[#F2C96B]">
                {deleteCountdown}
              </div>
              <p className="mt-2 text-xs text-[#A99B88] font-mono-num">
                3 · 2 · 1
              </p>
            </div>
          )}
        </div>
      )}

      {/* BIG UNLOCK CELEBRATION OVERLAY (Skill Learned / Character Unlocked) */}
      {hud.unlockCelebration && !hud.isDead && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={hud.unlockCelebration.title}
          className="absolute inset-0 z-50 flex items-center justify-center bg-[#0B0908]/82 backdrop-blur-[3px] p-6"
        >
          <div
            className="folio-surface relative w-full max-w-md rounded-xl p-7 text-center"
            style={{ borderColor: `${hud.unlockCelebration.accentHex}88` }}
          >
            <BrassCornerFiligree />
            <div
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-xl border"
              style={{
                borderColor: `${hud.unlockCelebration.accentHex}66`,
                backgroundColor: `${hud.unlockCelebration.accentHex}1F`,
                color: hud.unlockCelebration.accentHex,
              }}
            >
              {hud.unlockCelebration.kind === 'skill' ? (
                <Sparkles className="h-8 w-8" aria-hidden="true" />
              ) : (
                <Trophy className="h-8 w-8" aria-hidden="true" />
              )}
            </div>
            <div
              className="mt-4 text-xs font-semibold uppercase tracking-[0.18em]"
              style={{ color: hud.unlockCelebration.accentHex }}
            >
              {hud.unlockCelebration.subtitle}
            </div>
            <h2 className="mt-1.5 font-display text-3xl font-bold tracking-wide text-[#F2E9DA]">
              {hud.unlockCelebration.title}
            </h2>
            <BrassDivider className="my-3.5" />
            <p className="text-sm text-[#C6B8A3] leading-relaxed">
              {hud.unlockCelebration.description}
            </p>
            <div className="mt-6 flex items-center justify-center">
              <button
                type="button"
                onClick={() => engineRef.current?.dismissUnlockCelebration()}
                className="rounded-lg px-6 py-2.5 text-sm font-bold text-[#1A130C] shadow-lg transition-transform hover:scale-[1.02]"
                style={{ backgroundColor: hud.unlockCelebration.accentHex }}
              >
                Continue Adventure
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOP-LEFT: Compact Hero Plate, Slim HP & EXP Bars, Quiet Controls */}
      <header className="pointer-events-none absolute top-3.5 left-3.5 z-10 flex flex-col items-start gap-2">
        <div className="hud-plate pointer-events-auto w-[258px] rounded-xl px-3.5 py-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h1 className="font-display text-sm font-semibold tracking-wide text-[#F2E9DA] truncate">
              {activeCharacter.name}{' '}
              <span className="font-mono-num text-xs font-semibold text-[#F2C96B]">
                Lv.{hud.level}
              </span>
            </h1>
            {hud.skillPoints > 0 && (
              <button
                type="button"
                onClick={() => toggleModal('skills')}
                title="Open Skills to spend Skill Points"
                className="font-mono-num text-[11px] font-semibold text-[#F2C96B] hover:underline whitespace-nowrap shrink-0"
              >
                +{hud.skillPoints} Pt
              </button>
            )}
          </div>

          {/* Slim Carved HP Gauge */}
          <div className="recessed-trough relative mt-2 h-4 w-full overflow-hidden rounded">
            <div
              className={`h-full transition-all duration-150 ${
                hpPercent > 35
                  ? 'bg-gradient-to-r from-[#3A7D54] to-[#56AD77]'
                  : 'bg-gradient-to-r from-[#992E28] to-[#D65047]'
              }`}
              style={{ width: `${hpPercent}%` }}
            />
            <div className="absolute inset-0 flex items-center justify-between px-2 text-[10px] font-semibold text-[#F7F1E6] drop-shadow">
              <span>HP</span>
              <span className="font-mono-num">
                {hud.hp} / {hud.maxHp}
              </span>
            </div>
          </div>

          {/* Slender EXP Track */}
          <div
            className="recessed-trough relative mt-1.5 h-2 w-full overflow-hidden rounded-sm"
            title={`EXP: ${hud.exp} / ${hud.expToNext}`}
          >
            <div
              className="h-full bg-gradient-to-r from-[#32788F] to-[#5BB7D1] transition-all duration-150"
              style={{ width: `${expPercent}%` }}
            />
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-[#D9A13B]/15 pt-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleAutoShoot()}
              title={`Toggle Auto-Fire (${formatKeyCodeLabel(hud.hotkeyBindings.autoShoot)})`}
              className={`inline-flex items-center gap-1 font-medium transition-colors whitespace-nowrap ${
                hud.autoShootEnabled
                  ? 'text-[#F2C96B]'
                  : 'text-[#8D8070] hover:text-[#D8CBB8]'
              }`}
            >
              <Flame className="h-3 w-3" aria-hidden="true" />
              <span>Auto-Fire {hud.autoShootEnabled ? 'On' : 'Off'}</span>
            </button>

            <span className="font-mono-num text-[10px] text-[#8D8070]">
              {hud.exp}/{hud.expToNext} XP
            </span>

            <button
              type="button"
              onClick={() => setStatsOpen((prev) => !prev)}
              aria-expanded={statsOpen}
              className={`inline-flex items-center gap-1 font-medium transition-colors whitespace-nowrap ${
                statsOpen
                  ? 'text-[#F2C96B]'
                  : 'text-[#C6B8A3] hover:text-[#F2E9DA]'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              <span>Stats (C)</span>
            </button>
          </div>

          {/* Active Buffs / Feathers / Companion */}
          {(hud.magnetTimer > 0 ||
            hud.maxAirJumps > 0 ||
            hud.activePetId !== null) && (
            <div className="mt-1.5 space-y-1 border-t border-[#D9A13B]/15 pt-1.5 text-[11px]">
              {hud.magnetTimer > 0 && (
                <div className="flex items-center justify-between text-[#88C6D9]">
                  <span className="inline-flex items-center gap-1.5">
                    <Magnet className="h-3 w-3 text-[#E5736B]" aria-hidden="true" />
                    Magnet
                  </span>
                  <span className="font-mono-num font-semibold">
                    {hud.magnetTimer.toFixed(1)}s
                  </span>
                </div>
              )}
              {hud.maxAirJumps > 0 && (
                <div className="flex items-center justify-between text-[#84D1A5]">
                  <span className="inline-flex items-center gap-1.5">
                    <Wind className="h-3 w-3 text-[#7FD3E6]" aria-hidden="true" />
                    Air Jumps
                  </span>
                  <span className="font-mono-num font-semibold">
                    {hud.airJumpsRemaining}/{hud.maxAirJumps}
                  </span>
                </div>
              )}
              {hud.activePetId && (
                <div className="flex items-center justify-between text-[#F2C96B]">
                  <span className="inline-flex items-center gap-1.5">
                    <PetIcon petId={hud.activePetId} className="h-3.5 w-3.5" />
                    {getPetDef(hud.activePetId).name}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      hud.activePetId &&
                      engineRef.current?.buyOrEquipPet(hud.activePetId)
                    }
                    className="text-[10px] text-[#A99B88] hover:text-[#F2E9DA] underline-offset-2 hover:underline"
                  >
                    Rest
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Collapsible Character Stats & Run Details Folio Drawer */}
        {statsOpen && (
          <section
            aria-label="Character stats and tome bonuses"
            className="hud-plate pointer-events-auto w-[258px] rounded-xl p-3.5"
          >
            <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[#D9A13B]/18">
              <div className="min-w-0">
                <div className="font-display text-xs font-semibold text-[#F2E9DA] truncate">
                  {activeCharacter.name} · {activeCharacter.title}
                </div>
                <div className="text-[10px] text-[#A99B88] capitalize">
                  {hud.gameMode} · {hud.difficulty} · Threat {hud.threatLevel}
                </div>
              </div>
              <span className="font-mono-num text-[11px] text-[#F2C96B] shrink-0">
                {hud.enemiesDefeated} Slain
              </span>
            </div>

            <div className="mt-2 divide-y divide-[#D9A13B]/12">
              {statRows.map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-2 py-1.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[#F2E9DA]">
                      {row.label}{' '}
                      <span className="font-mono-num text-[#F2C96B]">
                        {hud.stats[row.key]}
                      </span>
                    </div>
                    <div className="font-mono-num text-[10px] text-[#A99B88]">
                      {row.detail}
                    </div>
                  </div>
                  <span className="font-mono-num text-[10px] font-medium text-[#6ECB92] shrink-0">
                    +{row.perLevel}/Lv
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-2 border-t border-[#D9A13B]/18 pt-2 text-[10px] font-mono-num text-[#C6B8A3] grid grid-cols-2 gap-x-2 gap-y-1">
              <span>Lifesteal: +{Number((hud.tomeBonuses.lifestealPct * 100).toFixed(1))}%</span>
              <span>Speed: ×{hud.tomeBonuses.attackSpeedMult.toFixed(2)}</span>
              <span>Damage: ×{hud.tomeBonuses.damageMult.toFixed(2)}</span>
              <span>Crit+: +{Math.round(hud.tomeBonuses.critChanceBonus * 100)}%</span>
              <span>Run: {formatDuration(hud.elapsedSeconds)}</span>
              <span>Built: {hud.placedStructuresCount}</span>
            </div>
          </section>
        )}
      </header>

      {/* TOWER FLOOR INDICATOR WIDGET */}
      {hud.activeTower && !hud.isDead && !anyModalOpen && (
        <div className="pointer-events-none fixed top-20 left-1/2 z-10 -translate-x-1/2">
          <div className="hud-plate pointer-events-auto flex items-center gap-3 rounded-xl px-4 py-2">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg font-mono-num text-xs font-bold text-[#14100C] shrink-0"
              style={{ backgroundColor: hud.activeTower.accentHex }}
            >
              F{hud.activeTower.floor}
            </span>
            <div className="text-left min-w-0">
              <div className="flex items-center gap-2 font-display text-xs font-semibold text-[#F2E9DA] truncate">
                <span>
                  {hud.activeTower.towerName} · Floor {hud.activeTower.floor}/{hud.activeTower.totalFloors}
                </span>
                <span
                  className={`font-sans text-[10px] font-semibold tracking-wide uppercase ${
                    hud.activeTower.difficultyTier === 3
                      ? 'text-[#F87171]'
                      : hud.activeTower.difficultyTier === 2
                        ? 'text-[#F59E0B]'
                        : 'text-[#86EFAC]'
                  }`}
                >
                  {hud.activeTower.difficultyLabel}
                </span>
              </div>
              <div className="text-[11px] text-[#F2C96B] truncate">
                {hud.activeTower.challengeName}
                {hud.activeTower.isInRestLanding && (
                  <span className="text-[#78C78E] font-medium">
                    {' · Safe Rest Landing'}
                  </span>
                )}
                {hud.activeTower.unlockedShortcutFloor > 0 && (
                  <span className="text-[#7FD3E6]">
                    {` · Wind-Lift: F${hud.activeTower.unlockedShortcutFloor}`}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TOP-RIGHT: Compact Horizon Strip & Quiet Controls (Zero Arrival Popup) */}
      <aside className="pointer-events-none absolute top-3.5 right-3.5 z-10 flex flex-col items-end gap-2">
        <div className="hud-plate pointer-events-auto w-[272px] rounded-xl px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono-num text-xs font-semibold text-[#F2E9DA] whitespace-nowrap">
              {hud.dayInfo.isNight ? (
                <Moon className="h-3.5 w-3.5 text-[#9BB4E8]" aria-hidden="true" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-[#F2C96B]" aria-hidden="true" />
              )}
              Day {hud.dayInfo.day} · {hud.dayInfo.timeFormatted}
            </span>

            <div className="flex items-center gap-2 font-mono-num text-xs whitespace-nowrap">
              <span className="inline-flex items-center gap-1 text-[#F2C96B] font-semibold">
                <Coins className="h-3.5 w-3.5 text-[#D9A13B]" aria-hidden="true" />
                {hud.coins}
              </span>
              <span className="text-[#D9A13B]/35" aria-hidden="true">
                ·
              </span>
              <span className="text-[#C6B8A3]">
                {hud.shardsCollected}/{hud.totalShards}
              </span>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#D9A13B]/15 pt-1.5">
            <span className="text-[11px] text-[#A99B88] truncate">
              {hud.currentBiomeName} · {hud.dayInfo.phase}
              {hud.desertCheckpointIndex > 0 &&
                ` · CP ${hud.desertCheckpointIndex + 1}`}
            </span>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleMusic}
                title={
                  hud.settings.musicEnabled && !hud.settings.muted
                    ? 'Music On (Click to mute music)'
                    : 'Music Off (Click to enable music)'
                }
                aria-label="Toggle background music"
                className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors ${
                  hud.settings.musicEnabled && !hud.settings.muted
                    ? 'border-[#D9A13B]/45 bg-[#D9A13B]/15 text-[#F2C96B]'
                    : 'border-[#F2E9DA]/12 bg-[#13100E]/70 text-[#8D8070] hover:text-[#F2E9DA]'
                }`}
              >
                <Music className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={
                  keyLockActive ? exitFullscreenWithShiftEsc : enableKeyboardLock
                }
                title={
                  keyLockActive
                    ? 'Keyboard Lock & Fullscreen active (Shift+Esc to exit)'
                    : 'Enable Fullscreen + Keyboard Lock (keeps Esc & Tab in-game)'
                }
                aria-label={
                  keyLockActive ? 'Exit Key Lock Fullscreen' : 'Lock Browser Keys'
                }
                className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors ${
                  keyLockActive
                    ? 'border-[#D9A13B]/55 bg-[#D9A13B]/20 text-[#F2C96B]'
                    : 'border-[#F2E9DA]/12 bg-[#13100E]/70 text-[#A99B88] hover:border-[#D9A13B]/40 hover:text-[#F2E9DA]'
                }`}
              >
                {keyLockActive ? (
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => toggleModal('menu')}
                aria-expanded={menuOpen}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-[#D9A13B]/30 bg-[#261E18]/90 px-2.5 text-[11px] font-medium text-[#F2E9DA] hover:border-[#F2C96B]/60 transition-colors whitespace-nowrap"
              >
                <Menu className="h-3 w-3 text-[#D9A13B]" aria-hidden="true" />
                <span>Menu</span>
              </button>
            </div>
          </div>
        </div>

        {/* Active Build Placement Banner */}
        {hud.selectedBuildKind && !anyModalOpen && !hud.isDead && (
          <div className="hud-plate pointer-events-auto w-[272px] rounded-xl p-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="recessed-trough flex h-10 w-10 items-center justify-center rounded-lg shrink-0">
                <BuildIcon
                  kind={hud.selectedBuildKind}
                  className="h-7 w-7"
                />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-display text-xs font-semibold text-[#F2E9DA] truncate">
                  {getBuildRecipe(hud.selectedBuildKind).name}
                </div>
                <div
                  className={`text-[11px] truncate ${
                    hud.buildCanPlace ? 'text-[#6ECB92]' : 'text-[#F2C96B]'
                  }`}
                >
                  {hud.buildStatusText}
                </div>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5 border-t border-[#D9A13B]/15 pt-2">
              {hud.selectedBuildKind === 'wooden_base' && (
                <>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.adjustBaseHeight(-0.25)}
                    className="rounded border border-[#D9A13B]/25 bg-[#1D1713] px-2 py-1 font-mono-num text-[11px] font-medium text-[#F2E9DA] hover:border-[#F2C96B]/55 whitespace-nowrap"
                  >
                    -0.25m
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.adjustBaseHeight(0.25)}
                    className="rounded border border-[#D9A13B]/25 bg-[#1D1713] px-2 py-1 font-mono-num text-[11px] font-medium text-[#F2E9DA] hover:border-[#F2C96B]/55 whitespace-nowrap"
                  >
                    +0.25m
                  </button>
                </>
              )}
              {(hud.selectedBuildKind === 'wooden_storage' ||
                hud.selectedBuildKind === 'bed' ||
                hud.selectedBuildKind === 'lamp_post' ||
                hud.selectedBuildKind === 'healing_totem' ||
                hud.selectedBuildKind === 'ice_totem') && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleUtilitySnap()}
                  className={`rounded border px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                    hud.utilitySnapEnabled
                      ? 'border-[#4E9F6E]/55 bg-[#4E9F6E]/18 text-[#84D1A5]'
                      : 'border-[#D9A13B]/45 bg-[#D9A13B]/15 text-[#F2C96B]'
                  }`}
                >
                  Snap: {hud.utilitySnapEnabled ? 'ON' : 'OFF'} (Ctrl)
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.rotateBuildPiece()}
                className="inline-flex items-center gap-1 rounded border border-[#D9A13B]/25 bg-[#1D1713] px-2 py-1 text-[11px] font-medium text-[#F2E9DA] hover:border-[#F2C96B]/55 whitespace-nowrap"
              >
                <RotateCw className="h-3 w-3 text-[#D9A13B]" aria-hidden="true" />
                <span>Rotate (R)</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.cancelBuildMode(true)}
                className="rounded border border-[#F2E9DA]/15 bg-[#13100E]/80 px-2 py-1 text-[11px] font-medium text-[#C6B8A3] hover:text-[#F2E9DA] whitespace-nowrap"
              >
                Cancel (Esc)
              </button>
            </div>
          </div>
        )}

        {/* CHEST LOOT HUD CARD */}
        {hud.chestLootNotice && !hud.isDead && !hud.unlockCelebration && (
          <section
            aria-label="Chest rewards received"
            className="hud-plate pointer-events-auto w-[310px] rounded-xl border-[#D9A13B]/45 p-3.5"
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#D9A13B]/18 pb-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D9A13B]/35 bg-[#D9A13B]/15 text-[#F2C96B] shrink-0">
                  <PackageOpen className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-xs font-semibold text-[#F2E9DA] truncate">
                    {hud.chestLootNotice.chestName} Opened
                  </div>
                  <div className="text-[11px] text-[#F2C96B] truncate">
                    {hud.chestLootNotice.tierLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.dismissChestLootNotice()}
                aria-label="Dismiss chest rewards"
                className="rounded p-1 text-[#A99B88] hover:text-[#F2E9DA] transition-colors shrink-0"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-num text-[11px] font-semibold">
              <span className="text-[#F2C96B]">
                +{hud.chestLootNotice.coins} Coins
              </span>
              <span className="text-[#D9A13B]/35" aria-hidden="true">
                ·
              </span>
              <span className="text-[#7FD3E6]">
                +{hud.chestLootNotice.exp} EXP
              </span>
              {hud.chestLootNotice.powerUpLabel && (
                <>
                  <span className="text-[#D9A13B]/35" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#6ECB92]">
                    {hud.chestLootNotice.powerUpLabel}
                  </span>
                </>
              )}
            </div>

            {hud.chestLootNotice.items.length > 0 && (
              <ul className="mt-2 divide-y divide-[#D9A13B]/12 border-t border-[#D9A13B]/18 pt-1">
                {hud.chestLootNotice.items.map((entry) => (
                  <li
                    key={entry.itemId}
                    className="flex items-start gap-2.5 py-2"
                  >
                    <span className="recessed-trough flex h-8 w-8 items-center justify-center rounded-md shrink-0">
                      <ItemIcon itemId={entry.itemId} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className="text-xs font-semibold truncate"
                          style={{ color: entry.colorHex }}
                        >
                          {entry.name}
                        </span>
                        <span className="font-mono-num text-[11px] font-semibold text-[#F2E9DA] shrink-0">
                          ×{entry.quantity}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#A99B88]">
                        {entry.purpose}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </aside>

      {/* Active Boss Encounter Health & Current Skill Bar (Top-Center) */}
      {hud.activeBoss && (
        <div className="pointer-events-none absolute top-3.5 left-1/2 z-20 -translate-x-1/2 w-[min(92vw,420px)]">
          <div className="hud-plate rounded-xl border-[#C94A42]/50 px-4 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Skull className="h-4 w-4 text-[#E5736B] shrink-0" aria-hidden="true" />
                <span className="font-display text-sm font-semibold text-[#F2E9DA] truncate">
                  {hud.activeBoss.name}
                </span>
                <span className="hidden sm:inline text-[11px] text-[#A99B88] truncate">
                  · {hud.activeBoss.title}
                </span>
              </div>
              <span className="font-mono-num text-xs font-semibold text-[#E89B95] whitespace-nowrap">
                {hud.activeBoss.hp} / {hud.activeBoss.maxHp}
              </span>
            </div>
            <div className="recessed-trough mt-2 h-2.5 w-full overflow-hidden rounded-full">
              <div
                className="h-full bg-gradient-to-r from-[#B8322D] via-[#D95B38] to-[#E5A93C] transition-all duration-150"
                style={{ width: `${bossHpPercent}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#A99B88]">
              <span>Attack Pattern</span>
              <span className="font-medium text-[#F2C96B]">
                {hud.activeBoss.currentSkill}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* BIG WORLD STATE BANNER */}
      {hud.worldBanner && !hud.unlockCelebration && !hud.isDead && (
        <div
          className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 w-[min(90vw,480px)] transition-all ${
            hud.activeBoss ? 'top-28' : 'top-5'
          }`}
        >
          <div
            className={`folio-surface relative rounded-xl px-6 py-3.5 text-center ${
              hud.worldBanner.tone === 'night'
                ? 'border-[#7E9AE0]/50'
                : hud.worldBanner.tone === 'wave'
                  ? 'border-[#C94A42]/55'
                  : hud.worldBanner.tone === 'checkpoint'
                    ? 'border-[#5BB7D1]/55'
                    : hud.worldBanner.tone === 'save'
                      ? 'border-[#4E9F6E]/55'
                      : 'border-[#D9A13B]/55'
            }`}
          >
            <BrassCornerFiligree />
            <div
              className={`font-display text-xl sm:text-2xl font-bold tracking-wider ${
                hud.worldBanner.tone === 'night'
                  ? 'text-[#BDCFF7]'
                  : hud.worldBanner.tone === 'wave'
                    ? 'text-[#F09C97]'
                    : hud.worldBanner.tone === 'checkpoint'
                      ? 'text-[#9EE0F2]'
                      : hud.worldBanner.tone === 'save'
                        ? 'text-[#94DEB2]'
                        : 'text-[#F2C96B]'
              }`}
            >
              {hud.worldBanner.title}
            </div>
            <div className="mt-0.5 text-xs sm:text-sm text-[#C6B8A3]">
              {hud.worldBanner.subtitle}
            </div>
          </div>
        </div>
      )}

      {/* Completion Notice */}
      {allCollected &&
        !bannerDismissed &&
        !hud.activeBoss &&
        !hud.worldBanner &&
        !hud.unlockCelebration && (
          <div className="pointer-events-none absolute top-4 left-1/2 z-20 -translate-x-1/2">
            <div className="hud-plate pointer-events-auto flex items-center gap-4 rounded-xl border-[#D9A13B]/45 px-5 py-2">
              <span className="font-display text-sm font-semibold text-[#F2C96B] whitespace-nowrap">
                All {hud.totalShards} Sun Shards Collected
              </span>
              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                className="rounded border border-[#D9A13B]/25 px-2.5 py-1 text-xs font-medium text-[#F2E9DA] hover:bg-[#D9A13B]/15 transition-colors whitespace-nowrap shrink-0"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

      {/* Center Reticle While Pointer-Locked or Placing Build */}
      {!anyModalOpen && (hud.pointerLocked || hud.selectedBuildKind) && !hud.isDead && (
        <div
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
          aria-hidden="true"
        >
          <div
            className={`h-2 w-2 rounded-full border border-[#0B0908]/80 ${
              hud.selectedBuildKind
                ? hud.buildCanPlace
                  ? 'bg-[#6ECB92]'
                  : 'bg-[#E5736B]'
                : 'bg-[#F2E9DA]/85'
            }`}
          />
        </div>
      )}

      {/* Item Acquired Floating Label */}
      {hud.itemAcquiredNotice &&
        !hud.isDead &&
        !anyModalOpen &&
        !hud.unlockCelebration && (
          <div
            key={hud.itemAcquiredNotice.id}
            className="pointer-events-none fixed left-1/2 top-[63%] z-20 -translate-x-1/2 text-center select-none"
          >
            <span className="font-display text-sm font-semibold tracking-wide text-[#F2C96B] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
              {hud.itemAcquiredNotice.name}
            </span>
          </div>
        )}

      {/* ACTIVE HARVEST NODE HP BAR */}
      {hud.activeHarvestNode && !hud.isDead && !anyModalOpen && (
        <div
          className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 ${
            hud.nearbyInteractable ? 'bottom-28' : 'bottom-10'
          }`}
        >
          <div className="hud-plate w-56 rounded-xl px-3.5 py-2">
            <div className="flex items-center justify-between text-[11px] font-medium">
              <span className="text-[#F2E9DA]">
                {hud.activeHarvestNode.kind === 'tree' ? 'Tree' : 'Boulder'}
              </span>
              <span className="font-mono-num text-[#F2C96B]">
                {hud.activeHarvestNode.hp}/{hud.activeHarvestNode.maxHp} · -
                {hud.activeHarvestNode.toolDamage}
              </span>
            </div>
            <div className="recessed-trough mt-1.5 h-1.5 w-full overflow-hidden rounded-full">
              <div
                className={`h-full transition-all duration-75 ${
                  hud.activeHarvestNode.kind === 'tree'
                    ? 'bg-[#56AD77]'
                    : 'bg-[#5BB7D1]'
                }`}
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(
                      100,
                      (hud.activeHarvestNode.hp /
                        Math.max(1, hud.activeHarvestNode.maxHp)) *
                        100,
                    ),
                  )}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* UNIFIED [E] INTERACT PROMPT */}
      {hud.nearbyInteractable && !hud.isDead && !anyModalOpen && (
        <div className="pointer-events-none fixed bottom-10 left-1/2 z-20 -translate-x-1/2">
          <div className="hud-plate pointer-events-auto flex items-center gap-3 rounded-xl border-[#D9A13B]/45 px-4 py-2">
            <span className="recessed-trough flex h-8 w-8 items-center justify-center rounded-lg text-[#F2C96B] shrink-0">
              {hud.nearbyInteractable.kind === 'merchant' ? (
                <Store className="h-4 w-4" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'quest_npc' ? (
                <ScrollText className="h-4 w-4" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'altar' ? (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'totem' ? (
                <Shield className="h-4 w-4 text-[#7FD3E6]" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'treasure_chest' ? (
                <PackageOpen className="h-4 w-4 text-[#F2C96B]" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'storage' ? (
                <Archive className="h-4 w-4" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'bed' ? (
                <Bed className="h-4 w-4 text-[#6ECB92]" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'wind_lift' ? (
                <Wind className="h-4 w-4 text-[#7FD3E6]" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'structure' ? (
                <Hammer className="h-4 w-4 text-[#7FD3E6]" aria-hidden="true" />
              ) : (
                <LampFloor className="h-4 w-4 text-[#F2C96B]" aria-hidden="true" />
              )}
            </span>

            <div className="text-left min-w-0">
              <div className="font-display text-xs font-semibold text-[#F2E9DA]">
                {hud.nearbyInteractable.label}
              </div>
              <div className="text-[11px] text-[#A99B88]">
                {hud.nearbyInteractable.sublabel}
                {hud.nearbyInteractable.kind === 'altar' &&
                  hud.nearbyAltar &&
                  ` · Drops ${BOSS_SKILL_DROPS[hud.nearbyAltar.id].name}`}
              </div>
            </div>

            {hud.nearbyInteractable.kind === 'altar' &&
            hud.nearbyAltar &&
            hud.bossLastSummonDay[hud.nearbyAltar.id] >= hud.dayInfo.day ? (
              <span className="font-mono-num text-[11px] font-medium text-[#A99B88] whitespace-nowrap shrink-0">
                Next: Day {hud.dayInfo.day + 1}
              </span>
            ) : hud.nearbyInteractable.kind === 'wind_lift' &&
              hud.nearbyInteractable.label.startsWith('[Locked]') ? (
              <span className="font-mono-num text-[11px] font-medium text-[#A99B88] whitespace-nowrap shrink-0">
                Locked
              </span>
            ) : hud.nearbyInteractable.kind === 'totem' && hud.level <= 1 ? (
              <span className="font-mono-num text-[11px] font-medium text-[#A99B88] whitespace-nowrap shrink-0">
                Need Lv.2+
              </span>
            ) : (
              <button
                type="button"
                onClick={() => engineRef.current?.triggerInteract(false)}
                className="rounded-lg bg-gradient-to-b from-[#E5B454] to-[#C88E2B] px-3.5 py-1.5 text-xs font-semibold text-[#1A130C] hover:brightness-110 transition-all whitespace-nowrap shrink-0"
              >
                {hud.nearbyInteractable.kind === 'structure' ? 'Upgrade' : 'Interact'} (
                {formatKeyCodeLabel(hud.hotkeyBindings.interact)})
              </button>
            )}

            {hud.nearbyInteractable.kind !== 'structure' &&
              hud.nearbyUpgradeableStructure &&
              hud.nearbyUpgradeableStructure.nextTierLabel && (
                <button
                  type="button"
                  onClick={() =>
                    hud.nearbyUpgradeableStructure &&
                    engineRef.current?.upgradeStructureTierById(
                      hud.nearbyUpgradeableStructure.id,
                    )
                  }
                  className="rounded-lg border border-[#D9A13B]/45 bg-[#261E18] px-3 py-1.5 text-xs font-semibold text-[#F2C96B] hover:border-[#F2C96B] transition-colors whitespace-nowrap shrink-0"
                >
                  Fortify → {hud.nearbyUpgradeableStructure.nextTierLabel} (Shift+
                  {formatKeyCodeLabel(hud.hotkeyBindings.interact)})
                </button>
              )}
          </div>
        </div>
      )}

      {/* BOTTOM-LEFT: Carved Tool Hotkeys 1–4 & Quiet Folio Dock */}
      <div className="pointer-events-auto fixed bottom-3.5 left-3.5 z-40 flex flex-col gap-2 max-w-[300px]">
        {/* Tool Hotkeys 1–4 */}
        <div
          className="hud-plate grid grid-cols-4 gap-1.5 rounded-xl p-1.5"
          role="group"
          aria-label="Tool hotkeys"
          onDragOver={(e) => {
            if (dragSourceHotkeyRef.current !== null) {
              e.preventDefault();
            }
          }}
          onDrop={(e) => {
            if (dragSourceHotkeyRef.current !== null) {
              e.stopPropagation();
              e.preventDefault();
              hotkeyDroppedInsideRef.current = true;
              dragSourceHotkeyRef.current = null;
              setDragOverHotkey(null);
            }
          }}
        >
          {hud.hotkeys.map((hk) => {
            const active = hk.isActive;
            const hasTool = hk.item !== null;
            const isDragTarget = dragOverHotkey === hk.slotIndex;
            const keyLabel = hotkeyKeyLabels[hk.slotIndex];
            return (
              <div
                key={hk.slotIndex}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverHotkey !== hk.slotIndex) {
                    setDragOverHotkey(hk.slotIndex);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverHotkey === hk.slotIndex) {
                    setDragOverHotkey(null);
                  }
                }}
                onDrop={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  handleDropToHotkey(hk.slotIndex);
                }}
                className={`relative flex h-14 w-14 flex-col items-center justify-center rounded-lg border transition-all duration-150 ${
                  isDragTarget
                    ? 'border-[#F2C96B] bg-[#D9A13B]/25'
                    : active
                      ? 'border-[#F2C96B] bg-gradient-to-b from-[#3A2A1A] to-[#211810] shadow-[inset_0_0_12px_rgba(242,201,107,0.22)]'
                      : hasTool
                        ? 'border-[#D9A13B]/28 bg-[#1B1510] hover:border-[#F2C96B]/55'
                        : 'recessed-trough border-[#F2E9DA]/10'
                }`}
                title={
                  hk.item
                    ? `${hk.item.name} ×${hk.item.quantity} (${hk.item.quantity} orbiting when active) — Press ${keyLabel} to toggle, double-click or drag outside to unequip`
                    : `Slot ${keyLabel} — Drag a tool from Bag`
                }
              >
                <span className="font-mono-num pointer-events-none absolute top-0.5 left-1 text-[10px] font-bold text-[#F2C96B]">
                  {keyLabel}
                </span>
                {hk.item && hk.item.quantity > 1 && (
                  <span className="font-mono-num pointer-events-none absolute bottom-0.5 right-1 text-[10px] font-bold text-[#84D1A5]">
                    ×{hk.item.quantity}
                  </span>
                )}

                {hasTool && inventoryOpen && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.clearHotkey(hk.slotIndex)}
                    aria-label={`Clear hotkey ${keyLabel}`}
                    className="absolute top-0.5 right-0.5 z-10 rounded p-0.5 text-[#A99B88] hover:bg-[#D9A13B]/20 hover:text-[#F2E9DA]"
                  >
                    <X className="h-2.5 w-2.5" aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  disabled={!hasTool}
                  draggable={hasTool}
                  onDragStart={(e) => {
                    if (!hasTool) {
                      e.preventDefault();
                      return;
                    }
                    dragSourceHotkeyRef.current = hk.slotIndex;
                    hotkeyDroppedInsideRef.current = false;
                    e.dataTransfer.setData('text/plain', `hotkey:${hk.slotIndex}`);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => {
                    const srcIdx = dragSourceHotkeyRef.current;
                    dragSourceHotkeyRef.current = null;
                    setDragOverHotkey(null);
                    if (srcIdx !== null && !hotkeyDroppedInsideRef.current) {
                      engineRef.current?.clearHotkey(srcIdx);
                    }
                    hotkeyDroppedInsideRef.current = false;
                  }}
                  onClick={() => handleToggleHotkey(hk.slotIndex)}
                  onDoubleClick={() => {
                    if (hasTool) {
                      engineRef.current?.clearHotkey(hk.slotIndex);
                    }
                  }}
                  className="flex h-full w-full flex-col items-center justify-center pt-1"
                >
                  {hk.item ? (
                    <>
                      <ItemIcon
                        itemId={hk.item.itemId}
                        toolKind={hk.item.toolKind}
                        className="h-8 w-8 pointer-events-none"
                      />
                      <span
                        className={`pointer-events-none mt-0.5 text-[8px] font-semibold uppercase tracking-wider leading-none ${
                          active ? 'text-[#F2C96B]' : 'text-[#A99B88]'
                        }`}
                      >
                        {active ? 'Auto' : 'Ready'}
                      </span>
                    </>
                  ) : (
                    <span className="text-[9px] text-[#5C5042]">Empty</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Quiet Panel Action Dock */}
        <nav
          aria-label="Game panels"
          className="hud-plate grid grid-cols-3 gap-1 rounded-xl p-1.5"
        >
          <button
            type="button"
            onClick={() => toggleModal('skills')}
            aria-expanded={skillsOpen}
            className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              skillsOpen
                ? 'bg-[#D9A13B]/22 text-[#F2C96B] border border-[#D9A13B]/50'
                : 'text-[#D8CBB8] hover:bg-[#261E18] hover:text-[#F2E9DA] border border-transparent'
            }`}
          >
            <Flame className="h-3.5 w-3.5 text-[#E59348] shrink-0" aria-hidden="true" />
            <span>Skills ({formatKeyCodeLabel(hud.hotkeyBindings.skills)})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleModal('inventory')}
            aria-expanded={inventoryOpen}
            className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              inventoryOpen
                ? 'bg-[#D9A13B]/22 text-[#F2C96B] border border-[#D9A13B]/50'
                : 'text-[#D8CBB8] hover:bg-[#261E18] hover:text-[#F2E9DA] border border-transparent'
            }`}
          >
            <Backpack className="h-3.5 w-3.5 text-[#D9A13B] shrink-0" aria-hidden="true" />
            <span>Bag ({formatKeyCodeLabel(hud.hotkeyBindings.inventory)})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleModal('build')}
            aria-expanded={buildMenuOpen}
            className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              buildMenuOpen || hud.selectedBuildKind
                ? 'bg-[#4E9F6E]/22 text-[#84D1A5] border border-[#4E9F6E]/50'
                : 'text-[#D8CBB8] hover:bg-[#261E18] hover:text-[#F2E9DA] border border-transparent'
            }`}
          >
            <Building2 className="h-3.5 w-3.5 text-[#6ECB92] shrink-0" aria-hidden="true" />
            <span>Build ({formatKeyCodeLabel(hud.hotkeyBindings.build)})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleModal('quests')}
            aria-expanded={questsOpen}
            className={`relative inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              questsOpen
                ? 'bg-[#D9A13B]/22 text-[#F2C96B] border border-[#D9A13B]/50'
                : 'text-[#D8CBB8] hover:bg-[#261E18] hover:text-[#F2E9DA] border border-transparent'
            }`}
          >
            <ScrollText className="h-3.5 w-3.5 text-[#D9A13B] shrink-0" aria-hidden="true" />
            <span>Quests ({formatKeyCodeLabel(hud.hotkeyBindings.quests)})</span>
            {claimableQuestsCount > 0 && (
              <span className="font-mono-num -top-1 -right-0.5 absolute flex h-4 min-w-4 items-center justify-center rounded-full bg-[#4E9F6E] px-1 text-[9px] font-bold text-[#0B140E]">
                {claimableQuestsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => toggleModal('characters')}
            aria-expanded={charactersOpen}
            className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              charactersOpen
                ? 'bg-[#D9A13B]/22 text-[#F2C96B] border border-[#D9A13B]/50'
                : 'text-[#D8CBB8] hover:bg-[#261E18] hover:text-[#F2E9DA] border border-transparent'
            }`}
          >
            <Users className="h-3.5 w-3.5 text-[#7FD3E6] shrink-0" aria-hidden="true" />
            <span>Heroes ({formatKeyCodeLabel(hud.hotkeyBindings.heroes)})</span>
          </button>

          <button
            type="button"
            onPointerDown={() => setMapOpen(true)}
            onPointerUp={() => setMapOpen(false)}
            onPointerLeave={() => setMapOpen(false)}
            className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              mapOpen
                ? 'bg-[#D9A13B]/22 text-[#F2C96B] border border-[#D9A13B]/50'
                : 'text-[#D8CBB8] hover:bg-[#261E18] hover:text-[#F2E9DA] border border-transparent'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5 text-[#7FD3E6] shrink-0" aria-hidden="true" />
            <span>Map ({formatKeyCodeLabel(hud.hotkeyBindings.map)})</span>
          </button>
        </nav>
      </div>

      {/* SKILLS MODAL (Icon-only selector, hover summary, click for full details & upgrades) */}
      {skillsOpen && (
        <FolioModal
          titleId="skills-modal-title"
          title="Arcane & Martial Skills"
          subtitle="Hover an icon for summary · Select to inspect &amp; upgrade · 2 Skill Points earned per level"
          maxWidthClass="max-w-2xl"
          onClose={() => toggleModal('skills')}
          closeLabel="Close Skills"
          headerRight={
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-[0.12em] text-[#A99B88]">
                Skill Points
              </div>
              <div className="font-mono-num text-lg font-semibold text-[#F2C96B]">
                {hud.skillPoints}
              </div>
            </div>
          }
        >
          {/* Auto-Learn Pattern Toggle */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D9A13B]/20 bg-[#13100E] px-3.5 py-2.5">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hud.autoLearnSkills}
                onChange={(e) => handleToggleAutoLearnSkills(e.target.checked)}
                className="h-4 w-4 rounded border border-[#D9A13B]/50 bg-[#0B0908] accent-[#D9A13B] cursor-pointer"
              />
              <span className="text-xs font-semibold text-[#F2E9DA]">
                Auto-Learn
              </span>
            </label>
            <div className="text-[11px] text-[#A99B88] text-right truncate max-w-md">
              {hud.skillPatternLabels.length > 0
                ? `Pattern (${hud.skillPatternLabels.length}): ${hud.skillPatternLabels.slice(-5).join(' → ')}`
                : 'Upgrade skills manually to record an auto-upgrade pattern'}
            </div>
          </div>

          {/* 4 Icon-Only Skill Selectors */}
          <div className="flex items-center justify-center gap-4 py-1">
            {SKILL_META.map((sk) => {
              const unlocked = hud.unlockedSkills[sk.id];
              const selected = activeSkillTab === sk.id;
              const isHovered = hoveredSkill === sk.id;
              return (
                <button
                  key={sk.id}
                  type="button"
                  aria-label={sk.label}
                  onMouseEnter={() => setHoveredSkill(sk.id)}
                  onMouseLeave={() => setHoveredSkill(null)}
                  onClick={() => setActiveSkillTab(sk.id)}
                  className={`relative flex h-16 w-16 items-center justify-center rounded-xl border transition-all duration-150 ${
                    selected
                      ? 'border-[#F2C96B] bg-[#261E18] scale-105 shadow-[0_0_20px_rgba(217,161,59,0.25)]'
                      : isHovered
                        ? 'border-[#D9A13B]/55 bg-[#201914]'
                        : 'border-[#D9A13B]/20 bg-[#13100E]'
                  } ${!unlocked ? 'opacity-65' : ''}`}
                >
                  <SkillIcon skillId={sk.id} className="h-9 w-9" />
                  {!unlocked && (
                    <span className="absolute -bottom-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-[#D9A13B]/35 bg-[#0B0908] text-[#C6B8A3]">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Unboxed Inline Summary Strip */}
          {(() => {
            const previewMeta =
              SKILL_META.find((m) => m.id === activeSkillPreview) ?? SKILL_META[0];
            const unlocked = hud.unlockedSkills[previewMeta.id];
            return (
              <div className="mt-3 border-y border-[#D9A13B]/15 py-2.5 text-center">
                <div className="text-xs font-semibold text-[#F2E9DA]">
                  <span style={{ color: previewMeta.accentHex }}>
                    {previewMeta.label}
                  </span>{' '}
                  <span className="text-[#A99B88] font-normal">
                    · {unlocked ? 'Unlocked' : `Locked (${previewMeta.source})`}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-[#A99B88]">
                  {previewMeta.summary}
                </div>
              </div>
            );
          })()}

          {/* Clicked Skill Full Details & Upgrades */}
          {activeSkillTab === 'fireball' && (
            <div className="mt-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#F2E9DA]">
                    Fireball
                  </h3>
                  <p className="text-xs text-[#A99B88]">
                    Auto-fires projectile quantities evenly per second at random nearby enemies
                  </p>
                </div>
                <div className="text-right font-mono-num text-xs text-[#F2E9DA] shrink-0">
                  <div>
                    {(hud.fireballStats.fireRate * hud.fireballStats.quantity).toFixed(2)}{' '}
                    shots / sec
                  </div>
                  <div className="text-[11px] text-[#A99B88]">
                    {hud.fireballStats.maxTargets === 1
                      ? 'Single target'
                      : `Up to ${hud.fireballStats.maxTargets} targets`}
                  </div>
                </div>
              </div>

              <div className="mt-3 divide-y divide-[#D9A13B]/15 border-t border-[#D9A13B]/15">
                {(
                  [
                    {
                      key: 'quantity',
                      label: 'Projectile Quantity',
                      current: `${hud.fireballStats.quantity} evenly/cycle`,
                      next:
                        hud.fireballUpgrades.quantity >= MAX_SKILL_QUANTITY_LEVEL
                          ? 'Max level reached'
                          : '+1 evenly-spaced shot',
                    },
                    {
                      key: 'damage',
                      label: 'Damage',
                      current: `${hud.fireballStats.damage} dmg`,
                      next: '+10 dmg',
                    },
                    {
                      key: 'size',
                      label: 'Size',
                      current: `${hud.fireballStats.radius.toFixed(2)}m (${
                        hud.fireballStats.maxTargets === 1
                          ? '1 enemy'
                          : `cleaves ${hud.fireballStats.maxTargets}`
                      })`,
                      next: '+0.02m & multi-hit',
                    },
                  ] as const
                ).map((item) => {
                  const level = hud.fireballUpgrades[item.key];
                  const isMaxed =
                    item.key === 'quantity' && level >= MAX_SKILL_QUANTITY_LEVEL;
                  const canUpgrade = !isMaxed && hud.skillPoints > 0;
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium text-[#F2E9DA]">
                          <span>{item.label}</span>
                          <span className="font-mono-num text-xs text-[#F2C96B]">
                            {item.key === 'quantity'
                              ? `Lv.${level} / ${MAX_SKILL_QUANTITY_LEVEL}${isMaxed ? ' · Max' : ''}`
                              : `Lv.${level}`}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono-num text-xs text-[#A99B88]">
                          {item.current} · Next:{' '}
                          <span className="text-[#D8CBB8]">{item.next}</span>
                        </div>
                      </div>
                      <UpgradeButton
                        disabled={!canUpgrade}
                        isMaxed={isMaxed}
                        onUpgrade={() => handleUpgradeFireball(item.key)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          canUpgrade
                            ? 'bg-[#D9A13B] text-[#13100E] hover:bg-[#F2C96B]'
                            : 'border border-[#D9A13B]/15 bg-[#13100E] text-[#7A6E5D] cursor-not-allowed'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeSkillTab === 'ivory_arrow' && (
            <div className="mt-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#F2C96B]">
                    Ivory Arrow
                  </h3>
                  <p className="text-xs text-[#A99B88]">
                    {hud.unlockedSkills.ivory_arrow
                      ? 'Fires simultaneous arrow bursts; crit above 100% overflows into extra damage'
                      : 'Locked — Defeat Giant Deer (Grassland Altar) to drop this skill'}
                  </p>
                </div>
                <div className="text-right font-mono-num text-xs text-[#F2E9DA] shrink-0">
                  <div>
                    {Math.round(hud.ivoryArrowStats.critChance * 100)}% Crit
                  </div>
                  <div className="text-[11px] text-[#F2C96B]">
                    {hud.ivoryArrowStats.effectiveCritMultiplier.toFixed(2)}x Crit Dmg
                    {hud.ivoryArrowStats.overflowBonusPct > 0
                      ? ` (+${hud.ivoryArrowStats.overflowBonusPct}% overflow)`
                      : ''}
                  </div>
                </div>
              </div>

              <div className="mt-3 divide-y divide-[#D9A13B]/15 border-t border-[#D9A13B]/15">
                {(
                  [
                    {
                      key: 'quantity',
                      label: 'Burst Projectile Quantity',
                      current: `${hud.ivoryArrowStats.quantity} arrows/burst`,
                      next:
                        hud.ivoryArrowUpgrades.quantity >=
                        MAX_SKILL_QUANTITY_LEVEL
                          ? 'Max level reached'
                          : '+1 burst arrow',
                    },
                    {
                      key: 'critChance',
                      label: 'Crit Chance (Overflow = Bonus Dmg)',
                      current: `${Math.round(hud.ivoryArrowStats.critChance * 100)}%`,
                      next: '+18% crit',
                    },
                    {
                      key: 'size',
                      label: 'Size',
                      current: `${hud.ivoryArrowStats.radius.toFixed(2)}m`,
                      next: '+0.02m & pierce',
                    },
                    {
                      key: 'critDamage',
                      label: 'Critical Damage',
                      current: `${Math.round(hud.ivoryArrowStats.critMultiplier * 100)}% base crit`,
                      next: '+35% crit dmg',
                    },
                  ] as const
                ).map((item) => {
                  const level = hud.ivoryArrowUpgrades[item.key];
                  const isMaxed =
                    item.key === 'quantity' && level >= MAX_SKILL_QUANTITY_LEVEL;
                  const canUpgrade =
                    hud.unlockedSkills.ivory_arrow &&
                    !isMaxed &&
                    hud.skillPoints > 0;
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium text-[#F2E9DA]">
                          <span>{item.label}</span>
                          <span className="font-mono-num text-xs text-[#F2C96B]">
                            {item.key === 'quantity'
                              ? `Lv.${level} / ${MAX_SKILL_QUANTITY_LEVEL}${isMaxed ? ' · Max' : ''}`
                              : `Lv.${level}`}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono-num text-xs text-[#A99B88]">
                          {item.current} · Next:{' '}
                          <span className="text-[#D8CBB8]">{item.next}</span>
                        </div>
                      </div>
                      <UpgradeButton
                        disabled={!canUpgrade}
                        isMaxed={isMaxed}
                        onUpgrade={() => handleUpgradeIvoryArrow(item.key)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          canUpgrade
                            ? 'bg-[#D9A13B] text-[#13100E] hover:bg-[#F2C96B]'
                            : 'border border-[#D9A13B]/15 bg-[#13100E] text-[#7A6E5D] cursor-not-allowed'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeSkillTab === 'wooden_shuriken' && (
            <div className="mt-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#78C78E]">
                    Wooden Shuriken
                  </h3>
                  <p className="text-xs text-[#A99B88]">
                    {hud.unlockedSkills.wooden_shuriken
                      ? 'Fires evenly per second (non-burst) and ricochets between enemies'
                      : 'Locked — Defeat Giant Tree (Deep Forest Altar) to drop this skill'}
                  </p>
                </div>
                <div className="text-right font-mono-num text-xs text-[#F2E9DA] shrink-0">
                  <div>
                    {(
                      hud.woodenShurikenStats.fireRate *
                      hud.woodenShurikenStats.quantity
                    ).toFixed(2)}{' '}
                    shots / sec
                  </div>
                  <div className="text-[11px] text-[#78C78E]">
                    {hud.woodenShurikenStats.bounces} Bounces
                  </div>
                </div>
              </div>

              <div className="mt-3 divide-y divide-[#D9A13B]/15 border-t border-[#D9A13B]/15">
                {(
                  [
                    {
                      key: 'quantity',
                      label: 'Projectile Quantity',
                      current: `${hud.woodenShurikenStats.quantity} evenly/cycle`,
                      next:
                        hud.woodenShurikenUpgrades.quantity >=
                        MAX_SKILL_QUANTITY_LEVEL
                          ? 'Max level reached'
                          : '+1 evenly-spaced shuriken',
                    },
                    {
                      key: 'bounce',
                      label: 'Bounce',
                      current: `${hud.woodenShurikenStats.bounces} ricochets`,
                      next: '+1 bounce',
                    },
                    {
                      key: 'damage',
                      label: 'Damage',
                      current: `${hud.woodenShurikenStats.damage} dmg`,
                      next: '+9 dmg',
                    },
                  ] as const
                ).map((item) => {
                  const level = hud.woodenShurikenUpgrades[item.key];
                  const isMaxed =
                    item.key === 'quantity' && level >= MAX_SKILL_QUANTITY_LEVEL;
                  const canUpgrade =
                    hud.unlockedSkills.wooden_shuriken &&
                    !isMaxed &&
                    hud.skillPoints > 0;
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium text-[#F2E9DA]">
                          <span>{item.label}</span>
                          <span className="font-mono-num text-xs text-[#F2C96B]">
                            {item.key === 'quantity'
                              ? `Lv.${level} / ${MAX_SKILL_QUANTITY_LEVEL}${isMaxed ? ' · Max' : ''}`
                              : `Lv.${level}`}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono-num text-xs text-[#A99B88]">
                          {item.current} · Next:{' '}
                          <span className="text-[#D8CBB8]">{item.next}</span>
                        </div>
                      </div>
                      <UpgradeButton
                        disabled={!canUpgrade}
                        isMaxed={isMaxed}
                        onUpgrade={() =>
                          handleUpgradeWoodenShuriken(item.key)
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          canUpgrade
                            ? 'bg-[#D9A13B] text-[#13100E] hover:bg-[#F2C96B]'
                            : 'border border-[#D9A13B]/15 bg-[#13100E] text-[#7A6E5D] cursor-not-allowed'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeSkillTab === 'meteor' && (
            <div className="mt-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#F09A58]">
                    Meteor
                  </h3>
                  <p className="text-xs text-[#A99B88]">
                    {hud.unlockedSkills.meteor
                      ? 'Crashes down onto enemies for massive AoE explosions & crit overflow'
                      : 'Locked — Defeat Giant Golem (Desert Altar) to drop this skill'}
                  </p>
                </div>
                <div className="text-right font-mono-num text-xs text-[#F2E9DA] shrink-0">
                  <div>{Math.round(hud.meteorStats.critChance * 100)}% Crit</div>
                  <div className="text-[11px] text-[#F09A58]">
                    {hud.meteorStats.effectiveCritMultiplier.toFixed(2)}x Crit Dmg
                    {hud.meteorStats.overflowBonusPct > 0
                      ? ` (+${hud.meteorStats.overflowBonusPct}% overflow)`
                      : ''}
                  </div>
                </div>
              </div>

              <div className="mt-3 divide-y divide-[#D9A13B]/15 border-t border-[#D9A13B]/15">
                {(
                  [
                    {
                      key: 'quantity',
                      label: 'Projectile Quantity',
                      current: `${hud.meteorStats.quantity} meteors`,
                      next:
                        hud.meteorUpgrades.quantity >= MAX_SKILL_QUANTITY_LEVEL
                          ? 'Max level reached'
                          : '+1 meteor',
                    },
                    {
                      key: 'size',
                      label: 'Size',
                      current: `${hud.meteorStats.blastRadius.toFixed(2)}m blast`,
                      next: '+0.02m blast',
                    },
                    {
                      key: 'damage',
                      label: 'Damage',
                      current: `${hud.meteorStats.damage} dmg`,
                      next: '+18 dmg',
                    },
                    {
                      key: 'critChance',
                      label: 'Crit (Overflow = Bonus Dmg)',
                      current: `${Math.round(hud.meteorStats.critChance * 100)}%`,
                      next: '+18% crit',
                    },
                  ] as const
                ).map((item) => {
                  const level = hud.meteorUpgrades[item.key];
                  const isMaxed =
                    item.key === 'quantity' && level >= MAX_SKILL_QUANTITY_LEVEL;
                  const canUpgrade =
                    hud.unlockedSkills.meteor && !isMaxed && hud.skillPoints > 0;
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium text-[#F2E9DA]">
                          <span>{item.label}</span>
                          <span className="font-mono-num text-xs text-[#F2C96B]">
                            {item.key === 'quantity'
                              ? `Lv.${level} / ${MAX_SKILL_QUANTITY_LEVEL}${isMaxed ? ' · Max' : ''}`
                              : `Lv.${level}`}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono-num text-xs text-[#A99B88]">
                          {item.current} · Next:{' '}
                          <span className="text-[#D8CBB8]">{item.next}</span>
                        </div>
                      </div>
                      <UpgradeButton
                        disabled={!canUpgrade}
                        isMaxed={isMaxed}
                        onUpgrade={() => handleUpgradeMeteor(item.key)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          canUpgrade
                            ? 'bg-[#D9A13B] text-[#13100E] hover:bg-[#F2C96B]'
                            : 'border border-[#D9A13B]/15 bg-[#13100E] text-[#7A6E5D] cursor-not-allowed'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-4 flex justify-end border-t border-[#D9A13B]/15 pt-3.5">
            <button
              type="button"
              onClick={() => toggleModal('skills')}
              className="rounded-lg border border-[#D9A13B]/30 bg-[#13100E] px-4 py-2 text-xs font-semibold text-[#F2E9DA] hover:border-[#F2C96B]/60 hover:bg-[#261E18] transition-colors whitespace-nowrap"
            >
              Resume Game ({formatKeyCodeLabel(hud.hotkeyBindings.skills)})
            </button>
          </div>
        </FolioModal>
      )}

      {/* QUEST DASHBOARD MODAL (Press T or Speak to Guide Theron) */}
      {questsOpen && (
        <FolioModal
          titleId="quests-modal-title"
          title="Wayfinder Quests"
          subtitle={`${hud.questNpcCoords.name} (${hud.questNpcCoords.title}) · Complete tutorial & frontier milestones for Coins and EXP`}
          maxWidthClass="max-w-3xl"
          onClose={() => toggleModal('quests')}
          closeLabel="Close Quests"
        >
          <div className="divide-y divide-[#D9A13B]/15">
            {hud.quests.map((q) => {
              const pct = Math.max(
                0,
                Math.min(100, (q.progress / q.targetCount) * 100),
              );
              return (
                <div
                  key={q.id}
                  className={`py-3.5 transition-opacity ${
                    q.claimed ? 'opacity-55' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D9A13B]">
                          {q.category}
                        </span>
                        <span className="text-[#D9A13B]/35" aria-hidden="true">
                          ·
                        </span>
                        <h3 className="font-display text-sm font-semibold text-[#F2E9DA]">
                          {q.title}
                        </h3>
                      </div>
                      <p className="mt-1 text-xs text-[#A99B88]">
                        {q.description}
                      </p>
                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="recessed-trough h-1.5 flex-1 overflow-hidden rounded-full">
                          <div
                            className={`h-full transition-all ${
                              q.completed ? 'bg-[#4E9F6E]' : 'bg-[#D9A13B]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono-num text-[11px] text-[#D8CBB8] shrink-0">
                          {q.objectiveLabel}: {q.progress}/{q.targetCount}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <div className="font-mono-num text-[11px] text-[#F2C96B]">
                        +{q.rewardCoins} Coins · +{q.rewardExp} EXP
                      </div>
                      {q.claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#7A6E5D]">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Claimed
                        </span>
                      ) : q.completed ? (
                        <button
                          type="button"
                          onClick={() => engineRef.current?.claimQuestReward(q.id)}
                          className="rounded-lg bg-[#4E9F6E] px-3.5 py-1.5 text-xs font-semibold text-[#0B140E] hover:bg-[#62B583] transition-colors"
                        >
                          Claim Reward
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-[#8B7D6B]">
                          In Progress
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex justify-end border-t border-[#D9A13B]/15 pt-3.5">
            <button
              type="button"
              onClick={() => toggleModal('quests')}
              className="rounded-lg border border-[#D9A13B]/30 bg-[#13100E] px-4 py-2 text-xs font-semibold text-[#F2E9DA] hover:border-[#F2C96B]/60 hover:bg-[#261E18] transition-colors"
            >
              Close ({formatKeyCodeLabel(hud.hotkeyBindings.quests)})
            </button>
          </div>
        </FolioModal>
      )}

      {/* CRAFTING + SCALING SATCHEL INVENTORY MODAL (Drag tools directly onto bottom-left Hotkeys!) */}
      {inventoryOpen && (
        <FolioModal
          titleId="inventory-title"
          title="Workshop & Satchel"
          subtitle={
            <>
              Click slot to inspect · Double-click tool to equip · Drag to Hotkeys {hotkeyKeyLabels.join('–')} ·{' '}
              <span className="font-mono-num text-[#F2E9DA]">
                {usedSlots} items ({visibleInventorySlots} slots)
              </span>
            </>
          }
          maxWidthClass="max-w-5xl"
          containerClassName="p-4 pb-28 sm:pb-8"
          onClose={() => toggleModal('inventory')}
          closeLabel="Close Inventory"
          headerRight={
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono-num text-xs font-semibold text-[#F2C96B]">
                <Coins className="h-3.5 w-3.5 text-[#D9A13B]" aria-hidden="true" />
                {hud.coins.toLocaleString()}
              </span>
              <button
                type="button"
                onClick={handleSortInventory}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9A13B]/30 bg-[#13100E] px-3 py-1.5 text-xs font-medium text-[#F2E9DA] hover:border-[#F2C96B]/60 hover:bg-[#261E18] transition-colors whitespace-nowrap"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-[#D9A13B]" aria-hidden="true" />
                <span>Sort</span>
              </button>
            </div>
          }
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* LEFT: Tool Crafting Bench */}
            <section
              aria-label="Tool crafting bench"
              className="lg:col-span-5 lg:border-r lg:border-[#D9A13B]/18 lg:pr-5 flex flex-col"
            >
              <div className="flex flex-col gap-2">
                <h3 className="font-display text-sm font-semibold text-[#F2E9DA]">
                  Forge &amp; Craft Tools
                </h3>
                <div className="recessed-trough flex flex-wrap items-center gap-1 rounded-lg p-1">
                  {TIER_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCraftTier(t.id)}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        craftTier === t.id
                          ? 'bg-[#D9A13B] text-[#13100E] font-semibold'
                          : 'text-[#C6B8A3] hover:text-[#F2E9DA]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 divide-y divide-[#D9A13B]/14 flex-1">
                {tierRecipes.map((recipe) => {
                  const hasCoins = hud.coins >= recipe.coinCost;
                  const hasIngredients = recipe.ingredients.every(
                    (ing) =>
                      countInventoryItem(hud.inventory, ing.itemId) >= ing.count,
                  );
                  const canCraft = hasCoins && hasIngredients;

                  return (
                    <div key={recipe.recipeId} className="py-3 first:pt-1">
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="flex h-12 w-12 items-center justify-center rounded-lg border shrink-0"
                            style={{
                              borderColor: `${recipe.accentHex}66`,
                              background: `radial-gradient(circle at 50% 42%, ${recipe.colorHex}50 0%, #0B0908 82%)`,
                            }}
                          >
                            <ItemIcon
                              itemId={recipe.outputItemId}
                              toolKind={recipe.toolKind}
                              className="h-9 w-9"
                            />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#F2E9DA] truncate">
                              {recipe.name}
                            </div>
                            <div className="text-[11px] text-[#A99B88] truncate">
                              {recipe.description}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!canCraft}
                          onClick={() => handleCraftTool(recipe.recipeId)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            canCraft
                              ? 'bg-[#D9A13B] text-[#13100E] hover:bg-[#F2C96B]'
                              : 'border border-[#D9A13B]/15 bg-[#13100E] text-[#7A6E5D] cursor-not-allowed'
                          }`}
                        >
                          Craft
                        </button>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2.5 text-[11px] font-mono-num">
                        {recipe.ingredients.map((ing) => {
                          const owned = countInventoryItem(
                            hud.inventory,
                            ing.itemId,
                          );
                          const ok = owned >= ing.count;
                          return (
                            <span
                              key={ing.itemId}
                              className={`inline-flex items-center gap-1 ${
                                ok ? 'text-[#78C78E]' : 'text-[#A99B88]'
                              }`}
                            >
                              <ItemIcon
                                itemId={ing.itemId}
                                className="h-5 w-5 shrink-0"
                              />
                              <span>
                                {ing.name}: {owned}/{ing.count}
                              </span>
                            </span>
                          );
                        })}
                        {recipe.coinCost > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              hasCoins ? 'text-[#F2C96B]' : 'text-[#E37A72]'
                            }`}
                          >
                            <Coins className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>
                              {hud.coins}/{recipe.coinCost}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* RIGHT: Auto-Scaling Satchel Grid + Inspector */}
            <div className="lg:col-span-7 flex flex-col">
              <div className="grid grid-cols-5 gap-2.5 max-h-[430px] overflow-y-auto pr-1">
                {hud.inventory.slice(0, visibleInventorySlots).map((slot, idx) => {
                  const isSelected = selectedSlot === idx;
                  const isDragOver = dragOverSlot === idx;
                  const boundKey = slot ? getHotkeyNumberForItem(slot.uid) : null;
                  return (
                    <button
                      key={idx}
                      type="button"
                      draggable={slot !== null}
                      onClick={() => handleSlotClick(idx)}
                      onDoubleClick={() => {
                        if (slot && slot.category === 'tool') {
                          engineRef.current?.equipToolToVacantHotkey(idx);
                        }
                      }}
                      onMouseEnter={() => setHoveredSlotIdx(idx)}
                      onMouseLeave={() => setHoveredSlotIdx((prev) => (prev === idx ? null : prev))}
                      onFocus={() => setHoveredSlotIdx(idx)}
                      onBlur={() => setHoveredSlotIdx((prev) => (prev === idx ? null : prev))}
                      onDragStart={() => setDragSourceSlot(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverSlot !== idx) setDragOverSlot(idx);
                      }}
                      onDragLeave={() => {
                        if (dragOverSlot === idx) setDragOverSlot(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragSourceSlot !== null) {
                          engineRef.current?.moveInventorySlot(dragSourceSlot, idx);
                          setSelectedSlot(idx);
                        }
                        setDragSourceSlot(null);
                        setDragOverSlot(null);
                      }}
                      onDragEnd={() => {
                        setDragSourceSlot(null);
                        setDragOverSlot(null);
                        setDragOverHotkey(null);
                      }}
                      aria-label={
                        slot
                          ? `${slot.name} (${slot.quantity}) in slot ${idx + 1}`
                          : `Empty slot ${idx + 1}`
                      }
                      className={`relative flex h-24 flex-col items-center justify-center rounded-xl border p-2 text-center transition-colors ${
                        isDragOver
                          ? 'border-[#F2C96B] bg-[#D9A13B]/15'
                          : isSelected
                            ? 'border-[#F2C96B] bg-[#261E18]'
                            : slot
                              ? 'border-[#D9A13B]/25 bg-[#13100E] hover:border-[#D9A13B]/60'
                              : 'border-[#D9A13B]/10 bg-[#0B0908] hover:border-[#D9A13B]/28'
                      }`}
                    >
                      {boundKey !== null && (
                        <span className="font-mono-num absolute top-1 right-1.5 rounded bg-[#D9A13B] px-1 text-[10px] font-bold text-[#13100E]">
                          {hotkeyKeyLabels[boundKey - 1] ?? boundKey}
                        </span>
                      )}
                      {slot && (slot.quantity > 1 || slot.category === 'tool') && (
                        <span className="font-mono-num pointer-events-none absolute bottom-1 right-1.5 rounded bg-[#0B0908]/90 px-1 text-[10px] font-bold text-[#F2C96B]">
                          {slot.category === 'tool'
                            ? `${slot.quantity}/${MAX_TOOL_STACK}`
                            : `×${slot.quantity}`}
                        </span>
                      )}
                      {slot ? (
                        <span
                          className="flex h-16 w-16 items-center justify-center rounded-lg border"
                          style={{
                            borderColor: `${slot.accentHex}66`,
                            background: `radial-gradient(circle at 50% 42%, ${slot.colorHex}50 0%, #0B0908 82%)`,
                          }}
                          aria-hidden="true"
                        >
                          <ItemIcon
                            itemId={slot.itemId}
                            toolKind={slot.toolKind}
                            className="h-11 w-11"
                          />
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#5C5042] font-mono-num">
                          {idx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Hovered / Selected Item Inspector + Drop (Strict fixed height) */}
              <div className="mt-4 flex flex-col gap-3 border-t border-[#D9A13B]/18 pt-3">
                <div className="h-[92px] flex items-center justify-between gap-3 overflow-hidden">
                  {inspectedItem ? (
                    <>
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span
                          className="flex h-[70px] w-[70px] items-center justify-center rounded-xl border shrink-0"
                          style={{
                            borderColor: `${inspectedItem.accentHex}66`,
                            background: `radial-gradient(circle at 50% 42%, ${inspectedItem.colorHex}50 0%, #0B0908 82%)`,
                          }}
                        >
                          <ItemIcon
                            itemId={inspectedItem.itemId}
                            toolKind={inspectedItem.toolKind}
                            className="h-12 w-12"
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-sm font-semibold text-[#F2E9DA] truncate">
                            <span>{inspectedItem.name}</span>
                            <span className="font-mono-num text-xs text-[#F2C96B]">
                              {inspectedItem.category === 'tool'
                                ? `×${inspectedItem.quantity}/${MAX_TOOL_STACK}`
                                : `×${inspectedItem.quantity}`}
                            </span>
                            <span className="text-[#D9A13B]/35" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-xs font-medium capitalize text-[#78C78E]">
                              {inspectedItem.rarity}
                            </span>
                            <span className="text-[#D9A13B]/35" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-xs font-normal text-[#A99B88] truncate">
                              {inspectedItem.category === 'tool'
                                ? 'Double-click or drag to bottom-left Hotkey'
                                : inspectedItem.category === 'material'
                                  ? 'Crafting Material'
                                  : `${formatSpeciesLabel(inspectedItem.species)} drop`}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#A99B88] line-clamp-2">
                            {inspectedItem.description}
                          </p>
                        </div>
                      </div>

                      {selectedSlot !== null && selectedSlotItem && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleDropSlot(selectedSlot, false)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C94B4B]/40 bg-[#C94B4B]/15 px-3 py-1.5 text-xs font-medium text-[#F5B5B0] hover:bg-[#C94B4B]/25 transition-colors whitespace-nowrap"
                          >
                            <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {selectedSlotItem.quantity > 1
                                ? 'Drop 1'
                                : 'Drop to Ground'}
                            </span>
                          </button>
                          {selectedSlotItem.quantity > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDropSlot(selectedSlot, true)}
                              className="rounded-lg border border-[#C94B4B]/40 bg-[#C94B4B]/15 px-3 py-1.5 text-xs font-medium text-[#F5B5B0] hover:bg-[#C94B4B]/25 transition-colors whitespace-nowrap"
                            >
                              Drop All ({selectedSlotItem.quantity})
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-[#A99B88]">
                      Hover any icon to inspect details &amp; quantity · Click to select for dropping · Drag tools directly onto the bottom-left Hotkeys ({hotkeyKeyLabels.join(', ')}) to equip.
                    </p>
                  )}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => toggleModal('inventory')}
                    className="rounded-lg border border-[#D9A13B]/30 bg-[#13100E] px-4 py-2 text-xs font-semibold text-[#F2E9DA] hover:border-[#F2C96B]/60 hover:bg-[#261E18] transition-colors whitespace-nowrap"
                  >
                    Resume Game ({formatKeyCodeLabel(hud.hotkeyBindings.inventory)})
                  </button>
                </div>
              </div>
            </div>
          </div>
        </FolioModal>
      )}

      {/* NPC MERCHANT SHOP MODAL (Only accessible via E nearby Merchant Aldric) */}
      {shopOpen && (
        <FolioModal
          titleId="npc-shop-title"
          title={`${hud.merchantCoords.name} · Hollow Outfitter`}
          subtitle="Hover icons for info · Click for details · Double-click or Drag items between Shop & Bag to buy or sell"
          maxWidthClass="max-w-5xl"
          onClose={() => toggleModal('shop')}
          closeLabel="Close Shop"
          headerRight={
            <span className="inline-flex items-center gap-1.5 font-mono-num text-sm font-semibold text-[#F2C96B]">
              <Coins className="h-4 w-4 text-[#D9A13B]" aria-hidden="true" />
              {hud.coins.toLocaleString()}
            </span>
          }
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* LEFT: Single Unified Shop Grid with Top Category Tabs */}
            <section
              aria-label="Merchant stock"
              onDragOver={(e) => {
                if (shopDragItem?.from === 'bag') {
                  e.preventDefault();
                  setShopDropTarget('shop');
                }
              }}
              onDragLeave={() => {
                if (shopDropTarget === 'shop') setShopDropTarget(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setShopDropTarget(null);
                if (shopDragItem?.from === 'bag') {
                  const slot = hud.inventory[shopDragItem.idx];
                  if (slot) openSellBagDialog(slot, shopDragItem.idx);
                }
                setShopDragItem(null);
              }}
              className={`lg:col-span-6 lg:border-r lg:border-[#D9A13B]/18 lg:pr-5 rounded-lg flex flex-col transition-colors ${
                shopDropTarget === 'shop' ? 'bg-[#D9A13B]/10 p-2 -m-2' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#D9A13B]/16 pb-3">
                <div className="recessed-trough flex flex-wrap items-center gap-1 rounded-lg p-1">
                  {(
                    [
                      { id: 'all', label: 'All Stock' },
                      { id: 'tomes', label: 'Tomes' },
                      { id: 'supplies', label: 'Supplies' },
                      { id: 'pets', label: 'Pets' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setShopCategory(cat.id)}
                      className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                        shopCategory === cat.id
                          ? 'bg-[#D9A13B] text-[#13100E]'
                          : 'text-[#C6B8A3] hover:text-[#F2E9DA]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-[#A99B88] whitespace-nowrap">
                  {shopDragItem?.from === 'bag'
                    ? 'Drop here to Sell'
                    : 'Shop Stock'}
                </span>
              </div>

              {/* Single Unified Icon Grid (Fixed height container so layout never shifts) */}
              <div className="mt-3 grid grid-cols-4 sm:grid-cols-5 gap-2.5 h-[244px] content-start overflow-y-auto pr-1">
                {unifiedShopEntries.map((entry) => {
                  if (entry.kind === 'tome') {
                    const tome = entry.tome;
                    const rank = hud.tomeLevels[tome.key];
                    const cost = getTomeUpgradeCost(tome, rank);
                    const canBuy = hud.coins >= cost;
                    const isSelected =
                      shopSelected?.kind === 'tome' &&
                      shopSelected.tome.key === tome.key;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        draggable={canBuy}
                        aria-label={`${tome.name} Lv.${rank} (${cost} coins)`}
                        onMouseEnter={() =>
                          setShopHovered({ kind: 'tome', tome })
                        }
                        onMouseLeave={() => setShopHovered(null)}
                        onClick={() => setShopSelected({ kind: 'tome', tome })}
                        onDoubleClick={() => handlePurchaseTome(tome.key)}
                        onDragStart={() =>
                          setShopDragItem({
                            from: 'shop_tome',
                            tomeKey: tome.key,
                          })
                        }
                        onDragEnd={() => {
                          setShopDragItem(null);
                          setShopDropTarget(null);
                        }}
                        className={`relative flex h-16 flex-col items-center justify-center rounded-xl border transition-colors ${
                          isSelected
                            ? 'border-[#F2C96B] bg-[#261E18]'
                            : canBuy
                              ? 'border-[#D9A13B]/25 bg-[#13100E] hover:border-[#F2C96B]/60'
                              : 'border-[#D9A13B]/10 bg-[#0B0908] opacity-55'
                        }`}
                      >
                        <TomeIcon tomeKey={tome.key} className="h-8 w-8" />
                        <span className="font-mono-num absolute top-1 left-1 text-[9px] font-bold text-[#D8CBB8]">
                          Lv.{rank}
                        </span>
                        <span
                          className={`font-mono-num mt-1 text-[10px] font-semibold ${
                            canBuy ? 'text-[#F2C96B]' : 'text-[#E37A72]'
                          }`}
                        >
                          {cost}c
                        </span>
                      </button>
                    );
                  }

                  if (entry.kind === 'pet') {
                    const pet = entry.pet;
                    const owned = hud.ownedPets[pet.id];
                    const active = hud.activePetId === pet.id;
                    const canBuy = owned || hud.coins >= pet.cost;
                    const isSelected =
                      shopSelected?.kind === 'pet' &&
                      shopSelected.pet.id === pet.id;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        draggable={canBuy}
                        aria-label={`${pet.name} Pet (${owned ? (active ? 'Active' : 'Owned') : `${pet.cost} coins`})`}
                        onMouseEnter={() =>
                          setShopHovered({ kind: 'pet', pet })
                        }
                        onMouseLeave={() => setShopHovered(null)}
                        onClick={() => setShopSelected({ kind: 'pet', pet })}
                        onDoubleClick={() =>
                          engineRef.current?.buyOrEquipPet(pet.id)
                        }
                        onDragStart={() =>
                          setShopDragItem({ from: 'shop_pet', petId: pet.id })
                        }
                        onDragEnd={() => {
                          setShopDragItem(null);
                          setShopDropTarget(null);
                        }}
                        className={`relative flex h-16 flex-col items-center justify-center rounded-xl border transition-colors ${
                          active
                            ? 'border-[#4E9F6E] bg-[#4E9F6E]/20'
                            : isSelected
                              ? 'border-[#F2C96B] bg-[#261E18]'
                              : canBuy
                                ? 'border-[#D9A13B]/25 bg-[#13100E] hover:border-[#F2C96B]/60'
                                : 'border-[#D9A13B]/10 bg-[#0B0908] opacity-55'
                        }`}
                      >
                        <PetIcon petId={pet.id} className="h-8 w-8" />
                        <span className="font-mono-num absolute top-1 left-1 text-[9px] font-bold text-[#D8CBB8]">
                          {pet.name}
                        </span>
                        <span
                          className={`font-mono-num mt-1 text-[10px] font-semibold ${
                            active
                              ? 'text-[#78C78E]'
                              : owned
                                ? 'text-[#7FD3E6]'
                                : canBuy
                                  ? 'text-[#F2C96B]'
                                  : 'text-[#E37A72]'
                          }`}
                        >
                          {active ? 'Active' : owned ? 'Owned' : `${pet.cost}c`}
                        </span>
                      </button>
                    );
                  }

                  const supply = entry.supply;
                  const canBuy =
                    hud.coins >= supply.cost &&
                    (supply.kind !== 'heal' || hud.hp < hud.maxHp);
                  const isSelected =
                    shopSelected?.kind === 'supply' &&
                    shopSelected.supply.id === supply.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      draggable={canBuy}
                      aria-label={`${supply.name} (${supply.cost} coins)`}
                      onMouseEnter={() =>
                        setShopHovered({ kind: 'supply', supply })
                      }
                      onMouseLeave={() => setShopHovered(null)}
                      onClick={() =>
                        setShopSelected({ kind: 'supply', supply })
                      }
                      onDoubleClick={() => openBuySupplyDialog(supply)}
                      onDragStart={() =>
                        setShopDragItem({ from: 'shop_supply', supply })
                      }
                      onDragEnd={() => {
                        setShopDragItem(null);
                        setShopDropTarget(null);
                      }}
                      className={`relative flex h-16 flex-col items-center justify-center rounded-xl border transition-colors ${
                        isSelected
                          ? 'border-[#4E9F6E] bg-[#1B2B22]'
                          : canBuy
                            ? 'border-[#D9A13B]/25 bg-[#13100E] hover:border-[#4E9F6E]/60'
                            : 'border-[#D9A13B]/10 bg-[#0B0908] opacity-55'
                      }`}
                    >
                      <ItemIcon
                        itemId={supply.itemId ?? 'supply_heal'}
                        className="h-8 w-8"
                      />
                      {supply.quantity && supply.quantity > 1 && (
                        <span className="font-mono-num absolute top-1 right-1 text-[9px] font-bold text-[#D8CBB8]">
                          ×{supply.quantity}
                        </span>
                      )}
                      <span
                        className={`font-mono-num mt-1 text-[10px] font-semibold ${
                          canBuy ? 'text-[#F2C96B]' : 'text-[#E37A72]'
                        }`}
                      >
                        {supply.cost}c
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* RIGHT: Player Bag Icon Grid (Drop target to Buy / Drag source to Sell) */}
            <section
              aria-label="Satchel items to sell"
              onDragOver={(e) => {
                if (
                  shopDragItem?.from === 'shop_tome' ||
                  shopDragItem?.from === 'shop_supply' ||
                  shopDragItem?.from === 'shop_pet'
                ) {
                  e.preventDefault();
                  setShopDropTarget('bag');
                }
              }}
              onDragLeave={() => {
                if (shopDropTarget === 'bag') setShopDropTarget(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setShopDropTarget(null);
                if (shopDragItem?.from === 'shop_tome') {
                  handlePurchaseTome(shopDragItem.tomeKey);
                } else if (shopDragItem?.from === 'shop_supply') {
                  openBuySupplyDialog(shopDragItem.supply);
                } else if (shopDragItem?.from === 'shop_pet') {
                  engineRef.current?.buyOrEquipPet(shopDragItem.petId);
                }
                setShopDragItem(null);
              }}
              className={`lg:col-span-6 rounded-lg flex flex-col transition-colors ${
                shopDropTarget === 'bag' ? 'bg-[#4E9F6E]/10 p-2 -m-2' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#D9A13B]/16 pb-3">
                <h3 className="font-display text-sm font-semibold text-[#F2E9DA]">
                  Your Bag (Drag or Double-Click to Sell)
                </h3>
                <button
                  type="button"
                  onClick={() => engineRef.current?.sellAllTrophies()}
                  className="rounded-lg border border-[#D9A13B]/45 bg-[#D9A13B]/15 px-2.5 py-1 text-[11px] font-semibold text-[#F2C96B] hover:bg-[#D9A13B]/28 whitespace-nowrap shrink-0 transition-colors"
                >
                  Sell All Trophies
                </button>
              </div>

              <div className="mt-3 grid grid-cols-4 sm:grid-cols-5 gap-2 h-[280px] content-start overflow-y-auto pr-1">
                {hud.inventory.every((s) => s === null) ? (
                  <div className="col-span-full py-10 text-center text-xs text-[#A99B88]">
                    Your bag is empty.
                  </div>
                ) : (
                  hud.inventory.map((slot, idx) => {
                    if (!slot) return null;
                    const unitPrice = getItemSellPrice(slot);
                    const isSelected =
                      shopSelected?.kind === 'bag' &&
                      shopSelected.idx === idx;
                    return (
                      <button
                        key={slot.uid}
                        type="button"
                        draggable
                        aria-label={`${slot.name} ×${slot.quantity} (${unitPrice} coins each)`}
                        onMouseEnter={() =>
                          setShopHovered({ kind: 'bag', slot, idx })
                        }
                        onMouseLeave={() => setShopHovered(null)}
                        onClick={() =>
                          setShopSelected({ kind: 'bag', slot, idx })
                        }
                        onDoubleClick={() => openSellBagDialog(slot, idx)}
                        onDragStart={() =>
                          setShopDragItem({ from: 'bag', idx })
                        }
                        onDragEnd={() => {
                          setShopDragItem(null);
                          setShopDropTarget(null);
                        }}
                        className={`relative flex h-24 flex-col items-center justify-center rounded-xl border transition-colors ${
                          isSelected
                            ? 'border-[#F2C96B] bg-[#261E18]'
                            : 'border-[#D9A13B]/22 bg-[#13100E] hover:border-[#F2C96B]/60'
                        }`}
                      >
                        <span
                          className="flex h-14 w-14 items-center justify-center rounded-lg border"
                          style={{
                            borderColor: `${slot.accentHex}66`,
                            background: `radial-gradient(circle at 50% 42%, ${slot.colorHex}50 0%, #0B0908 82%)`,
                          }}
                        >
                          <ItemIcon
                            itemId={slot.itemId}
                            toolKind={slot.toolKind}
                            className="h-10 w-10"
                          />
                        </span>
                        <span className="font-mono-num absolute top-1 right-1 text-[9px] font-bold text-[#D8CBB8]">
                          ×{slot.quantity}
                        </span>
                        <span className="font-mono-num mt-1 text-[10px] text-[#F2C96B]">
                          +{unitPrice}c
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          {/* Hover Info Bar + Clicked Details Inspector (STRICT FIXED HEIGHT so hovering NEVER resizes Shop UI!) */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[#D9A13B]/18 pt-3.5">
            {/* Hover Info Box */}
            <div className="h-[88px] overflow-hidden md:border-r md:border-[#D9A13B]/15 md:pr-4 flex flex-col justify-center">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A99B88] shrink-0">
                Hovered Info
              </div>
              {shopHovered ? (
                shopHovered.kind === 'tome' ? (
                  <div className="mt-1 min-w-0">
                    <div className="text-sm font-semibold text-[#F2E9DA] truncate">
                      <span style={{ color: shopHovered.tome.accentHex }}>
                        {shopHovered.tome.name}
                      </span>{' '}
                      <span className="font-mono-num text-xs text-[#F2C96B]">
                        Lv.{hud.tomeLevels[shopHovered.tome.key]} → Lv.
                        {hud.tomeLevels[shopHovered.tome.key] + 1}
                      </span>
                    </div>
                    <div className="text-xs text-[#A99B88] truncate">
                      {shopHovered.tome.bonusPerLevelLabel} · Cost:{' '}
                      <span className="font-mono-num text-[#F2C96B]">
                        {getTomeUpgradeCost(
                          shopHovered.tome,
                          hud.tomeLevels[shopHovered.tome.key],
                        )}{' '}
                        Coins
                      </span>
                    </div>
                  </div>
                ) : shopHovered.kind === 'pet' ? (
                  <div className="mt-1 min-w-0">
                    <div className="text-sm font-semibold text-[#F2E9DA] truncate">
                      <span style={{ color: shopHovered.pet.primaryHex }}>
                        {shopHovered.pet.name} Companion
                      </span>{' '}
                      <span className="font-mono-num text-xs text-[#F2C96B]">
                        ({hud.ownedPets[shopHovered.pet.id] ? 'Owned' : `${shopHovered.pet.cost} Coins`})
                      </span>
                    </div>
                    <div className="text-xs text-[#A99B88] truncate">
                      {shopHovered.pet.description}
                    </div>
                  </div>
                ) : shopHovered.kind === 'supply' ? (
                  <div className="mt-1 min-w-0">
                    <div className="text-sm font-semibold text-[#F2E9DA] truncate">
                      {shopHovered.supply.name}{' '}
                      <span className="font-mono-num text-xs text-[#F2C96B]">
                        ({shopHovered.supply.cost} Coins)
                      </span>
                    </div>
                    <div className="text-xs text-[#A99B88] truncate">
                      {shopHovered.supply.description}
                    </div>
                  </div>
                ) : (
                  <div className="mt-1 min-w-0">
                    <div className="text-sm font-semibold text-[#F2E9DA] truncate">
                      {shopHovered.slot.name}{' '}
                      <span className="font-mono-num text-xs text-[#D8CBB8]">
                        ×{shopHovered.slot.quantity}
                      </span>
                    </div>
                    <div className="text-xs text-[#F2C96B] font-mono-num truncate">
                      Sell value: {getItemSellPrice(shopHovered.slot)} Coins each (
                      {getItemSellPrice(shopHovered.slot) *
                        shopHovered.slot.quantity}{' '}
                      total)
                    </div>
                  </div>
                )
              ) : (
                <p className="mt-1 text-xs text-[#7A6E5D] truncate">
                  Hover over any Shop or Bag icon to preview its price and bonus.
                </p>
              )}
            </div>

            {/* Selected Details & Action Box */}
            <div className="h-[88px] overflow-hidden flex items-center justify-between gap-3">
              {shopSelected ? (
                shopSelected.kind === 'tome' ? (
                  (() => {
                    const rank = hud.tomeLevels[shopSelected.tome.key];
                    const perRank = tomePerRankPct(shopSelected.tome.key);
                    const isMaxed =
                      shopSelected.tome.key === 'lifesteal' &&
                      rank >= MAX_LIFESTEAL_RANK;
                    const activeVal = Number(
                      Math.min(
                        shopSelected.tome.key === 'lifesteal' ? 4 : Infinity,
                        rank * perRank,
                      ).toFixed(1),
                    );
                    const nextVal = Number(
                      Math.min(
                        shopSelected.tome.key === 'lifesteal' ? 4 : Infinity,
                        (rank + 1) * perRank,
                      ).toFixed(1),
                    );
                    const cost = getTomeUpgradeCost(shopSelected.tome, rank);
                    return (
                      <>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#F2E9DA] truncate">
                            {shopSelected.tome.name} (Lv.{rank})
                          </div>
                          <div className="text-xs text-[#A99B88] line-clamp-2">
                            {shopSelected.tome.description} Active: +{activeVal}%
                            {isMaxed ? ' · Maxed (4% cap)' : ` → Next: +${nextVal}%`}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isMaxed || hud.coins < cost}
                          onClick={() => handlePurchaseTome(shopSelected.tome.key)}
                          className="rounded-lg bg-[#D9A13B] px-3.5 py-2 font-mono-num text-xs font-semibold text-[#13100E] hover:bg-[#F2C96B] disabled:bg-[#13100E] disabled:text-[#7A6E5D] disabled:border disabled:border-[#D9A13B]/15 shrink-0"
                        >
                          {isMaxed ? 'Maxed' : `Buy (${cost}c)`}
                        </button>
                      </>
                    );
                  })()
                ) : shopSelected.kind === 'pet' ? (
                  <>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F2E9DA] truncate">
                        {shopSelected.pet.name} Auto-Loot Pet
                      </div>
                      <div className="text-xs text-[#A99B88] line-clamp-2">
                        {shopSelected.pet.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={
                        !hud.ownedPets[shopSelected.pet.id] &&
                        hud.coins < shopSelected.pet.cost
                      }
                      onClick={() =>
                        engineRef.current?.buyOrEquipPet(shopSelected.pet.id)
                      }
                      className={`rounded-lg px-3.5 py-2 font-mono-num text-xs font-semibold shrink-0 ${
                        hud.activePetId === shopSelected.pet.id
                          ? 'border border-[#4E9F6E]/55 bg-[#4E9F6E]/20 text-[#8FD8A5] hover:bg-[#4E9F6E]/30'
                          : hud.ownedPets[shopSelected.pet.id]
                            ? 'bg-[#7FD3E6] text-[#0E161A] hover:bg-[#A0E1F0]'
                            : 'bg-[#D9A13B] text-[#13100E] hover:bg-[#F2C96B] disabled:bg-[#13100E] disabled:text-[#7A6E5D]'
                      }`}
                    >
                      {hud.activePetId === shopSelected.pet.id
                        ? 'Unequip'
                        : hud.ownedPets[shopSelected.pet.id]
                          ? 'Summon'
                          : `Buy (${shopSelected.pet.cost}c)`}
                    </button>
                  </>
                ) : shopSelected.kind === 'supply' ? (
                  <>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F2E9DA] truncate">
                        {shopSelected.supply.name}
                      </div>
                      <div className="text-xs text-[#A99B88] line-clamp-2">
                        {shopSelected.supply.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={
                        hud.coins < shopSelected.supply.cost ||
                        (shopSelected.supply.kind === 'heal' &&
                          hud.hp >= hud.maxHp)
                      }
                      onClick={() => openBuySupplyDialog(shopSelected.supply)}
                      className="rounded-lg bg-[#4E9F6E] px-3.5 py-2 font-mono-num text-xs font-semibold text-[#0B140E] hover:bg-[#62B583] disabled:bg-[#13100E] disabled:text-[#7A6E5D] shrink-0"
                    >
                      Buy ({shopSelected.supply.cost}c)
                    </button>
                  </>
                ) : (
                  <>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F2E9DA] truncate">
                        {shopSelected.slot.name} ×{shopSelected.slot.quantity}
                      </div>
                      <div className="text-xs text-[#A99B88] line-clamp-2">
                        {shopSelected.slot.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openSellBagDialog(shopSelected.slot, shopSelected.idx)
                      }
                      className="rounded-lg bg-[#D9A13B] px-3.5 py-2 font-mono-num text-xs font-semibold text-[#13100E] hover:bg-[#F2C96B] shrink-0"
                    >
                      Sell ({getItemSellPrice(shopSelected.slot)}c ea)
                    </button>
                  </>
                )
              ) : (
                <p className="text-xs text-[#7A6E5D]">
                  Click an icon to view full details, or double-click / drag to trade.
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 flex justify-end border-t border-[#D9A13B]/15 pt-3.5">
            <button
              type="button"
              onClick={() => toggleModal('shop')}
              className="rounded-lg border border-[#D9A13B]/30 bg-[#13100E] px-4 py-2 text-xs font-semibold text-[#F2E9DA] hover:border-[#F2C96B]/60 hover:bg-[#261E18] transition-colors"
            >
              Close Shop (Esc)
            </button>
          </div>

          {/* TRADE QUANTITY PICKER OVERLAY (Min, 1/4, 1/3, 1/2, Max) */}
          {tradeDialog && (
            <div
              role="dialog"
              aria-modal="true"
              className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-[#0B0908]/85 backdrop-blur-[2px] p-4"
            >
              <div className="folio-surface relative w-full max-w-sm rounded-xl p-5">
                <BrassCornerFiligree />
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#F2E9DA]">
                      {tradeDialog.kind === 'buy_supply'
                        ? `Purchase ${tradeDialog.supply.name}`
                        : `Sell ${tradeDialog.slot.name}`}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#A99B88] font-mono-num">
                      Max available: {tradeDialog.maxQty}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTradeDialog(null)}
                    aria-label="Cancel trade"
                    className="rounded-lg p-1 text-[#A99B88] hover:bg-[#261E18] hover:text-[#F2E9DA]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Quick Fraction Presets: Min, 1/4, 1/3, 1/2, Max */}
                <div className="mt-4 grid grid-cols-5 gap-1.5">
                  {(
                    [
                      { label: 'Min', val: 1 },
                      {
                        label: '1/4',
                        val: Math.max(1, Math.floor(tradeDialog.maxQty / 4)),
                      },
                      {
                        label: '1/3',
                        val: Math.max(1, Math.floor(tradeDialog.maxQty / 3)),
                      },
                      {
                        label: '1/2',
                        val: Math.max(1, Math.floor(tradeDialog.maxQty / 2)),
                      },
                      { label: 'Max', val: tradeDialog.maxQty },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setTradeQty(preset.val)}
                      className={`rounded-lg border py-1.5 font-mono-num text-xs font-semibold transition-colors ${
                        tradeQty === preset.val
                          ? 'border-[#F2C96B] bg-[#D9A13B] text-[#13100E]'
                          : 'border-[#D9A13B]/20 bg-[#13100E] text-[#D8CBB8] hover:border-[#D9A13B]/50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Quantity Input */}
                <div className="mt-3 flex items-center justify-between gap-2 border-y border-[#D9A13B]/15 py-2.5">
                  <span className="text-xs text-[#D8CBB8]">Quantity</span>
                  <input
                    type="number"
                    min={1}
                    max={tradeDialog.maxQty}
                    value={tradeQty}
                    onChange={(e) =>
                      setTradeQty(
                        Math.max(
                          1,
                          Math.min(
                            tradeDialog.maxQty,
                            Number(e.target.value) || 1,
                          ),
                        ),
                      )
                    }
                    className="recessed-trough w-24 rounded border border-[#D9A13B]/30 px-2 py-1 text-right font-mono-num text-sm font-semibold text-[#F2E9DA] focus:border-[#F2C96B] focus:outline-none"
                  />
                </div>

                {/* Total Coins */}
                <div className="mt-3 flex items-center justify-between text-xs font-mono-num">
                  <span className="text-[#A99B88]">
                    {tradeDialog.kind === 'buy_supply'
                      ? 'Total Cost'
                      : 'Total Payout'}
                  </span>
                  <span className="text-sm font-bold text-[#F2C96B]">
                    {tradeDialog.kind === 'buy_supply'
                      ? tradeDialog.supply.cost * tradeQty
                      : getItemSellPrice(tradeDialog.slot) * tradeQty}{' '}
                    Coins
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setTradeDialog(null)}
                    className="rounded-lg border border-[#D9A13B]/25 bg-[#13100E] px-3.5 py-2 text-xs font-medium text-[#D8CBB8] hover:bg-[#261E18]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmTradeDialog}
                    className="rounded-lg bg-[#D9A13B] px-4 py-2 text-xs font-bold text-[#13100E] hover:bg-[#F2C96B]"
                  >
                    {tradeDialog.kind === 'buy_supply'
                      ? 'Confirm Purchase'
                      : 'Confirm Sale'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </FolioModal>
      )}

      {/* PLAYABLE CHARACTERS MODAL */}
      {charactersOpen && (
        <FolioModal
          titleId="characters-title"
          title="Wayfinder Heroes"
          subtitle="Each hero grows attributes passively every level-up based on their specialization. Defeat all 3 Hollow bosses to unlock Kaelen; two more unlock in future worlds."
          maxWidthClass="max-w-3xl"
          onClose={() => toggleModal('characters')}
          closeLabel="Close Heroes"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
            {CHARACTER_DEFS.map((char) => {
              const isUnlocked = hud.unlockedCharacters[char.id];
              const isActive = hud.activeCharacterId === char.id;
              return (
                <div
                  key={char.id}
                  className={`border-b border-[#D9A13B]/15 pb-4 transition-opacity ${
                    !isUnlocked ? 'opacity-75' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D9A13B]/45 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${char.cloakHex}, ${char.visorHex})`,
                        }}
                      >
                        {isUnlocked ? (
                          <Users className="h-4 w-4 text-[#13100E]" aria-hidden="true" />
                        ) : (
                          <Lock className="h-4 w-4 text-[#13100E]" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-sm font-semibold text-[#F2E9DA] truncate">
                          {char.name}
                        </div>
                        <div className="text-[11px] text-[#A99B88] truncate">
                          {char.title}
                        </div>
                      </div>
                    </div>

                    {isActive ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F2C96B] whitespace-nowrap">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Active
                      </span>
                    ) : isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => handleSwitchCharacter(char.id)}
                        className="rounded-lg bg-[#D9A13B] px-3 py-1.5 text-xs font-semibold text-[#13100E] hover:bg-[#F2C96B] transition-colors whitespace-nowrap"
                      >
                        Select Hero
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7A6E5D] whitespace-nowrap">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Locked
                      </span>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 font-mono-num text-[11px] text-[#78C78E]">
                    <span>+{char.growthPerLevel.vitality} Vitality / Lv</span>
                    <span>+{char.growthPerLevel.strength} Strength / Lv</span>
                    <span>+{char.growthPerLevel.agility} Agility / Lv</span>
                    <span>+{char.growthPerLevel.spirit} Spirit / Lv</span>
                  </div>

                  <div className="mt-2.5 text-[11px] text-[#A99B88]">
                    Unlock: <span className="text-[#D8CBB8]">{char.unlockRequirement}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={() => toggleModal('characters')}
              className="rounded-lg border border-[#D9A13B]/30 bg-[#13100E] px-4 py-2 text-xs font-semibold text-[#F2E9DA] hover:border-[#F2C96B]/60 hover:bg-[#261E18] transition-colors"
            >
              Close ({formatKeyCodeLabel(hud.hotkeyBindings.heroes)})
            </button>
          </div>
        </FolioModal>
      )}

      {/* STORAGE CHEST MODAL (Press E nearby) */}
      {hud.activeStorage && (
        <FolioModal
          titleId="storage-chest-title"
          title={hud.activeStorage.name}
          subtitle={
            <span className="font-mono-num">
              Chest HP {hud.activeStorage.hp}/{hud.activeStorage.maxHp} · Stored Items:{' '}
              {hud.activeStorage.items.reduce(
                (sum, s) => sum + (s?.quantity ?? 0),
                0,
              )}{' '}
              · Auto-expands as you store items
            </span>
          }
          maxWidthClass="max-w-4xl"
          onClose={() => engineRef.current?.closeActiveStorage()}
          closeLabel="Close Storage Chest"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Bag -> Chest */}
            <section className="md:border-r md:border-[#D9A13B]/18 md:pr-6">
              <h3 className="font-display text-sm font-semibold text-[#F2E9DA] mb-2">
                Your Satchel (Deposit)
              </h3>
              <div className="divide-y divide-[#D9A13B]/12 max-h-[380px] overflow-y-auto pr-1">
                {hud.inventory.every((s) => s === null) ? (
                  <div className="py-10 text-center text-xs text-[#A99B88]">
                    Your satchel is empty.
                  </div>
                ) : (
                  hud.inventory.map((slot, idx) => {
                    if (!slot) return null;
                    return (
                      <div
                        key={slot.uid}
                        className="flex items-center justify-between gap-2 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="flex h-12 w-12 items-center justify-center rounded-lg border shrink-0"
                            style={{
                              borderColor: `${slot.accentHex}66`,
                              background: `radial-gradient(circle at 50% 42%, ${slot.colorHex}50 0%, #0B0908 82%)`,
                            }}
                          >
                            <ItemIcon
                              itemId={slot.itemId}
                              toolKind={slot.toolKind}
                              className="h-9 w-9"
                            />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[#F2E9DA] truncate">
                              {slot.name}
                            </div>
                            <div className="font-mono-num text-[10px] text-[#A99B88]">
                              ×{slot.quantity}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              engineRef.current?.depositToActiveStorage(idx, false)
                            }
                            className="rounded-md border border-[#D9A13B]/25 bg-[#13100E] px-2.5 py-1 text-[11px] font-medium text-[#F2E9DA] hover:bg-[#D9A13B] hover:text-[#13100E] transition-colors"
                          >
                            Store 1
                          </button>
                          {slot.quantity > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                engineRef.current?.depositToActiveStorage(idx, true)
                              }
                              className="rounded-md border border-[#D9A13B]/45 bg-[#D9A13B]/15 px-2.5 py-1 text-[11px] font-semibold text-[#F2C96B] hover:bg-[#D9A13B] hover:text-[#13100E] transition-colors"
                            >
                              All
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Chest -> Bag */}
            <section>
              <h3 className="font-display text-sm font-semibold text-[#F2E9DA] mb-2">
                Storage Chest (Withdraw)
              </h3>
              <div className="divide-y divide-[#D9A13B]/12 max-h-[380px] overflow-y-auto pr-1">
                {hud.activeStorage.items.every((s) => s === null) ? (
                  <div className="py-10 text-center text-xs text-[#A99B88]">
                    This chest is currently empty.
                  </div>
                ) : (
                  hud.activeStorage.items.map((slot, idx) => {
                    if (!slot) return null;
                    const jumpCapBlocked =
                      slot.itemId === 'jump_feather' &&
                      countInventoryItem(hud.inventory, 'jump_feather') >= 3;
                    return (
                      <div
                        key={slot.uid}
                        className="flex items-center justify-between gap-2 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="flex h-12 w-12 items-center justify-center rounded-lg border shrink-0"
                            style={{
                              borderColor: `${slot.accentHex}66`,
                              background: `radial-gradient(circle at 50% 42%, ${slot.colorHex}50 0%, #0B0908 82%)`,
                            }}
                          >
                            <ItemIcon
                              itemId={slot.itemId}
                              toolKind={slot.toolKind}
                              className="h-9 w-9"
                            />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[#F2E9DA] truncate">
                              {slot.name}
                            </div>
                            <div className="font-mono-num text-[10px] text-[#A99B88]">
                              ×{slot.quantity}
                              {jumpCapBlocked && ' · Bag Max (3/3)'}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={jumpCapBlocked}
                            onClick={() =>
                              engineRef.current?.withdrawFromActiveStorage(idx, false)
                            }
                            className="rounded-md border border-[#D9A13B]/25 bg-[#13100E] px-2.5 py-1 text-[11px] font-medium text-[#F2E9DA] hover:bg-[#4E9F6E] hover:text-[#0B140E] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                          >
                            {jumpCapBlocked ? 'Bag Max 3/3' : 'Take 1'}
                          </button>
                          {slot.quantity > 1 && !jumpCapBlocked && (
                            <button
                              type="button"
                              onClick={() =>
                                engineRef.current?.withdrawFromActiveStorage(idx, true)
                              }
                              className="rounded-md border border-[#4E9F6E]/45 bg-[#4E9F6E]/15 px-2.5 py-1 text-[11px] font-semibold text-[#8FD8A5] hover:bg-[#4E9F6E] hover:text-[#0B140E] transition-colors"
                            >
                              All
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          <div className="mt-4 flex justify-end border-t border-[#D9A13B]/15 pt-3.5">
            <button
              type="button"
              onClick={() => engineRef.current?.closeActiveStorage()}
              className="rounded-lg border border-[#D9A13B]/30 bg-[#13100E] px-4 py-2 text-xs font-semibold text-[#F2E9DA] hover:border-[#F2C96B]/60 hover:bg-[#261E18] transition-colors"
            >
              Close Chest (Esc)
            </button>
          </div>
        </FolioModal>
      )}

      {/* BUILD STRUCTURE SELECTOR MODAL (Including Bed & Lamp Post) */}
      {buildMenuOpen && (
        <FolioModal
          titleId="build-menu-title"
          title="Build Structures, Beds, Lamps & Totems"
          subtitle={
            hud.gameMode === 'creative'
              ? 'Creative Mode Active — All structures place freely · Left-Click places · Middle-Click removes · Right-Click opens menu · R rotates'
              : 'Pick a structure to snap-place · Left-Click places · Middle-Click removes · Right-Click opens menu · R rotates'
          }
          maxWidthClass="max-w-3xl"
          onClose={() => toggleModal('build')}
          closeLabel="Close Build Menu"
        >
          <div className="recessed-trough flex flex-wrap items-center gap-1 rounded-lg p-1 w-fit">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'structural', label: 'Structural' },
                { id: 'utilities', label: 'Utilities' },
                { id: 'totems', label: 'Totems' },
              ] as const
            ).map((tab) => {
              const count =
                tab.id === 'all'
                  ? BUILD_RECIPES.length
                  : BUILD_RECIPES.filter((r) => r.category === tab.id).length;
              const active = buildCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBuildCategory(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#D9A13B] text-[#13100E]'
                      : 'text-[#C6B8A3] hover:text-[#F2E9DA]'
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="mt-4 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {BUILD_RECIPES.filter(
              (piece) =>
                buildCategory === 'all' || piece.category === buildCategory,
            ).map((piece) => {
              const isCreative = hud.gameMode === 'creative';
              const canAfford =
                isCreative ||
                piece.costs.every(
                  (c) => countInventoryItem(hud.inventory, c.itemId) >= c.count,
                );
              const isHovered = hoveredBuildPiece?.kind === piece.kind;
              return (
                <button
                  key={piece.kind}
                  type="button"
                  aria-label={piece.name}
                  onMouseEnter={() => setHoveredBuildPiece(piece)}
                  onMouseLeave={() =>
                    setHoveredBuildPiece((prev) =>
                      prev?.kind === piece.kind ? null : prev,
                    )
                  }
                  onFocus={() => setHoveredBuildPiece(piece)}
                  onBlur={() =>
                    setHoveredBuildPiece((prev) =>
                      prev?.kind === piece.kind ? null : prev,
                    )
                  }
                  onClick={() => handleSelectBuildPiece(piece.kind)}
                  className={`flex h-24 items-center justify-center rounded-xl border transition-colors ${
                    isHovered
                      ? 'border-[#F2C96B] bg-[#261E18]'
                      : canAfford
                        ? 'border-[#4E9F6E]/45 bg-[#13100E] hover:border-[#78C78E] hover:bg-[#1E261E]'
                        : 'border-[#D9A13B]/15 bg-[#0B0908] opacity-60 hover:border-[#D9A13B]/35'
                  }`}
                >
                  <span className="recessed-trough flex h-16 w-16 items-center justify-center rounded-lg border border-[#D9A13B]/25 shrink-0">
                    <BuildIcon
                      kind={piece.kind}
                      className="h-11 w-11 shrink-0"
                    />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Hovered Structure Details Panel (STRICT FIXED HEIGHT so hovering never resizes modal) */}
          <div className="mt-4 h-[116px] border-t border-[#D9A13B]/18 pt-3 flex items-center overflow-hidden">
            {hoveredBuildPiece ? (
              <div className="flex items-center justify-between gap-4 w-full min-w-0">
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <span className="recessed-trough flex h-14 w-14 items-center justify-center rounded-lg border border-[#D9A13B]/35 shrink-0">
                    <BuildIcon
                      kind={hoveredBuildPiece.kind}
                      className="h-10 w-10 shrink-0"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-display text-sm font-semibold text-[#F2E9DA]">
                        {hoveredBuildPiece.name}
                      </span>
                      <span className="text-[#D9A13B]/35" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs capitalize text-[#78C78E] font-medium">
                        {hoveredBuildPiece.category}
                      </span>
                      <span className="text-[#D9A13B]/35" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono-num text-xs text-[#F2C96B] font-semibold">
                        {hoveredBuildPiece.maxHp.toLocaleString()} HP
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#A99B88] line-clamp-1">
                      {hoveredBuildPiece.description}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono-num text-xs">
                      {hud.gameMode === 'creative' ? (
                        <span className="text-[#78C78E] font-semibold">
                          Creative: Free Placement
                        </span>
                      ) : (
                        hoveredBuildPiece.costs.map((c) => {
                          const owned = countInventoryItem(hud.inventory, c.itemId);
                          const ok = owned >= c.count;
                          return (
                            <span
                              key={c.itemId}
                              className={`inline-flex items-center gap-1.5 ${
                                ok ? 'text-[#78C78E]' : 'text-[#E37A72]'
                              }`}
                            >
                              <ItemIcon itemId={c.itemId} className="h-5 w-5 shrink-0" />
                              <span>
                                {c.name}: {owned}/{c.count}
                              </span>
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-[#A99B88]">
                Hover any building icon to view its HP, description, and required materials. Click an icon to start placing.
              </div>
            )}
          </div>

          <div className="mt-3 flex justify-end border-t border-[#D9A13B]/15 pt-3.5">
            <button
              type="button"
              onClick={() => toggleModal('build')}
              className="rounded-lg border border-[#D9A13B]/30 bg-[#13100E] px-4 py-2 text-xs font-semibold text-[#F2E9DA] hover:border-[#F2C96B]/60 hover:bg-[#261E18] transition-colors"
            >
              Close ({formatKeyCodeLabel(hud.hotkeyBindings.build)})
            </button>
          </div>
        </FolioModal>
      )}

      {/* ESCAPE MENU MODAL (Mode & Difficulty, Audio & Settings, Hotkeys, Debug Console) */}
      {menuOpen && (
        <FolioModal
          titleId="escape-menu-title"
          title="Game Menu"
          subtitle="Game Paused · Configure Mode, Difficulty, Audio & Music, Settings, Hotkeys & Debug Console"
          maxWidthClass="max-w-2xl"
          onClose={() => toggleModal('menu')}
          closeLabel="Close Menu"
        >
          {/* Menu Section Tabs */}
          <div className="recessed-trough grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setMenuTab('mode')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                menuTab === 'mode'
                  ? 'bg-[#D9A13B] text-[#13100E]'
                  : 'text-[#C6B8A3] hover:text-[#F2E9DA]'
              }`}
            >
              <Gamepad2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Mode &amp; Diff</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuTab('settings')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                menuTab === 'settings'
                  ? 'bg-[#D9A13B] text-[#13100E]'
                  : 'text-[#C6B8A3] hover:text-[#F2E9DA]'
              }`}
            >
              <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuTab('hotkeys')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                menuTab === 'hotkeys'
                  ? 'bg-[#D9A13B] text-[#13100E]'
                  : 'text-[#C6B8A3] hover:text-[#F2E9DA]'
              }`}
            >
              <Keyboard className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Hotkeys</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuTab('console')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                menuTab === 'console'
                  ? 'bg-[#D9A13B] text-[#13100E]'
                  : 'text-[#C6B8A3] hover:text-[#F2E9DA]'
              }`}
            >
              <Terminal className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Console</span>
            </button>
          </div>

          {/* Tab 1: Game Mode & Difficulty */}
          {menuTab === 'mode' && (
            <div className="mt-4 divide-y divide-[#D9A13B]/15">
              <div className="pb-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A99B88]">
                  Game Mode
                </h3>
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      {
                        id: 'survival' as GameMode,
                        title: 'Survival',
                        desc: 'Gather resources, craft tools, and spend wood/stone to build structures.',
                      },
                      {
                        id: 'creative' as GameMode,
                        title: 'Creative',
                        desc: 'Place all buildings and Defense Totems freely without material requirements.',
                      },
                    ] as const
                  ).map((m) => {
                    const active = hud.gameMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => engineRef.current?.setGameMode(m.id)}
                        className={`rounded-xl border p-3 text-left transition-colors ${
                          active
                            ? 'border-[#F2C96B] bg-[#D9A13B]/15'
                            : 'border-[#D9A13B]/20 bg-[#13100E] hover:border-[#D9A13B]/50'
                        }`}
                      >
                        <div className="text-sm font-semibold text-[#F2E9DA]">
                          {m.title}
                        </div>
                        <div className="mt-0.5 text-xs text-[#A99B88]">
                          {m.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="py-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A99B88]">
                  Difficulty
                </h3>
                <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DIFFICULTY_OPTIONS.map((opt) => {
                    const active = hud.difficulty === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => engineRef.current?.setDifficulty(opt.id)}
                        className={`rounded-xl border p-2.5 text-left transition-colors ${
                          active
                            ? 'border-[#F2C96B] bg-[#D9A13B]/15'
                            : 'border-[#D9A13B]/20 bg-[#13100E] hover:border-[#D9A13B]/50'
                        }`}
                      >
                        <div className="text-xs font-semibold text-[#F2E9DA]">
                          {opt.label}
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#A99B88]">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#F2E9DA]">
                    World Time &amp; Save / Reset
                  </div>
                  <div className="text-[11px] text-[#A99B88]">
                    Save current world locally, switch time, or respawn at courtyard
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {TIME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleTimeChange(opt.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        hud.timeOfDay === opt.id
                          ? 'bg-[#D9A13B] text-[#13100E] font-semibold'
                          : 'border border-[#D9A13B]/25 bg-[#13100E] text-[#D8CBB8] hover:border-[#F2C96B]/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => engineRef.current?.saveGameToStorage()}
                    className="rounded-lg border border-[#4E9F6E]/45 bg-[#4E9F6E]/15 px-3 py-1.5 text-xs font-medium text-[#8FD8A5] hover:bg-[#4E9F6E]/25 transition-colors"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleReset();
                      openModal('none');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C94B4B]/40 bg-[#C94B4B]/15 px-3 py-1.5 text-xs font-medium text-[#F5B5B0] hover:bg-[#C94B4B]/25 transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Respawn</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteSaveWithFade}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C94B4B]/55 bg-[#C94B4B]/20 px-3 py-1.5 text-xs font-medium text-[#F5B5B0] hover:bg-[#C94B4B]/30 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete Save</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Audio & Settings */}
          {menuTab === 'settings' && (
            <div className="mt-4 divide-y divide-[#D9A13B]/15">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-3.5">
                <div>
                  <div className="text-sm font-medium text-[#F2E9DA]">
                    Master Audio Volume
                  </div>
                  <div className="font-mono-num text-xs text-[#A99B88]">
                    {hud.settings.muted
                      ? 'Muted'
                      : `${Math.round(hud.settings.audioVolume * 100)}% Volume`}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(hud.settings.audioVolume * 100)}
                    onChange={(e) =>
                      engineRef.current?.updateSettings({
                        audioVolume: Number(e.target.value) / 100,
                      })
                    }
                    aria-label="Master Volume"
                    className="w-36 accent-[#D9A13B]"
                  />
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9A13B]/30 bg-[#13100E] px-3 py-1.5 text-xs font-medium text-[#F2E9DA] hover:border-[#F2C96B]/60"
                  >
                    {hud.settings.muted ? (
                      <VolumeX className="h-3.5 w-3.5 text-[#E37A72]" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-[#78C78E]" aria-hidden="true" />
                    )}
                    <span>{hud.settings.muted ? 'Unmute' : 'Mute'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                <div>
                  <div className="text-sm font-medium text-[#F2E9DA]">
                    Background Music
                  </div>
                  <div className="font-mono-num text-xs text-[#A99B88]">
                    {hud.settings.musicEnabled
                      ? `${Math.round(hud.settings.musicVolume * 100)}% · Adaptive biome & boss score`
                      : 'Music Off'}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(hud.settings.musicVolume * 100)}
                    onChange={(e) =>
                      engineRef.current?.updateSettings({
                        musicVolume: Number(e.target.value) / 100,
                      })
                    }
                    aria-label="Music Volume"
                    className="w-36 accent-[#D9A13B]"
                  />
                  <button
                    type="button"
                    onClick={handleToggleMusic}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      hud.settings.musicEnabled
                        ? 'border-[#D9A13B]/55 bg-[#D9A13B]/18 text-[#F2C96B]'
                        : 'border-[#D9A13B]/20 bg-[#13100E] text-[#8B7D6B]'
                    }`}
                  >
                    <Music className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{hud.settings.musicEnabled ? 'On' : 'Off'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                <div>
                  <div className="text-sm font-medium text-[#F2E9DA]">
                    Mouse Look Sensitivity
                  </div>
                  <div className="font-mono-num text-xs text-[#A99B88]">
                    {hud.settings.mouseSensitivity.toFixed(1)}× speed
                  </div>
                </div>
                <input
                  type="range"
                  min={40}
                  max={250}
                  value={Math.round(hud.settings.mouseSensitivity * 100)}
                  onChange={(e) =>
                    engineRef.current?.updateSettings({
                      mouseSensitivity: Number(e.target.value) / 100,
                    })
                  }
                  aria-label="Mouse Sensitivity"
                  className="w-44 accent-[#D9A13B]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                <div>
                  <div className="text-sm font-medium text-[#F2E9DA]">
                    Camera Field of View (FOV)
                  </div>
                  <div className="font-mono-num text-xs text-[#A99B88]">
                    {hud.settings.fov}°
                  </div>
                </div>
                <input
                  type="range"
                  min={48}
                  max={76}
                  value={hud.settings.fov}
                  onChange={(e) =>
                    engineRef.current?.updateSettings({
                      fov: Number(e.target.value),
                    })
                  }
                  aria-label="Camera FOV"
                  className="w-44 accent-[#D9A13B]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3.5">
                <div>
                  <div className="text-sm font-medium text-[#F2E9DA]">
                    Dynamic Shadows &amp; Auto-Fire
                  </div>
                  <div className="text-xs text-[#A99B88]">
                    Toggle 3D cast shadows or skill auto-casting
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      engineRef.current?.updateSettings({
                        shadowsEnabled: !hud.settings.shadowsEnabled,
                      })
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      hud.settings.shadowsEnabled
                        ? 'border-[#D9A13B]/60 bg-[#D9A13B]/18 text-[#F2C96B]'
                        : 'border-[#D9A13B]/20 bg-[#13100E] text-[#A99B88]'
                    }`}
                  >
                    Shadows: {hud.settings.shadowsEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleAutoShoot()}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      hud.autoShootEnabled
                        ? 'border-[#F09A58]/60 bg-[#F09A58]/18 text-[#F5BC8C]'
                        : 'border-[#D9A13B]/20 bg-[#13100E] text-[#A99B88]'
                    }`}
                  >
                    Auto-Fire: {hud.autoShootEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Custom Hotkeys */}
          {menuTab === 'hotkeys' && (
            <div className="mt-4">
              <div className="flex items-center justify-between gap-3 border-b border-[#D9A13B]/15 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#F2E9DA]">
                    Keybindings &amp; Hotkeys
                  </h3>
                  <p className="text-xs text-[#A99B88]">
                    Click any binding and press a key to customize (saved automatically)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRebindingAction(null);
                    engineRef.current?.resetHotkeyBindings();
                  }}
                  className="rounded-lg border border-[#D9A13B]/30 bg-[#13100E] px-3 py-1.5 text-xs font-medium text-[#D8CBB8] hover:border-[#F2C96B]/60"
                >
                  Reset Defaults
                </button>
              </div>

              <div className="mt-2 divide-y divide-[#D9A13B]/12 max-h-[320px] overflow-y-auto pr-1">
                {HOTKEY_ACTION_LABELS.map((item) => {
                  const isListening = rebindingAction === item.action;
                  const keyLabel = formatKeyCodeLabel(
                    hud.hotkeyBindings[item.action],
                  );
                  return (
                    <div
                      key={item.action}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#A99B88] mr-2">
                          {item.category}
                        </span>
                        <span className="text-xs font-medium text-[#F2E9DA]">
                          {item.label}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setRebindingAction(
                            isListening ? null : item.action,
                          )
                        }
                        className={`min-w-[84px] rounded-lg border px-3 py-1.5 font-mono-num text-xs font-semibold transition-colors ${
                          isListening
                            ? 'border-[#F2C96B] bg-[#D9A13B] text-[#13100E]'
                            : 'border-[#D9A13B]/25 bg-[#13100E] text-[#F2C96B] hover:border-[#F2C96B]/60'
                        }`}
                      >
                        {isListening ? 'Press Key...' : keyLabel}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tab 4: Debug Console */}
          {menuTab === 'console' && (
            <div className="mt-4">
              <div className="flex flex-wrap items-center gap-1.5 mb-3">
                <span className="text-[11px] text-[#A99B88] mr-1">Quick run:</span>
                {[
                  'spawn axe 1000',
                  'spawn jump 1',
                  'gamemode creative',
                  'gamemode survival',
                  'give coins 5000',
                  'help',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleRunDebugCommand(sample)}
                    className="font-mono-num rounded border border-[#D9A13B]/22 bg-[#13100E] px-2 py-0.5 text-[11px] text-[#D8CBB8] hover:border-[#F2C96B]/55 hover:text-[#F2C96B] transition-colors"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              <div className="recessed-trough h-44 overflow-y-auto rounded-lg border border-[#D9A13B]/20 p-3 font-mono-num text-xs space-y-1">
                {consoleLogs.map((entry, i) => (
                  <div
                    key={i}
                    className={entry.ok ? 'text-[#78C78E]' : 'text-[#E37A72]'}
                  >
                    {entry.text}
                  </div>
                ))}
              </div>

              <form onSubmit={handleConsoleSubmit} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={consoleInput}
                  onChange={(e) => setConsoleInput(e.target.value)}
                  placeholder="Type command (e.g. spawn axe 1000 or gamemode creative)"
                  className="recessed-trough flex-1 rounded-lg border border-[#D9A13B]/25 px-3 py-2 font-mono-num text-xs text-[#F2E9DA] placeholder:text-[#7A6E5D] focus:border-[#F2C96B] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#D9A13B] px-4 py-2 text-xs font-semibold text-[#13100E] hover:bg-[#F2C96B] transition-colors whitespace-nowrap"
                >
                  Execute
                </button>
              </form>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#D9A13B]/18 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {keyLockActive ? (
                <button
                  type="button"
                  onClick={releaseKeyboardLockAndEscape}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9A13B]/55 bg-[#D9A13B]/18 px-3 py-2 text-xs font-semibold text-[#F2C96B] hover:bg-[#D9A13B]/28 transition-colors"
                >
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unlock Keys &amp; Exit Fullscreen (Shift+Esc)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={enableKeyboardLock}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#7FD3E6]/45 bg-[#7FD3E6]/12 px-3 py-2 text-xs font-semibold text-[#7FD3E6] hover:bg-[#7FD3E6]/22 transition-colors"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Enable Hotkey Lock (Fullscreen)</span>
                </button>
              )}
              {keyLockStatusNote && (
                <span className="text-[11px] text-[#A99B88]">
                  {keyLockStatusNote}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => toggleModal('menu')}
              className="rounded-lg border border-[#D9A13B]/30 bg-[#13100E] px-4 py-2 text-xs font-semibold text-[#F2E9DA] hover:border-[#F2C96B]/60 hover:bg-[#261E18] transition-colors"
            >
              Resume Game (Esc)
            </button>
          </div>
        </FolioModal>
      )}

      {/* VALLEY MAP OVERLAY (Hold Map Hotkey — Does NOT Pause Game) */}
      {mapOpen && (
        <FolioModal
          titleId="valley-map-title"
          title="Wayfinder Frontier Map"
          nonBlocking={true}
          maxWidthClass="max-w-4xl"
          subtitle={
            <>
              Live Map (Hold {formatKeyCodeLabel(hud.hotkeyBindings.map)}) · Release to hide · Coordinates:{' '}
              <span className="font-mono-num text-[#F2E9DA]">
                ({Math.round(hud.playerX)}, {Math.round(hud.playerZ)})
              </span>{' '}
              · {hud.currentBiomeName}
            </>
          }
          headerRight={
            <span className="font-mono-num text-xs font-semibold text-[#F2C96B]">
              Day {hud.dayInfo.day} · {hud.dayInfo.timeFormatted}
            </span>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Interactive Illustrated 3-Biome Frontier Cartography Map */}
            <div className="md:col-span-7 relative aspect-square w-full overflow-hidden rounded-xl border border-[#D9A13B]/45 bg-[#1a2f22] shadow-inner">
              <svg
                viewBox={`${-mapSpan} ${-mapSpan} ${mapSpan * 2} ${mapSpan * 2}`}
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="map-grass-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#356936" />
                    <stop offset="55%" stopColor="#468341" />
                    <stop offset="100%" stopColor="#3b7039" />
                  </linearGradient>
                  <linearGradient id="map-forest-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#123120" />
                    <stop offset="100%" stopColor="#214d31" />
                  </linearGradient>
                  <linearGradient id="map-desert-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#d2a560" />
                    <stop offset="60%" stopColor="#bd8d4a" />
                    <stop offset="100%" stopColor="#9c6c34" />
                  </linearGradient>
                  <linearGradient id="map-river-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2d87b8" />
                    <stop offset="50%" stopColor="#3fa8d8" />
                    <stop offset="100%" stopColor="#267aa6" />
                  </linearGradient>
                </defs>

                {/* Base Grassland Terrain */}
                <rect x={-mapSpan} y={-mapSpan} width={mapSpan * 2} height={mapSpan * 2} fill="url(#map-grass-grad)" />

                {/* Northern Deep Forest Biome Canopy */}
                <path
                  d={`M ${-mapSpan} ${-mapSpan} L 152 ${-mapSpan} L 146 -42 C 90 -32, 35 -58, -30 -44 C -110 -28, -200 -64, -280 -42 L ${-mapSpan} -48 Z`}
                  fill="url(#map-forest-grad)"
                />

                {/* Eastern Desert Dunes Biome */}
                <path
                  d={`M 160 ${-mapSpan} L ${mapSpan} ${-mapSpan} L ${mapSpan} ${mapSpan} L 160 ${mapSpan} C 150 210, 174 70, 158 -60 C 146 -190, 168 -290, 160 ${-mapSpan} Z`}
                  fill="url(#map-desert-grad)"
                />

                {/* Subtle Cartographer Grid Lines */}
                {[-200, 0, 200].map((g) => (
                  <g key={g} opacity="0.16" stroke="#f5e7c8" strokeWidth="1.2" strokeDasharray="8 10">
                    <line x1={g} y1={-mapSpan} x2={g} y2={mapSpan} />
                    <line x1={-mapSpan} y1={g} x2={mapSpan} y2={g} />
                  </g>
                ))}

                {/* Rolling Topographic Contour Lines */}
                <g fill="none" stroke="#9fe09a" strokeWidth="1.6" opacity="0.24">
                  <path d="M -340 120 Q -240 85 -160 140 T -30 220 Q 45 270 110 235" />
                  <path d="M -320 265 Q -215 215 -140 280 T 40 330" />
                  <path d="M -310 -120 Q -210 -160 -130 -105 T 65 -145" />
                  <path d="M -290 -295 Q -185 -255 -95 -310 T 95 -270" />
                </g>

                {/* Desert Sand Dune Ridges */}
                <g fill="none" stroke="#6c4519" strokeWidth="2.2" opacity="0.38">
                  <path d="M 192 -310 Q 250 -275 315 -318 T 372 -280" />
                  <path d="M 188 -185 Q 245 -150 305 -195 T 370 -165" />
                  <path d="M 205 -125 Q 260 -85 335 -115" />
                  <path d="M 195 45 Q 260 12 315 58 T 375 30" />
                  <path d="M 188 195 Q 255 162 325 208 T 375 182" />
                  <path d="M 198 305 Q 268 272 345 315" />
                </g>

                {/* Frontier Dirt Roads & Footpaths radiating from Homestead Courtyard */}
                <g fill="none" stroke="#c8a97e" strokeWidth="5.5" strokeLinecap="round" opacity="0.58">
                  <path d="M 0 0 Q 65 8 126 4" />
                  <path d="M 198 2 Q 250 -15 295 -40" />
                  <path d="M 0 0 Q -55 95 -115 155 T -155 215" />
                  <path d="M 0 0 Q -70 -90 -135 -160 T -190 -230" />
                  <path d="M -20 12 Q -48 45 -64 72" />
                </g>
                <g fill="none" stroke="#f0d9b5" strokeWidth="1.6" strokeDasharray="6 6" opacity="0.55">
                  <path d="M 0 0 Q 65 8 126 4" />
                  <path d="M 198 2 Q 250 -15 295 -40" />
                  <path d="M 0 0 Q -55 95 -115 155 T -155 215" />
                  <path d="M 0 0 Q -70 -90 -135 -160 T -190 -230" />
                </g>

                {/* Desert River Gorge Canyon Banks & Flowing River */}
                <path
                  d={`M 162 ${-mapSpan} C 142 -250, 182 -120, 160 0 C 138 125, 180 250, 162 ${mapSpan}`}
                  fill="none"
                  stroke="#4a3a28"
                  strokeWidth="36"
                />
                <path
                  d={`M 162 ${-mapSpan} C 142 -250, 182 -120, 160 0 C 138 125, 180 250, 162 ${mapSpan}`}
                  fill="none"
                  stroke="url(#map-river-grad)"
                  strokeWidth="24"
                />
                <path
                  d={`M 162 ${-mapSpan} C 144 -250, 180 -120, 160 0 C 140 125, 178 250, 162 ${mapSpan}`}
                  fill="none"
                  stroke="#bae6fd"
                  strokeWidth="2.2"
                  strokeDasharray="10 14"
                  opacity="0.7"
                />

                {/* River Stepping Stones */}
                {DESERT_STEPPING_STONES.map((stone, idx) => (
                  <rect
                    key={idx}
                    x={stone.x - 3.5}
                    y={stone.z - 3.5}
                    width="7"
                    height="7"
                    rx="1.5"
                    fill="#b8b2a6"
                    stroke="#334155"
                    strokeWidth="1.2"
                  />
                ))}

                {/* Organic Multi-Lobed Lakes (no circles!) */}
                {WORLD_LAKES.map((lake) => {
                  const rx = lake.radiusX * 1.15;
                  const rz = lake.radiusZ * 1.15;
                  return (
                    <g key={lake.name} transform={`translate(${lake.x}, ${lake.z})`}>
                      <path
                        d={`M ${-rx} 0 C ${-rx} ${-rz * 0.85}, ${-rx * 0.35} ${-rz * 1.08}, ${rx * 0.15} ${-rz * 0.92} C ${rx * 0.78} ${-rz * 0.78}, ${rx * 1.08} ${-rz * 0.2}, ${rx * 0.9} ${rz * 0.35} C ${rx * 0.72} ${rz * 0.95}, ${-rx * 0.1} ${rz * 1.05}, ${-rx * 0.65} ${rz * 0.72} C ${-rx * 1.02} ${rz * 0.45}, ${-rx} ${rz * 0.15}, ${-rx} 0 Z`}
                        fill="#2ea4d8"
                        stroke="#bae6fd"
                        strokeWidth="2"
                      />
                      <path
                        d={`M ${-rx * 0.55} ${-rz * 0.1} Q 0 ${-rz * 0.35} ${rx * 0.45} ${-rz * 0.05}`}
                        fill="none"
                        stroke="#e0f2fe"
                        strokeWidth="1.4"
                        opacity="0.75"
                      />
                    </g>
                  );
                })}

                {/* Hand-Drawn Pine Tree Drawings across Deep Forest */}
                {[
                  [-310, -295], [-265, -260], [-225, -310], [-145, -295], [-95, -265],
                  [-35, -310], [35, -285], [95, -295], [-320, -185], [-275, -145],
                  [-215, -110], [-155, -170], [-45, -195], [15, -165], [75, -195],
                  [-295, -80], [-195, -72], [-105, -85], [55, -85], [105, -120],
                  [-290, 45], [-245, 95], [-195, 130], [-265, 290], [-75, 295],
                ].map(([tx, tz], idx) => (
                  <g key={idx} transform={`translate(${tx}, ${tz})`}>
                    <polygon points="0,-16 -10,2 10,2" fill="#184d2c" stroke="#0c2a17" strokeWidth="1.2" />
                    <polygon points="0,-10 -12,8 12,8" fill="#1f6138" stroke="#0c2a17" strokeWidth="1.2" />
                    <rect x="-2" y="8" width="4" height="5" fill="#4f331c" />
                  </g>
                ))}

                {/* Grassland Meadow Wildflower & Grass Tufts */}
                {[
                  [-120, 35], [-185, 65], [-285, 195], [-40, 175], [45, 115],
                  [75, 225], [-90, 245], [35, 295], [-210, 315], [85, -15],
                ].map(([gx, gz], idx) => (
                  <g key={idx} transform={`translate(${gx}, ${gz})`} stroke="#a7e88d" strokeWidth="1.8" strokeLinecap="round" opacity="0.65">
                    <line x1="-5" y1="4" x2="-8" y2="-4" />
                    <line x1="0" y1="4" x2="0" y2="-6" />
                    <line x1="5" y1="4" x2="8" y2="-4" />
                  </g>
                ))}

                {/* Desert Saguaro Cacti &Mesa Rocks */}
                {[
                  [235, -240], [315, -170], [245, -75], [340, 35], [225, 165], [325, 245], [255, 295],
                ].map(([cx, cz], idx) => (
                  <g key={idx} transform={`translate(${cx}, ${cz})`} stroke="#2e5927" strokeWidth="3.2" strokeLinecap="round" fill="none">
                    <line x1="0" y1="8" x2="0" y2="-10" />
                    <path d="M 0 0 L -6 0 L -6 -6" />
                    <path d="M 0 -3 L 6 -3 L 6 -8" />
                  </g>
                ))}

                {/* Central Homestead Flagstone Plaza & Cottage Roofs (Polygon Courtyard, NO Circle!) */}
                <g transform="translate(0, 0)">
                  <polygon
                    points="-28,-16 0,-28 28,-16 28,16 0,28 -28,16"
                    fill="#7f7565"
                    stroke="#e7d3ad"
                    strokeWidth="2"
                    opacity="0.92"
                  />
                  {/* Cottage Drawing West */}
                  <g transform="translate(-14, 10)">
                    <rect x="-6" y="-3" width="12" height="8" fill="#d6c5a9" stroke="#3b2c1d" strokeWidth="1" />
                    <polygon points="-8,-3 0,-10 8,-3" fill="#9a442c" stroke="#3b2c1d" strokeWidth="1" />
                  </g>
                  {/* Cottage Drawing East */}
                  <g transform="translate(15, 11)">
                    <rect x="-5" y="-3" width="10" height="7" fill="#d6c5a9" stroke="#3b2c1d" strokeWidth="1" />
                    <polygon points="-7,-3 0,-9 7,-3" fill="#8f5b28" stroke="#3b2c1d" strokeWidth="1" />
                  </g>
                </g>

                {/* Cartographer Compass Rose (Bottom Right of Map) */}
                <g transform="translate(322, 322)">
                  <polygon points="0,-24 6,-6 24,0 6,6 0,24 -6,6 -24,0 -6,-6" fill="#13100E" stroke="#f5d08a" strokeWidth="1.5" opacity="0.9" />
                  <polygon points="0,-22 4,-4 -4,-4" fill="#D9A13B" />
                  <text x="0" y="-28" textAnchor="middle" fill="#F2E9DA" fontSize="14" fontWeight="bold">
                    N
                  </text>
                </g>
              </svg>

              {/* 7 River Crossing Checkpoints (Diamond Rune-Stones — NO Circles) */}
              {DESERT_CHECKPOINTS.map((cp) => {
                const reached = hud.desertCheckpointIndex >= cp.index;
                return (
                  <div
                    key={cp.index}
                    className={`absolute h-2.5 w-2.5 rotate-45 rounded-[1px] border -translate-x-1/2 -translate-y-1/2 shadow ${
                      reached
                        ? 'border-white bg-[#4E9F6E]'
                        : 'border-white/75 bg-[#D8CBB8]/75'
                    }`}
                    style={{
                      left: `${toMapPct(cp.x)}%`,
                      top: `${toMapPct(cp.z)}%`,
                    }}
                  />
                );
              })}

              {/* Biome Cartographic Labels */}
              <span className="absolute top-3 left-3 rounded bg-[#13100E]/75 px-2 py-0.5 text-[11px] font-semibold text-[#8FD8A5] tracking-wide">
                Deep Forest
              </span>
              <span className="absolute bottom-3 left-3 rounded bg-[#13100E]/75 px-2 py-0.5 text-[11px] font-semibold text-[#C6E48B] tracking-wide">
                Grassland
              </span>
              <span className="absolute top-3 right-3 rounded bg-[#13100E]/75 px-2 py-0.5 text-[11px] font-semibold text-[#F2C96B] tracking-wide">
                Desert
              </span>

              {/* Boss Altar / Tower Markers (Spire Silhouettes — NO Circles!) */}
              {BOSS_ALTARS.map((altar) => (
                <div
                  key={altar.id}
                  className="absolute flex flex-col items-center -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${toMapPct(altar.x)}%`,
                    top: `${toMapPct(altar.z)}%`,
                  }}
                >
                  <svg
                    viewBox="0 0 28 28"
                    className="h-7 w-7 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
                    aria-hidden="true"
                  >
                    <polygon
                      points="14,2 21,9 19,9 20,24 8,24 9,9 7,9"
                      fill={altar.accentHex}
                      stroke="#ffffff"
                      strokeWidth="1.6"
                    />
                    <rect x="12" y="14" width="4" height="10" fill="#13100E" />
                  </svg>
                  <span className="mt-0.5 rounded border border-[#D9A13B]/30 bg-[#13100E]/92 px-1.5 py-0.5 text-[9px] font-semibold text-[#F2E9DA] whitespace-nowrap">
                    {altar.bossName}
                  </span>
                </div>
              ))}

              {/* Guide Theron (Quests) Marker (Uncircled Scroll Emblem) */}
              <div
                className="absolute flex flex-col items-center -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${toMapPct(hud.questNpcCoords.x)}%`,
                  top: `${toMapPct(hud.questNpcCoords.z)}%`,
                }}
              >
                <div className="flex h-5 w-5 items-center justify-center rounded-sm border border-white bg-[#4E9F6E] shadow-lg">
                  <ScrollText className="h-3 w-3 text-[#0B140E]" aria-hidden="true" />
                </div>
              </div>

              {/* Merchant Aldric Marker (Uncircled Stall Emblem) */}
              <div
                className="absolute flex flex-col items-center -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${toMapPct(hud.merchantCoords.x)}%`,
                  top: `${toMapPct(hud.merchantCoords.z)}%`,
                }}
              >
                <div className="flex h-5 w-5 items-center justify-center rounded-sm border border-white bg-[#D9A13B] shadow-lg">
                  <Store className="h-3 w-3 text-[#13100E]" aria-hidden="true" />
                </div>
              </div>

              {/* Player Live Marker (Directional Arrow Only — NO Circle!) */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${toMapPct(hud.playerX)}%`,
                  top: `${toMapPct(hud.playerZ)}%`,
                }}
              >
                <div
                  className="flex h-6 w-6 items-center justify-center text-[#7FD3E6] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
                  style={{ transform: `rotate(${playerYawDeg}deg)` }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    aria-hidden="true"
                  >
                    <polygon
                      points="12,1 21,21 12,16 3,21"
                      fill="currentColor"
                      stroke="#ffffff"
                      strokeWidth="1.6"
                    />
                  </svg>
                </div>
              </div>
            </div>

            {/* Legend Panel (No Circles!) */}
            <div className="md:col-span-5 flex flex-col justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#F2E9DA] pb-2 border-b border-[#D9A13B]/18">
                  Boss Towers (1 Summon / Day)
                </h3>

                <div className="divide-y divide-[#D9A13B]/14">
                  {BOSS_ALTARS.map((altar) => {
                    const skill = BOSS_SKILL_DROPS[altar.id];
                    const defeatedCount = hud.bossesDefeated[altar.id];
                    const usedToday =
                      hud.bossLastSummonDay[altar.id] >= hud.dayInfo.day;
                    return (
                      <div key={altar.id} className="py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="flex h-6 w-6 items-center justify-center rounded-md border border-white/30 shrink-0"
                              style={{ backgroundColor: altar.accentHex }}
                            >
                              <Skull className="h-3.5 w-3.5 text-[#13100E]" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#F2E9DA] truncate">
                                {altar.altarName}
                              </div>
                              <div className="text-[11px] text-[#A99B88]">
                                {altar.biomeName} · ({altar.x}, {altar.z})
                              </div>
                            </div>
                          </div>
                          <span className="font-mono-num text-[11px] text-[#D8CBB8] whitespace-nowrap">
                            {defeatedCount} Slain
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#C6B8A3]">
                          <span>
                            Drops{' '}
                            <span
                              className="font-semibold"
                              style={{ color: skill.colorHex }}
                            >
                              {skill.name}
                            </span>
                            <span className="text-[#7FD3E6]">
                              {' · '}
                              {hud.towerShortcuts[altar.id] > 0
                                ? `Wind-Lift: F${hud.towerShortcuts[altar.id]}`
                                : 'Wind-Lift: Locked'}
                            </span>
                          </span>
                          <span
                            className={
                              usedToday
                                ? 'text-[#8B7D6B]'
                                : 'text-[#78C78E] font-medium'
                            }
                          >
                            {usedToday ? 'Summoned Today' : 'Ready Today'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 border-t border-[#D9A13B]/18 pt-3 text-[11px] text-[#C6B8A3] space-y-1.5">
                  <div className="font-display text-xs font-semibold text-[#F2E9DA]">
                    Landmarks &amp; Interact ({formatKeyCodeLabel(hud.hotkeyBindings.interact)})
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-4 w-4 items-center justify-center rounded-sm bg-[#4E9F6E] border border-white shrink-0">
                      <ScrollText className="h-2.5 w-2.5 text-[#0B140E]" aria-hidden="true" />
                    </span>
                    <span>
                      {hud.questNpcCoords.name} (Tutorial Quests at Courtyard)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-4 w-4 items-center justify-center rounded-sm bg-[#D9A13B] border border-white shrink-0">
                      <Store className="h-2.5 w-2.5 text-[#13100E]" aria-hidden="true" />
                    </span>
                    <span>
                      {hud.merchantCoords.name} (Shop at Courtyard)
                    </span>
                  </div>
                  <div className="flex items-center gap-2 pl-0.5">
                    <span className="inline-block h-3 w-3 rotate-45 rounded-[1px] bg-[#4E9F6E] border border-white shrink-0" />
                    <span>
                      Desert River Crossing: {hud.desertCheckpointIndex + 1}/
                      {hud.totalDesertCheckpoints} Checkpoints
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </FolioModal>
      )}
    </div>
  );
}
