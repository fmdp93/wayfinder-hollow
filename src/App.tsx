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
      return 2;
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
  const [keyLockPromptDismissed, setKeyLockPromptDismissed] = useState(false);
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
    setKeyLockPromptDismissed(true);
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
      className="relative w-full h-full overflow-hidden bg-[#0e151f]"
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
          className="pointer-events-none absolute inset-0 z-10 border-4 border-red-500/70 bg-red-600/15 transition-opacity"
          style={{ opacity: hud.damageFlash }}
          aria-hidden="true"
        />
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0e151f] p-6">
          <div className="max-w-md rounded-xl border border-white/15 bg-[#16202e] p-6 text-center">
            <h2 className="font-display text-xl font-semibold text-slate-100">
              Graphics Context Paused
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              WebGL rendering was interrupted by the browser. Reload the page to
              resume playing.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-amber-400 transition-colors"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}

      {/* Fallen / Respawn Overlay */}
      {hud.isDead && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0e151f]/78 p-6">
          <div className="max-w-sm rounded-xl border border-red-500/35 bg-[#121b28] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-semibold text-slate-100">
              You Were Overwhelmed
            </h2>
            <p className="mt-2 text-sm text-slate-300 font-mono-num">
              Lv.{hud.level} · {formatDuration(hud.elapsedSeconds)} · Threat{' '}
              {hud.threatLevel} · {hud.enemiesDefeated} Slain
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {hud.bossFloorCheckpoint && (
                <button
                  type="button"
                  onClick={handleRespawnAtBossFloor}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition-colors"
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
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Respawn at Courtyard</span>
              </button>
              <button
                type="button"
                onClick={handleDeleteSaveWithFade}
                className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-500/25 transition-colors"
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
            className={`absolute inset-0 bg-[#05080d] transition-opacity ease-in-out ${
              deleteFadePhase === 'fading' ? 'duration-[3000ms]' : 'duration-500'
            } ${fadeToBlack ? 'opacity-100' : 'opacity-0'}`}
          />
          {deleteFadePhase === 'fading' && (
            <div className="relative z-10 max-w-sm rounded-2xl border border-red-500/35 bg-[#0e1520]/90 px-8 py-7 text-center shadow-2xl">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-red-500/40 bg-red-500/15 text-red-300">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="font-display text-xl font-semibold text-slate-100">
                Save File Deleted
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                The game is restarting in...
              </p>
              <div className="mt-3 font-mono-num text-5xl font-bold text-amber-400">
                {deleteCountdown}
              </div>
              <p className="mt-2 text-xs text-slate-400 font-mono-num">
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
          className="absolute inset-0 z-50 flex items-center justify-center bg-[#060a10]/82 p-6"
        >
          <div
            className="w-full max-w-md rounded-2xl border-2 bg-[#101927] p-7 text-center shadow-2xl"
            style={{ borderColor: hud.unlockCelebration.accentHex }}
          >
            <div
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-white/30 shadow-lg"
              style={{
                backgroundColor: `${hud.unlockCelebration.accentHex}26`,
                color: hud.unlockCelebration.accentHex,
              }}
            >
              {hud.unlockCelebration.kind === 'skill' ? (
                <Sparkles className="h-9 w-9" aria-hidden="true" />
              ) : (
                <Trophy className="h-9 w-9" aria-hidden="true" />
              )}
            </div>
            <div
              className="mt-4 text-xs font-bold uppercase tracking-[0.2em]"
              style={{ color: hud.unlockCelebration.accentHex }}
            >
              {hud.unlockCelebration.subtitle}
            </div>
            <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-slate-50">
              {hud.unlockCelebration.title}
            </h2>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              {hud.unlockCelebration.description}
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => engineRef.current?.dismissUnlockCelebration()}
                className="rounded-xl px-6 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition-transform hover:scale-[1.02]"
                style={{ backgroundColor: hud.unlockCelebration.accentHex }}
              >
                Continue Adventure
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOP-LEFT: CharacterName Lv., Overlaid HP & EXP Bars, Auto-Fire & Stats */}
      <header className="pointer-events-none absolute top-4 left-4 z-10 flex flex-col items-start gap-2">
        <div className="pointer-events-auto w-[308px] rounded-xl border border-white/12 bg-[#0e151f]/90 p-3.5 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="font-display text-base font-bold tracking-tight text-slate-100 truncate">
                {activeCharacter.name}{' '}
                <span className="font-mono-num text-amber-400">
                  Lv.{hud.level}
                </span>
              </h1>
            </div>

            <span
              className={`font-mono-num text-xs whitespace-nowrap shrink-0 ${
                hud.skillPoints > 0
                  ? 'font-semibold text-amber-300'
                  : 'text-slate-400'
              }`}
            >
              {hud.skillPoints} {hud.skillPoints === 1 ? 'Pt' : 'Pts'}
            </span>
          </div>

          {/* HP Bar with Overlaid Label + Current/Max */}
          <div className="relative mt-2.5 h-6 w-full overflow-hidden rounded-lg border border-white/12 bg-[#090e16]">
            <div
              className={`h-full transition-all duration-150 ${
                hpPercent > 35 ? 'bg-emerald-600' : 'bg-red-600'
              }`}
              style={{ width: `${hpPercent}%` }}
            />
            <div className="absolute inset-0 flex items-center justify-between px-2.5 text-xs font-semibold text-white drop-shadow">
              <span>HP</span>
              <span className="font-mono-num">
                {hud.hp} / {hud.maxHp}
              </span>
            </div>
          </div>

          {/* EXP Bar with Overlaid Label + Current/Max */}
          <div className="relative mt-1.5 h-5 w-full overflow-hidden rounded-lg border border-white/10 bg-[#090e16]">
            <div
              className="h-full bg-cyan-600 transition-all duration-150"
              style={{ width: `${expPercent}%` }}
            />
            <div className="absolute inset-0 flex items-center justify-between px-2.5 text-[11px] font-semibold text-slate-100 drop-shadow">
              <span>EXP</span>
              <span className="font-mono-num">
                {hud.exp} / {hud.expToNext}
              </span>
            </div>
          </div>

          {/* Auto-Shoot & Stats Drawer Toggle */}
          <div className="mt-2.5 flex items-center justify-between gap-1.5 border-t border-white/10 pt-2">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleAutoShoot()}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                hud.autoShootEnabled
                  ? 'border-orange-400/50 bg-orange-500/15 text-orange-200'
                  : 'border-white/12 bg-white/5 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Flame className="h-3 w-3" aria-hidden="true" />
              <span>
                Auto-Fire: {hud.autoShootEnabled ? 'ON' : 'OFF'} (
                {formatKeyCodeLabel(hud.hotkeyBindings.autoShoot)})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatsOpen((prev) => !prev)}
              aria-expanded={statsOpen}
              className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-white/5 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              <span>Stats (C)</span>
            </button>
          </div>

          {/* Active Power-Ups, Passive Wind Feathers & Pet */}
          {(hud.magnetTimer > 0 ||
            hud.maxAirJumps > 0 ||
            hud.activePetId !== null) && (
            <div className="mt-2 space-y-1 border-t border-white/10 pt-2 text-[11px]">
              {hud.magnetTimer > 0 && (
                <div className="flex items-center justify-between text-sky-300">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Magnet className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                    Coin &amp; EXP Magnet
                  </span>
                  <span className="font-mono-num font-semibold">
                    {hud.magnetTimer.toFixed(1)}s
                  </span>
                </div>
              )}
              {hud.maxAirJumps > 0 && (
                <div className="flex items-center justify-between text-emerald-300">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Wind className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                    Wind Feathers (+{hud.maxAirJumps}{' '}
                    {hud.maxAirJumps === 1 ? 'Jump' : 'Jumps'})
                  </span>
                  <span className="font-mono-num font-semibold">
                    {hud.airJumpsRemaining}/{hud.maxAirJumps}
                  </span>
                </div>
              )}
              {hud.activePetId && (
                <div className="flex items-center justify-between text-amber-200">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <PetIcon
                      petId={hud.activePetId}
                      className="h-3.5 w-3.5 text-amber-300"
                    />
                    {getPetDef(hud.activePetId).name} (Auto-Loot)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      hud.activePetId &&
                      engineRef.current?.buyOrEquipPet(hud.activePetId)
                    }
                    className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-white/12"
                  >
                    Rest
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Collapsible Character Stats & Passive Growth Drawer */}
        {statsOpen && (
          <section
            aria-label="Character stats and tome bonuses"
            className="pointer-events-auto w-[308px] rounded-xl border border-white/12 bg-[#0e151f]/92 p-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between text-xs text-slate-300 pb-2 border-b border-white/10">
              <div className="min-w-0">
                <div className="font-medium text-slate-100 truncate">
                  {activeCharacter.name} · {activeCharacter.title}
                </div>
                <div className="text-[10px] text-emerald-300">
                  Passive stat growth on level-up (kept on Totem upgrade)
                </div>
              </div>
              <span className="font-mono-num text-[11px] text-slate-400 shrink-0 ml-2">
                {hud.enemiesDefeated} Slain
              </span>
            </div>

            <div className="mt-2.5 space-y-2">
              {statRows.map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-100">
                      {row.label}{' '}
                      <span className="font-mono-num text-amber-300">
                        {hud.stats[row.key]}
                      </span>
                    </div>
                    <div className="font-mono-num text-[11px] text-slate-400">
                      {row.detail}
                    </div>
                  </div>
                  <span className="font-mono-num text-[11px] font-medium text-emerald-300 shrink-0">
                    +{row.perLevel}/Lv
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-2.5 border-t border-white/10 pt-2 text-[11px] font-mono-num text-slate-300 grid grid-cols-2 gap-x-2 gap-y-1">
              <span>Lifesteal: +{Math.round(hud.tomeBonuses.lifestealPct * 100)}%</span>
              <span>Speed: ×{hud.tomeBonuses.attackSpeedMult.toFixed(2)}</span>
              <span>Damage: ×{hud.tomeBonuses.damageMult.toFixed(2)}</span>
              <span>Crit+: +{Math.round(hud.tomeBonuses.critChanceBonus * 100)}%</span>
            </div>
          </section>
        )}
      </header>

      {/* TOWER FLOOR INDICATOR WIDGET (when inside or near a 7-floor boss tower) */}
      {hud.activeTower && !hud.isDead && !anyModalOpen && (
        <div className="pointer-events-none fixed top-20 left-1/2 z-10 -translate-x-1/2">
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-white/15 bg-[#0e151f]/92 px-4 py-2 shadow-xl">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-950 font-bold text-xs shrink-0"
              style={{ backgroundColor: hud.activeTower.accentHex }}
            >
              F{hud.activeTower.floor}
            </span>
            <div className="text-left min-w-0">
              <div className="text-xs font-semibold text-slate-100 truncate">
                {hud.activeTower.towerName} · Floor {hud.activeTower.floor} / {hud.activeTower.totalFloors}
              </div>
              <div className="text-[11px] text-amber-300 truncate">
                {hud.activeTower.challengeName}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TOP-RIGHT: World Clock, Biome, Coins, Checkpoints & Escape Menu */}
      <aside className="pointer-events-none absolute top-4 right-4 z-10 flex flex-col items-end gap-2">
        <div className="pointer-events-auto w-[300px] rounded-xl border border-white/12 bg-[#0e151f]/90 p-3.5 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono-num text-xs font-semibold text-slate-100 whitespace-nowrap">
              {hud.dayInfo.isNight ? (
                <Moon className="h-3.5 w-3.5 text-indigo-300" aria-hidden="true" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              )}
              Day {hud.dayInfo.day} · {hud.dayInfo.timeFormatted}
            </span>

            <div className="flex items-center gap-2 font-mono-num text-xs whitespace-nowrap">
              <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                <Coins className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                {hud.coins}
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-300">
                {hud.shardsCollected}/{hud.totalShards} Shards
              </span>
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-300">
            <span className="truncate font-medium">{hud.currentBiomeName}</span>
            <span className="font-mono-num text-slate-400 whitespace-nowrap">
              {hud.dayInfo.phase} · Threat {hud.threatLevel}
            </span>
          </div>

          <div className="mt-1 flex items-center justify-between text-[10px] font-mono-num text-slate-400">
            <span>
              {formatDuration(hud.elapsedSeconds)} · {hud.placedStructuresCount} Built
              {hud.desertCheckpointIndex > 0 &&
                ` · River CP ${hud.desertCheckpointIndex + 1}/${hud.totalDesertCheckpoints}`}
            </span>
            <span className="capitalize text-slate-300">
              {hud.gameMode} · {hud.difficulty}
            </span>
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
            <span className="text-[11px] text-slate-400">
              Bag: <span className="font-mono-num text-slate-200">{usedSlots}</span> items (∞)
            </span>
            <div className="flex items-center gap-1.5">
              {keyLockActive ? (
                <button
                  type="button"
                  onClick={exitFullscreenWithShiftEsc}
                  title="Unlock browser keys and exit fullscreen (Shift+Esc)"
                  className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/18 px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/28 transition-colors whitespace-nowrap shrink-0"
                >
                  <Unlock className="h-3 w-3" aria-hidden="true" />
                  <span>Exit (Shift+Esc)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={enableKeyboardLock}
                  title="Lock browser hotkeys for uninterrupted play"
                  className="inline-flex items-center gap-1 rounded-md border border-cyan-400/35 bg-cyan-500/12 px-2 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/22 transition-colors whitespace-nowrap shrink-0"
                >
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>Lock Keys</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleModal('menu')}
                aria-expanded={menuOpen}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-medium text-slate-100 hover:bg-white/14 transition-colors whitespace-nowrap shrink-0"
              >
                <Menu className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Menu (Esc)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Keyboard Lock Enable Prompt */}
        {!keyLockActive &&
          !keyLockPromptDismissed &&
          !anyModalOpen &&
          !hud.isDead &&
          !hud.unlockCelebration && (
            <div className="pointer-events-auto w-[300px] rounded-xl border border-cyan-400/45 bg-[#0e151f]/95 p-3 shadow-xl">
              <div className="flex items-start gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/35 bg-cyan-500/15 text-cyan-300 shrink-0">
                  <Keyboard className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-100">
                    Override Browser Hotkeys
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                    Enable Keyboard Lock in fullscreen so Ctrl+W, Tab, and Esc stay in-game. Press Shift+Esc to exit fullscreen.
                  </p>
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setKeyLockPromptDismissed(true)}
                  className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/10 transition-colors"
                >
                  Not Now
                </button>
                <button
                  type="button"
                  onClick={enableKeyboardLock}
                  className="rounded-md bg-cyan-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-cyan-300 transition-colors"
                >
                  Enable Key Lock
                </button>
              </div>
            </div>
          )}

        {/* Active Build Placement Banner */}
        {hud.selectedBuildKind && !anyModalOpen && !hud.isDead && (
          <div className="pointer-events-auto w-[300px] rounded-xl border border-emerald-400/40 bg-[#0e151f]/92 p-3 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <BuildIcon
                  kind={hud.selectedBuildKind}
                  className="h-8 w-8 text-emerald-300 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100 truncate">
                    Placing: {getBuildRecipe(hud.selectedBuildKind).name}
                  </div>
                  <div
                    className={`text-[11px] ${
                      hud.buildCanPlace ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {hud.buildStatusText}
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5">
              {hud.selectedBuildKind === 'wooden_base' && (
                <>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.adjustBaseHeight(-0.25)}
                    className="rounded-md border border-white/15 bg-white/8 px-2 py-1 font-mono-num text-[11px] font-medium text-slate-200 hover:bg-white/15 whitespace-nowrap"
                  >
                    -0.25m
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.adjustBaseHeight(0.25)}
                    className="rounded-md border border-white/15 bg-white/8 px-2 py-1 font-mono-num text-[11px] font-medium text-slate-200 hover:bg-white/15 whitespace-nowrap"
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
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                    hud.utilitySnapEnabled
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  }`}
                >
                  Snap: {hud.utilitySnapEnabled ? 'ON' : 'OFF'} (Ctrl)
                </button>
              )}
              <button
                type="button"
                onClick={() => engineRef.current?.rotateBuildPiece()}
                className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/15 whitespace-nowrap"
              >
                <RotateCw className="h-3 w-3" aria-hidden="true" />
                <span>Rotate (R)</span>
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.cancelBuildMode(true)}
                className="rounded-md border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/15 whitespace-nowrap"
              >
                Cancel (Esc)
              </button>
            </div>
          </div>
        )}

        {/* CHEST LOOT HUD CARD (Valuable drops & item uses) */}
        {hud.chestLootNotice && !hud.isDead && !hud.unlockCelebration && (
          <section
            aria-label="Chest rewards received"
            className="pointer-events-auto w-[340px] rounded-xl border border-amber-400/40 bg-[#0d1420]/94 p-3.5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-500/15 text-amber-300 shrink-0">
                  <PackageOpen className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100 truncate">
                    {hud.chestLootNotice.chestName} Opened
                  </div>
                  <div className="text-[11px] text-amber-300/90 truncate">
                    {hud.chestLootNotice.tierLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.dismissChestLootNotice()}
                aria-label="Dismiss chest rewards"
                className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-slate-100 transition-colors shrink-0"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-num text-[11px] font-semibold">
              <span className="text-amber-300">
                +{hud.chestLootNotice.coins} Coins
              </span>
              <span className="text-white/25" aria-hidden="true">
                ·
              </span>
              <span className="text-cyan-300">
                +{hud.chestLootNotice.exp} EXP
              </span>
              {hud.chestLootNotice.powerUpLabel && (
                <>
                  <span className="text-white/25" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-emerald-300">
                    {hud.chestLootNotice.powerUpLabel}
                  </span>
                </>
              )}
            </div>

            {hud.chestLootNotice.items.length > 0 && (
              <ul className="mt-2.5 space-y-2 border-t border-white/10 pt-2">
                {hud.chestLootNotice.items.map((entry) => (
                  <li
                    key={entry.itemId}
                    className="flex items-start gap-2.5 rounded-lg border border-white/10 bg-[#131d2c]/90 p-2"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-md border border-white/12 bg-[#0a1019] shrink-0">
                      <ItemIcon
                        itemId={entry.itemId}
                        className="h-5 w-5"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className="text-xs font-semibold truncate"
                          style={{ color: entry.colorHex }}
                        >
                          {entry.name}
                        </span>
                        <span className="font-mono-num text-[11px] font-semibold text-slate-200 shrink-0">
                          ×{entry.quantity}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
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
        <div className="pointer-events-none absolute top-4 left-1/2 z-20 -translate-x-1/2 w-[min(92vw,440px)]">
          <div className="rounded-xl border border-red-400/35 bg-[#0e151f]/92 px-4 py-3 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Skull className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
                <span className="font-display text-sm font-semibold text-slate-100 truncate">
                  {hud.activeBoss.name}
                </span>
                <span className="hidden sm:inline text-[11px] text-slate-400 truncate">
                  · {hud.activeBoss.title}
                </span>
              </div>
              <span className="font-mono-num text-xs font-semibold text-red-300 whitespace-nowrap">
                {hud.activeBoss.hp} / {hud.activeBoss.maxHp}
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-red-600 to-amber-500 transition-all duration-150"
                style={{ width: `${bossHpPercent}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-300">
              <span>Current Attack Pattern</span>
              <span className="font-medium text-amber-300">
                {hud.activeBoss.currentSkill}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* BIG WORLD STATE BANNER (Night / Day / Waves / Checkpoints / Bed Save) */}
      {hud.worldBanner && !hud.unlockCelebration && !hud.isDead && (
        <div
          className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 w-[min(90vw,520px)] transition-all ${
            hud.activeBoss ? 'top-28' : 'top-5'
          }`}
        >
          <div
            className={`rounded-2xl border-2 px-6 py-3.5 text-center shadow-2xl ${
              hud.worldBanner.tone === 'night'
                ? 'border-indigo-400/60 bg-[#0b0f1e]/92'
                : hud.worldBanner.tone === 'wave'
                  ? 'border-red-400/60 bg-[#1a0d12]/92'
                  : hud.worldBanner.tone === 'checkpoint'
                    ? 'border-cyan-400/60 bg-[#0a1824]/92'
                    : hud.worldBanner.tone === 'save'
                      ? 'border-emerald-400/60 bg-[#0a1c17]/92'
                      : 'border-amber-400/60 bg-[#17130a]/92'
            }`}
          >
            <div
              className={`font-display text-xl sm:text-2xl font-bold tracking-wide uppercase ${
                hud.worldBanner.tone === 'night'
                  ? 'text-indigo-200'
                  : hud.worldBanner.tone === 'wave'
                    ? 'text-red-200'
                    : hud.worldBanner.tone === 'checkpoint'
                      ? 'text-cyan-200'
                      : hud.worldBanner.tone === 'save'
                        ? 'text-emerald-200'
                        : 'text-amber-200'
              }`}
            >
              {hud.worldBanner.title}
            </div>
            <div className="mt-0.5 text-xs sm:text-sm text-slate-300">
              {hud.worldBanner.subtitle}
            </div>
          </div>
        </div>
      )}

      {/* Completion Notice (Non-Blocking Top-Center when no boss/banner) */}
      {allCollected &&
        !bannerDismissed &&
        !hud.activeBoss &&
        !hud.worldBanner &&
        !hud.unlockCelebration && (
          <div className="pointer-events-none absolute top-4 left-1/2 z-20 -translate-x-1/2">
            <div className="pointer-events-auto flex items-center gap-4 rounded-xl border border-amber-400/35 bg-[#0e151f]/90 px-5 py-2.5 shadow-xl">
              <span className="font-display text-sm font-semibold text-amber-300 whitespace-nowrap">
                All {hud.totalShards} Sun Shards Collected
              </span>
              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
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
            className={`h-2 w-2 rounded-full border border-slate-950/60 ${
              hud.selectedBuildKind
                ? hud.buildCanPlace
                  ? 'bg-emerald-400'
                  : 'bg-red-400'
                : 'bg-white/80'
            }`}
          />
        </div>
      )}

      {/* Item Acquired Name Display (Centered roughly below character's feet) */}
      {hud.itemAcquiredNotice &&
        !hud.isDead &&
        !anyModalOpen &&
        !hud.unlockCelebration && (
          <div
            key={hud.itemAcquiredNotice.id}
            className="pointer-events-none fixed left-1/2 top-[63%] z-20 -translate-x-1/2 text-center select-none"
          >
            <span className="text-sm font-semibold tracking-wide text-amber-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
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
          <div className="w-60 rounded-xl border border-white/15 bg-[#0e151f]/94 px-3.5 py-2 shadow-xl">
            <div className="flex items-center justify-between text-[11px] font-medium">
              <span className="text-slate-100">
                {hud.activeHarvestNode.kind === 'tree' ? 'Tree' : 'Boulder'}
              </span>
              <span className="font-mono-num text-amber-300">
                {hud.activeHarvestNode.hp}/{hud.activeHarvestNode.maxHp} HP · -
                {hud.activeHarvestNode.toolDamage}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full transition-all duration-75 ${
                  hud.activeHarvestNode.kind === 'tree'
                    ? 'bg-emerald-400'
                    : 'bg-sky-400'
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

      {/* UNIFIED [E] INTERACT PROMPT (NPCs, Boss Altars, Totem, Storage, Bed, Lamp Post, Structure Tiers) */}
      {hud.nearbyInteractable && !hud.isDead && !anyModalOpen && (
        <div className="pointer-events-none fixed bottom-10 left-1/2 z-20 -translate-x-1/2">
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-amber-400/45 bg-[#101824]/95 px-4 py-2.5 shadow-2xl">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-amber-500/15 text-amber-300 shrink-0">
              {hud.nearbyInteractable.kind === 'merchant' ? (
                <Store className="h-4 w-4" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'quest_npc' ? (
                <ScrollText className="h-4 w-4" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'altar' ? (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'totem' ? (
                <Shield className="h-4 w-4 text-sky-300" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'treasure_chest' ? (
                <PackageOpen className="h-4 w-4 text-amber-300" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'storage' ? (
                <Archive className="h-4 w-4" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'bed' ? (
                <Bed className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              ) : hud.nearbyInteractable.kind === 'structure' ? (
                <Hammer className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              ) : (
                <LampFloor className="h-4 w-4 text-amber-300" aria-hidden="true" />
              )}
            </span>

            <div className="text-left min-w-0">
              <div className="text-xs font-semibold text-slate-100">
                {hud.nearbyInteractable.label}
              </div>
              <div className="text-[11px] text-slate-400">
                {hud.nearbyInteractable.sublabel}
                {hud.nearbyInteractable.kind === 'altar' &&
                  hud.nearbyAltar &&
                  ` · Drops ${BOSS_SKILL_DROPS[hud.nearbyAltar.id].name}`}
              </div>
            </div>

            {hud.nearbyInteractable.kind === 'altar' &&
            hud.nearbyAltar &&
            hud.bossLastSummonDay[hud.nearbyAltar.id] >= hud.dayInfo.day ? (
              <span className="rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap shrink-0">
                Summoned Today · Next: Day {hud.dayInfo.day + 1}
              </span>
            ) : hud.nearbyInteractable.kind === 'totem' && hud.level <= 1 ? (
              <span className="rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-400 whitespace-nowrap shrink-0">
                Need Lv.2+
              </span>
            ) : (
              <button
                type="button"
                onClick={() => engineRef.current?.triggerInteract(false)}
                className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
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
                  className="rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 transition-colors whitespace-nowrap shrink-0"
                >
                  Fortify → {hud.nearbyUpgradeableStructure.nextTierLabel} (Shift+
                  {formatKeyCodeLabel(hud.hotkeyBindings.interact)})
                </button>
              )}
          </div>
        </div>
      )}

      {/* BOTTOM-LEFT: Tool Hotkeys 1–4 (Drag Target from Bag!) + All Panel Hotkey Buttons */}
      <div className="pointer-events-auto fixed bottom-4 left-4 z-40 flex flex-col gap-2 max-w-[330px]">
        {/* Tool Hotkeys 1–4 */}
        <div
          className="grid grid-cols-4 gap-1.5 rounded-xl border border-white/14 bg-[#0e151f]/94 p-2 shadow-xl"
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
                className={`relative flex h-16 w-16 flex-col items-center justify-center rounded-lg border transition-colors ${
                  isDragTarget
                    ? 'border-amber-400 bg-amber-500/25'
                    : active
                      ? 'border-amber-400 bg-amber-500/20'
                      : hasTool
                        ? 'border-white/18 bg-[#162131] hover:border-white/35'
                        : 'border-dashed border-white/15 bg-[#0a1019]'
                }`}
                title={
                  hk.item
                    ? `${hk.item.name} ×${hk.item.quantity} (${hk.item.quantity} orbiting when active) — Press ${keyLabel} to toggle, double-click or drag outside to unequip`
                    : `Slot ${keyLabel} — Drag a tool from Bag`
                }
              >
                <span className="font-mono-num pointer-events-none absolute top-0.5 left-1 text-[10px] font-bold text-amber-300">
                  {keyLabel}
                </span>
                {hk.item && hk.item.quantity > 1 && (
                  <span className="font-mono-num pointer-events-none absolute bottom-0.5 right-1 text-[10px] font-bold text-emerald-300">
                    ×{hk.item.quantity}
                  </span>
                )}

                {hasTool && inventoryOpen && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.clearHotkey(hk.slotIndex)}
                    aria-label={`Clear hotkey ${keyLabel}`}
                    className="absolute top-0.5 right-0.5 z-10 rounded p-0.5 text-slate-400 hover:bg-white/15 hover:text-white"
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
                  className="flex h-full w-full flex-col items-center justify-center pt-1.5"
                >
                  {hk.item ? (
                    <>
                      <ItemIcon
                        itemId={hk.item.itemId}
                        toolKind={hk.item.toolKind}
                        className="h-9 w-9 pointer-events-none"
                      />
                      <span className="pointer-events-none mt-0.5 text-[9px] font-medium text-slate-300 leading-none">
                        {active ? 'AUTO' : 'Ready'}
                      </span>
                    </>
                  ) : (
                    <span className="text-[9px] text-slate-600">Tool</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* All Panel Hotkey Buttons */}
        <nav
          aria-label="Game panels"
          className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/12 bg-[#0e151f]/92 p-2 shadow-xl"
        >
          <button
            type="button"
            onClick={() => toggleModal('skills')}
            aria-expanded={skillsOpen}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              skillsOpen
                ? 'border-orange-400/60 bg-orange-500/20 text-orange-200'
                : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Flame className="h-3.5 w-3.5 text-orange-400 shrink-0" aria-hidden="true" />
            <span>Skills ({formatKeyCodeLabel(hud.hotkeyBindings.skills)})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleModal('inventory')}
            aria-expanded={inventoryOpen}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              inventoryOpen
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Backpack className="h-3.5 w-3.5 text-amber-300 shrink-0" aria-hidden="true" />
            <span>Bag ({formatKeyCodeLabel(hud.hotkeyBindings.inventory)})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleModal('build')}
            aria-expanded={buildMenuOpen}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              buildMenuOpen || hud.selectedBuildKind
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Building2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
            <span>Build ({formatKeyCodeLabel(hud.hotkeyBindings.build)})</span>
          </button>

          <button
            type="button"
            onClick={() => toggleModal('quests')}
            aria-expanded={questsOpen}
            className={`relative inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              questsOpen
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
            }`}
          >
            <ScrollText className="h-3.5 w-3.5 text-amber-300 shrink-0" aria-hidden="true" />
            <span>Quests ({formatKeyCodeLabel(hud.hotkeyBindings.quests)})</span>
            {claimableQuestsCount > 0 && (
              <span className="font-mono-num -top-1 -right-1 absolute flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[9px] font-bold text-slate-950">
                {claimableQuestsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => toggleModal('characters')}
            aria-expanded={charactersOpen}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              charactersOpen
                ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
            }`}
          >
            <Users className="h-3.5 w-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
            <span>Heroes ({formatKeyCodeLabel(hud.hotkeyBindings.heroes)})</span>
          </button>

          <button
            type="button"
            onPointerDown={() => setMapOpen(true)}
            onPointerUp={() => setMapOpen(false)}
            onPointerLeave={() => setMapOpen(false)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              mapOpen
                ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5 text-sky-300 shrink-0" aria-hidden="true" />
            <span>Map ({formatKeyCodeLabel(hud.hotkeyBindings.map)})</span>
          </button>
        </nav>
      </div>

      {/* SKILLS MODAL (Icon-only selector, hover summary, click for full details & upgrades) */}
      {skillsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="skills-modal-title"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#090e16]/75 p-4"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#101824] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2
                  id="skills-modal-title"
                  className="font-display text-xl font-semibold text-slate-100"
                >
                  Skills
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Hover an icon for quick info · Click an icon to inspect &amp; upgrade · 2 Skill Points per level
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">Skill Points</div>
                  <div className="font-mono-num text-lg font-semibold text-amber-400">
                    {hud.skillPoints}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleModal('skills')}
                  aria-label="Close Skills"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* 4 Icon-Only Skill Selectors */}
            <div className="mt-4 flex items-center justify-center gap-4">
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
                    className={`relative flex h-16 w-16 items-center justify-center rounded-2xl border-2 transition-all ${
                      selected
                        ? 'border-amber-400 bg-[#1a2638] scale-105 shadow-lg'
                        : isHovered
                          ? 'border-white/40 bg-[#162234]'
                          : 'border-white/12 bg-[#131c2a]'
                    } ${!unlocked ? 'opacity-65' : ''}`}
                  >
                    <SkillIcon skillId={sk.id} className="h-9 w-9" />
                    {!unlocked && (
                      <span className="absolute -bottom-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-white/20 bg-[#0b1018] text-slate-300">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Hover Info Strip */}
            {(() => {
              const previewMeta =
                SKILL_META.find((m) => m.id === activeSkillPreview) ?? SKILL_META[0];
              const unlocked = hud.unlockedSkills[previewMeta.id];
              return (
                <div className="mt-3 rounded-lg border border-white/10 bg-[#0c131d] px-3.5 py-2 text-center">
                  <div className="text-xs font-semibold text-slate-100">
                    <span style={{ color: previewMeta.accentHex }}>
                      {previewMeta.label}
                    </span>{' '}
                    <span className="text-slate-400 font-normal">
                      · {unlocked ? 'Unlocked' : `Locked (${previewMeta.source})`}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {previewMeta.summary}
                  </div>
                </div>
              );
            })()}

            {/* Clicked Skill Full Details & Upgrades */}
            {activeSkillTab === 'fireball' && (
              <div className="mt-4 rounded-xl border border-orange-500/25 bg-[#162030] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-100">
                      Fireball
                    </h3>
                    <p className="text-xs text-slate-400">
                      Auto-fires projectile quantities evenly per second at random nearby enemies
                    </p>
                  </div>
                  <div className="text-right font-mono-num text-xs text-slate-300">
                    <div>
                      {(hud.fireballStats.fireRate * hud.fireballStats.quantity).toFixed(2)}{' '}
                      shots / sec
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {hud.fireballStats.maxTargets === 1
                        ? 'Single target'
                        : `Up to ${hud.fireballStats.maxTargets} targets`}
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-white/10 pt-3.5">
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
                      item.key === 'quantity' &&
                      level >= MAX_SKILL_QUANTITY_LEVEL;
                    const canUpgrade = !isMaxed && hud.skillPoints > 0;
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/8 bg-[#101824] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                            <span>{item.label}</span>
                            <span className="font-mono-num text-xs text-amber-300">
                              {item.key === 'quantity'
                                ? `Lv.${level} / ${MAX_SKILL_QUANTITY_LEVEL}${isMaxed ? ' · Max' : ''}`
                                : `Lv.${level}`}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono-num text-xs text-slate-400">
                            {item.current} · Next:{' '}
                            <span className="text-slate-300">{item.next}</span>
                          </div>
                        </div>
                        <UpgradeButton
                          disabled={!canUpgrade}
                          isMaxed={isMaxed}
                          onUpgrade={() => handleUpgradeFireball(item.key)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            canUpgrade
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                              : 'border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeSkillTab === 'ivory_arrow' && (
              <div className="mt-4 rounded-xl border border-amber-500/25 bg-[#162030] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-amber-300">
                      Ivory Arrow
                    </h3>
                    <p className="text-xs text-slate-400">
                      {hud.unlockedSkills.ivory_arrow
                        ? 'Fires simultaneous arrow bursts; crit above 100% overflows into extra damage'
                        : 'Locked — Defeat Giant Deer (Grassland Altar) to drop this skill'}
                    </p>
                  </div>
                  <div className="text-right font-mono-num text-xs text-slate-300">
                    <div>
                      {Math.round(hud.ivoryArrowStats.critChance * 100)}% Crit
                    </div>
                    <div className="text-[11px] text-amber-300">
                      {hud.ivoryArrowStats.effectiveCritMultiplier.toFixed(2)}x Crit Dmg
                      {hud.ivoryArrowStats.overflowBonusPct > 0
                        ? ` (+${hud.ivoryArrowStats.overflowBonusPct}% overflow)`
                        : ''}
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-white/10 pt-3.5">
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
                      item.key === 'quantity' &&
                      level >= MAX_SKILL_QUANTITY_LEVEL;
                    const canUpgrade =
                      hud.unlockedSkills.ivory_arrow &&
                      !isMaxed &&
                      hud.skillPoints > 0;
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/8 bg-[#101824] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                            <span>{item.label}</span>
                            <span className="font-mono-num text-xs text-amber-300">
                              {item.key === 'quantity'
                                ? `Lv.${level} / ${MAX_SKILL_QUANTITY_LEVEL}${isMaxed ? ' · Max' : ''}`
                                : `Lv.${level}`}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono-num text-xs text-slate-400">
                            {item.current} · Next:{' '}
                            <span className="text-slate-300">{item.next}</span>
                          </div>
                        </div>
                        <UpgradeButton
                          disabled={!canUpgrade}
                          isMaxed={isMaxed}
                          onUpgrade={() => handleUpgradeIvoryArrow(item.key)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            canUpgrade
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                              : 'border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeSkillTab === 'wooden_shuriken' && (
              <div className="mt-4 rounded-xl border border-emerald-500/25 bg-[#162030] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-emerald-300">
                      Wooden Shuriken
                    </h3>
                    <p className="text-xs text-slate-400">
                      {hud.unlockedSkills.wooden_shuriken
                        ? 'Fires evenly per second (non-burst) and ricochets between enemies'
                        : 'Locked — Defeat Giant Tree (Deep Forest Altar) to drop this skill'}
                    </p>
                  </div>
                  <div className="text-right font-mono-num text-xs text-slate-300">
                    <div>
                      {(
                        hud.woodenShurikenStats.fireRate *
                        hud.woodenShurikenStats.quantity
                      ).toFixed(2)}{' '}
                      shots / sec
                    </div>
                    <div className="text-[11px] text-emerald-300">
                      {hud.woodenShurikenStats.bounces} Bounces
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-white/10 pt-3.5">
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
                      item.key === 'quantity' &&
                      level >= MAX_SKILL_QUANTITY_LEVEL;
                    const canUpgrade =
                      hud.unlockedSkills.wooden_shuriken &&
                      !isMaxed &&
                      hud.skillPoints > 0;
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/8 bg-[#101824] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                            <span>{item.label}</span>
                            <span className="font-mono-num text-xs text-amber-300">
                              {item.key === 'quantity'
                                ? `Lv.${level} / ${MAX_SKILL_QUANTITY_LEVEL}${isMaxed ? ' · Max' : ''}`
                                : `Lv.${level}`}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono-num text-xs text-slate-400">
                            {item.current} · Next:{' '}
                            <span className="text-slate-300">{item.next}</span>
                          </div>
                        </div>
                        <UpgradeButton
                          disabled={!canUpgrade}
                          isMaxed={isMaxed}
                          onUpgrade={() =>
                            handleUpgradeWoodenShuriken(item.key)
                          }
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            canUpgrade
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                              : 'border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeSkillTab === 'meteor' && (
              <div className="mt-4 rounded-xl border border-orange-500/25 bg-[#162030] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-orange-300">
                      Meteor
                    </h3>
                    <p className="text-xs text-slate-400">
                      {hud.unlockedSkills.meteor
                        ? 'Crashes down onto enemies for massive AoE explosions & crit overflow'
                        : 'Locked — Defeat Giant Golem (Desert Altar) to drop this skill'}
                    </p>
                  </div>
                  <div className="text-right font-mono-num text-xs text-slate-300">
                    <div>{Math.round(hud.meteorStats.critChance * 100)}% Crit</div>
                    <div className="text-[11px] text-orange-300">
                      {hud.meteorStats.effectiveCritMultiplier.toFixed(2)}x Crit Dmg
                      {hud.meteorStats.overflowBonusPct > 0
                        ? ` (+${hud.meteorStats.overflowBonusPct}% overflow)`
                        : ''}
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-white/10 pt-3.5">
                  {(
                    [
                      {
                        key: 'quantity',
                        label: 'Projectile Quantity',
                        current: `${hud.meteorStats.quantity} meteors`,
                        next:
                          hud.meteorUpgrades.quantity >=
                          MAX_SKILL_QUANTITY_LEVEL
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
                      item.key === 'quantity' &&
                      level >= MAX_SKILL_QUANTITY_LEVEL;
                    const canUpgrade =
                      hud.unlockedSkills.meteor &&
                      !isMaxed &&
                      hud.skillPoints > 0;
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/8 bg-[#101824] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                            <span>{item.label}</span>
                            <span className="font-mono-num text-xs text-amber-300">
                              {item.key === 'quantity'
                                ? `Lv.${level} / ${MAX_SKILL_QUANTITY_LEVEL}${isMaxed ? ' · Max' : ''}`
                                : `Lv.${level}`}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono-num text-xs text-slate-400">
                            {item.current} · Next:{' '}
                            <span className="text-slate-300">{item.next}</span>
                          </div>
                        </div>
                        <UpgradeButton
                          disabled={!canUpgrade}
                          isMaxed={isMaxed}
                          onUpgrade={() => handleUpgradeMeteor(item.key)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            canUpgrade
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                              : 'border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => toggleModal('skills')}
                className="rounded-lg border border-white/15 bg-white/8 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/14 transition-colors whitespace-nowrap"
              >
                Resume Game ({formatKeyCodeLabel(hud.hotkeyBindings.skills)})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUEST DASHBOARD MODAL (Press T or Speak to Guide Theron) */}
      {questsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quests-modal-title"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#090e16]/78 p-4"
        >
          <div className="w-full max-w-3xl rounded-2xl border border-white/15 bg-[#101824] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2
                  id="quests-modal-title"
                  className="font-display text-xl font-semibold text-slate-100"
                >
                  Wayfinder Quests
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  {hud.questNpcCoords.name} ({hud.questNpcCoords.title}) · Complete tutorial &amp; frontier milestones for Coins and EXP
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleModal('quests')}
                aria-label="Close Quests"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {hud.quests.map((q) => {
                const pct = Math.max(
                  0,
                  Math.min(100, (q.progress / q.targetCount) * 100),
                );
                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      q.claimed
                        ? 'border-white/8 bg-[#0c131d] opacity-70'
                        : q.completed
                          ? 'border-emerald-400/55 bg-[#122620]'
                          : 'border-white/12 bg-[#141e2c]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                            {q.category}
                          </span>
                          <h3 className="font-display text-sm font-semibold text-slate-100">
                            {q.title}
                          </h3>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">
                          {q.description}
                        </p>
                        <div className="mt-2 flex items-center gap-3">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                            <div
                              className={`h-full transition-all ${
                                q.completed ? 'bg-emerald-400' : 'bg-amber-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="font-mono-num text-[11px] text-slate-300 shrink-0">
                            {q.objectiveLabel}: {q.progress}/{q.targetCount}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <div className="font-mono-num text-[11px] text-amber-300">
                          +{q.rewardCoins} Coins · +{q.rewardExp} EXP
                        </div>
                        {q.claimed ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-400">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Claimed
                          </span>
                        ) : q.completed ? (
                          <button
                            type="button"
                            onClick={() => engineRef.current?.claimQuestReward(q.id)}
                            className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition-colors"
                          >
                            Claim Reward
                          </button>
                        ) : (
                          <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-400">
                            In Progress
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => toggleModal('quests')}
                className="rounded-lg border border-white/15 bg-white/8 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/14 transition-colors"
              >
                Close ({formatKeyCodeLabel(hud.hotkeyBindings.quests)})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CRAFTING + SCALING SATCHEL INVENTORY MODAL (Drag tools directly onto bottom-left Hotkeys!) */}
      {inventoryOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inventory-title"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#090e16]/75 p-4 pb-28 sm:pb-8"
        >
          <div className="w-full max-w-5xl rounded-2xl border border-white/15 bg-[#101824] p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2
                  id="inventory-title"
                  className="font-display text-xl font-semibold text-slate-100"
                >
                  Workshop &amp; Satchel (Auto-Scaling Infinite Bag)
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Click a slot to inspect · Double-click a tool to equip · Drag slots or tools to Hotkeys {hotkeyKeyLabels.join('–')} ·{' '}
                  <span className="font-mono-num text-slate-300">
                    {usedSlots} items ({visibleInventorySlots} active slots)
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono-num text-xs text-amber-300">
                  <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                  {hud.coins}
                </span>
                <button
                  type="button"
                  onClick={handleSortInventory}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sort</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleModal('inventory')}
                  aria-label="Close Inventory"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* LEFT: Tool Crafting Bench */}
              <section
                aria-label="Tool crafting bench"
                className="lg:col-span-5 rounded-xl border border-white/10 bg-[#0c131d] p-4 flex flex-col"
              >
                <div className="flex flex-col gap-2">
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Craft Tools
                  </h3>
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white/5 p-1">
                    {TIER_TABS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setCraftTier(t.id)}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          craftTier === t.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 space-y-2.5 flex-1">
                  {tierRecipes.map((recipe) => {
                    const hasCoins = hud.coins >= recipe.coinCost;
                    const hasIngredients = recipe.ingredients.every(
                      (ing) =>
                        countInventoryItem(hud.inventory, ing.itemId) >= ing.count,
                    );
                    const canCraft = hasCoins && hasIngredients;

                    return (
                      <div
                        key={recipe.recipeId}
                        className="rounded-lg border border-white/10 bg-[#131d2b] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="flex h-14 w-14 items-center justify-center rounded-lg border shrink-0"
                              style={{
                                borderColor: `${recipe.accentHex}66`,
                                background: `radial-gradient(circle at 50% 42%, ${recipe.colorHex}55 0%, #0d1522 82%)`,
                              }}
                            >
                              <ItemIcon
                                itemId={recipe.outputItemId}
                                toolKind={recipe.toolKind}
                                className="h-10 w-10"
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-100 truncate">
                                {recipe.name}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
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
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                : 'border border-white/10 bg-white/5 text-slate-500 cursor-not-allowed'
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
                                  ok ? 'text-emerald-300' : 'text-slate-400'
                                }`}
                              >
                                <ItemIcon
                                  itemId={ing.itemId}
                                  className="h-6 w-6 shrink-0"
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
                                hasCoins ? 'text-amber-300' : 'text-red-300'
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
                <div className="grid grid-cols-5 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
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
                            ? 'border-amber-400 bg-amber-500/15'
                            : isSelected
                              ? 'border-amber-400 bg-[#1a2638]'
                              : slot
                                ? 'border-white/14 bg-[#162030] hover:border-white/30'
                                : 'border-white/8 bg-[#0c121b] hover:border-white/20'
                        }`}
                      >
                        {boundKey !== null && (
                          <span className="font-mono-num absolute top-1 right-1.5 rounded bg-amber-500 px-1 text-[10px] font-bold text-slate-950">
                            {hotkeyKeyLabels[boundKey - 1] ?? boundKey}
                          </span>
                        )}
                        {slot && (slot.quantity > 1 || slot.category === 'tool') && (
                          <span className="font-mono-num pointer-events-none absolute bottom-1 right-1.5 rounded bg-slate-950/85 px-1 text-[10px] font-bold text-amber-300">
                            {slot.category === 'tool'
                              ? `${slot.quantity}/${MAX_TOOL_STACK}`
                              : `×${slot.quantity}`}
                          </span>
                        )}
                        {slot ? (
                          <span
                            className="flex h-16 w-16 items-center justify-center rounded-xl border"
                            style={{
                              borderColor: `${slot.accentHex}66`,
                              background: `radial-gradient(circle at 50% 42%, ${slot.colorHex}55 0%, #0d1522 82%)`,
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
                          <span className="text-[11px] text-slate-600 font-mono-num">
                            {idx + 1}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Hovered / Selected Item Inspector + Drop (Strict fixed height) */}
                <div className="mt-4 flex flex-col gap-3 border-t border-white/10 pt-3">
                  <div className="h-[92px] flex items-center justify-between gap-3 overflow-hidden">
                    {inspectedItem ? (
                      <>
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <span
                            className="flex h-[72px] w-[72px] items-center justify-center rounded-xl border shrink-0"
                            style={{
                              borderColor: `${inspectedItem.accentHex}66`,
                              background: `radial-gradient(circle at 50% 42%, ${inspectedItem.colorHex}55 0%, #0d1522 82%)`,
                            }}
                          >
                            <ItemIcon
                              itemId={inspectedItem.itemId}
                              toolKind={inspectedItem.toolKind}
                              className="h-12 w-12"
                            />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100 truncate">
                              <span>{inspectedItem.name}</span>
                              <span className="font-mono-num text-xs text-amber-300">
                                {inspectedItem.category === 'tool'
                                  ? `×${inspectedItem.quantity}/${MAX_TOOL_STACK}`
                                  : `×${inspectedItem.quantity}`}
                              </span>
                              <span className="text-white/25" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-xs font-medium capitalize text-emerald-300">
                                {inspectedItem.rarity}
                              </span>
                              <span className="text-white/25" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-xs font-normal text-slate-400 truncate">
                                {inspectedItem.category === 'tool'
                                  ? 'Double-click or drag to bottom-left Hotkey'
                                  : inspectedItem.category === 'material'
                                    ? 'Crafting Material'
                                    : `${formatSpeciesLabel(inspectedItem.species)} drop`}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-400 line-clamp-2">
                              {inspectedItem.description}
                            </p>
                          </div>
                        </div>

                        {selectedSlot !== null && selectedSlotItem && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleDropSlot(selectedSlot, false)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/35 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/25 transition-colors whitespace-nowrap"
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
                                className="rounded-lg border border-red-400/35 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/25 transition-colors whitespace-nowrap"
                              >
                                Drop All ({selectedSlotItem.quantity})
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-slate-400">
                        Hover any icon to inspect its details &amp; quantity · Click to select for dropping · Drag tools directly onto the bottom-left Hotkeys ({hotkeyKeyLabels.join(', ')}) to equip.
                      </p>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => toggleModal('inventory')}
                      className="rounded-lg border border-white/15 bg-white/8 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/14 transition-colors whitespace-nowrap"
                    >
                      Resume Game ({formatKeyCodeLabel(hud.hotkeyBindings.inventory)})
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* NPC MERCHANT SHOP MODAL (Only accessible via E nearby Merchant Aldric) */}
      {shopOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="npc-shop-title"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#090e16]/78 p-4"
        >
          <div className="relative w-full max-w-5xl rounded-2xl border border-white/15 bg-[#101824] p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2
                  id="npc-shop-title"
                  className="font-display text-xl font-semibold text-slate-100"
                >
                  {hud.merchantCoords.name} · Hollow Outfitter
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Hover icons for info · Click for details · Double-click or Drag items between Shop &amp; Bag to buy or sell
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 font-mono-num text-sm font-semibold text-amber-300">
                  <Coins className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  {hud.coins}
                </span>
                <button
                  type="button"
                  onClick={() => toggleModal('shop')}
                  aria-label="Close Shop"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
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
                className={`lg:col-span-6 rounded-xl border p-4 flex flex-col transition-colors ${
                  shopDropTarget === 'shop'
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-white/10 bg-[#0c131d]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white/5 p-1">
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
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">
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
                              ? 'border-amber-400 bg-[#1c293d]'
                              : canBuy
                                ? 'border-white/15 bg-[#141f2f] hover:border-amber-300/60'
                                : 'border-white/8 bg-[#101722] opacity-60'
                          }`}
                        >
                          <TomeIcon tomeKey={tome.key} className="h-8 w-8" />
                          <span className="font-mono-num absolute top-1 left-1 text-[9px] font-bold text-slate-300">
                            Lv.{rank}
                          </span>
                          <span
                            className={`font-mono-num mt-1 text-[10px] font-semibold ${
                              canBuy ? 'text-amber-300' : 'text-red-300'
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
                              ? 'border-emerald-400 bg-emerald-500/20'
                              : isSelected
                                ? 'border-amber-400 bg-[#1c293d]'
                                : canBuy
                                  ? 'border-white/15 bg-[#141f2f] hover:border-amber-300/60'
                                  : 'border-white/8 bg-[#101722] opacity-60'
                          }`}
                        >
                          <PetIcon petId={pet.id} className="h-8 w-8" />
                          <span className="font-mono-num absolute top-1 left-1 text-[9px] font-bold text-slate-300">
                            {pet.name}
                          </span>
                          <span
                            className={`font-mono-num mt-1 text-[10px] font-semibold ${
                              active
                                ? 'text-emerald-300'
                                : owned
                                  ? 'text-cyan-300'
                                  : canBuy
                                    ? 'text-amber-300'
                                    : 'text-red-300'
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
                            ? 'border-emerald-400 bg-[#182c2a]'
                            : canBuy
                              ? 'border-white/15 bg-[#141f2f] hover:border-emerald-300/60'
                              : 'border-white/8 bg-[#101722] opacity-60'
                        }`}
                      >
                        <ItemIcon
                          itemId={supply.itemId ?? 'supply_heal'}
                          className="h-8 w-8"
                        />
                        {supply.quantity && supply.quantity > 1 && (
                          <span className="font-mono-num absolute top-1 right-1 text-[9px] font-bold text-slate-300">
                            ×{supply.quantity}
                          </span>
                        )}
                        <span
                          className={`font-mono-num mt-1 text-[10px] font-semibold ${
                            canBuy ? 'text-amber-300' : 'text-red-300'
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
                className={`lg:col-span-6 rounded-xl border p-4 flex flex-col transition-colors ${
                  shopDropTarget === 'bag'
                    ? 'border-emerald-400 bg-emerald-500/10'
                    : 'border-white/10 bg-[#0c131d]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-100">
                      Your Bag (Drag to Shop or Double-Click to Sell)
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.sellAllTrophies()}
                    className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
                  >
                    Sell All Trophies
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-4 sm:grid-cols-5 gap-2 h-[280px] content-start overflow-y-auto pr-1">
                  {hud.inventory.every((s) => s === null) ? (
                    <div className="col-span-full rounded-lg border border-white/8 bg-[#101824] p-4 text-center text-xs text-slate-400">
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
                              ? 'border-amber-400 bg-[#1a2638]'
                              : 'border-white/14 bg-[#141f2f] hover:border-amber-300/60'
                          }`}
                        >
                          <span
                            className="flex h-14 w-14 items-center justify-center rounded-lg border"
                            style={{
                              borderColor: `${slot.accentHex}66`,
                              background: `radial-gradient(circle at 50% 42%, ${slot.colorHex}55 0%, #0d1522 82%)`,
                            }}
                          >
                            <ItemIcon
                              itemId={slot.itemId}
                              toolKind={slot.toolKind}
                              className="h-10 w-10"
                            />
                          </span>
                          <span className="font-mono-num absolute top-1 right-1 text-[9px] font-bold text-slate-300">
                            ×{slot.quantity}
                          </span>
                          <span className="font-mono-num mt-1 text-[10px] text-amber-300">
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
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-white/10 pt-3">
              {/* Hover Info Box */}
              <div className="h-[88px] overflow-hidden rounded-xl border border-white/10 bg-[#0c131d] px-4 py-2.5 flex flex-col justify-center">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 shrink-0">
                  Hovered Info
                </div>
                {shopHovered ? (
                  shopHovered.kind === 'tome' ? (
                    <div className="mt-1 min-w-0">
                      <div className="text-sm font-semibold text-slate-100 truncate">
                        <span style={{ color: shopHovered.tome.accentHex }}>
                          {shopHovered.tome.name}
                        </span>{' '}
                        <span className="font-mono-num text-xs text-amber-300">
                          Lv.{hud.tomeLevels[shopHovered.tome.key]} → Lv.
                          {hud.tomeLevels[shopHovered.tome.key] + 1}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {shopHovered.tome.bonusPerLevelLabel} · Cost:{' '}
                        <span className="font-mono-num text-amber-300">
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
                      <div className="text-sm font-semibold text-slate-100 truncate">
                        <span style={{ color: shopHovered.pet.primaryHex }}>
                          {shopHovered.pet.name} Companion
                        </span>{' '}
                        <span className="font-mono-num text-xs text-amber-300">
                          ({hud.ownedPets[shopHovered.pet.id] ? 'Owned' : `${shopHovered.pet.cost} Coins`})
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {shopHovered.pet.description}
                      </div>
                    </div>
                  ) : shopHovered.kind === 'supply' ? (
                    <div className="mt-1 min-w-0">
                      <div className="text-sm font-semibold text-slate-100 truncate">
                        {shopHovered.supply.name}{' '}
                        <span className="font-mono-num text-xs text-amber-300">
                          ({shopHovered.supply.cost} Coins)
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {shopHovered.supply.description}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1 min-w-0">
                      <div className="text-sm font-semibold text-slate-100 truncate">
                        {shopHovered.slot.name}{' '}
                        <span className="font-mono-num text-xs text-slate-300">
                          ×{shopHovered.slot.quantity}
                        </span>
                      </div>
                      <div className="text-xs text-amber-300 font-mono-num truncate">
                        Sell value: {getItemSellPrice(shopHovered.slot)} Coins each (
                        {getItemSellPrice(shopHovered.slot) *
                          shopHovered.slot.quantity}{' '}
                        total)
                      </div>
                    </div>
                  )
                ) : (
                  <p className="mt-1 text-xs text-slate-500 truncate">
                    Hover over any Shop or Bag icon to preview its price and bonus.
                  </p>
                )}
              </div>

              {/* Selected Details & Action Box */}
              <div className="h-[88px] overflow-hidden rounded-xl border border-white/10 bg-[#0c131d] px-4 py-2.5 flex items-center justify-between gap-3">
                {shopSelected ? (
                  shopSelected.kind === 'tome' ? (
                    <>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100 truncate">
                          {shopSelected.tome.name} (Lv.
                          {hud.tomeLevels[shopSelected.tome.key]})
                        </div>
                        <div className="text-xs text-slate-400 line-clamp-2">
                          {shopSelected.tome.description} Active: +
                          {hud.tomeLevels[shopSelected.tome.key] *
                            tomePerRankPct(shopSelected.tome.key)}
                          % → Next: +
                          {(hud.tomeLevels[shopSelected.tome.key] + 1) *
                            tomePerRankPct(shopSelected.tome.key)}
                          %
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={
                          hud.coins <
                          getTomeUpgradeCost(
                            shopSelected.tome,
                            hud.tomeLevels[shopSelected.tome.key],
                          )
                        }
                        onClick={() => handlePurchaseTome(shopSelected.tome.key)}
                        className="rounded-lg bg-amber-500 px-3.5 py-2 font-mono-num text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:bg-white/10 disabled:text-slate-500 shrink-0"
                      >
                        Buy (
                        {getTomeUpgradeCost(
                          shopSelected.tome,
                          hud.tomeLevels[shopSelected.tome.key],
                        )}
                        c)
                      </button>
                    </>
                  ) : shopSelected.kind === 'pet' ? (
                    <>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100 truncate">
                          {shopSelected.pet.name} Auto-Loot Pet
                        </div>
                        <div className="text-xs text-slate-400 line-clamp-2">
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
                            ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                            : hud.ownedPets[shopSelected.pet.id]
                              ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                              : 'bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:bg-white/10 disabled:text-slate-500'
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
                        <div className="text-sm font-semibold text-slate-100 truncate">
                          {shopSelected.supply.name}
                        </div>
                        <div className="text-xs text-slate-400 line-clamp-2">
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
                        className="rounded-lg bg-emerald-500 px-3.5 py-2 font-mono-num text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-slate-500 shrink-0"
                      >
                        Buy ({shopSelected.supply.cost}c)
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100 truncate">
                          {shopSelected.slot.name} ×{shopSelected.slot.quantity}
                        </div>
                        <div className="text-xs text-slate-400 line-clamp-2">
                          {shopSelected.slot.description}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          openSellBagDialog(shopSelected.slot, shopSelected.idx)
                        }
                        className="rounded-lg bg-amber-500 px-3.5 py-2 font-mono-num text-xs font-semibold text-slate-950 hover:bg-amber-400 shrink-0"
                      >
                        Sell ({getItemSellPrice(shopSelected.slot)}c ea)
                      </button>
                    </>
                  )
                ) : (
                  <p className="text-xs text-slate-500">
                    Click an icon to view full details, or double-click / drag to trade.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => toggleModal('shop')}
                className="rounded-lg border border-white/15 bg-white/8 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/14 transition-colors"
              >
                Close Shop (Esc)
              </button>
            </div>

            {/* TRADE QUANTITY PICKER OVERLAY (Min, 1/4, 1/3, 1/2, Max) */}
            {tradeDialog && (
              <div
                role="dialog"
                aria-modal="true"
                className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-[#070b12]/82 p-4"
              >
                <div className="w-full max-w-sm rounded-2xl border border-amber-400/45 bg-[#121c2a] p-5 shadow-2xl">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-semibold text-slate-100">
                        {tradeDialog.kind === 'buy_supply'
                          ? `Purchase ${tradeDialog.supply.name}`
                          : `Sell ${tradeDialog.slot.name}`}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-400 font-mono-num">
                        Max available: {tradeDialog.maxQty}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTradeDialog(null)}
                      aria-label="Cancel trade"
                      className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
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
                            ? 'border-amber-400 bg-amber-500 text-slate-950'
                            : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/12'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  {/* Quantity Input */}
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0b111b] p-2.5">
                    <span className="text-xs text-slate-300">Quantity</span>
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
                      className="w-24 rounded border border-white/15 bg-[#152030] px-2 py-1 text-right font-mono-num text-sm font-semibold text-slate-100 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  {/* Total Coins */}
                  <div className="mt-3 flex items-center justify-between text-xs font-mono-num">
                    <span className="text-slate-400">
                      {tradeDialog.kind === 'buy_supply'
                        ? 'Total Cost'
                        : 'Total Payout'}
                    </span>
                    <span className="text-sm font-bold text-amber-300">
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
                      className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmTradeDialog}
                      className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                    >
                      {tradeDialog.kind === 'buy_supply'
                        ? 'Confirm Purchase'
                        : 'Confirm Sale'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PLAYABLE CHARACTERS MODAL */}
      {charactersOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="characters-title"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#090e16]/78 p-4"
        >
          <div className="w-full max-w-3xl rounded-2xl border border-white/15 bg-[#101824] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2
                  id="characters-title"
                  className="font-display text-xl font-semibold text-slate-100"
                >
                  Wayfinder Heroes
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Each hero grows attributes passively every level-up based on their specialization. Defeat all 3 Hollow bosses to unlock Kaelen; two more unlock in future worlds.
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleModal('characters')}
                aria-label="Close Heroes"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {CHARACTER_DEFS.map((char) => {
                const isUnlocked = hud.unlockedCharacters[char.id];
                const isActive = hud.activeCharacterId === char.id;
                return (
                  <div
                    key={char.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      isActive
                        ? 'border-amber-400 bg-[#1a2638]'
                        : isUnlocked
                          ? 'border-white/15 bg-[#141e2c]'
                          : 'border-white/8 bg-[#0c131d] opacity-85'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${char.cloakHex}, ${char.visorHex})`,
                          }}
                        >
                          {isUnlocked ? (
                            <Users className="h-4 w-4 text-slate-950" aria-hidden="true" />
                          ) : (
                            <Lock className="h-4 w-4 text-slate-950" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display text-sm font-semibold text-slate-100 truncate">
                            {char.name}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {char.title}
                          </div>
                        </div>
                      </div>

                      {isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200 whitespace-nowrap">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Active
                        </span>
                      ) : isUnlocked ? (
                        <button
                          type="button"
                          onClick={() => handleSwitchCharacter(char.id)}
                          className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                        >
                          Select Hero
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-400 whitespace-nowrap">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Locked
                        </span>
                      )}
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg border border-white/8 bg-[#0e151f] p-2.5 font-mono-num text-[11px] text-emerald-300">
                      <span>+{char.growthPerLevel.vitality} Vitality / Lv</span>
                      <span>+{char.growthPerLevel.strength} Strength / Lv</span>
                      <span>+{char.growthPerLevel.agility} Agility / Lv</span>
                      <span>+{char.growthPerLevel.spirit} Spirit / Lv</span>
                    </div>

                    <div className="mt-2.5 text-[11px] text-slate-400">
                      Unlock: <span className="text-slate-200">{char.unlockRequirement}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => toggleModal('characters')}
                className="rounded-lg border border-white/15 bg-white/8 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/14 transition-colors"
              >
                Close ({formatKeyCodeLabel(hud.hotkeyBindings.heroes)})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STORAGE CHEST MODAL (Press E nearby) */}
      {hud.activeStorage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="storage-chest-title"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#090e16]/78 p-4"
        >
          <div className="w-full max-w-4xl rounded-2xl border border-white/15 bg-[#101824] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2
                  id="storage-chest-title"
                  className="font-display text-xl font-semibold text-slate-100"
                >
                  {hud.activeStorage.name}
                </h2>
                <p className="mt-1 text-xs text-slate-400 font-mono-num">
                  Chest HP {hud.activeStorage.hp}/{hud.activeStorage.maxHp} · Stored Items:{' '}
                  {hud.activeStorage.items.reduce(
                    (sum, s) => sum + (s?.quantity ?? 0),
                    0,
                  )}{' '}
                  · Auto-expands as you store items
                </p>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.closeActiveStorage()}
                aria-label="Close Storage Chest"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Bag -> Chest */}
              <section className="rounded-xl border border-white/10 bg-[#0c131d] p-4">
                <h3 className="font-display text-sm font-semibold text-slate-100 mb-3">
                  Your Satchel (Deposit)
                </h3>
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {hud.inventory.every((s) => s === null) ? (
                    <div className="rounded-lg border border-white/8 bg-[#101824] p-4 text-center text-xs text-slate-400">
                      Your satchel is empty.
                    </div>
                  ) : (
                    hud.inventory.map((slot, idx) => {
                      if (!slot) return null;
                      return (
                        <div
                          key={slot.uid}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#141e2c] px-3 py-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="flex h-14 w-14 items-center justify-center rounded-lg border shrink-0"
                              style={{
                                borderColor: `${slot.accentHex}66`,
                                background: `radial-gradient(circle at 50% 42%, ${slot.colorHex}55 0%, #0d1522 82%)`,
                              }}
                            >
                              <ItemIcon
                                itemId={slot.itemId}
                                toolKind={slot.toolKind}
                                className="h-10 w-10"
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-slate-100 truncate">
                                {slot.name}
                              </div>
                              <div className="font-mono-num text-[10px] text-slate-400">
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
                              className="rounded-md border border-white/15 bg-white/8 px-2 py-1 text-[11px] font-medium text-slate-100 hover:bg-amber-500 hover:text-slate-950 transition-colors"
                            >
                              Store 1
                            </button>
                            {slot.quantity > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  engineRef.current?.depositToActiveStorage(idx, true)
                                }
                                className="rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500 hover:text-slate-950 transition-colors"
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
              <section className="rounded-xl border border-white/10 bg-[#0c131d] p-4">
                <h3 className="font-display text-sm font-semibold text-slate-100 mb-3">
                  Storage Chest (Withdraw)
                </h3>
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {hud.activeStorage.items.every((s) => s === null) ? (
                    <div className="rounded-lg border border-white/8 bg-[#101824] p-4 text-center text-xs text-slate-400">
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
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#141e2c] px-3 py-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="flex h-14 w-14 items-center justify-center rounded-lg border shrink-0"
                              style={{
                                borderColor: `${slot.accentHex}66`,
                                background: `radial-gradient(circle at 50% 42%, ${slot.colorHex}55 0%, #0d1522 82%)`,
                              }}
                            >
                              <ItemIcon
                                itemId={slot.itemId}
                                toolKind={slot.toolKind}
                                className="h-10 w-10"
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-slate-100 truncate">
                                {slot.name}
                              </div>
                              <div className="font-mono-num text-[10px] text-slate-400">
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
                              className="rounded-md border border-white/15 bg-white/8 px-2 py-1 text-[11px] font-medium text-slate-100 hover:bg-emerald-500 hover:text-slate-950 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                            >
                              {jumpCapBlocked ? 'Bag Max 3/3' : 'Take 1'}
                            </button>
                            {slot.quantity > 1 && !jumpCapBlocked && (
                              <button
                                type="button"
                                onClick={() =>
                                  engineRef.current?.withdrawFromActiveStorage(idx, true)
                                }
                                className="rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500 hover:text-slate-950 transition-colors"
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

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => engineRef.current?.closeActiveStorage()}
                className="rounded-lg border border-white/15 bg-white/8 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/14 transition-colors"
              >
                Close Chest (Esc)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BUILD STRUCTURE SELECTOR MODAL (Including Bed & Lamp Post) */}
      {buildMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="build-menu-title"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#090e16]/75 p-4"
        >
          <div className="w-full max-w-3xl rounded-2xl border border-white/15 bg-[#101824] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2
                  id="build-menu-title"
                  className="font-display text-xl font-semibold text-slate-100"
                >
                  Build Structures, Beds, Lamps &amp; Totems
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  {hud.gameMode === 'creative'
                    ? 'Creative Mode Active — All structures place freely without materials · Left-Click places · Middle-Click removes · Right-Click opens menu · R rotates'
                    : 'Pick a structure to snap-place · Left-Click places · Middle-Click removes · Right-Click opens menu · R rotates'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleModal('build')}
                aria-label="Close Build Menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-xl bg-white/5 p-1.5 w-fit">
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
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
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
                        ? 'border-amber-400 bg-[#1a293d]'
                        : canAfford
                          ? 'border-emerald-400/35 bg-[#152030] hover:border-emerald-400 hover:bg-[#1a293d]'
                          : 'border-white/10 bg-[#121a26] opacity-70 hover:border-white/25'
                    }`}
                  >
                    <span className="flex h-16 w-16 items-center justify-center rounded-xl border border-amber-400/25 bg-[#0e1623] shrink-0">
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
            <div className="mt-4 h-[116px] rounded-xl border border-white/10 bg-[#0c131d] px-4 py-3 flex items-center overflow-hidden">
              {hoveredBuildPiece ? (
                <div className="flex items-center justify-between gap-4 w-full min-w-0">
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <span className="flex h-14 w-14 items-center justify-center rounded-xl border border-amber-400/30 bg-[#0e1623] shrink-0">
                      <BuildIcon
                        kind={hoveredBuildPiece.kind}
                        className="h-10 w-10 shrink-0"
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 truncate">
                        <span className="font-display text-sm font-semibold text-slate-100">
                          {hoveredBuildPiece.name}
                        </span>
                        <span className="text-white/25" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-xs capitalize text-emerald-300 font-medium">
                          {hoveredBuildPiece.category}
                        </span>
                        <span className="text-white/25" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono-num text-xs text-amber-300 font-semibold">
                          {hoveredBuildPiece.maxHp.toLocaleString()} HP
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400 line-clamp-1">
                        {hoveredBuildPiece.description}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono-num text-xs">
                        {hud.gameMode === 'creative' ? (
                          <span className="text-emerald-300 font-semibold">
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
                                  ok ? 'text-emerald-300' : 'text-red-300'
                                }`}
                              >
                                <ItemIcon itemId={c.itemId} className="h-6 w-6 shrink-0" />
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
                <div className="text-xs text-slate-400">
                  Hover any building icon to view its HP, description, and required materials. Click an icon to start placing.
                </div>
              )}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => toggleModal('build')}
                className="rounded-lg border border-white/15 bg-white/8 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/14 transition-colors"
              >
                Close ({formatKeyCodeLabel(hud.hotkeyBindings.build)})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ESCAPE MENU MODAL (Mode & Difficulty, Audio & Settings, Hotkeys, Debug Console) */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="escape-menu-title"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#090e16]/80 p-4"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#101824] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2
                  id="escape-menu-title"
                  className="font-display text-xl font-semibold text-slate-100"
                >
                  Game Menu
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Game Paused · Configure Mode, Difficulty, Audio, Settings, Hotkeys &amp; Debug Console
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleModal('menu')}
                aria-label="Close Menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Menu Section Tabs */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setMenuTab('mode')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                  menuTab === 'mode'
                    ? 'border-amber-400/70 bg-[#1a2638] text-amber-200'
                    : 'border-white/10 bg-[#141e2c] text-slate-300 hover:border-white/25'
                }`}
              >
                <Gamepad2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Mode &amp; Diff</span>
              </button>

              <button
                type="button"
                onClick={() => setMenuTab('settings')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                  menuTab === 'settings'
                    ? 'border-amber-400/70 bg-[#1a2638] text-amber-200'
                    : 'border-white/10 bg-[#141e2c] text-slate-300 hover:border-white/25'
                }`}
              >
                <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={() => setMenuTab('hotkeys')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                  menuTab === 'hotkeys'
                    ? 'border-amber-400/70 bg-[#1a2638] text-amber-200'
                    : 'border-white/10 bg-[#141e2c] text-slate-300 hover:border-white/25'
                }`}
              >
                <Keyboard className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Hotkeys</span>
              </button>

              <button
                type="button"
                onClick={() => setMenuTab('console')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                  menuTab === 'console'
                    ? 'border-amber-400/70 bg-[#1a2638] text-amber-200'
                    : 'border-white/10 bg-[#141e2c] text-slate-300 hover:border-white/25'
                }`}
              >
                <Terminal className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Console</span>
              </button>
            </div>

            {/* Tab 1: Game Mode & Difficulty */}
            {menuTab === 'mode' && (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-white/10 bg-[#152030] p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Game Mode
                  </h3>
                  <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                              ? 'border-amber-400 bg-amber-500/15'
                              : 'border-white/10 bg-[#101824] hover:border-white/25'
                          }`}
                        >
                          <div className="text-sm font-semibold text-slate-100">
                            {m.title}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-400">
                            {m.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#152030] p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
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
                              ? 'border-amber-400 bg-amber-500/15'
                              : 'border-white/10 bg-[#101824] hover:border-white/25'
                          }`}
                        >
                          <div className="text-xs font-semibold text-slate-100">
                            {opt.label}
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-400">
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#152030] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      World Time &amp; Save / Reset
                    </div>
                    <div className="text-[11px] text-slate-400">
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
                            ? 'bg-amber-500 text-slate-950'
                            : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/12'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => engineRef.current?.saveGameToStorage()}
                      className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleReset();
                        openModal('none');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-400/35 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/25"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Respawn</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteSaveWithFade}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-500/45 bg-red-500/20 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/30"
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
              <div className="mt-4 space-y-3 rounded-xl border border-white/10 bg-[#152030] p-4">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3">
                  <div>
                    <div className="text-sm font-medium text-slate-100">
                      Audio &amp; Master Volume
                    </div>
                    <div className="font-mono-num text-xs text-slate-400">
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
                      className="w-36 accent-amber-400"
                    />
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/14"
                    >
                      {hud.settings.muted ? (
                        <VolumeX className="h-3.5 w-3.5 text-red-300" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                      )}
                      <span>{hud.settings.muted ? 'Unmute' : 'Mute'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3">
                  <div>
                    <div className="text-sm font-medium text-slate-100">
                      Mouse Look Sensitivity
                    </div>
                    <div className="font-mono-num text-xs text-slate-400">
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
                    className="w-44 accent-amber-400"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-3">
                  <div>
                    <div className="text-sm font-medium text-slate-100">
                      Camera Field of View (FOV)
                    </div>
                    <div className="font-mono-num text-xs text-slate-400">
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
                    className="w-44 accent-amber-400"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-slate-100">
                      Dynamic Shadows &amp; Auto-Fire
                    </div>
                    <div className="text-xs text-slate-400">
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
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        hud.settings.shadowsEnabled
                          ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                          : 'border-white/15 bg-white/5 text-slate-300'
                      }`}
                    >
                      Shadows: {hud.settings.shadowsEnabled ? 'ON' : 'OFF'}
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.toggleAutoShoot()}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        hud.autoShootEnabled
                          ? 'border-orange-400/60 bg-orange-500/20 text-orange-200'
                          : 'border-white/15 bg-white/5 text-slate-300'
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
              <div className="mt-4 rounded-xl border border-white/10 bg-[#152030] p-4">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Keybindings &amp; Hotkeys
                    </h3>
                    <p className="text-xs text-slate-400">
                      Click any binding and press a key to customize (saved automatically)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRebindingAction(null);
                      engineRef.current?.resetHotkeyBindings();
                    }}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
                  >
                    Reset Defaults
                  </button>
                </div>

                <div className="mt-3 space-y-2 max-h-[320px] overflow-y-auto pr-1">
                  {HOTKEY_ACTION_LABELS.map((item) => {
                    const isListening = rebindingAction === item.action;
                    const keyLabel = formatKeyCodeLabel(
                      hud.hotkeyBindings[item.action],
                    );
                    return (
                      <div
                        key={item.action}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/8 bg-[#101824] px-3.5 py-2"
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 mr-2">
                            {item.category}
                          </span>
                          <span className="text-xs font-medium text-slate-100">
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
                              ? 'border-amber-400 bg-amber-500 text-slate-950'
                              : 'border-white/15 bg-white/8 text-amber-300 hover:border-amber-400/60'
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
              <div className="mt-4 rounded-xl border border-white/10 bg-[#0b111a] p-4">
                <div className="flex flex-wrap items-center gap-1.5 mb-3">
                  <span className="text-[11px] text-slate-400 mr-1">Quick run:</span>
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
                      className="font-mono-num rounded border border-white/12 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300 hover:border-amber-400/50 hover:text-amber-200"
                    >
                      {sample}
                    </button>
                  ))}
                </div>

                <div className="h-44 overflow-y-auto rounded-lg border border-white/10 bg-[#070b11] p-3 font-mono-num text-xs space-y-1">
                  {consoleLogs.map((entry, i) => (
                    <div
                      key={i}
                      className={entry.ok ? 'text-emerald-300' : 'text-red-300'}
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
                    className="flex-1 rounded-lg border border-white/15 bg-[#121b28] px-3 py-2 font-mono-num text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                  >
                    Execute
                  </button>
                </form>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                {keyLockActive ? (
                  <button
                    type="button"
                    onClick={releaseKeyboardLockAndEscape}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 transition-colors"
                  >
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Unlock Keys &amp; Exit Fullscreen (Shift+Esc)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={enableKeyboardLock}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors"
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Enable Hotkey Lock (Fullscreen)</span>
                  </button>
                )}
                {keyLockStatusNote && (
                  <span className="text-[11px] text-slate-400">
                    {keyLockStatusNote}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => toggleModal('menu')}
                className="rounded-lg border border-white/15 bg-white/8 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/14 transition-colors"
              >
                Resume Game (Esc)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VALLEY MAP OVERLAY (Hold Map Hotkey — Does NOT Pause Game) */}
      {mapOpen && (
        <div
          role="dialog"
          aria-labelledby="valley-map-title"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#090e16]/60 p-4"
        >
          <div className="w-full max-w-4xl rounded-2xl border border-white/15 bg-[#101824]/96 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2
                  id="valley-map-title"
                  className="font-display text-xl font-semibold text-slate-100"
                >
                  Wayfinder Frontier Map
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Live Map (Hold {formatKeyCodeLabel(hud.hotkeyBindings.map)}) · Release to hide · Coordinates:{' '}
                  <span className="font-mono-num text-slate-200">
                    ({Math.round(hud.playerX)}, {Math.round(hud.playerZ)})
                  </span>{' '}
                  · {hud.currentBiomeName}
                </p>
              </div>
              <span className="font-mono-num rounded-lg border border-sky-400/35 bg-sky-500/15 px-3 py-1 text-xs font-medium text-sky-200">
                Day {hud.dayInfo.day} · {hud.dayInfo.timeFormatted}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Interactive Illustrated 3-Biome Frontier Cartography Map */}
              <div className="md:col-span-7 relative aspect-square w-full overflow-hidden rounded-xl border-2 border-amber-200/30 bg-[#1a2f22] shadow-inner">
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
                    <polygon points="0,-24 6,-6 24,0 6,6 0,24 -6,6 -24,0 -6,-6" fill="#1e293b" stroke="#f5d08a" strokeWidth="1.5" opacity="0.9" />
                    <polygon points="0,-22 4,-4 -4,-4" fill="#f59e0b" />
                    <text x="0" y="-28" textAnchor="middle" fill="#fef3c7" fontSize="14" fontWeight="bold">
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
                          ? 'border-white bg-emerald-400'
                          : 'border-white/75 bg-slate-300/75'
                      }`}
                      style={{
                        left: `${toMapPct(cp.x)}%`,
                        top: `${toMapPct(cp.z)}%`,
                      }}
                    />
                  );
                })}

                {/* Biome Cartographic Labels */}
                <span className="absolute top-3 left-3 rounded bg-[#0c131d]/70 px-2 py-0.5 text-[11px] font-semibold text-emerald-200 tracking-wide">
                  Deep Forest
                </span>
                <span className="absolute bottom-3 left-3 rounded bg-[#0c131d]/70 px-2 py-0.5 text-[11px] font-semibold text-lime-200 tracking-wide">
                  Grassland
                </span>
                <span className="absolute top-3 right-3 rounded bg-[#0c131d]/70 px-2 py-0.5 text-[11px] font-semibold text-amber-100 tracking-wide">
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
                      <rect x="12" y="14" width="4" height="10" fill="#0f172a" />
                    </svg>
                    <span className="mt-0.5 rounded border border-white/15 bg-[#0c131d]/92 px-1.5 py-0.5 text-[9px] font-semibold text-slate-100 whitespace-nowrap">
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
                  <div className="flex h-5 w-5 items-center justify-center rounded-sm border border-white bg-emerald-400 shadow-lg">
                    <ScrollText className="h-3 w-3 text-slate-950" aria-hidden="true" />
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
                  <div className="flex h-5 w-5 items-center justify-center rounded-sm border border-white bg-amber-400 shadow-lg">
                    <Store className="h-3 w-3 text-slate-950" aria-hidden="true" />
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
                    className="flex h-6 w-6 items-center justify-center text-sky-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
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
                <div className="space-y-2.5">
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    Boss Towers (1 Summon / Day)
                  </h3>

                  {BOSS_ALTARS.map((altar) => {
                    const skill = BOSS_SKILL_DROPS[altar.id];
                    const defeatedCount = hud.bossesDefeated[altar.id];
                    const usedToday =
                      hud.bossLastSummonDay[altar.id] >= hud.dayInfo.day;
                    return (
                      <div
                        key={altar.id}
                        className="rounded-xl border border-white/10 bg-[#152030] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="flex h-6 w-6 items-center justify-center rounded-md border border-white/30 shrink-0"
                              style={{ backgroundColor: altar.accentHex }}
                            >
                              <Skull className="h-3.5 w-3.5 text-slate-950" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-100 truncate">
                                {altar.altarName}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {altar.biomeName} · ({altar.x}, {altar.z})
                              </div>
                            </div>
                          </div>
                          <span className="font-mono-num text-[11px] text-slate-300 whitespace-nowrap">
                            {defeatedCount} Slain
                          </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between border-t border-white/8 pt-2 text-[11px] text-slate-300">
                          <span>
                            Drops{' '}
                            <span
                              className="font-semibold"
                              style={{ color: skill.colorHex }}
                            >
                              {skill.name}
                            </span>
                          </span>
                          <span
                            className={
                              usedToday
                                ? 'text-slate-400'
                                : 'text-emerald-300 font-medium'
                            }
                          >
                            {usedToday ? 'Summoned Today' : 'Ready Today'}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                  <div className="rounded-xl border border-white/10 bg-[#0d141e] p-3 text-[11px] text-slate-300 space-y-1.5">
                    <div className="font-semibold text-slate-100">
                      Landmarks &amp; Interact ({formatKeyCodeLabel(hud.hotkeyBindings.interact)})
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="flex h-4 w-4 items-center justify-center rounded-sm bg-emerald-400 border border-white shrink-0">
                        <ScrollText className="h-2.5 w-2.5 text-slate-950" aria-hidden="true" />
                      </span>
                      <span>
                        {hud.questNpcCoords.name} (Tutorial Quests at Courtyard)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="flex h-4 w-4 items-center justify-center rounded-sm bg-amber-400 border border-white shrink-0">
                        <Store className="h-2.5 w-2.5 text-slate-950" aria-hidden="true" />
                      </span>
                      <span>
                        {hud.merchantCoords.name} (Shop at Courtyard)
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pl-0.5">
                      <span className="inline-block h-3 w-3 rotate-45 rounded-[1px] bg-emerald-400 border border-white shrink-0" />
                      <span>
                        Desert River Crossing: {hud.desertCheckpointIndex + 1}/
                        {hud.totalDesertCheckpoints} Checkpoints
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
