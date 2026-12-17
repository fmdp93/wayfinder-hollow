import * as THREE from 'three';
import { BossManager } from './bosses';
import { type Enemy, EnemyManager } from './enemies';
import { RESOURCE_ITEMS } from './items';
import { MaterialPalette } from './materials';
import { getTowerAtPoint, groundHeightAt } from './terrain';
import {
  BossType,
  BoxCollider,
  BuildPieceDef,
  BuildPieceKind,
  EnemyType,
  InventorySlotItem,
  MAX_TOOL_STACK,
  NoBuildZone,
  PlacedStructureHud,
  StorageChestHud,
  StructureTier,
} from './types';

export const CELL_SIZE = 3.0;
export const WALL_HEIGHT = 2.6;

export const BUILD_RECIPES: BuildPieceDef[] = [
  {
    kind: 'wooden_base',
    category: 'structural',
    name: 'Wooden Base',
    description: '3×3m elevated timber foundation. Walls and totems snap onto it.',
    maxHp: 1400,
    costs: [{ itemId: 'wood_log', name: 'Wood Log', count: 2 }],
  },
  {
    kind: 'wooden_floor',
    category: 'structural',
    name: 'Wooden Floor',
    description: 'Flat 3×3m timber deck without stilts. Snaps to bases, walls, stairs, and roofs.',
    maxHp: 1200,
    costs: [{ itemId: 'wood_log', name: 'Wood Log', count: 2 }],
  },
  {
    kind: 'wooden_wall',
    category: 'structural',
    name: 'Wooden Wall',
    description: 'Sturdy timber plank wall that snaps to floors and other walls.',
    maxHp: 1200,
    costs: [{ itemId: 'wood_log', name: 'Wood Log', count: 2 }],
  },
  {
    kind: 'wooden_window',
    category: 'structural',
    name: 'Wooden Window',
    description: 'Framed timber wall with an open lookout window.',
    maxHp: 1000,
    costs: [{ itemId: 'wood_log', name: 'Wood Log', count: 2 }],
  },
  {
    kind: 'wooden_door',
    category: 'structural',
    name: 'Wooden Door',
    description: 'Swings open automatically for you while solid doorposts block monsters.',
    maxHp: 1100,
    costs: [{ itemId: 'wood_log', name: 'Wood Log', count: 2 }],
  },
  {
    kind: 'wooden_roof',
    category: 'structural',
    name: 'Wooden Roof',
    description: 'Pitched timber roof that snaps cleanly atop walls and bases.',
    maxHp: 1200,
    costs: [{ itemId: 'wood_log', name: 'Wood Log', count: 2 }],
  },
  {
    kind: 'wooden_stairs',
    category: 'structural',
    name: 'Wooden Stairs',
    description: 'Walkable 12-step timber staircase. Snaps outside floor edges, atop floors, and stacks up or down.',
    maxHp: 1200,
    costs: [{ itemId: 'wood_log', name: 'Wood Log', count: 2 }],
  },
  {
    kind: 'wooden_storage',
    category: 'utilities',
    name: 'Storage Chest',
    description: 'Timber storage chest that stores extra items and snaps onto floors.',
    maxHp: 1400,
    costs: [{ itemId: 'wood_log', name: 'Wood Log', count: 3 }],
  },
  {
    kind: 'defense_totem',
    category: 'totems',
    name: 'Defense Totem',
    description:
      'Auto-fires arcane bolts at enemies. Upgrade with Character Level & EXP.',
    maxHp: 1800,
    costs: [
      { itemId: 'wood_log', name: 'Wood Log', count: 2 },
      { itemId: 'stone', name: 'Stone', count: 2 },
    ],
  },
  {
    kind: 'healing_totem',
    category: 'totems',
    name: 'Healing Totem',
    description:
      'Radiates emerald energy, repairing all structures within 20m by 5 HP/s.',
    maxHp: 1600,
    costs: [
      { itemId: 'wood_log', name: 'Wood Log', count: 2 },
      { itemId: 'stone', name: 'Stone', count: 2 },
      { itemId: 'wild_herb', name: 'Wild Herb', count: 1 },
    ],
  },
  {
    kind: 'ice_totem',
    category: 'totems',
    name: 'Ice Totem',
    description:
      'Projects an 18m frost aura that slows nearby enemies by 50% (30% on bosses).',
    maxHp: 1700,
    costs: [
      { itemId: 'wood_log', name: 'Wood Log', count: 2 },
      { itemId: 'stone', name: 'Stone', count: 3 },
    ],
  },
  {
    kind: 'bed',
    category: 'utilities',
    name: 'Bed',
    description:
      'Cozy timber bed. Interact (E) to save all progress and skip night to dawn.',
    maxHp: 1000,
    costs: [{ itemId: 'wood_log', name: 'Wood Log', count: 3 }],
  },
  {
    kind: 'lamp_post',
    category: 'utilities',
    name: 'Lamp Post',
    description:
      'Bright lantern post for dark nights. Interact (E) to skip day to nightfall.',
    maxHp: 1250,
    costs: [
      { itemId: 'wood_log', name: 'Wood Log', count: 2 },
      { itemId: 'stone', name: 'Stone', count: 2 },
    ],
  },
];

export function getBuildRecipe(kind: BuildPieceKind): BuildPieceDef {
  return BUILD_RECIPES.find((r) => r.kind === kind) ?? BUILD_RECIPES[0];
}

export interface StructureTierDef {
  tier: StructureTier;
  label: string;
  hpMult: number;
  colorHex: number;
  roughness: number;
  metalness: number;
  emissiveHex: number;
  emissiveIntensity: number;
  upgradeCosts: Array<{ itemId: string; name: string; count: number }>;
}

export const STRUCTURE_TIER_ORDER: StructureTier[] = [
  'wood',
  'stone',
  'bronze',
  'iron',
  'gold',
  'diamond',
  'platinum',
];

export const STRUCTURE_TIER_DEFS: Record<StructureTier, StructureTierDef> = {
  wood: {
    tier: 'wood',
    label: 'Wood',
    hpMult: 1.0,
    colorHex: 0x9b6b3e,
    roughness: 0.78,
    metalness: 0.05,
    emissiveHex: 0x000000,
    emissiveIntensity: 0,
    upgradeCosts: [],
  },
  stone: {
    tier: 'stone',
    label: 'Stone',
    hpMult: 3.0,
    colorHex: 0x858e9b,
    roughness: 0.86,
    metalness: 0.08,
    emissiveHex: 0x000000,
    emissiveIntensity: 0,
    upgradeCosts: [{ itemId: 'stone', name: 'Stone', count: 4 }],
  },
  bronze: {
    tier: 'bronze',
    label: 'Bronze',
    hpMult: 10.0,
    colorHex: 0xc26e2d,
    roughness: 0.4,
    metalness: 0.56,
    emissiveHex: 0x000000,
    emissiveIntensity: 0,
    upgradeCosts: [
      { itemId: 'bronze_ore', name: 'Bronze Ore', count: 3 },
      { itemId: 'stone', name: 'Stone', count: 4 },
    ],
  },
  iron: {
    tier: 'iron',
    label: 'Iron',
    hpMult: 25.0,
    colorHex: 0x6b7b8f,
    roughness: 0.34,
    metalness: 0.7,
    emissiveHex: 0x000000,
    emissiveIntensity: 0,
    upgradeCosts: [
      { itemId: 'iron_ore', name: 'Iron Ore', count: 3 },
      { itemId: 'stone', name: 'Stone', count: 4 },
    ],
  },
  gold: {
    tier: 'gold',
    label: 'Gold',
    hpMult: 60.0,
    colorHex: 0xeab308,
    roughness: 0.24,
    metalness: 0.8,
    emissiveHex: 0x713f12,
    emissiveIntensity: 0.14,
    upgradeCosts: [
      { itemId: 'gold_ore', name: 'Gold Ore', count: 3 },
      { itemId: 'iron_ore', name: 'Iron Ore', count: 3 },
    ],
  },
  diamond: {
    tier: 'diamond',
    label: 'Diamond',
    hpMult: 150.0,
    colorHex: 0x38bdf8,
    roughness: 0.16,
    metalness: 0.45,
    emissiveHex: 0x0284c7,
    emissiveIntensity: 0.28,
    upgradeCosts: [
      { itemId: 'diamond_gem', name: 'Diamond', count: 2 },
      { itemId: 'gold_ore', name: 'Gold Ore', count: 3 },
    ],
  },
  platinum: {
    tier: 'platinum',
    label: 'Platinum',
    hpMult: 350.0,
    colorHex: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.88,
    emissiveHex: 0x6366f1,
    emissiveIntensity: 0.26,
    upgradeCosts: [
      { itemId: 'platinum_ore', name: 'Platinum Ore', count: 3 },
      { itemId: 'diamond_gem', name: 'Diamond', count: 2 },
    ],
  },
};

export function getNextStructureTier(tier: StructureTier): StructureTier | null {
  const idx = STRUCTURE_TIER_ORDER.indexOf(tier);
  if (idx === -1 || idx >= STRUCTURE_TIER_ORDER.length - 1) return null;
  return STRUCTURE_TIER_ORDER[idx + 1];
}

export interface SerializedStructure {
  kind: BuildPieceKind;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  hp: number;
  maxHp: number;
  level: number;
  tier?: StructureTier;
  storageItems?: Array<InventorySlotItem | null>;
}

export interface PlacedStructure {
  id: number;
  kind: BuildPieceKind;
  name: string;
  group: THREE.Group;
  position: THREE.Vector3;
  rotationY: number;
  hp: number;
  maxHp: number;
  level: number;
  tier: StructureTier;
  hitFlashTimer: number;
  attackCooldown: number;
  doorOpenAmount: number;
  doorLeafPivot?: THREE.Group;
  totemCrystal?: THREE.Mesh;
  totemRing?: THREE.Mesh;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  collider: BoxCollider;
  frameColliders: BoxCollider[];
  doorLeafCollider?: BoxCollider;
  storageItems?: Array<InventorySlotItem | null>;
  bodyMat: THREE.MeshStandardMaterial;
  accentMat?: THREE.MeshStandardMaterial;
}

interface TotemBolt {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  speed: number;
  targetId: number; // -1 for boss
  damage: number;
  life: number;
}

const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _kbDir = new THREE.Vector3();
const _rayNdc = new THREE.Vector2(0, 0);
const _totemOrigin = new THREE.Vector3();
const _totemBestPos = new THREE.Vector3();
const _totemDesired = new THREE.Vector3();
const _totemHitPos = new THREE.Vector3();
const _totemEnemyById = new Map<number, Enemy>();

function rotateBoxBounds(
  centerX: number,
  centerZ: number,
  baseY: number,
  rotY: number,
  localCenterX: number,
  localCenterZ: number,
  localW: number,
  localD: number,
  minYOffset: number,
  maxYOffset: number,
): BoxCollider {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  // Three.js rotation.y: worldX = x*cos + z*sin, worldZ = -x*sin + z*cos
  const wx = centerX + localCenterX * cos + localCenterZ * sin;
  const wz = centerZ - localCenterX * sin + localCenterZ * cos;
  const halfX = (Math.abs(cos) * localW + Math.abs(sin) * localD) * 0.5;
  const halfZ = (Math.abs(sin) * localW + Math.abs(cos) * localD) * 0.5;
  return {
    type: 'box',
    minX: wx - halfX,
    maxX: wx + halfX,
    minY: baseY + minYOffset,
    maxY: baseY + maxYOffset,
    minZ: wz - halfZ,
    maxZ: wz + halfZ,
  };
}

export class BuildingManager {
  private scene: THREE.Scene;
  private materials: MaterialPalette;
  private structures: PlacedStructure[] = [];
  private noBuildZones: NoBuildZone[] = [];
  private bolts: TotemBolt[] = [];
  private boltPool: TotemBolt[] = [];
  private destroyedStorageDrops: Array<{
    pos: THREE.Vector3;
    items: InventorySlotItem[];
  }> = [];
  private nextId = 1;
  private worldNumber = 1;
  private raycaster = new THREE.Raycaster();

  private ghostGroup: THREE.Group;
  private ghostMat: THREE.MeshBasicMaterial;
  private lastGhostKind: BuildPieceKind | null = null;
  private currentGhostPos = new THREE.Vector3();
  private currentGhostRot = 0;
  private currentGhostValid = false;

  private geometries: THREE.BufferGeometry[] = [];
  private unitBox: THREE.BufferGeometry;
  private unitCyl: THREE.BufferGeometry;
  private crystalGeo: THREE.BufferGeometry;
  private ringGeo: THREE.BufferGeometry;
  private hpBgGeo: THREE.BufferGeometry;
  private hpFillGeo: THREE.BufferGeometry;
  private boltGeo: THREE.BufferGeometry;
  private boltMat: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene, materials: MaterialPalette) {
    this.scene = scene;
    this.materials = materials;

    const track = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };

    this.unitBox = track(new THREE.BoxGeometry(1, 1, 1));
    this.unitCyl = track(new THREE.CylinderGeometry(0.5, 0.5, 1, 8));
    this.crystalGeo = track(new THREE.OctahedronGeometry(0.32, 0));
    this.ringGeo = track(new THREE.TorusGeometry(0.46, 0.04, 6, 18));
    this.hpBgGeo = track(new THREE.PlaneGeometry(1.5, 0.14));
    this.hpFillGeo = track(new THREE.PlaneGeometry(1.44, 0.09));
    this.boltGeo = track(new THREE.OctahedronGeometry(0.18, 0));

    this.boltMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    this.ghostMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.ghostGroup = new THREE.Group();
    this.ghostGroup.visible = false;
    this.scene.add(this.ghostGroup);
  }

  public getStructures(): readonly PlacedStructure[] {
    return this.structures;
  }

  public drainDestroyedStorageDrops(): Array<{
    pos: THREE.Vector3;
    items: InventorySlotItem[];
  }> {
    if (this.destroyedStorageDrops.length === 0) return [];
    const copy = this.destroyedStorageDrops;
    this.destroyedStorageDrops = [];
    return copy;
  }

  private retireBolt(b: TotemBolt): void {
    b.mesh.visible = false;
    this.boltPool.push(b);
  }

  public clearAll(): void {
    for (const s of this.structures) {
      this.scene.remove(s.group);
      s.bodyMat.dispose();
      s.accentMat?.dispose();
    }
    this.structures = [];
    this.destroyedStorageDrops = [];
    for (let i = 0; i < this.bolts.length; i++) {
      this.retireBolt(this.bolts[i]);
    }
    this.bolts.length = 0;
    this.ghostGroup.visible = false;
  }

  private addBox(
    parent: THREE.Object3D,
    mat: THREE.Material,
    pos: [number, number, number],
    size: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    castShadow = true,
  ): THREE.Mesh {
    const m = new THREE.Mesh(this.unitBox, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.scale.set(size[0], size[1], size[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  private buildPieceMesh(
    kind: BuildPieceKind,
    parent: THREE.Group,
    primaryMat: THREE.Material,
    trimMat: THREE.Material,
    accentMat?: THREE.Material,
  ): {
    doorLeafPivot?: THREE.Group;
    totemCrystal?: THREE.Mesh;
    totemRing?: THREE.Mesh;
  } {
    if (kind === 'wooden_base') {
      this.addBox(parent, primaryMat, [0, 0, 0], [CELL_SIZE, 0.24, CELL_SIZE]);
      this.addBox(parent, trimMat, [-1.25, -1.1, -1.25], [0.22, 2.2, 0.22]);
      this.addBox(parent, trimMat, [1.25, -1.1, -1.25], [0.22, 2.2, 0.22]);
      this.addBox(parent, trimMat, [-1.25, -1.1, 1.25], [0.22, 2.2, 0.22]);
      this.addBox(parent, trimMat, [1.25, -1.1, 1.25], [0.22, 2.2, 0.22]);
      return {};
    }

    if (kind === 'wooden_floor') {
      this.addBox(parent, primaryMat, [0, 0, 0], [CELL_SIZE, 0.24, CELL_SIZE]);
      this.addBox(parent, trimMat, [-1.41, 0, 0], [0.18, 0.26, CELL_SIZE]);
      this.addBox(parent, trimMat, [1.41, 0, 0], [0.18, 0.26, CELL_SIZE]);
      this.addBox(parent, trimMat, [0, 0, -1.41], [CELL_SIZE, 0.26, 0.18]);
      this.addBox(parent, trimMat, [0, 0, 1.41], [CELL_SIZE, 0.26, 0.18]);
      return {};
    }

    if (kind === 'wooden_wall') {
      this.addBox(parent, primaryMat, [0, WALL_HEIGHT * 0.5, 0], [CELL_SIZE, WALL_HEIGHT, 0.24]);
      this.addBox(parent, trimMat, [-1.4, WALL_HEIGHT * 0.5, 0], [0.22, WALL_HEIGHT + 0.04, 0.28]);
      this.addBox(parent, trimMat, [1.4, WALL_HEIGHT * 0.5, 0], [0.22, WALL_HEIGHT + 0.04, 0.28]);
      this.addBox(parent, trimMat, [0, WALL_HEIGHT - 0.1, 0], [CELL_SIZE, 0.2, 0.28]);
      this.addBox(parent, trimMat, [0, 0.1, 0], [CELL_SIZE, 0.2, 0.28]);
      return {};
    }

    if (kind === 'wooden_window') {
      this.addBox(parent, primaryMat, [0, 0.48, 0], [CELL_SIZE, 0.96, 0.24]);
      this.addBox(parent, primaryMat, [0, WALL_HEIGHT - 0.32, 0], [CELL_SIZE, 0.64, 0.24]);
      this.addBox(parent, primaryMat, [-1.15, 1.46, 0], [0.7, 1.02, 0.24]);
      this.addBox(parent, primaryMat, [1.15, 1.46, 0], [0.7, 1.02, 0.24]);
      this.addBox(parent, trimMat, [0, 1.46, 0], [0.08, 1.02, 0.16]);
      this.addBox(parent, trimMat, [0, 1.46, 0], [1.6, 0.08, 0.16]);
      this.addBox(parent, trimMat, [0, 0.98, 0], [1.66, 0.1, 0.3]);
      return {};
    }

    if (kind === 'wooden_door') {
      // Solid left pillar, right pillar, and top header framing a 1.2m doorway
      this.addBox(parent, primaryMat, [-1.05, WALL_HEIGHT * 0.5, 0], [0.9, WALL_HEIGHT, 0.24]);
      this.addBox(parent, primaryMat, [1.05, WALL_HEIGHT * 0.5, 0], [0.9, WALL_HEIGHT, 0.24]);
      this.addBox(parent, trimMat, [0, WALL_HEIGHT - 0.25, 0], [1.26, 0.5, 0.26]);

      // Hinged Door Leaf Pivot at left frame edge (-0.58, 0, 0)
      const doorLeafPivot = new THREE.Group();
      doorLeafPivot.position.set(-0.58, 0, 0);
      this.addBox(doorLeafPivot, trimMat, [0.58, 1.05, 0], [1.14, 2.08, 0.14]);
      this.addBox(doorLeafPivot, this.materials.brass, [1.0, 1.05, 0], [0.1, 0.12, 0.22]);
      parent.add(doorLeafPivot);
      return { doorLeafPivot };
    }

    if (kind === 'wooden_roof') {
      // Upright pitched gable roof: peak at ridge (y=0.86, z=0), eaves slope down at z=±1.55
      this.addBox(
        parent,
        primaryMat,
        [0, 0.44, -0.78],
        [CELL_SIZE + 0.24, 0.16, 1.85],
        [-0.48, 0, 0],
      );
      this.addBox(
        parent,
        primaryMat,
        [0, 0.44, 0.78],
        [CELL_SIZE + 0.24, 0.16, 1.85],
        [0.48, 0, 0],
      );
      // Ridge beam & gable rafters
      this.addBox(parent, trimMat, [0, 0.86, 0], [CELL_SIZE + 0.3, 0.2, 0.24]);
      this.addBox(parent, trimMat, [-1.5, 0.34, 0], [0.14, 0.46, 1.72]);
      this.addBox(parent, trimMat, [1.5, 0.34, 0], [0.14, 0.46, 1.72]);
      return {};
    }

    if (kind === 'wooden_stairs') {
      const steps = 12;
      const stepH = WALL_HEIGHT / steps;
      const stepD = CELL_SIZE / steps;
      for (let i = 0; i < steps; i++) {
        const y = stepH * (i + 0.5);
        const z = CELL_SIZE * 0.5 - stepD * (i + 0.5);
        this.addBox(
          parent,
          primaryMat,
          [0, y, z],
          [CELL_SIZE - 0.14, stepH, stepD + 0.03],
        );
      }
      // Diagonal side stringers & corner posts
      const slopeAngle = Math.atan2(WALL_HEIGHT, CELL_SIZE);
      const stringerLen = Math.hypot(CELL_SIZE, WALL_HEIGHT);
      this.addBox(
        parent,
        trimMat,
        [-1.42, WALL_HEIGHT * 0.5 - 0.08, 0],
        [0.14, 0.2, stringerLen],
        [slopeAngle, 0, 0],
      );
      this.addBox(
        parent,
        trimMat,
        [1.42, WALL_HEIGHT * 0.5 - 0.08, 0],
        [0.14, 0.2, stringerLen],
        [slopeAngle, 0, 0],
      );
      // Handrails
      this.addBox(
        parent,
        trimMat,
        [-1.42, WALL_HEIGHT * 0.5 + 0.68, 0],
        [0.09, 0.1, stringerLen],
        [slopeAngle, 0, 0],
      );
      this.addBox(
        parent,
        trimMat,
        [1.42, WALL_HEIGHT * 0.5 + 0.68, 0],
        [0.09, 0.1, stringerLen],
        [slopeAngle, 0, 0],
      );
      this.addBox(parent, trimMat, [-1.42, 0.44, 1.36], [0.1, 0.88, 0.1]);
      this.addBox(parent, trimMat, [1.42, 0.44, 1.36], [0.1, 0.88, 0.1]);
      this.addBox(parent, trimMat, [-1.42, WALL_HEIGHT + 0.34, -1.36], [0.1, 0.88, 0.1]);
      this.addBox(parent, trimMat, [1.42, WALL_HEIGHT + 0.34, -1.36], [0.1, 0.88, 0.1]);
      return {};
    }

    if (kind === 'wooden_storage') {
      // Composite 6-part Timber Storage Chest with brass straps & lock plate
      this.addBox(parent, trimMat, [0, 0.08, 0], [1.46, 0.16, 0.96]);
      this.addBox(parent, primaryMat, [0, 0.42, 0], [1.38, 0.56, 0.88]);
      this.addBox(parent, trimMat, [0, 0.82, 0], [1.44, 0.24, 0.92]);
      this.addBox(parent, this.materials.brass, [-0.46, 0.54, 0], [0.1, 0.82, 0.95]);
      this.addBox(parent, this.materials.brass, [0.46, 0.54, 0], [0.1, 0.82, 0.95]);
      this.addBox(parent, this.materials.brass, [0, 0.66, 0.46], [0.22, 0.22, 0.08]);
      return {};
    }

    if (kind === 'bed') {
      // Composite 5-part Bed: Timber base frame, headboard, mattress, wool blanket, pillow
      this.addBox(parent, trimMat, [0, 0.16, 0], [1.26, 0.24, 2.25]);
      this.addBox(parent, trimMat, [0, 0.56, -1.04], [1.28, 0.84, 0.16]);
      this.addBox(parent, this.materials.enemyWhite, [0, 0.36, 0.02], [1.12, 0.24, 2.02]);
      const blanketMat = accentMat ?? this.materials.charCloak;
      this.addBox(parent, blanketMat, [0, 0.42, 0.34], [1.14, 0.18, 1.38]);
      this.addBox(parent, this.materials.enemyWhite, [0, 0.52, -0.72], [0.76, 0.14, 0.4]);
      return {};
    }

    if (kind === 'lamp_post') {
      // Composite 5-part Lamp Post: Stone base, timber mast, arm, brass cap, glowing lantern core
      this.addBox(parent, this.materials.stoneTrim, [0, 0.18, 0], [0.64, 0.36, 0.64]);
      this.addBox(parent, primaryMat, [0, 1.68, 0], [0.22, 2.65, 0.22]);
      this.addBox(parent, trimMat, [0.26, 2.9, 0], [0.68, 0.14, 0.16]);
      this.addBox(parent, this.materials.brass, [0.54, 2.74, 0], [0.34, 0.1, 0.34]);
      const lanternMat = accentMat ?? this.materials.shardCore;
      this.addBox(parent, lanternMat, [0.54, 2.52, 0], [0.26, 0.34, 0.26], [0, 0, 0], false);
      return {};
    }

    if (kind === 'healing_totem' || kind === 'ice_totem') {
      this.addBox(parent, trimMat, [0, 0.22, 0], [1.14, 0.44, 1.14]);
      this.addBox(parent, primaryMat, [0, 1.0, 0], [0.54, 1.16, 0.54]);
      this.addBox(parent, trimMat, [0, 1.64, 0], [0.88, 0.18, 0.88]);

      const crystalMat = accentMat ?? primaryMat;
      // Glowing pedestal ring
      this.addBox(parent, crystalMat, [0, 0.46, 0], [0.88, 0.08, 0.88], [0, 0, 0], false);
      if (kind === 'ice_totem') {
        // Upper frost collar
        this.addBox(parent, crystalMat, [0, 1.75, 0], [0.66, 0.07, 0.66], [0, 0, 0], false);
      }
      const totemCrystal = new THREE.Mesh(this.crystalGeo, crystalMat);
      totemCrystal.position.set(0, 2.28, 0);
      totemCrystal.scale.setScalar(kind === 'ice_totem' ? 1.12 : 1.08);
      totemCrystal.castShadow = true;
      parent.add(totemCrystal);

      const totemRing = new THREE.Mesh(this.ringGeo, crystalMat);
      totemRing.position.set(0, 2.28, 0);
      totemRing.rotation.x = Math.PI * 0.35;
      parent.add(totemRing);
      return { totemCrystal, totemRing };
    }

    // defense_totem
    this.addBox(parent, trimMat, [0, 0.22, 0], [1.1, 0.44, 1.1]);
    this.addBox(parent, primaryMat, [0, 1.02, 0], [0.58, 1.2, 0.58]);
    this.addBox(parent, trimMat, [0, 1.66, 0], [0.84, 0.18, 0.84]);

    const crystalMat = accentMat ?? primaryMat;
    const totemCrystal = new THREE.Mesh(this.crystalGeo, crystalMat);
    totemCrystal.position.set(0, 2.28, 0);
    totemCrystal.castShadow = true;
    parent.add(totemCrystal);

    const totemRing = new THREE.Mesh(this.ringGeo, this.materials.brass);
    totemRing.position.set(0, 2.28, 0);
    totemRing.rotation.x = Math.PI * 0.35;
    parent.add(totemRing);
    return { totemCrystal, totemRing };
  }

  private createCollidersFor(
    kind: BuildPieceKind,
    pos: THREE.Vector3,
    rotY: number,
  ): {
    collider: BoxCollider;
    frameColliders: BoxCollider[];
    doorLeafCollider?: BoxCollider;
  } {
    if (kind === 'wooden_base') {
      const groundY = groundHeightAt(pos.x, pos.z);
      const isUpperFloor = pos.y > groundY + 1.5;
      const c: BoxCollider = {
        type: 'box',
        minX: pos.x - CELL_SIZE * 0.5,
        maxX: pos.x + CELL_SIZE * 0.5,
        minY: isUpperFloor ? pos.y - 0.18 : pos.y - 2.8,
        maxY: pos.y + 0.12,
        minZ: pos.z - CELL_SIZE * 0.5,
        maxZ: pos.z + CELL_SIZE * 0.5,
      };
      return { collider: c, frameColliders: [c] };
    }

    if (kind === 'wooden_floor') {
      const c: BoxCollider = {
        type: 'box',
        minX: pos.x - CELL_SIZE * 0.5,
        maxX: pos.x + CELL_SIZE * 0.5,
        minY: pos.y - 0.13,
        maxY: pos.y + 0.12,
        minZ: pos.z - CELL_SIZE * 0.5,
        maxZ: pos.z + CELL_SIZE * 0.5,
      };
      return { collider: c, frameColliders: [c] };
    }

    if (kind === 'wooden_roof') {
      const c: BoxCollider = {
        type: 'box',
        minX: pos.x - CELL_SIZE * 0.52,
        maxX: pos.x + CELL_SIZE * 0.52,
        minY: pos.y,
        maxY: pos.y + 0.9,
        minZ: pos.z - CELL_SIZE * 0.52,
        maxZ: pos.z + CELL_SIZE * 0.52,
      };
      return { collider: c, frameColliders: [c] };
    }

    if (kind === 'wooden_stairs') {
      const fullBounds = rotateBoxBounds(
        pos.x,
        pos.z,
        pos.y,
        rotY,
        0,
        0,
        CELL_SIZE,
        CELL_SIZE,
        0,
        WALL_HEIGHT,
      );
      const steps = 12;
      const stepH = WALL_HEIGHT / steps;
      const stepD = CELL_SIZE / steps;
      const stepColliders: BoxCollider[] = [];
      for (let i = 0; i < steps; i++) {
        const localZ = CELL_SIZE * 0.5 - stepD * (i + 0.5);
        const minYOff = Math.max(0, stepH * i - 0.14);
        const maxYOff = stepH * (i + 1);
        stepColliders.push(
          rotateBoxBounds(
            pos.x,
            pos.z,
            pos.y,
            rotY,
            0,
            localZ,
            CELL_SIZE - 0.12,
            stepD + 0.04,
            minYOff,
            maxYOff,
          ),
        );
      }
      return { collider: fullBounds, frameColliders: stepColliders };
    }

    if (kind === 'wooden_storage') {
      const c = rotateBoxBounds(pos.x, pos.z, pos.y, rotY, 0, 0, 1.46, 0.96, 0, 0.96);
      return { collider: c, frameColliders: [c] };
    }

    if (kind === 'bed') {
      const c = rotateBoxBounds(pos.x, pos.z, pos.y, rotY, 0, 0, 1.28, 2.25, 0, 0.95);
      return { collider: c, frameColliders: [c] };
    }

    if (kind === 'lamp_post') {
      const c: BoxCollider = {
        type: 'box',
        minX: pos.x - 0.34,
        maxX: pos.x + 0.34,
        minY: pos.y,
        maxY: pos.y + 2.9,
        minZ: pos.z - 0.34,
        maxZ: pos.z + 0.34,
      };
      return { collider: c, frameColliders: [c] };
    }

    if (kind === 'defense_totem' || kind === 'healing_totem' || kind === 'ice_totem') {
      const c: BoxCollider = {
        type: 'box',
        minX: pos.x - 0.55,
        maxX: pos.x + 0.55,
        minY: pos.y,
        maxY: pos.y + 2.4,
        minZ: pos.z - 0.55,
        maxZ: pos.z + 0.55,
      };
      return { collider: c, frameColliders: [c] };
    }

    if (kind === 'wooden_door') {
      const fullBounds = rotateBoxBounds(
        pos.x,
        pos.z,
        pos.y,
        rotY,
        0,
        0,
        CELL_SIZE,
        0.34,
        0,
        WALL_HEIGHT,
      );
      const leftPillar = rotateBoxBounds(
        pos.x,
        pos.z,
        pos.y,
        rotY,
        -1.05,
        0,
        0.9,
        0.3,
        0,
        WALL_HEIGHT,
      );
      const rightPillar = rotateBoxBounds(
        pos.x,
        pos.z,
        pos.y,
        rotY,
        1.05,
        0,
        0.9,
        0.3,
        0,
        WALL_HEIGHT,
      );
      const header = rotateBoxBounds(
        pos.x,
        pos.z,
        pos.y,
        rotY,
        0,
        0,
        1.26,
        0.3,
        WALL_HEIGHT - 0.5,
        WALL_HEIGHT,
      );
      const doorLeafCollider = rotateBoxBounds(
        pos.x,
        pos.z,
        pos.y,
        rotY,
        0,
        0,
        1.16,
        0.22,
        0,
        WALL_HEIGHT - 0.5,
      );
      return {
        collider: fullBounds,
        frameColliders: [leftPillar, rightPillar, header],
        doorLeafCollider,
      };
    }

    // Wall / Window aligned along local X rotated by rotY
    const c = rotateBoxBounds(pos.x, pos.z, pos.y, rotY, 0, 0, CELL_SIZE, 0.34, 0, WALL_HEIGHT);
    return { collider: c, frameColliders: [c] };
  }

  private raycastTargetPoint(
    camera: THREE.Camera,
    selectedKind: BuildPieceKind,
  ): THREE.Vector3 | null {
    camera.getWorldPosition(_rayOrigin);
    camera.getWorldDirection(_rayDir);

    let bestDist = 15.0;
    let bestPoint: THREE.Vector3 | null = null;

    // March ray against terrain & existing structure tops/faces
    const step = 0.25;
    for (let d = 2.0; d <= 15.0; d += step) {
      const px = _rayOrigin.x + _rayDir.x * d;
      const py = _rayOrigin.y + _rayDir.y * d;
      const pz = _rayOrigin.z + _rayDir.z * d;

      // Check existing structure bounds for intuitive stacking/snapping
      for (const s of this.structures) {
        const c = s.collider;
        if (
          px >= c.minX - 0.25 &&
          px <= c.maxX + 0.25 &&
          pz >= c.minZ - 0.25 &&
          pz <= c.maxZ + 0.25 &&
          py >= c.minY &&
          py <= c.maxY + 0.25
        ) {
          // If placing roof/wall/stairs/floor, target top/edge (also allow base to target stairs)
          if (
            selectedKind !== 'wooden_base' ||
            s.kind === 'wooden_base' ||
            s.kind === 'wooden_stairs'
          ) {
            bestDist = d;
            bestPoint = new THREE.Vector3(px, py, pz);
            return bestPoint;
          }
        }
      }

      const gy = groundHeightAt(px, pz);
      if (py <= gy) {
        bestPoint = new THREE.Vector3(px, gy, pz);
        break;
      }
    }

    if (!bestPoint) {
      // Fallback point 7.5m in front of camera clamped to ground
      const px = _rayOrigin.x + _rayDir.x * 7.5;
      const pz = _rayOrigin.z + _rayDir.z * 7.5;
      bestPoint = new THREE.Vector3(px, groundHeightAt(px, pz), pz);
    }

    void bestDist;
    return bestPoint;
  }

  private computeSnappedTransform(
    hit: THREE.Vector3,
    kind: BuildPieceKind,
    rotationStep: number,
    baseHeightOffset = 0,
    utilitySnapEnabled = true,
  ): { pos: THREE.Vector3; rotY: number } {
    const baseRot = (rotationStep % 4) * (Math.PI / 2);
    const candidates: Array<{ pos: THREE.Vector3; rotY: number; dist: number }> = [];

    const hasSameAt = (x: number, y: number, z: number, k: BuildPieceKind) =>
      this.structures.some(
        (s) =>
          s.kind === k &&
          Math.abs(s.position.x - x) < 0.35 &&
          Math.abs(s.position.y - y) < 0.35 &&
          Math.abs(s.position.z - z) < 0.35,
      );

    const distToAimRay = (ax: number, ay: number, az: number, maxReach = 12.5): number => {
      const vx = ax - _rayOrigin.x;
      const vy = ay - _rayOrigin.y;
      const vz = az - _rayOrigin.z;
      const t = vx * _rayDir.x + vy * _rayDir.y + vz * _rayDir.z;
      if (t < 0.8 || t > maxReach) return Infinity;
      const rx = _rayOrigin.x + _rayDir.x * t;
      const ry = _rayOrigin.y + _rayDir.y * t;
      const rz = _rayOrigin.z + _rayDir.z * t;
      return Math.hypot(ax - rx, ay - ry, az - rz);
    };

    const snapScore = (ax: number, ay: number, az: number, maxDist: number): number => {
      const dHit = Math.hypot(ax - hit.x, ay - hit.y, az - hit.z);
      const dRay = distToAimRay(ax, ay, az);
      const best = dRay < 1.95 ? Math.min(dHit, dRay * 1.15) : dHit;
      return best < maxDist ? best : Infinity;
    };

    if (kind === 'wooden_base') {
      for (const s of this.structures) {
        if (s.kind === 'wooden_base') {
          const offsets: Array<[number, number]> = [
            [CELL_SIZE, 0],
            [-CELL_SIZE, 0],
            [0, CELL_SIZE],
            [0, -CELL_SIZE],
          ];
          for (const [ox, oz] of offsets) {
            const cx = s.position.x + ox;
            const cz = s.position.z + oz;
            const cy = s.position.y;
            if (hasSameAt(cx, cy, cz, 'wooden_base')) continue;
            const dHoriz = Math.hypot(cx - hit.x, cz - hit.z);
            const d = Math.min(dHoriz, snapScore(cx, cy, cz, 2.5));
            if (d < 2.4) {
              candidates.push({
                pos: new THREE.Vector3(cx, cy, cz),
                rotY: s.rotationY,
                dist: d,
              });
            }
          }
        } else if (s.kind === 'wooden_stairs') {
          const ascX = -Math.sin(s.rotationY);
          const ascZ = -Math.cos(s.rotationY);
          // Snap flush upper floor base at the top edge of stairs
          const cxTop = s.position.x + ascX * CELL_SIZE;
          const czTop = s.position.z + ascZ * CELL_SIZE;
          const cyTop = s.position.y + WALL_HEIGHT - 0.12;
          if (!hasSameAt(cxTop, cyTop, czTop, 'wooden_base')) {
            const dTop = snapScore(cxTop, cyTop, czTop, 2.75);
            if (dTop < Infinity) {
              candidates.push({
                pos: new THREE.Vector3(cxTop, cyTop, czTop),
                rotY: s.rotationY,
                dist: dTop,
              });
            }
          }
          // Snap flush floor base at the bottom edge of stairs
          const cxBot = s.position.x - ascX * CELL_SIZE;
          const czBot = s.position.z - ascZ * CELL_SIZE;
          const cyBot = s.position.y - 0.12;
          if (!hasSameAt(cxBot, cyBot, czBot, 'wooden_base')) {
            const dBot = snapScore(cxBot, cyBot, czBot, 2.65);
            if (dBot < Infinity) {
              candidates.push({
                pos: new THREE.Vector3(cxBot, cyBot, czBot),
                rotY: s.rotationY,
                dist: dBot,
              });
            }
          }
        }
      }
      if (candidates.length > 0) {
        candidates.sort((a, b) => a.dist - b.dist);
        return { pos: candidates[0].pos, rotY: candidates[0].rotY };
      }
      const gy = groundHeightAt(hit.x, hit.z);
      return {
        pos: new THREE.Vector3(hit.x, gy + 0.14 + baseHeightOffset, hit.z),
        rotY: baseRot,
      };
    }

    if (kind === 'wooden_floor') {
      for (const s of this.structures) {
        if (s.kind === 'wooden_floor' || s.kind === 'wooden_base') {
          const offsets: Array<[number, number]> = [
            [CELL_SIZE, 0],
            [-CELL_SIZE, 0],
            [0, CELL_SIZE],
            [0, -CELL_SIZE],
          ];
          for (const [ox, oz] of offsets) {
            const cx = s.position.x + ox;
            const cz = s.position.z + oz;
            const cy = s.position.y;
            if (hasSameAt(cx, cy, cz, 'wooden_floor')) continue;
            const d = snapScore(cx, cy, cz, 2.6);
            if (d < Infinity) {
              candidates.push({
                pos: new THREE.Vector3(cx, cy, cz),
                rotY: s.rotationY,
                dist: d,
              });
            }
          }
        } else if (
          s.kind === 'wooden_wall' ||
          s.kind === 'wooden_window' ||
          s.kind === 'wooden_door'
        ) {
          const nx = Math.sin(s.rotationY) * (CELL_SIZE * 0.5);
          const nz = Math.cos(s.rotationY) * (CELL_SIZE * 0.5);
          const cy = s.position.y + WALL_HEIGHT - 0.12;
          for (const sign of [-1, 1]) {
            const cx = s.position.x + nx * sign;
            const cz = s.position.z + nz * sign;
            if (hasSameAt(cx, cy, cz, 'wooden_floor')) continue;
            const d = snapScore(cx, cy, cz, 2.6);
            if (d < Infinity) {
              candidates.push({
                pos: new THREE.Vector3(cx, cy, cz),
                rotY: s.rotationY,
                dist: d,
              });
            }
          }
        } else if (s.kind === 'wooden_stairs') {
          const ascX = -Math.sin(s.rotationY);
          const ascZ = -Math.cos(s.rotationY);
          // Snap flush floor at the top edge of stairs
          const cxTop = s.position.x + ascX * CELL_SIZE;
          const czTop = s.position.z + ascZ * CELL_SIZE;
          const cyTop = s.position.y + WALL_HEIGHT - 0.12;
          if (!hasSameAt(cxTop, cyTop, czTop, 'wooden_floor')) {
            const dTop = snapScore(cxTop, cyTop, czTop, 2.75);
            if (dTop < Infinity) {
              candidates.push({
                pos: new THREE.Vector3(cxTop, cyTop, czTop),
                rotY: s.rotationY,
                dist: dTop,
              });
            }
          }
          // Snap flush floor at the bottom edge of stairs
          const cxBot = s.position.x - ascX * CELL_SIZE;
          const czBot = s.position.z - ascZ * CELL_SIZE;
          const cyBot = s.position.y - 0.12;
          if (!hasSameAt(cxBot, cyBot, czBot, 'wooden_floor')) {
            const dBot = snapScore(cxBot, cyBot, czBot, 2.65);
            if (dBot < Infinity) {
              candidates.push({
                pos: new THREE.Vector3(cxBot, cyBot, czBot),
                rotY: s.rotationY,
                dist: dBot,
              });
            }
          }
        }
      }
      if (candidates.length > 0) {
        candidates.sort((a, b) => a.dist - b.dist);
        return { pos: candidates[0].pos, rotY: candidates[0].rotY };
      }
      const gy = groundHeightAt(hit.x, hit.z);
      return {
        pos: new THREE.Vector3(hit.x, gy + 0.12, hit.z),
        rotY: baseRot,
      };
    }

    if (
      kind === 'wooden_wall' ||
      kind === 'wooden_window' ||
      kind === 'wooden_door'
    ) {
      // 1. Snap to any wooden_base or wooden_floor edge
      for (const s of this.structures) {
        if (s.kind !== 'wooden_base' && s.kind !== 'wooden_floor') continue;
        const edges: Array<{ ox: number; oz: number; rot: number }> = [
          { ox: 0, oz: -CELL_SIZE * 0.5, rot: 0 },
          { ox: 0, oz: CELL_SIZE * 0.5, rot: 0 },
          { ox: -CELL_SIZE * 0.5, oz: 0, rot: Math.PI / 2 },
          { ox: CELL_SIZE * 0.5, oz: 0, rot: Math.PI / 2 },
        ];
        for (const e of edges) {
          const cx = s.position.x + e.ox;
          const cz = s.position.z + e.oz;
          const cy = s.position.y + 0.12;
          const d = Math.hypot(cx - hit.x, cy + 1.0 - hit.y, cz - hit.z);
          if (d < 2.2) {
            candidates.push({
              pos: new THREE.Vector3(cx, cy, cz),
              rotY: e.rot,
              dist: d,
            });
          }
        }
      }

      // 2. Snap to existing walls (side-by-side, corner, or stacked on top)
      for (const s of this.structures) {
        if (
          s.kind !== 'wooden_wall' &&
          s.kind !== 'wooden_window' &&
          s.kind !== 'wooden_door'
        ) {
          continue;
        }
        const tx = Math.cos(s.rotationY);
        const tz = -Math.sin(s.rotationY);
        const nx = Math.sin(s.rotationY);
        const nz = Math.cos(s.rotationY);

        const wallAnchors: Array<{ pos: THREE.Vector3; rot: number }> = [
          // Straight extension left/right
          {
            pos: new THREE.Vector3(
              s.position.x + tx * CELL_SIZE,
              s.position.y,
              s.position.z + tz * CELL_SIZE,
            ),
            rot: s.rotationY,
          },
          {
            pos: new THREE.Vector3(
              s.position.x - tx * CELL_SIZE,
              s.position.y,
              s.position.z - tz * CELL_SIZE,
            ),
            rot: s.rotationY,
          },
          // Corner turns at ends
          {
            pos: new THREE.Vector3(
              s.position.x + tx * (CELL_SIZE * 0.5) + nx * (CELL_SIZE * 0.5),
              s.position.y,
              s.position.z + tz * (CELL_SIZE * 0.5) + nz * (CELL_SIZE * 0.5),
            ),
            rot: s.rotationY + Math.PI / 2,
          },
          {
            pos: new THREE.Vector3(
              s.position.x + tx * (CELL_SIZE * 0.5) - nx * (CELL_SIZE * 0.5),
              s.position.y,
              s.position.z + tz * (CELL_SIZE * 0.5) - nz * (CELL_SIZE * 0.5),
            ),
            rot: s.rotationY + Math.PI / 2,
          },
          {
            pos: new THREE.Vector3(
              s.position.x - tx * (CELL_SIZE * 0.5) + nx * (CELL_SIZE * 0.5),
              s.position.y,
              s.position.z - tz * (CELL_SIZE * 0.5) + nz * (CELL_SIZE * 0.5),
            ),
            rot: s.rotationY + Math.PI / 2,
          },
          {
            pos: new THREE.Vector3(
              s.position.x - tx * (CELL_SIZE * 0.5) - nx * (CELL_SIZE * 0.5),
              s.position.y,
              s.position.z - tz * (CELL_SIZE * 0.5) - nz * (CELL_SIZE * 0.5),
            ),
            rot: s.rotationY + Math.PI / 2,
          },
          // Stack directly above
          {
            pos: new THREE.Vector3(
              s.position.x,
              s.position.y + WALL_HEIGHT,
              s.position.z,
            ),
            rot: s.rotationY,
          },
        ];

        for (const a of wallAnchors) {
          const d = Math.hypot(
            a.pos.x - hit.x,
            a.pos.y + 1.0 - hit.y,
            a.pos.z - hit.z,
          );
          if (d < 2.2) {
            candidates.push({ pos: a.pos, rotY: a.rot, dist: d });
          }
        }
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => a.dist - b.dist);
        return { pos: candidates[0].pos, rotY: candidates[0].rotY };
      }

      const gy = groundHeightAt(hit.x, hit.z);
      return { pos: new THREE.Vector3(hit.x, gy, hit.z), rotY: baseRot };
    }

    if (kind === 'wooden_roof') {
      // Snap above wooden_base or wooden_floor
      for (const s of this.structures) {
        if (s.kind === 'wooden_base' || s.kind === 'wooden_floor') {
          const cy = s.position.y + 0.12 + WALL_HEIGHT;
          if (!hasSameAt(s.position.x, cy, s.position.z, 'wooden_roof')) {
            const d = Math.hypot(s.position.x - hit.x, s.position.z - hit.z);
            if (d < 2.8) {
              candidates.push({
                pos: new THREE.Vector3(s.position.x, cy, s.position.z),
                rotY: baseRot,
                dist: d,
              });
            }
          }
        } else if (
          s.kind === 'wooden_wall' ||
          s.kind === 'wooden_window' ||
          s.kind === 'wooden_door'
        ) {
          const nx = Math.sin(s.rotationY) * (CELL_SIZE * 0.5);
          const nz = Math.cos(s.rotationY) * (CELL_SIZE * 0.5);
          const cy = s.position.y + WALL_HEIGHT;
          for (const sign of [-1, 1]) {
            const cx = s.position.x + nx * sign;
            const cz = s.position.z + nz * sign;
            if (hasSameAt(cx, cy, cz, 'wooden_roof')) continue;
            const d = Math.hypot(cx - hit.x, cz - hit.z);
            if (d < 2.6) {
              candidates.push({
                pos: new THREE.Vector3(cx, cy, cz),
                rotY: s.rotationY,
                dist: d,
              });
            }
          }
        } else if (s.kind === 'wooden_roof') {
          for (const [ox, oz] of [
            [CELL_SIZE, 0],
            [-CELL_SIZE, 0],
            [0, CELL_SIZE],
            [0, -CELL_SIZE],
          ]) {
            const cx = s.position.x + ox;
            const cz = s.position.z + oz;
            if (hasSameAt(cx, s.position.y, cz, 'wooden_roof')) continue;
            const d = Math.hypot(cx - hit.x, cz - hit.z);
            if (d < 2.5) {
              candidates.push({
                pos: new THREE.Vector3(cx, s.position.y, cz),
                rotY: s.rotationY,
                dist: d,
              });
            }
          }
        }
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => a.dist - b.dist);
        return { pos: candidates[0].pos, rotY: candidates[0].rotY };
      }

      const gy = groundHeightAt(hit.x, hit.z);
      return { pos: new THREE.Vector3(hit.x, gy, hit.z), rotY: baseRot };
    }

    if (kind === 'wooden_stairs') {
      const edgeOffsets: Array<[number, number]> = [
        [CELL_SIZE, 0],
        [-CELL_SIZE, 0],
        [0, CELL_SIZE],
        [0, -CELL_SIZE],
      ];
      for (const s of this.structures) {
        if (s.kind === 'wooden_base' || s.kind === 'wooden_floor') {
          // 1. Center-snap directly atop a floor/base when aiming inside its central area
          const horizCenterDist = Math.hypot(s.position.x - hit.x, s.position.z - hit.z);
          const dCenter = Math.hypot(
            s.position.x - hit.x,
            s.position.y + 0.5 - hit.y,
            s.position.z - hit.z,
          );
          if (
            horizCenterDist < 1.38 &&
            dCenter < 2.1 &&
            !hasSameAt(s.position.x, s.position.y + 0.12, s.position.z, 'wooden_stairs')
          ) {
            candidates.push({
              pos: new THREE.Vector3(s.position.x, s.position.y + 0.12, s.position.z),
              rotY: baseRot,
              dist: dCenter,
            });
          }

          // 2. Edge-snap outside all 4 sides of the floor/base
          for (const [ox, oz] of edgeOffsets) {
            const cx = s.position.x + ox;
            const cz = s.position.z + oz;
            const ux = ox / CELL_SIZE;
            const uz = oz / CELL_SIZE;

            // 2a. Stair bottom flush with floor edge (ascends UP & AWAY from floor)
            const cyOut = s.position.y + 0.12;
            const rotOut = Math.atan2(-ux, -uz);
            if (!hasSameAt(cx, cyOut, cz, 'wooden_stairs')) {
              const dOut = snapScore(cx, cyOut + 0.5, cz, 2.6);
              if (dOut < Infinity) {
                const rotBias = Math.cos(baseRot - rotOut) > 0.7 ? -0.35 : 0;
                candidates.push({
                  pos: new THREE.Vector3(cx, cyOut, cz),
                  rotY: rotOut,
                  dist: dOut + rotBias,
                });
              }
            }

            // 2b. Stair top flush with elevated floor edge (ascends UP ONTO floor from outside)
            const cyIn = s.position.y + 0.12 - WALL_HEIGHT;
            const outerGroundY = groundHeightAt(cx, cz);
            if (cyIn >= outerGroundY - 0.65 && !hasSameAt(cx, cyIn, cz, 'wooden_stairs')) {
              const rotIn = Math.atan2(ux, uz);
              const dIn = snapScore(cx, cyIn + WALL_HEIGHT * 0.65, cz, 2.6);
              if (dIn < Infinity) {
                const rotBias = Math.cos(baseRot - rotIn) > 0.7 ? -0.35 : 0;
                candidates.push({
                  pos: new THREE.Vector3(cx, cyIn, cz),
                  rotY: rotIn,
                  dist: dIn + rotBias,
                });
              }
            }
          }
        } else if (s.kind === 'wooden_stairs') {
          const ascX = -Math.sin(s.rotationY);
          const ascZ = -Math.cos(s.rotationY);
          // Stack upward from top of stairs
          const cxUp = s.position.x + ascX * CELL_SIZE;
          const cyUp = s.position.y + WALL_HEIGHT;
          const czUp = s.position.z + ascZ * CELL_SIZE;
          if (!hasSameAt(cxUp, cyUp, czUp, 'wooden_stairs')) {
            const dUp = snapScore(cxUp, cyUp + 0.8, czUp, 2.5);
            if (dUp < Infinity) {
              candidates.push({
                pos: new THREE.Vector3(cxUp, cyUp, czUp),
                rotY: s.rotationY,
                dist: dUp,
              });
            }
          }
          // Extend downward from bottom of elevated stairs
          const cxDown = s.position.x - ascX * CELL_SIZE;
          const cyDown = s.position.y - WALL_HEIGHT;
          const czDown = s.position.z - ascZ * CELL_SIZE;
          if (
            cyDown >= groundHeightAt(cxDown, czDown) - 0.65 &&
            !hasSameAt(cxDown, cyDown, czDown, 'wooden_stairs')
          ) {
            const dDown = snapScore(cxDown, cyDown + 0.8, czDown, 2.5);
            if (dDown < Infinity) {
              candidates.push({
                pos: new THREE.Vector3(cxDown, cyDown, czDown),
                rotY: s.rotationY,
                dist: dDown,
              });
            }
          }
        }
      }
      if (candidates.length > 0) {
        candidates.sort((a, b) => a.dist - b.dist);
        return { pos: candidates[0].pos, rotY: candidates[0].rotY };
      }
      const gy = groundHeightAt(hit.x, hit.z);
      return { pos: new THREE.Vector3(hit.x, gy, hit.z), rotY: baseRot };
    }

    // Utilities (chest, bed, lamp_post, healing_totem, ice_totem) snap by default unless Control toggles snap off
    const isUtility =
      kind === 'wooden_storage' ||
      kind === 'bed' ||
      kind === 'lamp_post' ||
      kind === 'healing_totem' ||
      kind === 'ice_totem';

    if (!isUtility || utilitySnapEnabled) {
      for (const s of this.structures) {
        if (s.kind === 'wooden_base' || s.kind === 'wooden_floor') {
          const d = Math.hypot(s.position.x - hit.x, s.position.z - hit.z);
          if (d < 1.85) {
            return {
              pos: new THREE.Vector3(s.position.x, s.position.y + 0.12, s.position.z),
              rotY: baseRot,
            };
          }
        }
      }
    } else {
      // Snap disabled for utilities: still sit cleanly on top of any base or floor under cursor without center-snapping
      for (const s of this.structures) {
        if (s.kind !== 'wooden_base' && s.kind !== 'wooden_floor') continue;
        const c = s.collider;
        if (hit.x >= c.minX && hit.x <= c.maxX && hit.z >= c.minZ && hit.z <= c.maxZ) {
          return {
            pos: new THREE.Vector3(hit.x, s.position.y + 0.12, hit.z),
            rotY: baseRot,
          };
        }
      }
    }

    const gy = groundHeightAt(hit.x, hit.z);
    return { pos: new THREE.Vector3(hit.x, gy, hit.z), rotY: baseRot };
  }

  public setNoBuildZones(zones: NoBuildZone[]): void {
    this.noBuildZones = zones;
  }

  private getBuildFootprintRadius(kind: BuildPieceKind): number {
    switch (kind) {
      case 'wooden_base':
      case 'wooden_floor':
      case 'wooden_roof':
      case 'wooden_stairs':
        return 1.48;
      case 'wooden_wall':
      case 'wooden_window':
      case 'wooden_door':
        return 1.25;
      case 'bed':
        return 0.95;
      case 'wooden_storage':
      case 'defense_totem':
      case 'healing_totem':
      case 'ice_totem':
      case 'lamp_post':
      default:
        return 0.72;
    }
  }

  private isPosInsideNoBuildZone(
    pos: THREE.Vector3,
    kind: BuildPieceKind,
  ): string | null {
    const pad = this.getBuildFootprintRadius(kind);
    const tower = getTowerAtPoint(pos.x, pos.z, pad + 0.8);
    if (tower) {
      return `No-build zone: ${tower.bossName} Tower`;
    }

    for (let i = 0; i < this.noBuildZones.length; i++) {
      const zone = this.noBuildZones[i];
      const c = zone.collider;
      if (pos.y + 2.2 < c.minY || pos.y > c.maxY + 0.35) continue;

      if (c.type === 'box') {
        if (
          pos.x >= c.minX - pad &&
          pos.x <= c.maxX + pad &&
          pos.z >= c.minZ - pad &&
          pos.z <= c.maxZ + pad
        ) {
          return `Outside only: cannot build on ${zone.label}`;
        }
      } else if (c.type === 'cylinder') {
        if (Math.hypot(pos.x - c.x, pos.z - c.z) <= c.radius + pad) {
          return `Outside only: cannot build on ${zone.label}`;
        }
      } else {
        const dx = pos.x - c.cx;
        const dz = pos.z - c.cz;
        const cosR = Math.cos(c.rotY);
        const sinR = Math.sin(c.rotY);
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;
        if (
          Math.abs(lx) <= c.halfW + pad &&
          Math.abs(lz) <= c.halfD + pad
        ) {
          return `Outside only: cannot build on ${zone.label}`;
        }
      }
    }
    return null;
  }

  public updateGhostPreview(
    camera: THREE.Camera,
    selectedKind: BuildPieceKind | null,
    rotationStep: number,
    canAfford: boolean,
    baseHeightOffset = 0,
    utilitySnapEnabled = true,
  ): { canPlace: boolean; statusText: string } {
    if (!selectedKind) {
      this.ghostGroup.visible = false;
      this.currentGhostValid = false;
      return { canPlace: false, statusText: '' };
    }

    if (this.lastGhostKind !== selectedKind) {
      this.lastGhostKind = selectedKind;
      while (this.ghostGroup.children.length > 0) {
        this.ghostGroup.remove(this.ghostGroup.children[0]);
      }
      this.buildPieceMesh(
        selectedKind,
        this.ghostGroup,
        this.ghostMat,
        this.ghostMat,
        this.ghostMat,
      );
    }

    const hit = this.raycastTargetPoint(camera, selectedKind);
    if (!hit) {
      this.ghostGroup.visible = false;
      this.currentGhostValid = false;
      return { canPlace: false, statusText: 'Aim at terrain or a structure' };
    }

    const snapped = this.computeSnappedTransform(
      hit,
      selectedKind,
      rotationStep,
      baseHeightOffset,
      utilitySnapEnabled,
    );
    this.currentGhostPos.copy(snapped.pos);
    this.currentGhostRot = snapped.rotY;

    // Avoid exact overlap with an existing piece of the same kind
    const overlapping = this.structures.some(
      (s) =>
        s.kind === selectedKind &&
        Math.abs(s.position.x - snapped.pos.x) < 0.45 &&
        Math.abs(s.position.y - snapped.pos.y) < 0.45 &&
        Math.abs(s.position.z - snapped.pos.z) < 0.45 &&
        Math.abs(Math.sin(s.rotationY - snapped.rotY)) < 0.2,
    );

    const noBuildReason = this.isPosInsideNoBuildZone(snapped.pos, selectedKind);

    this.currentGhostValid = canAfford && !overlapping && !noBuildReason;
    this.ghostMat.color.setHex(this.currentGhostValid ? 0x4ade80 : 0xef4444);
    this.ghostGroup.position.copy(snapped.pos);
    this.ghostGroup.rotation.y = snapped.rotY;
    this.ghostGroup.visible = true;

    if (noBuildReason) {
      return { canPlace: false, statusText: noBuildReason };
    }
    if (overlapping) {
      return { canPlace: false, statusText: 'Space already occupied' };
    }
    if (!canAfford) {
      return { canPlace: false, statusText: 'Not enough materials' };
    }
    if (selectedKind === 'wooden_base') {
      const sign = baseHeightOffset >= 0 ? '+' : '';
      return {
        canPlace: true,
        statusText: `Scroll ↑/↓ Height (${sign}${baseHeightOffset.toFixed(2)}m) · L-Click place · M-Click remove · R-Click menu`,
      };
    }
    if (
      selectedKind === 'wooden_storage' ||
      selectedKind === 'bed' ||
      selectedKind === 'lamp_post' ||
      selectedKind === 'healing_totem' ||
      selectedKind === 'ice_totem'
    ) {
      return {
        canPlace: true,
        statusText: `Snap: ${utilitySnapEnabled ? 'ON' : 'OFF'} (Ctrl) · L-Click place · M-Click remove · R-Click menu`,
      };
    }
    return {
      canPlace: true,
      statusText: 'L-Click place · M-Click remove building · R-Click build menu',
    };
  }

  private applyTierMaterial(struct: PlacedStructure): void {
    const def = STRUCTURE_TIER_DEFS[struct.tier];
    const tex = this.materials.textures;
    const isTotem =
      struct.kind === 'defense_totem' ||
      struct.kind === 'healing_totem' ||
      struct.kind === 'ice_totem';

    if (struct.tier === 'wood') {
      if (isTotem) {
        struct.bodyMat.color.copy(this.materials.stonePrimary.color);
        struct.bodyMat.roughness = this.materials.stonePrimary.roughness;
        struct.bodyMat.metalness = this.materials.stonePrimary.metalness;
        struct.bodyMat.map = tex.stone;
        struct.bodyMat.bumpMap = tex.stoneBump;
        struct.bodyMat.bumpScale = 0.045;
      } else {
        struct.bodyMat.color.copy(this.materials.timber.color);
        struct.bodyMat.roughness = this.materials.timber.roughness;
        struct.bodyMat.metalness = this.materials.timber.metalness;
        struct.bodyMat.map = tex.wood;
        struct.bodyMat.bumpMap = tex.woodBump;
        struct.bodyMat.bumpScale = 0.032;
      }
    } else {
      struct.bodyMat.color.setHex(def.colorHex);
      struct.bodyMat.roughness = def.roughness;
      struct.bodyMat.metalness = def.metalness;
      if (struct.tier === 'stone') {
        struct.bodyMat.map = tex.stoneTrim;
        struct.bodyMat.bumpMap = tex.stoneBump;
        struct.bodyMat.bumpScale = 0.04;
      } else if (struct.tier === 'diamond') {
        struct.bodyMat.map = tex.rock;
        struct.bodyMat.bumpMap = tex.rockBump;
        struct.bodyMat.bumpScale = 0.022;
      } else {
        struct.bodyMat.map = tex.metal;
        struct.bodyMat.bumpMap = tex.metalBump;
        struct.bodyMat.bumpScale = 0.018;
      }
    }
    struct.bodyMat.emissive.setHex(def.emissiveHex);
    struct.bodyMat.emissiveIntensity = def.emissiveIntensity;
    struct.bodyMat.needsUpdate = true;
  }

  private computeTieredMaxHp(kind: BuildPieceKind, level: number, tier: StructureTier): number {
    const baseHp =
      kind === 'defense_totem'
        ? 1800 + (level - 1) * 500
        : getBuildRecipe(kind).maxHp;
    return Math.max(1000, Math.round(baseHp * STRUCTURE_TIER_DEFS[tier].hpMult));
  }

  private spawnStructureInternal(
    kind: BuildPieceKind,
    pos: THREE.Vector3,
    rotY: number,
    overrides?: {
      hp?: number;
      maxHp?: number;
      level?: number;
      tier?: StructureTier;
      storageItems?: Array<InventorySlotItem | null>;
    },
  ): PlacedStructure {
    const recipe = getBuildRecipe(kind);

    const group = new THREE.Group();
    group.position.copy(pos);
    group.rotation.y = rotY;

    const bodyMat =
      kind === 'defense_totem' || kind === 'healing_totem' || kind === 'ice_totem'
        ? this.materials.stonePrimary.clone()
        : this.materials.timber.clone();
    const trimMat =
      kind === 'defense_totem' || kind === 'healing_totem' || kind === 'ice_totem'
        ? this.materials.stoneTrim
        : this.materials.bark;
    const accentMat =
      kind === 'defense_totem'
        ? new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 1.0,
            roughness: 0.18,
            metalness: 0.25,
            bumpMap: this.materials.textures.rockBump,
            bumpScale: 0.018,
          })
        : kind === 'healing_totem'
          ? new THREE.MeshStandardMaterial({
              color: 0x34d399,
              emissive: 0x059669,
              emissiveIntensity: 1.05,
              roughness: 0.18,
              metalness: 0.22,
              bumpMap: this.materials.textures.rockBump,
              bumpScale: 0.018,
            })
          : kind === 'ice_totem'
            ? new THREE.MeshStandardMaterial({
                color: 0xbae6fd,
                emissive: 0x0ea5e9,
                emissiveIntensity: 1.15,
                roughness: 0.12,
                metalness: 0.3,
                bumpMap: this.materials.textures.rockBump,
                bumpScale: 0.018,
              })
            : kind === 'lamp_post'
            ? new THREE.MeshStandardMaterial({
                color: 0xfef08a,
                emissive: 0xf59e0b,
                emissiveIntensity: 1.65,
                roughness: 0.2,
              })
            : kind === 'bed'
              ? new THREE.MeshStandardMaterial({
                  color: 0xb91c1c,
                  roughness: 0.85,
                  map: this.materials.textures.fabric,
                  bumpMap: this.materials.textures.fabricBump,
                  bumpScale: 0.022,
                })
              : undefined;

    const built = this.buildPieceMesh(kind, group, bodyMat, trimMat, accentMat);

    const tier: StructureTier = overrides?.tier ?? 'wood';
    const lvl = overrides?.level ?? 1;

    const hpBarGroup = new THREE.Group();
    const barY =
      kind === 'wooden_base' || kind === 'wooden_floor'
        ? 0.9
        : kind === 'wooden_roof'
          ? 1.25
          : kind === 'wooden_storage'
            ? 1.45
            : kind === 'bed'
              ? 1.2
              : kind === 'lamp_post'
                ? 3.25
                : kind === 'defense_totem' || kind === 'healing_totem' || kind === 'ice_totem'
                  ? 2.85
                  : WALL_HEIGHT + 0.35;
    hpBarGroup.position.set(0, barY, 0);
    const maxHp = overrides?.maxHp ?? this.computeTieredMaxHp(kind, lvl, tier);
    const hp = overrides?.hp ?? maxHp;
    hpBarGroup.visible = hp < maxHp;
    const hpBg = new THREE.Mesh(this.hpBgGeo, this.materials.batHpBg);
    const hpFillMesh = new THREE.Mesh(this.hpFillGeo, this.materials.batHpFill);
    hpFillMesh.position.z = 0.01;
    const ratio = Math.max(0.001, hp / maxHp);
    hpFillMesh.scale.x = ratio;
    hpFillMesh.position.x = -(1 - ratio) * 0.72;
    hpBarGroup.add(hpBg, hpFillMesh);
    group.add(hpBarGroup);

    this.scene.add(group);

    const colData = this.createCollidersFor(kind, pos, rotY);

    if (kind === 'defense_totem' && lvl > 1) {
      if (built.totemCrystal) built.totemCrystal.scale.setScalar(1 + (lvl - 1) * 0.18);
      if (built.totemRing) built.totemRing.scale.setScalar(1 + (lvl - 1) * 0.14);
      if (accentMat) accentMat.emissiveIntensity = Math.min(2.4, 1.0 + (lvl - 1) * 0.3);
    }

    const placed: PlacedStructure = {
      id: this.nextId++,
      kind,
      name: recipe.name,
      group,
      position: pos.clone(),
      rotationY: rotY,
      hp,
      maxHp,
      level: lvl,
      tier,
      hitFlashTimer: 0,
      attackCooldown: 0.3,
      doorOpenAmount: 0,
      doorLeafPivot: built.doorLeafPivot,
      totemCrystal: built.totemCrystal,
      totemRing: built.totemRing,
      hpBarGroup,
      hpFillMesh,
      collider: colData.collider,
      frameColliders: colData.frameColliders,
      doorLeafCollider: colData.doorLeafCollider,
      storageItems:
        kind === 'wooden_storage'
          ? (overrides?.storageItems ? [...overrides.storageItems] : Array.from({ length: 15 }, () => null))
          : undefined,
      bodyMat,
      accentMat,
    };

    if (tier !== 'wood') {
      this.applyTierMaterial(placed);
    }

    this.structures.push(placed);
    return placed;
  }

  public placeCurrentGhost(kind: BuildPieceKind): PlacedStructure | null {
    if (!this.currentGhostValid) return null;
    return this.spawnStructureInternal(kind, this.currentGhostPos, this.currentGhostRot);
  }

  public findTargetedStructure(
    camera: THREE.Camera,
    ndcX = 0,
    ndcY = 0,
    maxRange = 22,
  ): PlacedStructure | null {
    if (this.structures.length === 0) return null;

    _rayNdc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(_rayNdc, camera);
    this.raycaster.far = maxRange;

    const groups = this.structures.map((s) => s.group);
    const hits = this.raycaster.intersectObjects(groups, true);
    if (hits.length === 0) return null;

    for (const hit of hits) {
      if (hit.distance > maxRange) continue;
      let obj: THREE.Object3D | null = hit.object;
      let isHpBar = false;
      while (obj) {
        const matched = this.structures.find((s) => s.group === obj);
        if (matched) {
          if (isHpBar) break;
          return matched;
        }
        if (this.structures.some((s) => s.hpBarGroup === obj)) {
          isHpBar = true;
        }
        obj = obj.parent;
      }
    }
    return null;
  }

  public removeTargetedStructure(
    camera: THREE.Camera,
    ndcX = 0,
    ndcY = 0,
    maxRange = 22,
  ): PlacedStructure | null {
    const target = this.findTargetedStructure(camera, ndcX, ndcY, maxRange);
    if (!target) return null;
    this.damageStructure(target, target.maxHp + 9999);
    return target;
  }

  public exportSerializedStructures(): SerializedStructure[] {
    return this.structures.map((s) => ({
      kind: s.kind,
      x: s.position.x,
      y: s.position.y,
      z: s.position.z,
      rotationY: s.rotationY,
      hp: s.hp,
      maxHp: s.maxHp,
      level: s.level,
      tier: s.tier,
      storageItems: s.storageItems ? s.storageItems.map((it) => (it ? { ...it } : null)) : undefined,
    }));
  }

  public setWorldNumber(worldNum: number): void {
    this.worldNumber = Math.max(1, Math.floor(worldNum));
  }

  public getWorldNumber(): number {
    return this.worldNumber;
  }

  public getMonsterStructureHitDamage(): number {
    return this.worldNumber >= 2 ? 10 * Math.pow(10, this.worldNumber - 2) : 1;
  }

  public damageStructureByMonster(struct: PlacedStructure): boolean {
    return this.damageStructure(struct, this.getMonsterStructureHitDamage());
  }

  public restoreSerializedStructures(items: SerializedStructure[]): void {
    this.clearAll();
    for (const s of items) {
      const tier = s.tier ?? 'wood';
      const level = s.level ?? 1;
      const computedMaxHp = this.computeTieredMaxHp(s.kind, level, tier);
      const oldMax = Math.max(1, s.maxHp ?? computedMaxHp);
      const finalMaxHp = Math.max(computedMaxHp, oldMax);
      const scaledHp =
        oldMax < finalMaxHp
          ? Math.min(finalMaxHp, Math.max(1, Math.round((s.hp / oldMax) * finalMaxHp)))
          : Math.min(finalMaxHp, s.hp);

      let normalizedStorageItems = s.storageItems;
      if (s.storageItems) {
        let legacyBranches = 0;
        const mapped = s.storageItems.map((slot) => {
          if (slot && slot.itemId === 'branch') {
            legacyBranches += Math.max(0, slot.quantity);
            return null;
          }
          return slot;
        });
        if (legacyBranches > 0) {
          const logIdx = mapped.findIndex((slot) => slot && slot.itemId === 'wood_log');
          if (logIdx !== -1 && mapped[logIdx]) {
            mapped[logIdx] = {
              ...mapped[logIdx]!,
              quantity: mapped[logIdx]!.quantity + legacyBranches,
            };
          } else {
            const emptyIdx = mapped.findIndex((slot) => slot === null);
            const woodDef = RESOURCE_ITEMS.wood_log;
            const logSlot: InventorySlotItem = {
              uid: `wood_log_migrated_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              itemId: woodDef.itemId,
              name: woodDef.name,
              category: woodDef.category,
              rarity: woodDef.rarity,
              description: woodDef.description,
              colorHex: woodDef.colorHex,
              accentHex: woodDef.accentHex,
              quantity: legacyBranches,
            };
            if (emptyIdx !== -1) {
              mapped[emptyIdx] = logSlot;
            } else {
              mapped.push(logSlot);
            }
          }
        }
        normalizedStorageItems = mapped;
      }

      this.spawnStructureInternal(s.kind, new THREE.Vector3(s.x, s.y, s.z), s.rotationY, {
        hp: scaledHp,
        maxHp: finalMaxHp,
        level,
        tier,
        storageItems: normalizedStorageItems,
      });
    }
  }

  public damageStructure(struct: PlacedStructure, amount: number): boolean {
    struct.hp = Math.max(0, struct.hp - amount);
    struct.hitFlashTimer = 0.16;
    const ratio = Math.max(0, struct.hp / struct.maxHp);
    struct.hpBarGroup.visible = struct.hp < struct.maxHp;
    struct.hpFillMesh.scale.x = Math.max(0.001, ratio);
    struct.hpFillMesh.position.x = -(1 - ratio) * 0.72;

    if (struct.hp <= 0) {
      if (struct.kind === 'wooden_storage' && struct.storageItems) {
        const stored = struct.storageItems.filter(
          (item): item is InventorySlotItem => item !== null,
        );
        if (stored.length > 0) {
          this.destroyedStorageDrops.push({
            pos: struct.position.clone(),
            items: stored,
          });
        }
      }
      const idx = this.structures.indexOf(struct);
      if (idx !== -1) {
        this.scene.remove(struct.group);
        struct.bodyMat.dispose();
        struct.accentMat?.dispose();
        this.structures.splice(idx, 1);
      }
      return true;
    }
    return false;
  }

  private toStructureHud(s: PlacedStructure): PlacedStructureHud {
    const nextTier = getNextStructureTier(s.tier);
    const nextTierDef = nextTier ? STRUCTURE_TIER_DEFS[nextTier] : null;
    const tierLabel = STRUCTURE_TIER_DEFS[s.tier].label;
    return {
      id: s.id,
      kind: s.kind,
      name: s.tier === 'wood' ? s.name : `${tierLabel} ${s.name.replace(/^Wooden\s+/i, '')}`,
      hp: Math.ceil(s.hp),
      maxHp: s.maxHp,
      level: s.level,
      tier: s.tier,
      nextTier,
      nextTierLabel: nextTierDef ? nextTierDef.label : null,
      nextTierMaxHp: nextTier ? this.computeTieredMaxHp(s.kind, s.level, nextTier) : null,
      upgradeCosts: nextTierDef ? nextTierDef.upgradeCosts : [],
      x: s.position.x,
      z: s.position.z,
    };
  }

  private getNearbyKind(playerPos: THREE.Vector3, kind: BuildPieceKind, maxDist: number): PlacedStructureHud | null {
    let best: PlacedStructure | null = null;
    let bestDist = maxDist;
    for (const s of this.structures) {
      if (s.kind !== kind) continue;
      const d = Math.hypot(s.position.x - playerPos.x, s.position.z - playerPos.z);
      if (d <= bestDist) {
        bestDist = d;
        best = s;
      }
    }
    if (!best) return null;
    return this.toStructureHud(best);
  }

  public getNearbyTotem(playerPos: THREE.Vector3): PlacedStructureHud | null {
    return this.getNearbyKind(playerPos, 'defense_totem', 3.8);
  }

  public getNearbyBed(playerPos: THREE.Vector3): PlacedStructureHud | null {
    return this.getNearbyKind(playerPos, 'bed', 3.4);
  }

  public getNearbyLampPost(playerPos: THREE.Vector3): PlacedStructureHud | null {
    return this.getNearbyKind(playerPos, 'lamp_post', 3.4);
  }

  public getNearbyUpgradeableStructure(
    playerPos: THREE.Vector3,
    structuralOnly = false,
  ): PlacedStructureHud | null {
    let best: PlacedStructure | null = null;
    let bestScore = Infinity;

    for (const s of this.structures) {
      const nextTier = getNextStructureTier(s.tier);
      if (!nextTier) continue;
      if (
        structuralOnly &&
        (s.kind === 'defense_totem' ||
          s.kind === 'wooden_storage' ||
          s.kind === 'bed' ||
          s.kind === 'lamp_post')
      ) {
        continue;
      }
      const d = Math.hypot(s.position.x - playerPos.x, s.position.z - playerPos.z);
      const maxReach =
        s.kind === 'wooden_base' || s.kind === 'wooden_floor' ? 3.8 : 3.5;
      if (d > maxReach) continue;

      // Slight priority to vertical/wall/door/window/roof over floor beneath player's feet
      const score =
        s.kind === 'wooden_base' || s.kind === 'wooden_floor' ? d + 1.35 : d;
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }

    return best ? this.toStructureHud(best) : null;
  }

  public upgradeStructureTier(structId: number): PlacedStructureHud | null {
    const struct = this.structures.find((s) => s.id === structId);
    if (!struct) return null;
    const nextTier = getNextStructureTier(struct.tier);
    if (!nextTier) return null;

    struct.tier = nextTier;
    struct.maxHp = this.computeTieredMaxHp(struct.kind, struct.level, nextTier);
    struct.hp = struct.maxHp;
    struct.hpBarGroup.visible = false;
    this.applyTierMaterial(struct);
    return this.toStructureHud(struct);
  }

  /**
   * Night targeting priority:
   * 1. Attacking structures (defense_totem) first
   * 2. Structural fortifications & base pieces (walls, doors, windows, roof, storage, bed, lamp_post, base)
   */
  public findNightPriorityStructure(
    fromPos: THREE.Vector3,
    maxRange = 90,
  ): PlacedStructure | null {
    let bestTotem: PlacedStructure | null = null;
    let bestTotemDistSq = maxRange * maxRange;
    let bestOther: PlacedStructure | null = null;
    let bestOtherDistSq = maxRange * maxRange;

    for (const s of this.structures) {
      const dx = s.position.x - fromPos.x;
      const dz = s.position.z - fromPos.z;
      const dSq = dx * dx + dz * dz;
      if (s.kind === 'defense_totem') {
        if (dSq < bestTotemDistSq) {
          bestTotemDistSq = dSq;
          bestTotem = s;
        }
      } else {
        if (dSq < bestOtherDistSq) {
          bestOtherDistSq = dSq;
          bestOther = s;
        }
      }
    }

    return bestTotem ?? bestOther;
  }

  private toStorageHud(s: PlacedStructure): StorageChestHud {
    const items = s.storageItems ?? [];
    return {
      id: s.id,
      name: `${s.name} #${s.id}`,
      hp: Math.ceil(s.hp),
      maxHp: s.maxHp,
      items: [...items],
      capacity: items.length,
    };
  }

  public getNearbyStorage(playerPos: THREE.Vector3): StorageChestHud | null {
    let best: PlacedStructure | null = null;
    let bestDist = 3.4;
    for (const s of this.structures) {
      if (s.kind !== 'wooden_storage') continue;
      const d = Math.hypot(s.position.x - playerPos.x, s.position.z - playerPos.z);
      if (d <= bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best ? this.toStorageHud(best) : null;
  }

  public getStorageById(storageId: number): StorageChestHud | null {
    const found = this.structures.find(
      (s) => s.id === storageId && s.kind === 'wooden_storage',
    );
    return found ? this.toStorageHud(found) : null;
  }

  public depositItemToStorage(
    storageId: number,
    item: InventorySlotItem,
    amount: number,
  ): number {
    const chest = this.structures.find(
      (s) => s.id === storageId && s.kind === 'wooden_storage',
    );
    if (!chest || !chest.storageItems || amount <= 0) return 0;
    const totalToDeposit = Math.min(amount, item.quantity);

    if (item.category === 'tool') {
      let remaining = totalToDeposit;
      for (let i = 0; i < chest.storageItems.length && remaining > 0; i++) {
        const slot = chest.storageItems[i];
        if (!slot || slot.itemId !== item.itemId || slot.quantity >= MAX_TOOL_STACK) {
          continue;
        }
        const add = Math.min(remaining, MAX_TOOL_STACK - slot.quantity);
        chest.storageItems[i] = { ...slot, quantity: slot.quantity + add };
        remaining -= add;
      }
      while (remaining > 0) {
        const add = Math.min(remaining, MAX_TOOL_STACK);
        let emptyIdx = chest.storageItems.findIndex((slot) => slot === null);
        if (emptyIdx === -1) {
          emptyIdx = chest.storageItems.length;
          for (let i = 0; i < 5; i++) chest.storageItems.push(null);
        }
        chest.storageItems[emptyIdx] = {
          ...item,
          uid: `${item.itemId}_st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          quantity: add,
        };
        remaining -= add;
      }
      if (!chest.storageItems.some((slot) => slot === null)) {
        for (let i = 0; i < 5; i++) chest.storageItems.push(null);
      }
      return totalToDeposit;
    }

    const qty = totalToDeposit;
    const existingIdx = chest.storageItems.findIndex(
      (slot) => slot !== null && slot.itemId === item.itemId,
    );
    if (existingIdx !== -1 && chest.storageItems[existingIdx]) {
      chest.storageItems[existingIdx] = {
        ...chest.storageItems[existingIdx]!,
        quantity: chest.storageItems[existingIdx]!.quantity + qty,
      };
    } else {
      let emptyIdx = chest.storageItems.findIndex((slot) => slot === null);
      if (emptyIdx === -1) {
        emptyIdx = chest.storageItems.length;
        for (let i = 0; i < 5; i++) chest.storageItems.push(null);
      }
      chest.storageItems[emptyIdx] = {
        ...item,
        uid: `${item.itemId}_st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        quantity: qty,
      };
      if (!chest.storageItems.some((slot) => slot === null)) {
        for (let i = 0; i < 5; i++) chest.storageItems.push(null);
      }
    }
    return qty;
  }

  public takeItemFromStorage(
    storageId: number,
    slotIdx: number,
    amount: number,
  ): { item: InventorySlotItem; taken: number } | null {
    const chest = this.structures.find(
      (s) => s.id === storageId && s.kind === 'wooden_storage',
    );
    if (!chest || !chest.storageItems) return null;
    if (slotIdx < 0 || slotIdx >= chest.storageItems.length) return null;
    const slot = chest.storageItems[slotIdx];
    if (!slot) return null;

    const taken = Math.max(1, Math.min(amount, slot.quantity));
    const remaining = slot.quantity - taken;
    chest.storageItems[slotIdx] =
      remaining > 0 ? { ...slot, quantity: remaining } : null;
    return { item: { ...slot, quantity: taken }, taken };
  }

  public upgradeTotem(totemId: number): boolean {
    const totem = this.structures.find(
      (s) => s.id === totemId && s.kind === 'defense_totem',
    );
    if (!totem) return false;
    totem.level += 1;
    totem.maxHp = this.computeTieredMaxHp('defense_totem', totem.level, totem.tier);
    totem.hp = totem.maxHp;
    totem.hpBarGroup.visible = false;
    const crystalScale = 1 + (totem.level - 1) * 0.18;
    if (totem.totemCrystal) {
      totem.totemCrystal.scale.setScalar(crystalScale);
    }
    if (totem.totemRing) {
      totem.totemRing.scale.setScalar(1 + (totem.level - 1) * 0.14);
    }
    if (totem.accentMat) {
      totem.accentMat.emissiveIntensity = Math.min(2.4, 1.0 + (totem.level - 1) * 0.3);
    }
    return true;
  }

  public findStructureAtPoint(
    pos: THREE.Vector3,
    radius: number,
  ): PlacedStructure | null {
    const hitsBox = (c: BoxCollider) =>
      pos.x + radius >= c.minX &&
      pos.x - radius <= c.maxX &&
      pos.z + radius >= c.minZ &&
      pos.z - radius <= c.maxZ &&
      pos.y <= c.maxY + 0.5 &&
      pos.y + 1.5 >= c.minY;

    // Check walls, totems, doors, utilities first; then wooden_base/wooden_floor so monsters can attack & destroy floors too
    for (const s of this.structures) {
      if (
        s.kind === 'wooden_base' ||
        s.kind === 'wooden_floor' ||
        s.kind === 'wooden_roof'
      ) {
        continue;
      }
      for (const c of s.frameColliders) {
        if (hitsBox(c)) return s;
      }
      if (s.doorLeafCollider && s.doorOpenAmount <= 0.35 && hitsBox(s.doorLeafCollider)) {
        return s;
      }
    }
    for (const s of this.structures) {
      if (s.kind !== 'wooden_base' && s.kind !== 'wooden_floor') continue;
      for (const c of s.frameColliders) {
        if (hitsBox(c)) return s;
      }
    }
    return null;
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    cameraPos: THREE.Vector3,
    enemyManager: EnemyManager,
    bossManager: BossManager,
    onHitEnemy: (
      pos: THREE.Vector3,
      defeated: boolean,
      species: EnemyType,
      expValue: number,
    ) => void,
    onHitBoss: (pos: THREE.Vector3, defeated: boolean, bossType: BossType) => void,
  ): void {
    const enemies = enemyManager.getEnemies();
    const activeBoss = bossManager.getActiveBoss();

    for (const s of this.structures) {
      // Flash feedback on monster hit while preserving tier emissive tint
      if (s.hitFlashTimer > 0) {
        s.hitFlashTimer -= dt;
        s.bodyMat.emissive.setHex(0xef4444);
        s.bodyMat.emissiveIntensity = 0.65;
      } else {
        const tierDef = STRUCTURE_TIER_DEFS[s.tier];
        s.bodyMat.emissive.setHex(tierDef.emissiveHex);
        s.bodyMat.emissiveIntensity = tierDef.emissiveIntensity;
      }

      if (s.hpBarGroup.visible) {
        s.hpBarGroup.lookAt(cameraPos);
      }

      // Door swings open smoothly when player approaches
      if (s.kind === 'wooden_door' && s.doorLeafPivot) {
        const distPlayer = Math.hypot(
          playerPos.x - s.position.x,
          playerPos.z - s.position.z,
        );
        const targetOpen = distPlayer < 3.2 ? 1 : 0;
        s.doorOpenAmount = THREE.MathUtils.damp(
          s.doorOpenAmount,
          targetOpen,
          16,
          dt,
        );
        s.doorLeafPivot.rotation.y = s.doorOpenAmount * (Math.PI * 0.48);
      }

      // Healing Totem AOE structure repair (20m radius, 5 HP/sec)
      if (s.kind === 'healing_totem') {
        if (s.totemCrystal) {
          s.totemCrystal.rotation.y += dt * 1.9;
          s.totemCrystal.position.y = 2.28 + Math.sin(elapsed * 2.8 + s.id) * 0.08;
        }
        if (s.totemRing) {
          s.totemRing.rotation.z += dt * 1.4;
        }
        const healAmount = 5 * dt;
        const healRadiusSq = 20 * 20;
        for (const target of this.structures) {
          if (target.hp >= target.maxHp) continue;
          const dx = target.position.x - s.position.x;
          const dz = target.position.z - s.position.z;
          if (dx * dx + dz * dz <= healRadiusSq) {
            target.hp = Math.min(target.maxHp, target.hp + healAmount);
            if (target.hp >= target.maxHp - 0.001) {
              target.hp = target.maxHp;
              target.hpBarGroup.visible = false;
            } else {
              target.hpBarGroup.visible = true;
            }
            const ratio = Math.max(0.001, target.hp / target.maxHp);
            target.hpFillMesh.scale.x = ratio;
            target.hpFillMesh.position.x = -(1 - ratio) * 0.72;
          }
        }
      }

      // Ice Totem AOE frost slow (18m radius: 50% slow on enemies, 30% on bosses)
      if (s.kind === 'ice_totem') {
        if (s.totemCrystal) {
          s.totemCrystal.rotation.y -= dt * 1.7;
          s.totemCrystal.position.y = 2.28 + Math.sin(elapsed * 2.5 + s.id) * 0.08;
        }
        if (s.totemRing) {
          s.totemRing.rotation.z -= dt * 1.5;
        }
        const frostRadiusSq = 18 * 18;
        for (const e of enemies) {
          const dx = e.group.position.x - s.position.x;
          const dz = e.group.position.z - s.position.z;
          if (dx * dx + dz * dz <= frostRadiusSq) {
            enemyManager.applyChill(e, 0.5, 0.6);
          }
        }
        if (activeBoss) {
          const dx = activeBoss.group.position.x - s.position.x;
          const dz = activeBoss.group.position.z - s.position.z;
          if (dx * dx + dz * dz <= frostRadiusSq) {
            bossManager.applyChill(0.7, 0.6);
          }
        }
      }

      // Defense Totem crystal spin & auto-attack bolts
      if (s.kind === 'defense_totem') {
        if (s.totemCrystal) {
          s.totemCrystal.rotation.y += dt * (2.2 + s.level * 0.4);
          s.totemCrystal.position.y = 2.28 + Math.sin(elapsed * 3.2 + s.id) * 0.08;
        }
        if (s.totemRing) {
          s.totemRing.rotation.z += dt * (1.8 + s.level * 0.35);
        }

        s.attackCooldown -= dt;
        if (s.attackCooldown <= 0) {
          const range = 14 + (s.level - 1) * 2.5;
          const interval = Math.max(0.45, 1.35 - (s.level - 1) * 0.14);
          const damage = 16 + (s.level - 1) * 14;

          let bestId: number | null = null;
          let bestDistSq = range * range;

          for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
            const e = enemies[eIdx];
            const dx = e.group.position.x - s.position.x;
            const dz = e.group.position.z - s.position.z;
            const dSq = dx * dx + dz * dz;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestId = e.id;
              _totemBestPos.set(
                e.group.position.x,
                e.isFlying ? e.group.position.y : e.group.position.y + 0.55,
                e.group.position.z,
              );
            }
          }
          if (activeBoss) {
            const dx = activeBoss.group.position.x - s.position.x;
            const dz = activeBoss.group.position.z - s.position.z;
            const dSq = dx * dx + dz * dz;
            if (dSq < bestDistSq) {
              bestId = -1;
              _totemBestPos.set(
                activeBoss.group.position.x,
                activeBoss.group.position.y + 1.5,
                activeBoss.group.position.z,
              );
            }
          }

          if (bestId !== null) {
            s.attackCooldown = interval;
            _totemOrigin.set(s.position.x, s.position.y + 2.28, s.position.z);
            _totemDesired.subVectors(_totemBestPos, _totemOrigin).normalize().multiplyScalar(20.0);

            const pooled = this.boltPool.pop();
            if (pooled) {
              pooled.mesh.position.copy(_totemOrigin);
              pooled.mesh.rotation.set(0, 0, 0);
              pooled.mesh.visible = true;
              pooled.velocity.copy(_totemDesired);
              pooled.speed = 20.0;
              pooled.targetId = bestId;
              pooled.damage = damage;
              pooled.life = 1.8;
              this.bolts.push(pooled);
            } else {
              const mesh = new THREE.Mesh(this.boltGeo, this.boltMat);
              mesh.position.copy(_totemOrigin);
              this.scene.add(mesh);
              this.bolts.push({
                mesh,
                velocity: _totemDesired.clone(),
                speed: 20.0,
                targetId: bestId,
                damage,
                life: 1.8,
              });
            }
          } else {
            s.attackCooldown = 0.2;
          }
        }
      }
    }

    // Update Defense Totem Bolts
    if (this.bolts.length > 0) {
      _totemEnemyById.clear();
      for (let k = 0; k < enemies.length; k++) {
        _totemEnemyById.set(enemies[k].id, enemies[k]);
      }
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;

      if (b.targetId === -1 && activeBoss) {
        _totemDesired
          .set(
            activeBoss.group.position.x - b.mesh.position.x,
            activeBoss.group.position.y + 1.5 - b.mesh.position.y,
            activeBoss.group.position.z - b.mesh.position.z,
          )
          .normalize()
          .multiplyScalar(b.speed);
        b.velocity.lerp(_totemDesired, 1 - Math.exp(-8 * dt));
      } else {
        const target = _totemEnemyById.get(b.targetId);
        if (target) {
          _totemDesired
            .set(
              target.group.position.x - b.mesh.position.x,
              (target.isFlying ? target.group.position.y : target.group.position.y + 0.55) - b.mesh.position.y,
              target.group.position.z - b.mesh.position.z,
            )
            .normalize()
            .multiplyScalar(b.speed);
          b.velocity.lerp(_totemDesired, 1 - Math.exp(-8 * dt));
        }
      }

      b.mesh.position.addScaledVector(b.velocity, dt);
      b.mesh.rotation.y += dt * 10;

      let remove = b.life <= 0;
      if (!remove) {
        const liveEnemies = enemyManager.getEnemies();
        for (let eIdx = liveEnemies.length - 1; eIdx >= 0; eIdx--) {
          const e = liveEnemies[eIdx];
          if (!e) continue;
          const ey = e.isFlying ? e.group.position.y : e.group.position.y + 0.55;
          const distSq =
            (e.group.position.x - b.mesh.position.x) ** 2 +
            (ey - b.mesh.position.y) ** 2 +
            (e.group.position.z - b.mesh.position.z) ** 2;
          if (distSq <= (e.hitRadius + 0.3) ** 2) {
            _kbDir.set(b.velocity.x, 0, b.velocity.z).normalize();
            _totemHitPos.copy(e.group.position);
            const defeated = enemyManager.damageEnemy(e, b.damage, _kbDir, 4.0);
            onHitEnemy(_totemHitPos, defeated, e.species, e.expValue);
            remove = true;
            break;
          }
        }
      }

      if (!remove && activeBoss) {
        const distSq =
          (activeBoss.group.position.x - b.mesh.position.x) ** 2 +
          (activeBoss.group.position.y + 1.5 - b.mesh.position.y) ** 2 +
          (activeBoss.group.position.z - b.mesh.position.z) ** 2;
        if (distSq <= (activeBoss.hitRadius + 0.4) ** 2) {
          _kbDir.set(b.velocity.x, 0, b.velocity.z).normalize();
          const res = bossManager.damageBoss(b.damage, _kbDir, 1.2);
          if (res) onHitBoss(res.pos, res.defeated, res.bossType);
          remove = true;
        }
      }

      if (remove) {
        this.retireBolt(b);
        this.bolts.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    this.clearAll();
    for (let i = 0; i < this.boltPool.length; i++) {
      this.scene.remove(this.boltPool[i].mesh);
    }
    this.boltPool.length = 0;
    this.scene.remove(this.ghostGroup);
    this.ghostMat.dispose();
    this.boltMat.dispose();
    this.geometries.forEach((g) => g.dispose());
  }
}
