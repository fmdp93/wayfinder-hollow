import * as THREE from 'three';
import { MaterialPalette } from './materials';
import {
  BOSS_ALTARS,
  TOWER_CIRCULAR_RADIUS,
  TOWER_FLOORS,
  TOWER_FLOOR_HEIGHT,
  TOWER_REST_LANDING_RADIUS,
  TOWER_SLAB_THICKNESS,
  TOWER_SQUARE_HALF,
  TOWER_SQUARE_ROOF_HALF,
  TowerShaftHole,
  TowerWindLiftSpot,
  getTowerBaseY,
  getTowerFloorChestSpots,
  getTowerFloorShaftHoles,
  getTowerRestLanding,
  getTowerRooftopY,
  getTowerTierWallExtent,
  getTowerWindLiftSpots,
  isTowerSquare,
} from './terrain';
import {
  BossAltarInfo,
  BossType,
  BoxCollider,
  RotatedBoxCollider,
  TowerTrapKind,
  WorldCollider,
} from './types';
import { PointLightAnchor } from './spatial';

export interface TowerDoor {
  x: number;
  z: number;
  floorY: number;
  triggerRadius: number;
  leftPivot: THREE.Group;
  rightPivot: THREE.Group;
  openAmount: number;
  collider: RotatedBoxCollider;
  closedMinY: number;
  closedMaxY: number;
}

export interface TowerMovingPlatform {
  mesh: THREE.Mesh;
  collider: BoxCollider;
  baseX: number;
  baseZ: number;
  halfW: number;
  halfD: number;
  ampX: number;
  ampZ: number;
  speed: number;
  phase: number;
  prevMinX: number;
  prevMaxX: number;
  prevMinZ: number;
  prevMaxZ: number;
  deltaX: number;
  deltaZ: number;
}

export type PlatformMotionMode =
  | 'normal'
  | 'falling_platform'
  | 'shrinking'
  | 'bouncing'
  | 'rotating'
  | 'moving';

export type TrapHazardKind =
  | 'spikes'
  | 'bomb'
  | 'pusher'
  | 'falling_object'
  | 'gullets'
  | 'pendulum_blade'
  | 'frost_vent'
  | 'poison_spore'
  | 'thorny_snare'
  | 'saw_blade'
  | 'laser_sweeper';

export interface TowerDifficultyProfile {
  tier: 1 | 2 | 3;
  label: string;
  trapRatio: number;
  mixChance: number;
  speedMult: number;
  movingSlotChance: number;
  damagePct: number;
  climbPool: TowerTrapKind[];
  arenaPool: TrapHazardKind[];
}

const TOWER_DIFFICULTY_PROFILES: Record<BossType, TowerDifficultyProfile> = {
  deer: {
    tier: 1,
    label: 'Tier I · Moderate',
    trapRatio: 0.62,
    mixChance: 0.22,
    speedMult: 0.92,
    movingSlotChance: 0.16,
    damagePct: 15,
    climbPool: ['bouncing', 'falling_platform', 'spikes', 'pendulum_blade', 'frost_vent'],
    arenaPool: ['spikes', 'pendulum_blade', 'frost_vent'],
  },
  tree: {
    tier: 2,
    label: 'Tier II · Perilous',
    trapRatio: 0.8,
    mixChance: 0.45,
    speedMult: 1.18,
    movingSlotChance: 0.34,
    damagePct: 24,
    climbPool: [
      'shrinking',
      'rotating',
      'falling_object',
      'gullets',
      'poison_spore',
      'thorny_snare',
    ],
    arenaPool: ['falling_object', 'gullets', 'poison_spore', 'thorny_snare'],
  },
  golem: {
    tier: 3,
    label: 'Tier III · Lethal',
    trapRatio: 0.94,
    mixChance: 0.68,
    speedMult: 1.42,
    movingSlotChance: 0.48,
    damagePct: 34,
    climbPool: [
      'falling_platform',
      'rotating',
      'shrinking',
      'bomb',
      'pusher',
      'saw_blade',
      'laser_sweeper',
    ],
    arenaPool: ['bomb', 'pusher', 'saw_blade', 'laser_sweeper'],
  },
};

export function getTowerDifficultyInfo(bossType: BossType): {
  tier: 1 | 2 | 3;
  label: string;
} {
  const prof = TOWER_DIFFICULTY_PROFILES[bossType];
  return { tier: prof.tier, label: prof.label };
}

interface TowerTrapPlatform {
  bossType: BossType;
  towerX: number;
  towerZ: number;
  floor: number; // 1..6
  stepIndex: number;
  slotKind: 'climb' | 'floor_hazard';
  isHiddenSlot: boolean;
  isDormant: boolean;
  isMovingSlot: boolean;
  baseX: number;
  baseTopY: number;
  baseZ: number;
  slabThickness: number;
  baseW: number;
  baseD: number;
  baseHalfW: number;
  baseHalfD: number;
  baseRotY: number;

  // Moving support (dynamic moving slots)
  ampX: number;
  ampZ: number;
  moveSpeed: number;
  movePhase: number;
  prevX: number;
  prevZ: number;
  deltaX: number;
  deltaZ: number;

  // Randomized config
  motionMode: PlatformMotionMode;
  hazards: Set<TrapHazardKind>;

  // Groups & meshes
  platformGroup: THREE.Group;
  slabMesh: THREE.Mesh;
  trimMesh: THREE.Mesh;
  collider: RotatedBoxCollider;

  // Bouncing (optional: only instantiated on towers using this trap)
  bounceGroup?: THREE.Group;
  bounceCap?: THREE.Mesh;
  bounceCooldown: number;
  bounceRecoil: number;

  // Falling platform
  fallState: 'idle' | 'shaking' | 'falling' | 'respawning';
  fallTimer: number;
  fallOffset: number;
  fallVel: number;

  // Shrinking platform
  shrinkScale: number;
  shrinkTimer: number;
  shrinkVanished: boolean;
  shrinkGrace: number;

  // Rotating platform
  rotSpeed: number;
  prevRotY: number;
  deltaRotY: number;

  // Spikes
  spikeGroup?: THREE.Group;
  spikeMeshes?: THREE.Mesh[];
  spikeRing?: THREE.Mesh;
  spikeCycle: number;
  spikeHitCooldown: number;

  // Bomb
  bombGroup?: THREE.Group;
  bombBody?: THREE.Mesh;
  bombFuse?: THREE.Mesh;
  bombBlast?: THREE.Mesh;
  bombRing?: THREE.Mesh;
  bombState: 'ready' | 'armed' | 'exploding' | 'cooldown';
  bombTimer: number;

  // Pusher
  pusherGroup?: THREE.Group;
  pusherMesh?: THREE.Mesh;
  pusherCollider?: RotatedBoxCollider;
  pusherPhase: number;
  pusherPrevOffset: number;
  pusherHitCooldown: number;

  // Falling object
  fallingObjGroup?: THREE.Group;
  fallingBoulder?: THREE.Mesh;
  fallingTargetRing?: THREE.Mesh;
  fallingObjCycle: number;
  fallingObjImpacted: boolean;

  // Gullets
  gulletGroup?: THREE.Group;
  gulletNozzle?: THREE.Mesh;
  gulletBolt?: THREE.Mesh;
  gulletCycle: number;
  gulletBoltActive: boolean;
  gulletDirX: number;
  gulletDirZ: number;
  gulletStartX: number;
  gulletStartZ: number;
  gulletBoltDist: number;

  // 7. Pendulum Blade (Deer Tower)
  pendulumGroup?: THREE.Group;
  pendulumArm?: THREE.Group;
  pendulumPhase: number;
  pendulumHitCooldown: number;

  // 8. Frost Vent (Deer Tower)
  frostVentGroup?: THREE.Group;
  frostCore?: THREE.Mesh;
  frostPlume?: THREE.Mesh;
  frostRing?: THREE.Mesh;
  frostCycle: number;
  frostHitCooldown: number;

  // 9. Poison Spore Pod (Tree Tower)
  sporeGroup?: THREE.Group;
  sporePod?: THREE.Mesh;
  sporeCloud?: THREE.Mesh;
  sporeRing?: THREE.Mesh;
  sporeState: 'idle' | 'swelling' | 'cloud' | 'cooldown';
  sporeTimer: number;
  sporeHitCooldown: number;

  // 10. Thorny Snare (Tree Tower)
  snareGroup?: THREE.Group;
  snareClaws?: THREE.Mesh[];
  snareRing?: THREE.Mesh;
  snareCycle: number;
  snareHitCooldown: number;

  // 11. Saw Blade Track (Golem Tower)
  sawGroup?: THREE.Group;
  sawDisc?: THREE.Mesh;
  sawPhase: number;
  sawHitCooldown: number;

  // 12. Laser Sweeper Prism (Golem Tower)
  laserGroup?: THREE.Group;
  laserBeam?: THREE.Mesh;
  laserAngle: number;
  laserHitCooldown: number;
}

export interface TowerTrapTickResult {
  carryDx: number;
  carryDz: number;
  bounceVy: number;
  pushX: number;
  pushZ: number;
  slowFactor: number;
  hitDamage: number;
  knockX: number;
  knockY: number;
  knockZ: number;
}

export interface TowerBuildResult {
  cameraBlockers: THREE.Object3D[];
  dynamicColliders: WorldCollider[];
  doors: TowerDoor[];
  movingPlatforms: TowerMovingPlatform[];
  altarSigils: THREE.Mesh[];
  randomizeFloorTraps: (bossType: BossType, floor: number) => void;
  syncTowerShortcuts: (shortcuts: Record<BossType, number>) => void;
  updateTowerTraps: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isGrounded: boolean,
    isDead: boolean,
  ) => TowerTrapTickResult;
}

interface WindLiftRuntime {
  spot: TowerWindLiftSpot;
  ringMesh: THREE.Mesh;
  innerRingMesh: THREE.Mesh;
  crystalMesh: THREE.Mesh;
  beamMesh: THREE.Mesh;
  accentMat: THREE.Material;
  unlocked: boolean;
}

const MOTION_TRAPS = new Set<TowerTrapKind>([
  'falling_platform',
  'shrinking',
  'bouncing',
  'rotating',
]);

interface ClimbNodeDef {
  x: number;
  topY: number;
  z: number;
  w: number;
  d: number;
  rotY: number;
  ampX: number;
  ampZ: number;
  isMovingCandidate: boolean;
}

interface FloorClimbLayoutDescriptor {
  bossType: BossType;
  towerX: number;
  towerZ: number;
  floor: number; // 1..6
  walkY: number;
  stepRise: number;
  isSquare: boolean;
  ascendHole: TowerShaftHole;
  dropHole: TowerShaftHole | null;
  gateDirX: number;
  gateDirZ: number;
  restLx: number;
  restLz: number;
  slots: TowerTrapPlatform[];
}

function createTowerRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildBossTowers(
  scene: THREE.Scene,
  materials: MaterialPalette,
  colliders: WorldCollider[],
  track: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  lightAnchors: PointLightAnchor[],
  isSoftwareGl: boolean,
): TowerBuildResult {
  const cameraBlockers: THREE.Object3D[] = [];
  const dynamicColliders: WorldCollider[] = [];
  const doors: TowerDoor[] = [];
  const movingPlatforms: TowerMovingPlatform[] = [];
  const trapPlatforms: TowerTrapPlatform[] = [];
  const floorClimbLayouts: FloorClimbLayoutDescriptor[] = [];
  const altarSigils: THREE.Mesh[] = [];
  const windLiftRuntimes: WindLiftRuntime[] = [];

  // Per-floor culling & O(active floor) trap iteration indexes
  const floorInteriorGroups = new Map<string, THREE.Group>();
  const slotsByFloor = new Map<string, TowerTrapPlatform[]>();
  const floorKey = (bossType: BossType, floor: number) => `${bossType}:${floor}`;
  let lastActiveTrapKey = '';

  // Precompute which trap kinds each boss tower actually spawns so we never build unused sub-rigs
  const towerAllowedTraps: Record<BossType, Set<TowerTrapKind>> = {
    deer: new Set([...TOWER_DIFFICULTY_PROFILES.deer.climbPool, ...TOWER_DIFFICULTY_PROFILES.deer.arenaPool]),
    tree: new Set([...TOWER_DIFFICULTY_PROFILES.tree.climbPool, ...TOWER_DIFFICULTY_PROFILES.tree.arenaPool]),
    golem: new Set([...TOWER_DIFFICULTY_PROFILES.golem.climbPool, ...TOWER_DIFFICULTY_PROFILES.golem.arenaPool]),
  };

  // Lightweight static mesh batcher -> collapses repeated architectural trim into single InstancedMesh draw calls
  class InstanceBatcher {
    private batches = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; matrices: THREE.Matrix4[] }>();
    private dummy = new THREE.Object3D();

    addBox(
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      w: number,
      h: number,
      d: number,
      cx: number,
      cy: number,
      cz: number,
      rotY = 0,
      rotX = 0,
      rotZ = 0,
    ) {
      this.dummy.position.set(cx, cy, cz);
      this.dummy.rotation.order = 'YXZ';
      this.dummy.rotation.set(rotX, rotY, rotZ);
      this.dummy.scale.set(w, h, d);
      this.dummy.updateMatrix();
      this.addMatrix(geo, mat, this.dummy.matrix);
    }

    addMatrix(geo: THREE.BufferGeometry, mat: THREE.Material, matrix: THREE.Matrix4) {
      const key = `${geo.uuid}|${mat.uuid}`;
      let b = this.batches.get(key);
      if (!b) {
        b = { geo, mat, matrices: [] };
        this.batches.set(key, b);
      }
      b.matrices.push(matrix.clone());
    }

    flush(parent: THREE.Object3D) {
      for (const b of this.batches.values()) {
        if (b.matrices.length === 0) continue;
        const inst = new THREE.InstancedMesh(b.geo, b.mat, b.matrices.length);
        for (let i = 0; i < b.matrices.length; i++) {
          inst.setMatrixAt(i, b.matrices[i]);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.castShadow = false;
        inst.receiveShadow = true;
        inst.computeBoundingSphere();
        parent.add(inst);
      }
      this.batches.clear();
    }
  }

  const sigilGeo = track(new THREE.OctahedronGeometry(0.95, 0));
  const runeRingGeo = track(new THREE.TorusGeometry(4.1, 0.12, 8, 28));
  runeRingGeo.rotateX(Math.PI / 2);

  // Rest Landing & Wind-Lift Shortcut Shared Geometries
  const restDaisGeo = track(new THREE.CylinderGeometry(5.1, 5.5, 0.14, 16));
  const restTrimRingGeo = track(new THREE.TorusGeometry(5.25, 0.09, 6, 24));
  restTrimRingGeo.rotateX(Math.PI / 2);
  const restPostGeo = track(new THREE.CylinderGeometry(0.2, 0.28, 1.5, 6));
  const restLanternGeo = track(new THREE.OctahedronGeometry(0.32, 0));
  const windLiftBaseGeo = track(new THREE.CylinderGeometry(1.42, 1.65, 0.22, 12));
  const windLiftRimGeo = track(new THREE.TorusGeometry(1.3, 0.08, 6, 18));
  windLiftRimGeo.rotateX(Math.PI / 2);
  const windLiftInnerRingGeo = track(new THREE.TorusGeometry(0.84, 0.055, 6, 16));
  windLiftInnerRingGeo.rotateX(Math.PI / 2);
  const windLiftCrystalGeo = track(new THREE.OctahedronGeometry(0.3, 0));
  const windLiftBeamGeo = track(new THREE.CylinderGeometry(0.72, 1.12, 4.8, 12, 1, true));
  const treeCanopyClusterGeo = track(new THREE.IcosahedronGeometry(3.2, 0));

  // Shared Unit Architectural Geometries for InstancedMesh Batching & Glass Panes
  const unitSlabGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const unitPlaneGeo = track(new THREE.PlaneGeometry(1, 1));
  const unitConeGeo = track(new THREE.ConeGeometry(1, 1, 6));
  const unitOctGeo = track(new THREE.OctahedronGeometry(1, 0));
  const unitCyl4Geo = track(new THREE.CylinderGeometry(1, 1, 1, 4));
  // Shared Trap Geometries & Materials (zero GC & shared GPU buffers)
  const spikeConeGeo = track(new THREE.ConeGeometry(0.14, 0.56, 6));
  const trapRingGeo = track(new THREE.RingGeometry(0.95, 1.32, 16));
  trapRingGeo.rotateX(-Math.PI / 2);
  const bombBodyGeo = track(new THREE.SphereGeometry(0.36, 12, 10));
  const bombCollarGeo = track(new THREE.CylinderGeometry(0.15, 0.18, 0.14, 8));
  const bombFuseGeo = track(new THREE.SphereGeometry(0.13, 8, 8));
  const bombBlastGeo = track(new THREE.SphereGeometry(1.0, 14, 10));
  const springCoilGeo = track(new THREE.TorusGeometry(0.76, 0.11, 8, 18));
  springCoilGeo.rotateX(Math.PI / 2);
  const springCapGeo = track(new THREE.CylinderGeometry(0.98, 0.98, 0.12, 16));
  const pusherBodyGeo = track(new THREE.BoxGeometry(1.1, 1.0, 0.92));
  const pusherStripeGeo = track(new THREE.BoxGeometry(1.16, 0.22, 0.98));
  const fallingBoulderGeo = track(new THREE.DodecahedronGeometry(0.68, 0));
  const fallingTargetGeo = track(new THREE.RingGeometry(0.3, 1.38, 22));
  fallingTargetGeo.rotateX(-Math.PI / 2);
  const gulletBaseGeo = track(new THREE.BoxGeometry(1.0, 1.28, 1.0));
  const gulletNozzleGeo = track(new THREE.CylinderGeometry(0.22, 0.34, 0.9, 8));
  gulletNozzleGeo.rotateX(Math.PI / 2);
  const gulletBoltGeo = track(new THREE.SphereGeometry(0.3, 10, 8));
  // New Trap Shared Geometries
  const pendPostGeo = track(new THREE.BoxGeometry(0.22, 3.3, 0.22));
  const pendCrossGeo = track(new THREE.BoxGeometry(2.8, 0.22, 0.22));
  const pendRodGeo = track(new THREE.CylinderGeometry(0.05, 0.05, 2.35, 8));
  const pendBladeGeo = track(new THREE.BoxGeometry(1.15, 0.42, 0.12));
  const frostCoreGeo = track(new THREE.OctahedronGeometry(0.42, 0));
  const frostPlumeGeo = track(new THREE.CylinderGeometry(0.75, 1.05, 3.4, 12, 1, true));
  const sporeStemGeo = track(new THREE.CylinderGeometry(0.18, 0.26, 0.52, 8));
  const sporeCapGeo = track(new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const sporeCloudGeo = track(new THREE.SphereGeometry(1.0, 12, 10));
  const snareClawGeo = track(new THREE.ConeGeometry(0.16, 1.05, 5));
  const sawRailGeo = track(new THREE.BoxGeometry(3.2, 0.12, 0.22));
  const sawDiscGeo = track(new THREE.CylinderGeometry(0.72, 0.72, 0.14, 14));
  const laserPedestalGeo = track(new THREE.CylinderGeometry(0.24, 0.36, 0.85, 8));
  const laserCrystalGeo = track(new THREE.OctahedronGeometry(0.32, 0));
  const laserBeamGeo = track(new THREE.BoxGeometry(4.2, 0.12, 0.12));

  const windLiftLockedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3f4756,
      roughness: 0.65,
      metalness: 0.35,
    }),
  );
  const windLiftActiveCrystalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.45,
      roughness: 0.18,
      metalness: 0.25,
    }),
  );
  const windLiftBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x99f6e4,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const treeCanopyDeepMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b4d2e,
      map: materials.textures.foliage,
      bumpMap: materials.textures.foliageBump,
      bumpScale: 0.04,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );

  const trapIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.025,
      roughness: 0.42,
      metalness: 0.78,
    }),
  );
  const trapSpikeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.015,
      roughness: 0.24,
      metalness: 0.88,
    }),
  );
  const trapWarnMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.05,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.02,
      roughness: 0.3,
      metalness: 0.2,
    }),
  );
  const trapDangerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.45,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.02,
      roughness: 0.2,
      metalness: 0.2,
    }),
  );
  const trapBlastMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      emissive: 0xef4444,
      emissiveIntensity: 1.6,
      transparent: true,
      opacity: 0.55,
      roughness: 0.2,
    }),
  );
  const trapBounceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.9,
      map: materials.textures.leather,
      bumpMap: materials.textures.leatherBump,
      bumpScale: 0.025,
      roughness: 0.25,
      metalness: 0.3,
    }),
  );
  const trapShrinkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.8,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.02,
      roughness: 0.3,
      metalness: 0.35,
    }),
  );
  const trapFallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc27027,
      map: materials.textures.wood,
      bumpMap: materials.textures.woodBump,
      bumpScale: 0.035,
      roughness: 0.78,
      metalness: 0.1,
    }),
  );
  const trapRotateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.6,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.02,
      roughness: 0.35,
      metalness: 0.45,
    }),
  );
  const trapFrostMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      roughness: 0.2,
    }),
  );
  const trapSporeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x22c55e,
      emissiveIntensity: 0.85,
      roughness: 0.45,
    }),
  );
  const trapSporeCloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x86efac,
      emissive: 0x16a34a,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.42,
      roughness: 0.6,
    }),
  );
  const trapBriarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4d2c19,
      emissive: 0x65a30d,
      emissiveIntensity: 0.35,
      roughness: 0.85,
    }),
  );
  const trapLaserMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xef4444,
      emissiveIntensity: 2.0,
      roughness: 0.1,
    }),
  );
  const lanternGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    }),
  );

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    bottomY: number,
    z: number,
    mat: THREE.Material,
    registerCollider = true,
    blocksCamera = true,
    castShadow = blocksCamera,
  ) => {
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, bottomY + h * 0.5, z);
    mesh.castShadow = !isSoftwareGl && castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);

    if (blocksCamera) {
      cameraBlockers.push(mesh);
    }

    if (registerCollider) {
      colliders.push({
        type: 'box',
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minY: bottomY,
        maxY: bottomY + h,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
      });
    }
    return mesh;
  };

  const addRotatedBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    cx: number,
    bottomY: number,
    cz: number,
    rotY: number,
    mat: THREE.Material,
    registerCollider = true,
    blocksCamera = true,
    castShadow = blocksCamera,
  ) => {
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(cx, bottomY + h * 0.5, cz);
    mesh.rotation.y = rotY;
    mesh.castShadow = !isSoftwareGl && castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);

    if (blocksCamera) {
      cameraBlockers.push(mesh);
    }

    if (registerCollider) {
      colliders.push({
        type: 'rotated_box',
        cx,
        cz,
        halfW: w * 0.5,
        halfD: d * 0.5,
        rotY,
        minY: bottomY,
        maxY: bottomY + h,
      });
    }
    return mesh;
  };

  const pushRotatedBoxCollider = (
    w: number,
    h: number,
    d: number,
    cx: number,
    bottomY: number,
    cz: number,
    rotY: number,
  ) => {
    colliders.push({
      type: 'rotated_box',
      cx,
      cz,
      halfW: w * 0.5,
      halfD: d * 0.5,
      rotY,
      minY: bottomY,
      maxY: bottomY + h,
    });
  };

  const addCylinder = (
    parent: THREE.Object3D,
    radiusTop: number,
    radiusBottom: number,
    height: number,
    segments: number,
    x: number,
    bottomY: number,
    z: number,
    mat: THREE.Material,
    registerCollider = true,
    blocksCamera = true,
    castShadow = blocksCamera,
  ) => {
    const mesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments)),
      mat,
    );
    mesh.position.set(x, bottomY + height * 0.5, z);
    mesh.castShadow = !isSoftwareGl && castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);

    if (blocksCamera) {
      cameraBlockers.push(mesh);
    }

    if (registerCollider) {
      colliders.push({
        type: 'cylinder',
        x,
        z,
        radius: Math.max(radiusTop, radiusBottom),
        minY: bottomY,
        maxY: bottomY + height,
      });
    }
    return mesh;
  };

  const addExtrudedFloor = (
    parent: THREE.Object3D,
    shape: THREE.Shape,
    height: number,
    cx: number,
    bottomY: number,
    cz: number,
    mat: THREE.Material,
    curveSegments = 20,
  ) => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: false,
      curveSegments,
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(track(geo), mat);
    mesh.position.set(cx, bottomY, cz);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    parent.add(mesh);
    cameraBlockers.push(mesh);
    return mesh;
  };

  const addAutoDoubleDoor = (
    parent: THREE.Object3D,
    cx: number,
    floorY: number,
    cz: number,
    rotY: number,
    doorWidth: number,
    doorHeight: number,
    triggerRadius: number,
    runeMat: THREE.Material,
    includeArchFrame = true,
  ) => {
    const frameGroup = new THREE.Group();
    frameGroup.position.set(cx, floorY, cz);
    frameGroup.rotation.y = rotY;
    parent.add(frameGroup);

    const halfDoor = doorWidth * 0.5;
    const leafW = halfDoor - 0.05;

    if (includeArchFrame) {
      const jambGeo = track(new THREE.BoxGeometry(0.85, doorHeight + 0.65, 1.3));
      const leftJamb = new THREE.Mesh(jambGeo, materials.stoneTrim);
      leftJamb.position.set(-halfDoor - 0.42, (doorHeight + 0.65) * 0.5, 0);
      leftJamb.castShadow = !isSoftwareGl;
      leftJamb.receiveShadow = true;
      frameGroup.add(leftJamb);
      cameraBlockers.push(leftJamb);

      const rightJamb = new THREE.Mesh(jambGeo, materials.stoneTrim);
      rightJamb.position.set(halfDoor + 0.42, (doorHeight + 0.65) * 0.5, 0);
      rightJamb.castShadow = !isSoftwareGl;
      rightJamb.receiveShadow = true;
      frameGroup.add(rightJamb);
      cameraBlockers.push(rightJamb);

      const lintel = new THREE.Mesh(
        track(new THREE.BoxGeometry(doorWidth + 2.0, 1.0, 1.45)),
        materials.stonePrimary,
      );
      lintel.position.set(0, doorHeight + 0.85, 0);
      lintel.castShadow = !isSoftwareGl;
      lintel.receiveShadow = true;
      frameGroup.add(lintel);
      cameraBlockers.push(lintel);

      const keystone = new THREE.Mesh(
        track(new THREE.OctahedronGeometry(0.5, 0)),
        runeMat,
      );
      keystone.position.set(0, doorHeight + 0.9, 0.72);
      frameGroup.add(keystone);
    }

    const leftPivot = new THREE.Group();
    leftPivot.position.set(-halfDoor, 0, 0);
    frameGroup.add(leftPivot);

    const rightPivot = new THREE.Group();
    rightPivot.position.set(halfDoor, 0, 0);
    frameGroup.add(rightPivot);

    const leafGeo = track(new THREE.BoxGeometry(leafW, doorHeight, 0.26));
    const bandGeo = track(new THREE.BoxGeometry(leafW * 0.92, 0.28, 0.32));
    const runeStripGeo = track(new THREE.BoxGeometry(0.24, doorHeight * 0.62, 0.34));

    const buildLeaf = (pivot: THREE.Group, dirSign: number) => {
      const leaf = new THREE.Mesh(leafGeo, materials.timber);
      leaf.position.set(dirSign * (leafW * 0.5), doorHeight * 0.5, 0);
      leaf.castShadow = !isSoftwareGl;
      leaf.receiveShadow = true;
      pivot.add(leaf);
      cameraBlockers.push(leaf);

      for (const hFrac of [0.22, 0.5, 0.8]) {
        const band = new THREE.Mesh(bandGeo, materials.brass);
        band.position.set(dirSign * (leafW * 0.5), doorHeight * hFrac, 0);
        pivot.add(band);
      }

      const strip = new THREE.Mesh(runeStripGeo, runeMat);
      strip.position.set(dirSign * (leafW * 0.72), doorHeight * 0.52, 0);
      pivot.add(strip);
    };

    buildLeaf(leftPivot, 1);
    buildLeaf(rightPivot, -1);

    const collider: RotatedBoxCollider = {
      type: 'rotated_box',
      cx,
      cz,
      halfW: halfDoor,
      halfD: 0.34,
      rotY,
      minY: floorY,
      maxY: floorY + doorHeight,
    };
    colliders.push(collider);
    dynamicColliders.push(collider);

    doors.push({
      x: cx,
      z: cz,
      floorY,
      triggerRadius,
      leftPivot,
      rightPivot,
      openAmount: 0,
      collider,
      closedMinY: floorY,
      closedMaxY: floorY + doorHeight,
    });
  };

  const addTrapPad = (
    parent: THREE.Object3D,
    bossType: BossType,
    towerX: number,
    towerZ: number,
    floor: number,
    stepIndex: number,
    w: number,
    d: number,
    px: number,
    topY: number,
    pz: number,
    rotY: number,
    isMovingSlot: boolean,
    ampX: number,
    ampZ: number,
    moveSpeed: number,
    movePhase: number,
    baseMat: THREE.Material,
    runeMat: THREE.Material,
    slotKind: 'climb' | 'floor_hazard' = 'climb',
  ): TowerTrapPlatform => {
    const slabH = slotKind === 'floor_hazard' ? 0.14 : 0.44;
    const platformGroup = new THREE.Group();
    platformGroup.position.set(px, topY, pz);
    platformGroup.rotation.y = rotY;
    parent.add(platformGroup);

    const slabMesh = new THREE.Mesh(unitSlabGeo, baseMat);
    slabMesh.scale.set(w, slabH, d);
    slabMesh.position.set(0, -slabH * 0.5, 0);
    slabMesh.castShadow = !isSoftwareGl && slotKind === 'climb';
    slabMesh.receiveShadow = true;
    platformGroup.add(slabMesh);

    const trimMesh = new THREE.Mesh(unitSlabGeo, runeMat);
    trimMesh.scale.set(w * 0.78, 0.08, d * 0.78);
    trimMesh.position.set(0, 0.02, 0);
    platformGroup.add(trimMesh);

    const collider: RotatedBoxCollider = {
      type: 'rotated_box',
      cx: px,
      cz: pz,
      halfW: w * 0.5,
      halfD: d * 0.5,
      rotY,
      minY: topY - slabH,
      maxY: topY,
    };
    colliders.push(collider);
    dynamicColliders.push(collider);

    const allowed = towerAllowedTraps[bossType];

    // 1. Bouncing spring sub-group (only if biome uses bouncing)
    let bounceGroup: THREE.Group | undefined;
    let bounceCap: THREE.Mesh | undefined;
    if (allowed.has('bouncing')) {
      bounceGroup = new THREE.Group();
      bounceGroup.visible = false;
      platformGroup.add(bounceGroup);
      const coil = new THREE.Mesh(springCoilGeo, materials.brass);
      coil.position.set(0, 0.08, 0);
      bounceGroup.add(coil);
      bounceCap = new THREE.Mesh(springCapGeo, trapBounceMat);
      bounceCap.position.set(0, 0.16, 0);
      bounceGroup.add(bounceCap);
    }

    // 2. Spikes sub-group
    let spikeGroup: THREE.Group | undefined;
    let spikeRing: THREE.Mesh | undefined;
    let spikeMeshes: THREE.Mesh[] | undefined;
    if (allowed.has('spikes')) {
      spikeGroup = new THREE.Group();
      spikeGroup.visible = false;
      platformGroup.add(spikeGroup);
      spikeRing = new THREE.Mesh(trapRingGeo, trapWarnMat);
      spikeRing.position.set(0, 0.055, 0);
      spikeGroup.add(spikeRing);
      spikeMeshes = [];
      const spikeOffsets: Array<[number, number]> = [
        [0, 0],
        [-0.65, -0.6],
        [0.65, -0.6],
        [-0.65, 0.6],
        [0.65, 0.6],
      ];
      for (const [sx, sz] of spikeOffsets) {
        const sMesh = new THREE.Mesh(spikeConeGeo, trapSpikeMat);
        sMesh.position.set(sx, -0.32, sz);
        spikeGroup.add(sMesh);
        spikeMeshes.push(sMesh);
      }
    }

    // 3. Bomb sub-group
    let bombGroup: THREE.Group | undefined;
    let bombRing: THREE.Mesh | undefined;
    let bombBody: THREE.Mesh | undefined;
    let bombFuse: THREE.Mesh | undefined;
    let bombBlast: THREE.Mesh | undefined;
    if (allowed.has('bomb')) {
      bombGroup = new THREE.Group();
      bombGroup.visible = false;
      platformGroup.add(bombGroup);
      bombRing = new THREE.Mesh(trapRingGeo, trapWarnMat);
      bombRing.position.set(0, 0.055, 0);
      bombGroup.add(bombRing);
      bombBody = new THREE.Mesh(bombBodyGeo, trapIronMat);
      bombBody.position.set(0, 0.36, 0);
      bombGroup.add(bombBody);
      const collar = new THREE.Mesh(bombCollarGeo, materials.brass);
      collar.position.set(0, 0.68, 0);
      bombGroup.add(collar);
      bombFuse = new THREE.Mesh(bombFuseGeo, trapDangerMat);
      bombFuse.position.set(0, 0.82, 0);
      bombGroup.add(bombFuse);
      bombBlast = new THREE.Mesh(bombBlastGeo, trapBlastMat);
      bombBlast.position.set(0, 0.55, 0);
      bombBlast.visible = false;
      bombGroup.add(bombBlast);
    }

    // 4. Pusher sweeping obstacle sub-group
    let pusherGroup: THREE.Group | undefined;
    let pusherMesh: THREE.Mesh | undefined;
    let pusherCollider: RotatedBoxCollider | undefined;
    if (allowed.has('pusher')) {
      pusherGroup = new THREE.Group();
      pusherGroup.visible = false;
      platformGroup.add(pusherGroup);
      pusherMesh = new THREE.Mesh(pusherBodyGeo, trapIronMat);
      pusherMesh.position.set(0, 0.54, 0);
      pusherMesh.castShadow = !isSoftwareGl;
      const pStripe = new THREE.Mesh(pusherStripeGeo, trapWarnMat);
      pusherMesh.add(pStripe);
      pusherGroup.add(pusherMesh);

      pusherCollider = {
        type: 'rotated_box',
        cx: px,
        cz: pz,
        halfW: 0.55,
        halfD: 0.46,
        rotY,
        minY: -9999,
        maxY: -9999,
      };
      colliders.push(pusherCollider);
      dynamicColliders.push(pusherCollider);
    }

    // 5. Falling Object (world-anchored above platform)
    let fallingObjGroup: THREE.Group | undefined;
    let fallingTargetRing: THREE.Mesh | undefined;
    let fallingBoulder: THREE.Mesh | undefined;
    if (allowed.has('falling_object')) {
      fallingObjGroup = new THREE.Group();
      fallingObjGroup.position.set(px, topY, pz);
      fallingObjGroup.visible = false;
      parent.add(fallingObjGroup);
      fallingTargetRing = new THREE.Mesh(fallingTargetGeo, trapWarnMat);
      fallingTargetRing.position.set(0, 0.055, 0);
      fallingObjGroup.add(fallingTargetRing);
      fallingBoulder = new THREE.Mesh(fallingBoulderGeo, trapIronMat);
      fallingBoulder.position.set(0, 6.2, 0);
      fallingBoulder.castShadow = !isSoftwareGl;
      const bCore = new THREE.Mesh(bombCollarGeo, trapDangerMat);
      bCore.scale.set(2.4, 2.4, 2.4);
      fallingBoulder.add(bCore);
      fallingObjGroup.add(fallingBoulder);
    }

    // 6. Gullet Turret (world-anchored 4.1m beside platform perpendicular to rotY)
    const perpX = Math.cos(rotY);
    const perpZ = -Math.sin(rotY);
    const gulletStartX = px + perpX * 4.1;
    const gulletStartZ = pz + perpZ * 4.1;
    const gulletDirX = -perpX;
    const gulletDirZ = -perpZ;

    let gulletGroup: THREE.Group | undefined;
    let gulletNozzle: THREE.Mesh | undefined;
    let gulletBolt: THREE.Mesh | undefined;
    if (allowed.has('gullets')) {
      gulletGroup = new THREE.Group();
      gulletGroup.position.set(gulletStartX, topY, gulletStartZ);
      gulletGroup.visible = false;
      parent.add(gulletGroup);

      const gBase = new THREE.Mesh(gulletBaseGeo, materials.stoneTrim);
      gBase.position.set(0, 0.52, 0);
      gBase.rotation.y = rotY;
      gulletGroup.add(gBase);

      gulletNozzle = new THREE.Mesh(gulletNozzleGeo, trapWarnMat);
      gulletNozzle.position.set(0, 0.96, 0);
      gulletNozzle.rotation.y = Math.atan2(gulletDirX, gulletDirZ);
      gulletGroup.add(gulletNozzle);

      gulletBolt = new THREE.Mesh(gulletBoltGeo, trapDangerMat);
      gulletBolt.position.set(0, 0.96, 0);
      gulletBolt.visible = false;
      gulletGroup.add(gulletBolt);
    }

    // 7. Pendulum Blade (Deer Tower)
    let pendulumGroup: THREE.Group | undefined;
    let pendulumArm: THREE.Group | undefined;
    if (allowed.has('pendulum_blade')) {
      pendulumGroup = new THREE.Group();
      pendulumGroup.visible = false;
      platformGroup.add(pendulumGroup);
      const pLeft = new THREE.Mesh(pendPostGeo, trapIronMat);
      pLeft.position.set(-1.3, 1.65, 0);
      pendulumGroup.add(pLeft);
      const pRight = new THREE.Mesh(pendPostGeo, trapIronMat);
      pRight.position.set(1.3, 1.65, 0);
      pendulumGroup.add(pRight);
      const pCross = new THREE.Mesh(pendCrossGeo, trapIronMat);
      pCross.position.set(0, 3.2, 0);
      pendulumGroup.add(pCross);
      pendulumArm = new THREE.Group();
      pendulumArm.position.set(0, 3.15, 0);
      pendulumGroup.add(pendulumArm);
      const pRod = new THREE.Mesh(pendRodGeo, trapIronMat);
      pRod.position.set(0, -1.18, 0);
      pendulumArm.add(pRod);
      const pBlade = new THREE.Mesh(pendBladeGeo, trapSpikeMat);
      pBlade.position.set(0, -2.35, 0);
      pendulumArm.add(pBlade);
      const pEdge = new THREE.Mesh(pendBladeGeo, trapWarnMat);
      pEdge.scale.set(1.06, 0.22, 1.2);
      pEdge.position.set(0, -2.52, 0);
      pendulumArm.add(pEdge);
    }

    // 8. Frost Vent (Deer Tower)
    let frostVentGroup: THREE.Group | undefined;
    let frostRing: THREE.Mesh | undefined;
    let frostCore: THREE.Mesh | undefined;
    let frostPlume: THREE.Mesh | undefined;
    if (allowed.has('frost_vent')) {
      frostVentGroup = new THREE.Group();
      frostVentGroup.visible = false;
      platformGroup.add(frostVentGroup);
      frostRing = new THREE.Mesh(trapRingGeo, trapShrinkMat);
      frostRing.position.set(0, 0.055, 0);
      frostVentGroup.add(frostRing);
      frostCore = new THREE.Mesh(frostCoreGeo, trapFrostMat);
      frostCore.position.set(0, 0.28, 0);
      frostVentGroup.add(frostCore);
      frostPlume = new THREE.Mesh(frostPlumeGeo, trapFrostMat);
      frostPlume.position.set(0, 1.7, 0);
      frostPlume.visible = false;
      frostVentGroup.add(frostPlume);
    }

    // 9. Poison Spore Pod (Tree Tower)
    let sporeGroup: THREE.Group | undefined;
    let sporeRing: THREE.Mesh | undefined;
    let sporePod: THREE.Mesh | undefined;
    let sporeCloud: THREE.Mesh | undefined;
    if (allowed.has('poison_spore')) {
      sporeGroup = new THREE.Group();
      sporeGroup.visible = false;
      platformGroup.add(sporeGroup);
      sporeRing = new THREE.Mesh(trapRingGeo, trapBounceMat);
      sporeRing.position.set(0, 0.055, 0);
      sporeGroup.add(sporeRing);
      const sStem = new THREE.Mesh(sporeStemGeo, trapBriarMat);
      sStem.position.set(0, 0.26, 0);
      sporeGroup.add(sStem);
      sporePod = new THREE.Mesh(sporeCapGeo, trapSporeMat);
      sporePod.position.set(0, 0.48, 0);
      sporeGroup.add(sporePod);
      sporeCloud = new THREE.Mesh(sporeCloudGeo, trapSporeCloudMat);
      sporeCloud.position.set(0, 0.9, 0);
      sporeCloud.visible = false;
      sporeGroup.add(sporeCloud);
    }

    // 10. Thorny Snare (Tree Tower)
    let snareGroup: THREE.Group | undefined;
    let snareRing: THREE.Mesh | undefined;
    let snareClaws: THREE.Mesh[] | undefined;
    if (allowed.has('thorny_snare')) {
      snareGroup = new THREE.Group();
      snareGroup.visible = false;
      platformGroup.add(snareGroup);
      snareRing = new THREE.Mesh(trapRingGeo, trapBriarMat);
      snareRing.position.set(0, 0.055, 0);
      snareGroup.add(snareRing);
      snareClaws = [];
      for (let c = 0; c < 6; c++) {
        const a = (c / 6) * Math.PI * 2;
        const claw = new THREE.Mesh(snareClawGeo, trapBriarMat);
        claw.position.set(Math.cos(a) * 1.15, -0.3, Math.sin(a) * 1.15);
        claw.rotation.z = Math.cos(a) * 0.42;
        claw.rotation.x = -Math.sin(a) * 0.42;
        snareGroup.add(claw);
        snareClaws.push(claw);
      }
    }

    // 11. Saw Blade Track (Golem Tower)
    let sawGroup: THREE.Group | undefined;
    let sawDisc: THREE.Mesh | undefined;
    if (allowed.has('saw_blade')) {
      sawGroup = new THREE.Group();
      sawGroup.visible = false;
      platformGroup.add(sawGroup);
      const sRail = new THREE.Mesh(sawRailGeo, trapIronMat);
      sRail.position.set(0, 0.06, 0);
      sawGroup.add(sRail);
      sawDisc = new THREE.Mesh(sawDiscGeo, trapSpikeMat);
      sawDisc.rotation.x = Math.PI / 2;
      sawDisc.position.set(0, 0.72, 0);
      const sawRim = new THREE.Mesh(sawDiscGeo, trapDangerMat);
      sawRim.scale.set(1.06, 0.45, 1.06);
      sawDisc.add(sawRim);
      sawGroup.add(sawDisc);
    }

    // 12. Laser Sweeper Prism (Golem Tower)
    let laserGroup: THREE.Group | undefined;
    let laserBeam: THREE.Mesh | undefined;
    if (allowed.has('laser_sweeper')) {
      laserGroup = new THREE.Group();
      laserGroup.visible = false;
      platformGroup.add(laserGroup);
      const lPed = new THREE.Mesh(laserPedestalGeo, trapIronMat);
      lPed.position.set(0, 0.42, 0);
      laserGroup.add(lPed);
      const lCry = new THREE.Mesh(laserCrystalGeo, trapDangerMat);
      lCry.position.set(0, 1.0, 0);
      laserGroup.add(lCry);
      laserBeam = new THREE.Mesh(laserBeamGeo, trapLaserMat);
      laserBeam.position.set(0, 0.72, 0);
      laserGroup.add(laserBeam);
    }

    const slot: TowerTrapPlatform = {
      bossType,
      towerX,
      towerZ,
      floor,
      slotKind,
      isHiddenSlot: false,
      isDormant: false,
      stepIndex,
      isMovingSlot,
      baseX: px,
      baseTopY: topY,
      baseZ: pz,
      baseW: w,
      baseD: d,
      slabThickness: slabH,
      baseHalfW: w * 0.5,
      baseHalfD: d * 0.5,
      baseRotY: rotY,
      ampX,
      ampZ,
      moveSpeed,
      movePhase,
      prevX: px,
      prevZ: pz,
      deltaX: 0,
      deltaZ: 0,
      motionMode: isMovingSlot ? 'moving' : 'normal',
      hazards: new Set(),
      platformGroup,
      slabMesh,
      trimMesh,
      collider,
      bounceGroup,
      bounceCap,
      bounceCooldown: 0,
      bounceRecoil: 0,
      fallState: 'idle',
      fallTimer: 0,
      fallOffset: 0,
      fallVel: 0,
      shrinkScale: 1,
      shrinkTimer: 0,
      shrinkVanished: false,
      shrinkGrace: 0,
      rotSpeed: (stepIndex % 2 === 0 ? 1 : -1) * 1.15,
      prevRotY: rotY,
      deltaRotY: 0,
      spikeGroup,
      spikeMeshes,
      spikeRing,
      spikeCycle: (stepIndex * 0.7) % 3.8,
      spikeHitCooldown: 0,
      bombGroup,
      bombBody,
      bombFuse,
      bombBlast,
      bombRing,
      bombState: 'ready',
      bombTimer: 0,
      pusherGroup,
      pusherMesh,
      pusherCollider,
      pusherPhase: stepIndex * 0.85,
      pusherPrevOffset: 0,
      pusherHitCooldown: 0,
      fallingObjGroup,
      fallingBoulder,
      fallingTargetRing,
      fallingObjCycle: (stepIndex * 0.9) % 3.6,
      fallingObjImpacted: false,
      gulletGroup,
      gulletNozzle,
      gulletBolt,
      gulletCycle: (stepIndex * 0.65) % 2.7,
      gulletBoltActive: false,
      gulletDirX,
      gulletDirZ,
      gulletStartX,
      gulletStartZ,
      gulletBoltDist: 0,
      pendulumGroup,
      pendulumArm,
      pendulumPhase: stepIndex * 0.9,
      pendulumHitCooldown: 0,
      frostVentGroup,
      frostCore,
      frostPlume,
      frostRing,
      frostCycle: (stepIndex * 0.8) % 3.6,
      frostHitCooldown: 0,
      sporeGroup,
      sporePod,
      sporeCloud,
      sporeRing,
      sporeState: 'idle',
      sporeTimer: 0,
      sporeHitCooldown: 0,
      snareGroup,
      snareClaws,
      snareRing,
      snareCycle: (stepIndex * 0.7) % 3.5,
      snareHitCooldown: 0,
      sawGroup,
      sawDisc,
      sawPhase: stepIndex * 0.75,
      sawHitCooldown: 0,
      laserGroup,
      laserBeam,
      laserAngle: stepIndex * 0.8,
      laserHitCooldown: 0,
    };
    trapPlatforms.push(slot);
    const fk = floorKey(bossType, floor);
    let list = slotsByFloor.get(fk);
    if (!list) {
      list = [];
      slotsByFloor.set(fk, list);
    }
    list.push(slot);
    return slot;
  };

  const addFloorRunner = (
    parent: THREE.Object3D,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    topY: number,
    width: number,
    mat: THREE.Material,
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;
    const rotY = Math.atan2(dx, dz);
    const mesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(width, 0.045, len)),
      mat,
    );
    mesh.position.set((x1 + x2) * 0.5, topY + 0.042, (z1 + z2) * 0.5);
    mesh.rotation.y = rotY;
    mesh.receiveShadow = true;
    parent.add(mesh);
  };

  // Open stepped treasure chest dais (no enclosing maze/room walls so traps & traversal stay unobstructed)
  const buildChestDais = (
    parent: THREE.Object3D,
    cx: number,
    walkY: number,
    cz: number,
    rotY: number,
    pedestalH: number,
    stoneMat: THREE.Material,
    trimMat: THREE.Material,
    runeMat: THREE.Material,
  ) => {
    const lowerDaisH = pedestalH * 0.45;
    addRotatedBox(parent, 4.8, lowerDaisH, 4.8, cx, walkY, cz, rotY, stoneMat, true, false, false);
    addRotatedBox(parent, 3.6, pedestalH - lowerDaisH, 3.6, cx, walkY + lowerDaisH, cz, rotY, trimMat, true, false, false);

    const fwdX = Math.sin(rotY);
    const fwdZ = Math.cos(rotY);
    const rightX = Math.cos(rotY);
    const rightZ = -Math.sin(rotY);
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 1.35, 0.42)), trimMat);
      pillar.position.set(
        cx + fwdX * 1.9 + rightX * side * 1.9,
        walkY + lowerDaisH + 0.675,
        cz + fwdZ * 1.9 + rightZ * side * 1.9,
      );
      pillar.rotation.y = rotY;
      parent.add(pillar);
      const gem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.2, 0)), runeMat);
      gem.position.set(pillar.position.x, walkY + lowerDaisH + 1.55, pillar.position.z);
      parent.add(gem);
    }
  };

  const MAX_CLIMB_SLOTS_PER_FLOOR = 42;

  const isInsideHoleRect = (
    lx: number,
    lz: number,
    hole: TowerShaftHole | null,
    margin: number,
  ): boolean => {
    if (!hole) return false;
    return (
      Math.abs(lx - hole.cx) < hole.hw + margin &&
      Math.abs(lz - hole.cz) < hole.hd + margin
    );
  };

  const pushSquareFloorSlabWithHole = (
    halfBound: number,
    minY: number,
    maxY: number,
    cx: number,
    cz: number,
    hole: TowerShaftHole,
  ) => {
    const hx1 = Math.max(-halfBound, hole.cx - hole.hw);
    const hx2 = Math.min(halfBound, hole.cx + hole.hw);
    const hz1 = Math.max(-halfBound, hole.cz - hole.hd);
    const hz2 = Math.min(halfBound, hole.cz + hole.hd);
    const pushBox = (x0: number, x1: number, z0: number, z1: number) => {
      if (x1 - x0 <= 0.15 || z1 - z0 <= 0.15) return;
      colliders.push({
        type: 'box',
        minX: cx + x0,
        maxX: cx + x1,
        minY,
        maxY,
        minZ: cz + z0,
        maxZ: cz + z1,
      });
    };
    pushBox(-halfBound, hx1, -halfBound, halfBound);
    pushBox(hx2, halfBound, -halfBound, halfBound);
    pushBox(hx1, hx2, -halfBound, hz1);
    pushBox(hx1, hx2, hz2, halfBound);
  };

  const pushCircularFloorSlabWithHole = (
    slabRadius: number,
    minY: number,
    maxY: number,
    cx: number,
    cz: number,
    hole: TowerShaftHole,
  ) => {
    const hx1 = hole.cx - hole.hw;
    const hx2 = hole.cx + hole.hw;
    const hz1 = Math.max(-slabRadius + 0.5, hole.cz - hole.hd);
    const hz2 = Math.min(slabRadius - 0.5, hole.cz + hole.hd);

    const zBreaks = new Set<number>([-slabRadius, slabRadius, hz1, hz2]);
    const slices = 30;
    for (let i = 1; i < slices; i++) {
      zBreaks.add(-slabRadius + (2 * slabRadius * i) / slices);
    }
    const sortedZ = Array.from(zBreaks).sort((a, b) => a - b);

    const pushBox = (x0: number, x1: number, z0: number, z1: number) => {
      if (x1 - x0 <= 0.25 || z1 - z0 <= 0.15) return;
      colliders.push({
        type: 'box',
        minX: cx + x0,
        maxX: cx + x1,
        minY,
        maxY,
        minZ: cz + z0,
        maxZ: cz + z1,
      });
    };

    for (let i = 0; i < sortedZ.length - 1; i++) {
      const z0 = sortedZ[i];
      const z1 = sortedZ[i + 1];
      if (z1 - z0 <= 0.08) continue;
      const zTest = Math.min(slabRadius - 0.25, Math.max(0, Math.max(Math.abs(z0), Math.abs(z1)) - 0.35));
      const chordX = Math.sqrt(Math.max(0, slabRadius * slabRadius - zTest * zTest));
      if (chordX <= 0.3) continue;

      const midZ = (z0 + z1) * 0.5;
      if (midZ > hz1 && midZ < hz2) {
        pushBox(-chordX, Math.min(chordX, hx1), z0, z1);
        pushBox(Math.max(-chordX, hx2), chordX, z0, z1);
      } else {
        pushBox(-chordX, chordX, z0, z1);
      }
    }
  };

  const addShaftHoleFrame = (
    parent: THREE.Object3D,
    cx: number,
    topY: number,
    cz: number,
    hole: TowerShaftHole,
    runeMat: THREE.Material,
  ) => {
    const w = hole.hw * 2;
    const d = hole.hd * 2;
    const barThick = 0.45;
    const barH = 0.16;
    const specs: Array<[number, number, number, number]> = [
      [w + barThick, barThick, hole.cx, hole.cz - hole.hd],
      [w + barThick, barThick, hole.cx, hole.cz + hole.hd],
      [barThick, d, hole.cx - hole.hw, hole.cz],
      [barThick, d, hole.cx + hole.hw, hole.cz],
    ];
    for (const [bw, bd, ox, oz] of specs) {
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(bw, barH, bd)), runeMat);
      m.position.set(cx + ox, topY + barH * 0.5, cz + oz);
      parent.add(m);
    }
  };

  const buildRoofHatchEnclosure = (
    parent: THREE.Object3D,
    altarX: number,
    roofWalkY: number,
    altarZ: number,
    hole: TowerShaftHole,
    accentMat: THREE.Material,
    primaryMat: THREE.Material = materials.stonePrimary,
    trimMat: THREE.Material = materials.stoneTrim,
  ) => {
    const hx1 = hole.cx - hole.hw;
    const hx2 = hole.cx + hole.hw;
    const hz1 = hole.cz - hole.hd;
    const hz2 = hole.cz + hole.hd;
    const encW = hole.hw * 2 + 1.2;
    const encD = hole.hd * 2 + 1.2;
    const wallH = 7.2;

    // Open face points inward toward the Boss Altar at (0, 0)
    type FaceSide = 'north' | 'south' | 'east' | 'west';
    let doorFace: FaceSide = 'south';
    if (Math.abs(hole.cz) >= Math.abs(hole.cx)) {
      doorFace = hole.cz < 0 ? 'south' : 'north';
    } else {
      doorFace = hole.cx < 0 ? 'east' : 'west';
    }

    if (doorFace !== 'west') {
      addBox(parent, 1.1, wallH, encD, altarX + hx1 - 0.5, roofWalkY, altarZ + hole.cz, trimMat, true, true, false);
    }
    if (doorFace !== 'east') {
      addBox(parent, 1.1, wallH, encD, altarX + hx2 + 0.5, roofWalkY, altarZ + hole.cz, trimMat, true, true, false);
    }
    if (doorFace !== 'north') {
      addBox(parent, encW, wallH, 1.1, altarX + hole.cx, roofWalkY, altarZ + hz1 - 0.5, trimMat, true, true, false);
    }
    if (doorFace !== 'south') {
      addBox(parent, encW, wallH, 1.1, altarX + hole.cx, roofWalkY, altarZ + hz2 + 0.5, trimMat, true, true, false);
    }

    // Ceiling cap over the hatch enclosure
    addBox(parent, encW + 1.0, 1.0, encD + 1.0, altarX + hole.cx, roofWalkY + wallH, altarZ + hole.cz, primaryMat, true, true, false);

    // Door frame walls + automatic double door on the Boss Altar facing side
    if (doorFace === 'south' || doorFace === 'north') {
      const doorZ = altarZ + (doorFace === 'south' ? hz2 + 0.25 : hz1 - 0.25);
      const rotY = doorFace === 'south' ? 0 : Math.PI;
      addAutoDoubleDoor(parent, altarX + hole.cx, roofWalkY, doorZ, rotY, 7.4, 6.2, 9.5, accentMat, true);
    } else {
      const doorX = altarX + (doorFace === 'east' ? hx2 + 0.25 : hx1 - 0.25);
      const rotY = doorFace === 'east' ? Math.PI * 0.5 : -Math.PI * 0.5;
      addAutoDoubleDoor(parent, doorX, roofWalkY, altarZ + hole.cz, rotY, 7.4, 6.2, 9.5, accentMat, true);
    }
  };

  // Generates 2 to 3 spacious, wide-separated platform routes per floor converging onto ascendHole
  const generateBranchClimbNodes = (
    desc: FloorClimbLayoutDescriptor,
    rng: () => number,
  ): ClimbNodeDef[] => {
    const {
      bossType,
      towerX,
      towerZ,
      floor,
      walkY,
      stepRise,
      isSquare,
      ascendHole,
      dropHole,
      gateDirX,
      gateDirZ,
      restLx,
      restLz,
    } = desc;

    const branchCount = isSquare ? 2 : rng() < 0.55 ? 2 : 3;
    const tierExtent = getTowerTierWallExtent(bossType, floor - 1);
    const radialPadLimit = tierExtent - 4.4;

    const isPadPointClear = (lx: number, lz: number, allowInsideAscend: boolean): boolean => {
      if (isSquare) {
        if (Math.abs(lx) > radialPadLimit || Math.abs(lz) > radialPadLimit) return false;
        // Avoid 4 structural pillars at (±10.5, ±10.5)
        if (Math.abs(Math.abs(lx) - 10.5) < 2.9 && Math.abs(Math.abs(lz) - 10.5) < 2.9) {
          return false;
        }
      } else {
        if (Math.hypot(lx, lz) > radialPadLimit) return false;
        // Avoid 8 structural pillars at r = 21m
        for (let p = 0; p < 8; p++) {
          const pa = p * (Math.PI * 0.25) + 0.15;
          if (Math.hypot(lx - Math.sin(pa) * 21.0, lz - Math.cos(pa) * 21.0) < 2.9) {
            return false;
          }
        }
      }
      if (Math.hypot(lx - restLx, lz - restLz) < TOWER_REST_LANDING_RADIUS + 2.0) {
        return false;
      }
      if (!allowInsideAscend && isInsideHoleRect(lx, lz, ascendHole, 1.8)) return false;
      if (isInsideHoleRect(lx, lz, dropHole, 2.5)) return false;
      return true;
    };

    // Measure unobstructed launch reach around ascendHole across the full floor radius
    const maxSearchDist = isSquare ? Math.min(26.0, tierExtent - 4.0) : Math.min(38.0, tierExtent - 10.0);
    const candAngles: Array<{ ang: number; reach: number }> = [];
    const baseSpin = rng() * Math.PI * 2;
    for (let i = 0; i < 16; i++) {
      const ang = baseSpin + (i * Math.PI * 2) / 16;
      const ux = Math.cos(ang);
      const uz = Math.sin(ang);
      let reach = 0;
      for (let dist = 10.0; dist <= maxSearchDist; dist += 2.0) {
        const px = ascendHole.cx + ux * dist;
        const pz = ascendHole.cz + uz * dist;
        if (!isPadPointClear(px, pz, false)) break;
        if (floor === 1 && Math.hypot(px - gateDirX * (isSquare ? 24 : 46), pz - gateDirZ * (isSquare ? 24 : 46)) < 8.0) {
          break;
        }
        reach = dist;
      }
      if (reach >= 12.0) {
        candAngles.push({ ang, reach });
      }
    }

    // Greedy max-min angular separation so routes start on opposite/wide sectors of the arena
    const minBranchSep = branchCount === 2 ? 1.8 : 1.35;
    const pickedDirs: Array<{ ang: number; reach: number }> = [];
    if (candAngles.length >= branchCount) {
      const firstIdx = Math.floor(rng() * candAngles.length);
      pickedDirs.push(candAngles[firstIdx]);
      while (pickedDirs.length < branchCount) {
        let bestCand = candAngles[0];
        let bestScore = -1;
        for (const cand of candAngles) {
          if (
            pickedDirs.some(
              (p) => Math.abs(Math.atan2(Math.sin(cand.ang - p.ang), Math.cos(cand.ang - p.ang))) < minBranchSep,
            )
          ) {
            continue;
          }
          let minSep = Math.PI;
          for (const p of pickedDirs) {
            const sep = Math.abs(Math.atan2(Math.sin(cand.ang - p.ang), Math.cos(cand.ang - p.ang)));
            if (sep < minSep) minSep = sep;
          }
          const score = minSep * 12 + cand.reach * 0.3;
          if (score > bestScore) {
            bestScore = score;
            bestCand = cand;
          }
        }
        if (bestScore < 0) break;
        pickedDirs.push(bestCand);
      }
    }
    while (pickedDirs.length < branchCount) {
      const ang = baseSpin + (pickedDirs.length * Math.PI * 2) / branchCount;
      pickedDirs.push({ ang, reach: isSquare ? 18.0 : 28.0 });
    }

    const nodes: ClimbNodeDef[] = [];
    const placedLocal: Array<{ x: number; z: number; y: number; branch: number }> = [];
    const branchMids: Array<{ x: number; z: number; lvl: number }> = [];
    const branchLasts: Array<{ x: number; z: number; lvl: number }> = [];

    const stepsPerBranch = 11;
    for (let b = 0; b < pickedDirs.length; b++) {
      const dir = pickedDirs[b];
      const baseAng = dir.ang;
      const rStart = Math.min(dir.reach - 1.5, isSquare ? 21.5 : 33.0);
      const rEnd = Math.min(ascendHole.hw, ascendHole.hd) + 2.4;
      const sweepDir = b % 2 === 0 ? 1 : -1;
      const spiralArc = isSquare ? 0.58 : 0.72;
      const lateralWiggle = isSquare ? 1.8 : 2.8;

      let prevX = ascendHole.cx + Math.cos(baseAng) * (rStart + 4.5);
      let prevZ = ascendHole.cz + Math.sin(baseAng) * (rStart + 4.5);

      // 11 spacious jumpable steps per branch (deltaY = 1.485m vs 1.98m apex; 4.6-5.5m center stride = 1.4-2.3m clear edge gap)
      for (let s = 0; s < stepsPerBranch; s++) {
        const t = s / (stepsPerBranch - 1);
        const lvl = 1.0 + s * 1.1; // 1.0 -> 12.0
        const rad = THREE.MathUtils.lerp(rStart, rEnd, t);
        const curveAng =
          baseAng +
          sweepDir * (spiralArc * Math.sin(t * Math.PI * 0.92) + 0.16 * Math.sin(t * Math.PI * 2.0));
        const ux = Math.cos(curveAng);
        const uz = Math.sin(curveAng);
        const perpX = -uz;
        const perpZ = ux;
        const wiggle = Math.sin(t * Math.PI * 1.75 + b) * lateralWiggle * (1 - t * 0.55);

        let px = ascendHole.cx + ux * rad + perpX * wiggle + (rng() - 0.5) * 0.35;
        let pz = ascendHole.cz + uz * rad + perpZ * wiggle + (rng() - 0.5) * 0.35;

        // Clamp cleanly inside tapered floor walls
        const padClamp = radialPadLimit - 0.4;
        if (isSquare) {
          px = THREE.MathUtils.clamp(px, -padClamp, padClamp);
          pz = THREE.MathUtils.clamp(pz, -padClamp, padClamp);
        } else {
          const rCur = Math.hypot(px, pz);
          if (rCur > padClamp) {
            px *= padClamp / rCur;
            pz *= padClamp / rCur;
          }
        }

        // Nudge out of structural pillars
        if (isSquare) {
          for (const sx of [-10.5, 10.5]) {
            for (const sz of [-10.5, 10.5]) {
              const d = Math.hypot(px - sx, pz - sz);
              if (d < 3.1) {
                const nx = d > 0.01 ? (px - sx) / d : 1;
                const nz = d > 0.01 ? (pz - sz) / d : 0;
                px = sx + nx * 3.2;
                pz = sz + nz * 3.2;
              }
            }
          }
        } else {
          for (let p = 0; p < 8; p++) {
            const pa = p * (Math.PI * 0.25) + 0.15;
            const sx = Math.sin(pa) * 21.0;
            const sz = Math.cos(pa) * 21.0;
            const d = Math.hypot(px - sx, pz - sz);
            if (d < 3.1) {
              const nx = d > 0.01 ? (px - sx) / d : 1;
              const nz = d > 0.01 ? (pz - sz) / d : 0;
              px = sx + nx * 3.2;
              pz = sz + nz * 3.2;
            }
          }
        }

        // Enforce generous horizontal stride [4.6m .. 5.5m] center-to-center (3.2m pads => 1.4m-2.3m open gap)
        if (s > 0) {
          const dx = px - prevX;
          const dz = pz - prevZ;
          const dist = Math.hypot(dx, dz);
          if (dist < 4.6 && dist > 0.01) {
            px = prevX + (dx / dist) * 4.8;
            pz = prevZ + (dz / dist) * 4.8;
          } else if (dist > 5.5) {
            px = prevX + (dx / dist) * 5.25;
            pz = prevZ + (dz / dist) * 5.25;
          }
        }

        // Cross-branch clearance: push away from any earlier branch pad within 4.8m XZ and 3.8m Y
        const nodeY = walkY + lvl * stepRise;
        for (const other of placedLocal) {
          if (other.branch === b) continue;
          if (Math.abs(other.y - nodeY) >= 3.8) continue;
          const d = Math.hypot(px - other.x, pz - other.z);
          if (d < 4.8 && d > 0.01) {
            const push = 4.9 - d;
            px += ((px - other.x) / d) * push;
            pz += ((pz - other.z) / d) * push;
          }
        }

        // Re-clamp inside walls after nudge
        if (isSquare) {
          px = THREE.MathUtils.clamp(px, -padClamp, padClamp);
          pz = THREE.MathUtils.clamp(pz, -padClamp, padClamp);
        } else {
          const rCur = Math.hypot(px, pz);
          if (rCur > padClamp) {
            px *= padClamp / rCur;
            pz *= padClamp / rCur;
          }
        }

        prevX = px;
        prevZ = pz;
        placedLocal.push({ x: px, z: pz, y: nodeY, branch: b });
        const movCand = s >= 2 && s <= 9 && s % 3 === 1;
        const moveAng = curveAng + Math.PI * 0.5;
        nodes.push({
          x: towerX + px,
          topY: nodeY,
          z: towerZ + pz,
          w: 3.2,
          d: 3.2,
          rotY: Math.atan2(ascendHole.cx - px, ascendHole.cz - pz),
          ampX: movCand ? Math.cos(moveAng) * 1.1 : 0,
          ampZ: movCand ? Math.sin(moveAng) * 1.1 : 0,
          isMovingCandidate: movCand,
        });

        if (s === 5) {
          branchMids.push({ x: px, z: pz, lvl });
        }
        if (s === stepsPerBranch - 1) {
          branchLasts.push({ x: px, z: pz, lvl });
        }
      }

      // 12th step bridging cleanly from branch end toward Central Golden Summit Hub
      const last = branchLasts[b];
      const toCenterX = ascendHole.cx - last.x;
      const toCenterZ = ascendHole.cz - last.z;
      const toDist = Math.hypot(toCenterX, toCenterZ) || 1;
      const rimDist = Math.min(5.0, toDist * 0.5);
      const rx = last.x + (toCenterX / toDist) * (toDist - rimDist);
      const rz = last.z + (toCenterZ / toDist) * (toDist - rimDist);
      nodes.push({
        x: towerX + rx,
        topY: walkY + 13.1 * stepRise,
        z: towerZ + rz,
        w: 3.4,
        d: 3.4,
        rotY: Math.atan2(toCenterX, toCenterZ),
        ampX: 0,
        ampZ: 0,
        isMovingCandidate: false,
      });
    }

    // Add up to 2 spacious mid-climb cross-bridges between neighboring branches when within comfortable reach
    let bridgesAdded = 0;
    for (let b = 0; b < branchMids.length - 1 && bridgesAdded < 2; b++) {
      const a = branchMids[b];
      const c = branchMids[b + 1];
      const d = Math.hypot(c.x - a.x, c.z - a.z);
      if (d <= 10.6 && d >= 6.8) {
        nodes.push({
          x: towerX + (a.x + c.x) * 0.5,
          topY: walkY + ((a.lvl + c.lvl) * 0.5 + 0.35) * stepRise,
          z: towerZ + (a.z + c.z) * 0.5,
          w: 3.2,
          d: 3.2,
          rotY: Math.atan2(c.x - a.x, c.z - a.z),
          ampX: 0,
          ampZ: 0,
          isMovingCandidate: false,
        });
        bridgesAdded++;
      }
    }

    // Converging Golden Summit Hub inside ascendHole + rim-exit pad(s) to upper floor
    nodes.push({
      x: towerX + ascendHole.cx,
      topY: walkY + 14.2 * stepRise,
      z: towerZ + ascendHole.cz,
      w: 4.5,
      d: 4.5,
      rotY: 0,
      ampX: 0,
      ampZ: 0,
      isMovingCandidate: false,
    });
    if (floor === 6) {
      let doorOffX = 0;
      let doorOffZ = 0;
      if (Math.abs(ascendHole.cz) >= Math.abs(ascendHole.cx)) {
        doorOffZ = ascendHole.cz < 0 ? ascendHole.hd * 0.58 : -ascendHole.hd * 0.58;
      } else {
        doorOffX = ascendHole.cx < 0 ? ascendHole.hw * 0.58 : -ascendHole.hw * 0.58;
      }
      nodes.push({
        x: towerX + ascendHole.cx + doorOffX,
        topY: walkY + 15.1 * stepRise,
        z: towerZ + ascendHole.cz + doorOffZ,
        w: 4.6,
        d: 4.6,
        rotY: 0,
        ampX: 0,
        ampZ: 0,
        isMovingCandidate: false,
      });
    } else {
      nodes.push({
        x: towerX + ascendHole.cx - ascendHole.hw * 0.52,
        topY: walkY + 15.1 * stepRise,
        z: towerZ + ascendHole.cz,
        w: 3.6,
        d: 3.6,
        rotY: 0,
        ampX: 0,
        ampZ: 0,
        isMovingCandidate: false,
      });
      nodes.push({
        x: towerX + ascendHole.cx + ascendHole.hw * 0.52,
        topY: walkY + 15.1 * stepRise,
        z: towerZ + ascendHole.cz,
        w: 3.6,
        d: 3.6,
        rotY: 0,
        ampX: 0,
        ampZ: 0,
        isMovingCandidate: false,
      });
    }

    return nodes.slice(0, MAX_CLIMB_SLOTS_PER_FLOOR);
  };

  const buildRestLandingDais = (
    parent: THREE.Object3D,
    x: number,
    walkY: number,
    z: number,
    trimMat: THREE.Material,
    accentMat: THREE.Material,
  ) => {
    const base = new THREE.Mesh(restDaisGeo, trimMat);
    base.position.set(x, walkY + 0.07, z);
    base.receiveShadow = true;
    parent.add(base);

    const ring = new THREE.Mesh(restTrimRingGeo, accentMat);
    ring.position.set(x, walkY + 0.14, z);
    parent.add(ring);

    for (const sign of [-1, 1]) {
      const px = x + sign * 4.55;
      const pz = z - 2.65;
      const post = new THREE.Mesh(restPostGeo, trimMat);
      post.position.set(px, walkY + 0.85, pz);
      parent.add(post);

      const lantern = new THREE.Mesh(restLanternGeo, lanternGlowMat);
      lantern.position.set(px, walkY + 1.85, pz);
      parent.add(lantern);
    }
  };

  const buildWindLiftPad = (
    parent: THREE.Object3D,
    spot: TowerWindLiftSpot,
    trimMat: THREE.Material,
    accentMat: THREE.Material,
  ) => {
    const g = new THREE.Group();
    g.position.set(spot.x, spot.y, spot.z);
    parent.add(g);

    const base = new THREE.Mesh(windLiftBaseGeo, trimMat);
    base.position.y = 0.11;
    base.receiveShadow = true;
    g.add(base);

    const ringMesh = new THREE.Mesh(windLiftRimGeo, windLiftLockedMat);
    ringMesh.position.y = 0.24;
    g.add(ringMesh);

    const innerRingMesh = new THREE.Mesh(windLiftInnerRingGeo, accentMat);
    innerRingMesh.position.y = 0.27;
    innerRingMesh.visible = false;
    g.add(innerRingMesh);

    const crystalMesh = new THREE.Mesh(windLiftCrystalGeo, windLiftLockedMat);
    crystalMesh.position.y = 1.45;
    g.add(crystalMesh);

    const beamMesh = new THREE.Mesh(windLiftBeamGeo, windLiftBeamMat);
    beamMesh.position.y = 2.6;
    beamMesh.visible = false;
    g.add(beamMesh);

    windLiftRuntimes.push({
      spot,
      ringMesh,
      innerRingMesh,
      crystalMesh,
      beamMesh,
      accentMat,
      unlocked: false,
    });
  };

  for (const altar of BOSS_ALTARS) {
    const gy = getTowerBaseY(altar);
    const square = isTowerSquare(altar.id);
    const towerGroup = new THREE.Group();
    scene.add(towerGroup);

    const accentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(altar.accentHex),
        emissive: new THREE.Color(altar.accentHex),
        emissiveIntensity: 1.05,
        roughness: 0.2,
        metalness: 0.3,
      }),
    );

    const stepRuneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(altar.accentHex),
        emissive: new THREE.Color(altar.accentHex),
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.25,
      }),
    );

    const mirrorTint = new THREE.Color(0xcce7ff).lerp(new THREE.Color(altar.accentHex), 0.22);
    const wallMirrorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: mirrorTint,
        emissive: new THREE.Color(altar.accentHex),
        emissiveIntensity: 0.14,
        roughness: 0.14,
        metalness: 0.85,
        envMapIntensity: 1.25,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    // Per-floor cullable interior groups (Floors 1..6) so exterior views skip all interior geometry
    for (let fl = 1; fl <= TOWER_FLOORS - 1; fl++) {
      const fg = new THREE.Group();
      fg.visible = false;
      towerGroup.add(fg);
      floorInteriorGroups.set(floorKey(altar.id, fl), fg);
    }

    if (square) {
      buildSquareTower(altar, gy, towerGroup, accentMat, stepRuneMat, wallMirrorMat);
    } else {
      buildCircularTower(altar, gy, towerGroup, accentMat, stepRuneMat, wallMirrorMat);
    }

    // Wind-Lift Shortcut Pedestals (Floor 1 safe foyer & Floors 3/5 rest landings)
    const liftTrimMat =
      altar.id === 'golem'
        ? materials.golemSandstone
        : altar.id === 'deer'
          ? materials.deerCedar
          : materials.treeRedwood;
    const windSpots = getTowerWindLiftSpots(altar);
    for (const sp of windSpots) {
      const parentGroup =
        sp.sourceFloor >= 1 && sp.sourceFloor <= TOWER_FLOORS - 1
          ? floorInteriorGroups.get(floorKey(altar.id, sp.sourceFloor)) ?? towerGroup
          : towerGroup;
      buildWindLiftPad(parentGroup, sp, liftTrimMat, accentMat);
    }

    // 7th Floor Rooftop Colossal Boss Altar Dais & Rest Arrival Rune Ring
    const rooftopY = getTowerRooftopY(altar);
    const roofRest = getTowerRestLanding(altar, TOWER_FLOORS);
    const roofRing = new THREE.Mesh(restTrimRingGeo, stepRuneMat);
    roofRing.position.set(roofRest.x, rooftopY + 0.06, roofRest.z);
    towerGroup.add(roofRing);

    const daisBaseMat =
      altar.id === 'golem'
        ? materials.golemBasalt
        : altar.id === 'deer'
          ? materials.deerLimestone
          : materials.stoneMossy;
    const daisTrimMat =
      altar.id === 'golem'
        ? materials.golemSandstone
        : altar.id === 'deer'
          ? materials.deerCedar
          : materials.treeRedwood;
    addCylinder(towerGroup, 4.6, 5.1, 0.34, 20, altar.x, rooftopY, altar.z, daisBaseMat, true, false);
    addCylinder(towerGroup, 3.1, 3.4, 0.34, 16, altar.x, rooftopY + 0.32, altar.z, daisTrimMat, true, false);

    const runeRing = new THREE.Mesh(runeRingGeo, accentMat);
    runeRing.position.set(altar.x, rooftopY + 0.7, altar.z);
    towerGroup.add(runeRing);

    const sigil = new THREE.Mesh(sigilGeo, accentMat);
    sigil.position.set(altar.x, rooftopY + 3.4, altar.z);
    sigil.scale.set(0.95, 1.55, 0.95);
    towerGroup.add(sigil);
    altarSigils.push(sigil);
  }

  function buildSquareTower(
    altar: BossAltarInfo,
    gy: number,
    towerGroup: THREE.Group,
    accentMat: THREE.Material,
    stepRuneMat: THREE.Material,
    wallMirrorMat: THREE.Material,
  ) {
    // Stepped Solar Ziggurat (Giant Golem Tower): F1-F2=30m -> F3-F4=27.5m -> F5-F6=25.0m -> Cantilevered F7=32.5m
    const slabT = TOWER_SLAB_THICKNESS;
    const H = TOWER_FLOOR_HEIGHT; // 21.6m cathedral floor height
    const numJumps = 16;
    const stepRise = H / numJumps; // 1.35m per jump

    const gateW = 7.6;
    const gateH = 6.8;
    const extBatcher = new InstanceBatcher();

    for (let f = 0; f < TOWER_FLOORS - 1; f++) {
      const fy = gy + f * H;
      const tierHw = getTowerTierWallExtent('golem', f);
      const pillarW = f <= 1 ? 5.0 : f <= 3 ? 4.4 : 3.9;
      const wallLen = tierHw * 2 - pillarW;
      const sideWingLen = (wallLen - gateW) * 0.5;
      const floorGroup = floorInteriorGroups.get(floorKey('golem', f + 1)) ?? towerGroup;
      const floorBatcher = new InstanceBatcher();

      // 4 Battered Basalt & Brass Corner Pylons per tier floor
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addBox(
            towerGroup,
            pillarW,
            H + 0.4,
            pillarW,
            altar.x + sx * tierHw,
            fy,
            altar.z + sz * tierHw,
            materials.golemBasalt,
            true,
            true,
          );
          extBatcher.addBox(
            unitSlabGeo,
            materials.golemSandstone,
            pillarW + 0.55,
            1.2,
            pillarW + 0.55,
            altar.x + sx * tierHw,
            fy + H - 0.6,
            altar.z + sz * tierHw,
          );
          extBatcher.addBox(
            unitSlabGeo,
            materials.brass,
            pillarW * 0.42,
            H - 2.0,
            pillarW + 0.35,
            altar.x + sx * tierHw,
            fy + 1.0 + (H - 2.0) * 0.5,
            altar.z + sz * tierHw,
          );
        }
      }

      // Dramatic stepped setback cornice ledge at Tier II (f===2) & Tier III (f===4)
      if (f === 2 || f === 4) {
        const prevHw = getTowerTierWallExtent('golem', f - 1);
        const ledgeW = prevHw * 2 + 2.2;
        const ledgeD = Math.max(3.6, prevHw - tierHw + 2.4);
        const ly = fy + 0.025;
        extBatcher.addBox(unitSlabGeo, materials.golemSandstone, ledgeW, 1.35, ledgeD, altar.x, ly, altar.z - prevHw + ledgeD * 0.5 - 0.6);
        extBatcher.addBox(unitSlabGeo, materials.golemSandstone, ledgeW, 1.35, ledgeD, altar.x, ly, altar.z + prevHw - ledgeD * 0.5 + 0.6);
        extBatcher.addBox(unitSlabGeo, materials.golemSandstone, ledgeD, 1.35, ledgeW, altar.x - prevHw + ledgeD * 0.5 - 0.6, ly, altar.z);
        extBatcher.addBox(unitSlabGeo, materials.golemSandstone, ledgeD, 1.35, ledgeW, altar.x + prevHw - ledgeD * 0.5 + 0.6, ly, altar.z);
        // Gilded solar conduit ring around the setback ledge
        const ry = fy + 0.71;
        extBatcher.addBox(unitSlabGeo, materials.brass, ledgeW + 0.4, 0.32, 0.35, altar.x, ry, altar.z - prevHw - 0.5);
        extBatcher.addBox(unitSlabGeo, materials.brass, ledgeW + 0.4, 0.32, 0.35, altar.x, ry, altar.z + prevHw + 0.5);
        extBatcher.addBox(unitSlabGeo, materials.brass, 0.35, 0.32, ledgeW + 0.4, altar.x - prevHw - 0.5, ry, altar.z);
        extBatcher.addBox(unitSlabGeo, materials.brass, 0.35, 0.32, ledgeW + 0.4, altar.x + prevHw + 0.5, ry, altar.z);
      }

      const faces = [
        { cx: 0, cz: -tierHw, rotY: Math.PI, isGate: false },
        { cx: 0, cz: tierHw, rotY: 0, isGate: false },
        { cx: tierHw, cz: 0, rotY: Math.PI * 0.5, isGate: false },
        { cx: -tierHw, cz: 0, rotY: -Math.PI * 0.5, isGate: f === 0 },
      ];

      for (const face of faces) {
        const wx = altar.x + face.cx;
        const wz = altar.z + face.cz;
        const tangentX = Math.cos(face.rotY);
        const tangentZ = -Math.sin(face.rotY);

        if (face.isGate) {
          const wingOffset = gateW * 0.5 + sideWingLen * 0.5;
          addRotatedBox(
            towerGroup,
            sideWingLen,
            H,
            1.85,
            wx - tangentX * wingOffset,
            fy,
            wz - tangentZ * wingOffset,
            face.rotY,
            materials.golemBasalt,
            true,
            true,
          );
          addRotatedBox(
            towerGroup,
            sideWingLen,
            H,
            1.85,
            wx + tangentX * wingOffset,
            fy,
            wz + tangentZ * wingOffset,
            face.rotY,
            materials.golemBasalt,
            true,
            true,
          );
          addRotatedBox(
            towerGroup,
            gateW + 1.4,
            H - gateH,
            2.1,
            wx,
            fy + gateH,
            wz,
            face.rotY,
            materials.golemSandstone,
            true,
            true,
          );
          addRotatedBox(
            towerGroup,
            gateW + 2.0,
            slabT,
            7.2,
            wx - 2.8,
            fy,
            wz,
            face.rotY,
            materials.golemSandstone,
            true,
            false,
          );
          addAutoDoubleDoor(towerGroup, wx, fy + slabT, wz, face.rotY, gateW - 0.2, gateH - 0.6, 10.5, accentMat, true);

          // Twin West Solar Pylon Obelisks + Braziers framing the Ziggurat Gate
          for (const bSign of [-1, 1]) {
            const bx = wx - 3.2;
            const bz = wz + bSign * 5.6;
            addBox(towerGroup, 1.8, 3.2, 1.8, bx, fy, bz, materials.golemBasalt, true, false);
            extBatcher.addBox(unitSlabGeo, materials.golemSandstone, 1.2, 5.4, 1.2, bx, fy + 5.9, bz);
            extBatcher.addBox(unitOctGeo, accentMat, 0.62, 0.62, 0.62, bx, fy + 9.25, bz);
            if (!isSoftwareGl) {
              lightAnchors.push({
                x: bx,
                y: fy + 4.4,
                z: bz,
                colorHex: new THREE.Color(altar.accentHex).getHex(),
                baseIntensity: 3.6,
                distance: 28,
                decay: 1.3,
              });
            }
          }
        } else {
          const botH = 2.6;
          const topH = 2.8;
          const winH = H - botH - topH;
          addRotatedBox(towerGroup, wallLen, botH, 1.75, wx, fy, wz, face.rotY, materials.golemBasalt, true, true);
          addRotatedBox(towerGroup, wallLen, topH, 1.95, wx, fy + H - topH, wz, face.rotY, materials.golemSandstone, true, true);
          // Horizontal gilded solar conduit band on exterior entablature
          extBatcher.addBox(unitSlabGeo, materials.brass, wallLen + 0.4, 0.42, 2.15, wx, fy + H - topH + 0.56, wz, face.rotY);

          // Direct invisible collider + 2-triangle PlaneGeometry glass pane (no wasted invisible BoxGeometry mesh)
          pushRotatedBoxCollider(wallLen, winH, 0.75, wx, fy + botH, wz, face.rotY);
          extBatcher.addBox(unitPlaneGeo, wallMirrorMat, wallLen, winH, 1, wx, fy + botH + winH * 0.5, wz, face.rotY);

          const mullionSpan = tierHw >= 29 ? [-18, -9, 0, 9, 18] : tierHw >= 27 ? [-16, -8, 0, 8, 16] : [-14, -7, 0, 7, 14];
          for (const mOff of mullionSpan) {
            extBatcher.addBox(
              unitSlabGeo,
              materials.golemSandstone,
              1.25,
              winH,
              1.1,
              wx + tangentX * mOff,
              fy + botH + winH * 0.5,
              wz + tangentZ * mOff,
              face.rotY,
            );
          }
          extBatcher.addBox(
            unitSlabGeo,
            materials.golemBasalt,
            wallLen,
            0.85,
            1.0,
            wx,
            fy + botH + winH * 0.52 + 0.425,
            wz,
            face.rotY,
          );
        }
      }

      // Interior structural columns with sandstone plinths & gilded brass capitals (culled with floor)
      for (const px of [-10.5, 10.5]) {
        for (const pz of [-10.5, 10.5]) {
          addBox(
            floorGroup,
            1.95,
            H - slabT,
            1.95,
            altar.x + px,
            fy + slabT,
            altar.z + pz,
            materials.golemBasalt,
            true,
            true,
            false,
          );
          floorBatcher.addBox(
            unitSlabGeo,
            materials.golemSandstone,
            2.5,
            1.35,
            2.5,
            altar.x + px,
            fy + slabT + 0.675,
            altar.z + pz,
          );
          floorBatcher.addBox(
            unitSlabGeo,
            materials.brass,
            2.65,
            0.65,
            2.65,
            altar.x + px,
            fy + H - 0.375,
            altar.z + pz,
          );
        }
      }
      floorBatcher.flush(floorGroup);
    }

    // Floor 1 Solid Basalt Slab
    addBox(towerGroup, 58.4, slabT, 58.4, altar.x, gy, altar.z, materials.golemBasalt, true, true);

    const holes = getTowerFloorShaftHoles(altar.id);

    // Floors 2..6 (f = 1..5) Tapered Ziggurat Floor Slabs matching tierHw - 1.5
    for (let idx = 0; idx < 5; idx++) {
      const f = idx + 1;
      const fy = gy + f * H;
      const hole = holes[idx];
      const tierHw = getTowerTierWallExtent('golem', f);
      const innerB = Math.max(21.5, tierHw - 1.2);
      const mat = f % 2 === 1 ? materials.golemSandstone : materials.golemBasalt;

      const hx1 = hole.cx - hole.hw;
      const hx2 = hole.cx + hole.hw;
      const hz1 = hole.cz - hole.hd;
      const hz2 = hole.cz + hole.hd;

      const shape = new THREE.Shape();
      shape.moveTo(-innerB, -innerB);
      shape.lineTo(innerB, -innerB);
      shape.lineTo(innerB, innerB);
      shape.lineTo(-innerB, innerB);
      shape.closePath();

      const holePath = new THREE.Path();
      holePath.moveTo(hx1, -hz1);
      holePath.lineTo(hx2, -hz1);
      holePath.lineTo(hx2, -hz2);
      holePath.lineTo(hx1, -hz2);
      holePath.closePath();
      shape.holes.push(holePath);

      addExtrudedFloor(towerGroup, shape, slabT, altar.x, fy, altar.z, mat, 4);
      pushSquareFloorSlabWithHole(innerB, fy, fy + slabT, altar.x, altar.z, hole);
      const fg = floorInteriorGroups.get(floorKey('golem', f + 1)) ?? towerGroup;
      addShaftHoleFrame(fg, altar.x, fy + slabT, altar.z, hole, stepRuneMat);
    }

    // Spacious Branching Climbs + Decluttered Arenas + Rest Landings across Floors 1..6 (Ziggurat)
    for (let f = 0; f < TOWER_FLOORS - 1; f++) {
      const floorNum = f + 1;
      const walkY = gy + f * H + slabT;
      const ascendHole = holes[f];
      const dropHole = f > 0 ? holes[f - 1] : null;
      const restLanding = getTowerRestLanding(altar, floorNum);
      const rng = createTowerRng(9011 + f * 317 + altar.id.charCodeAt(0) * 13);
      const floorGroup = floorInteriorGroups.get(floorKey('golem', floorNum)) ?? towerGroup;

      // Rest Landing Sanctuary Dais
      buildRestLandingDais(
        floorGroup,
        restLanding.x,
        walkY,
        restLanding.z,
        materials.golemSandstone,
        accentMat,
      );

      const desc: FloorClimbLayoutDescriptor = {
        bossType: altar.id,
        towerX: altar.x,
        towerZ: altar.z,
        floor: floorNum,
        walkY,
        stepRise,
        isSquare: true,
        ascendHole,
        dropHole,
        gateDirX: -1,
        gateDirZ: 0,
        restLx: restLanding.lx,
        restLz: restLanding.lz,
        slots: [],
      };
      const initialNodes = generateBranchClimbNodes(desc, rng);
      for (let k = 0; k < MAX_CLIMB_SLOTS_PER_FLOOR; k++) {
        const n = initialNodes[k] ?? initialNodes[initialNodes.length - 1];
        const isSummit = k >= initialNodes.length - 3 && k < initialNodes.length;
        const slot = addTrapPad(
          floorGroup,
          altar.id,
          altar.x,
          altar.z,
          floorNum,
          k,
          n.w,
          n.d,
          n.x,
          n.topY,
          n.z,
          n.rotY,
          n.isMovingCandidate,
          n.ampX,
          n.ampZ,
          0.95,
          k * 1.15,
          isSummit ? materials.brass : materials.golemSandstone,
          stepRuneMat,
          'climb',
        );
        desc.slots.push(slot);
      }
      floorClimbLayouts.push(desc);

      const chestSpots = getTowerFloorChestSpots(altar, f);
      for (const sp of chestSpots) {
        buildChestDais(
          floorGroup,
          sp.x,
          walkY,
          sp.z,
          sp.rotY,
          sp.pedestalHeight,
          materials.golemBasalt,
          materials.golemSandstone,
          stepRuneMat,
        );
      }

      const tierInnerLimit = getTowerTierWallExtent('golem', f) - 4.2;
      const isBlockedSpot = (lx: number, lz: number, padRadius: number): boolean => {
        if (Math.abs(lx) > tierInnerLimit || Math.abs(lz) > tierInnerLimit) return true;
        if (f === 0 && lx < -14.5 && Math.abs(lz) < 8.5) return true;
        if (Math.hypot(lx - restLanding.lx, lz - restLanding.lz) < TOWER_REST_LANDING_RADIUS + 1.5 + padRadius) {
          return true;
        }
        if (isInsideHoleRect(lx, lz, dropHole, padRadius + 1.0)) return true;
        if (isInsideHoleRect(lx, lz, ascendHole, padRadius + 3.5)) return true;
        if (Math.abs(Math.abs(lx) - 10.5) < 2.2 + padRadius && Math.abs(Math.abs(lz) - 10.5) < 2.2 + padRadius) return true;
        for (const sp of chestSpots) {
          if (Math.hypot(lx - sp.lx, lz - sp.lz) < 4.5 + padRadius) return true;
        }
        return false;
      };

      // Sculpted sandstone/basalt terraces & cover plinths (decluttered)
      const placedBlocks: Array<[number, number]> = [];
      let blockAttempts = 0;
      const spanRange = tierInnerLimit * 1.75;
      while (placedBlocks.length < 8 && blockAttempts < 70) {
        blockAttempts++;
        const bx = (rng() - 0.5) * spanRange;
        const bz = (rng() - 0.5) * spanRange;
        if (isBlockedSpot(bx, bz, 3.0)) continue;
        if (placedBlocks.some(([ox, oz]) => Math.hypot(bx - ox, bz - oz) < 6.5)) continue;
        placedBlocks.push([bx, bz]);
        const tier = placedBlocks.length % 3;
        const bw = tier === 0 ? 4.4 : tier === 1 ? 3.2 : 2.1;
        const bh = tier === 0 ? 0.52 : tier === 1 ? 0.85 : 1.35;
        addBox(
          floorGroup,
          bw,
          bh,
          bw,
          altar.x + bx,
          walkY,
          altar.z + bz,
          tier === 0 ? materials.golemBasalt : materials.golemSandstone,
          true,
          false,
          false,
        );
      }

      // Arena floor-hazard trap pads (decluttered)
      const floorCandidates: Array<[number, number]> = [
        [-17, -15], [-6, -17], [6, -17], [17, -15],
        [-18, 0], [0, -6], [0, 6], [18, 0],
        [-17, 15], [-6, 17], [6, 17], [17, 15],
        [-12, -18], [12, -18], [-18, -8], [18, 8],
        [-12, 12], [12, -12], [0, 0], [-8, 0],
      ];
      let floorTrapIdx = 0;
      const placedHazards: Array<[number, number]> = [];
      for (const [fx, fz] of floorCandidates) {
        if (floorTrapIdx >= 7) break;
        const jx = THREE.MathUtils.clamp(fx + (rng() - 0.5) * 2.0, -tierInnerLimit + 1, tierInnerLimit - 1);
        const jz = THREE.MathUtils.clamp(fz + (rng() - 0.5) * 2.0, -tierInnerLimit + 1, tierInnerLimit - 1);
        if (isBlockedSpot(jx, jz, 2.9)) continue;
        if (placedBlocks.some(([ox, oz]) => Math.hypot(jx - ox, jz - oz) < 5.0)) continue;
        if (placedHazards.some(([hx, hz]) => Math.hypot(jx - hx, jz - hz) < 7.8)) continue;
        placedHazards.push([jx, jz]);
        addTrapPad(
          floorGroup,
          altar.id,
          altar.x,
          altar.z,
          floorNum,
          100 + floorTrapIdx,
          4.5,
          4.5,
          altar.x + jx,
          walkY + 0.14,
          altar.z + jz,
          0,
          false,
          0,
          0,
          0,
          0,
          materials.golemSandstone,
          stepRuneMat,
          'floor_hazard',
        );
        floorTrapIdx++;
      }
    }

    // 7th Floor Rooftop Cantilevered Solar Forge Crown (rhw = 32.5m over 25.0m Tier III wall!)
    const roofBaseY = gy + (TOWER_FLOORS - 1) * H;
    const roofWalkY = roofBaseY + slabT;
    const rhw = TOWER_SQUARE_ROOF_HALF;
    const roofHole = holes[5];
    {
      const roofShape = new THREE.Shape();
      roofShape.moveTo(-rhw, -rhw);
      roofShape.lineTo(rhw, -rhw);
      roofShape.lineTo(rhw, rhw);
      roofShape.lineTo(-rhw, rhw);
      roofShape.closePath();
      const hatchHole = new THREE.Path();
      hatchHole.moveTo(roofHole.cx - roofHole.hw, -(roofHole.cz - roofHole.hd));
      hatchHole.lineTo(roofHole.cx + roofHole.hw, -(roofHole.cz - roofHole.hd));
      hatchHole.lineTo(roofHole.cx + roofHole.hw, -(roofHole.cz + roofHole.hd));
      hatchHole.lineTo(roofHole.cx - roofHole.hw, -(roofHole.cz + roofHole.hd));
      hatchHole.closePath();
      roofShape.holes.push(hatchHole);
      addExtrudedFloor(towerGroup, roofShape, slabT, altar.x, roofBaseY, altar.z, materials.golemBasalt, 4);
    }
    pushSquareFloorSlabWithHole(rhw, roofBaseY, roofBaseY + slabT, altar.x, altar.z, roofHole);
    buildRoofHatchEnclosure(
      towerGroup,
      altar.x,
      roofWalkY,
      altar.z,
      roofHole,
      accentMat,
      materials.golemBasalt,
      materials.golemSandstone,
    );

    // Underside Diagonal Corbel Struts supporting the cantilevered F7 deck (batched)
    const corbelOffsets = [-21, -7, 7, 21];
    for (const side of [-1, 1]) {
      for (const off of corbelOffsets) {
        extBatcher.addBox(unitSlabGeo, materials.golemSandstone, 1.4, 1.5, 8.8, altar.x + off, roofBaseY - 1.4, altar.z + side * 27.8, 0, -side * 0.42, 0);
        extBatcher.addBox(unitSlabGeo, materials.golemSandstone, 1.4, 1.5, 8.8, altar.x + side * 27.8, roofBaseY - 1.4, altar.z + off, Math.PI * 0.5, -side * 0.42, 0);
      }
    }

    // 4 Corner Solar Obelisks with hovering golden crystals on F7 (batched shafts/caps/crystals)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const ox = altar.x + sx * (rhw - 1.8);
        const oz = altar.z + sz * (rhw - 1.8);
        addBox(towerGroup, 3.2, 2.2, 3.2, ox, roofWalkY, oz, materials.golemBasalt, true, false);
        extBatcher.addBox(unitCyl4Geo, materials.golemSandstone, 1.07, 10.5, 1.07, ox, roofWalkY + 7.45, oz);
        extBatcher.addBox(unitCyl4Geo, materials.brass, 1.15, 0.45, 1.15, ox, roofWalkY + 7.425, oz);
        extBatcher.addBox(unitOctGeo, accentMat, 0.85, 0.85, 0.85, ox, roofWalkY + 14.0, oz);
      }
    }

    const pH = 2.1;
    addBox(towerGroup, rhw * 2, pH, 1.1, altar.x, roofWalkY, altar.z - rhw + 0.55, materials.golemSandstone, true, true, false);
    addBox(towerGroup, rhw * 2, pH, 1.1, altar.x, roofWalkY, altar.z + rhw - 0.55, materials.golemSandstone, true, true, false);
    addBox(towerGroup, 1.1, pH, rhw * 2, altar.x - rhw + 0.55, roofWalkY, altar.z, materials.golemSandstone, true, true, false);
    addBox(towerGroup, 1.1, pH, rhw * 2, altar.x + rhw - 0.55, roofWalkY, altar.z, materials.golemSandstone, true, true, false);
    for (let m = -26.0; m <= 26.0; m += 5.2) {
      extBatcher.addBox(unitSlabGeo, materials.golemBasalt, 2.1, 1.25, 1.15, altar.x + m, roofWalkY + pH + 0.625, altar.z - rhw + 0.55);
      extBatcher.addBox(unitSlabGeo, materials.golemBasalt, 2.1, 1.25, 1.15, altar.x + m, roofWalkY + pH + 0.625, altar.z + rhw - 0.55);
      extBatcher.addBox(unitSlabGeo, materials.golemBasalt, 1.15, 1.25, 2.1, altar.x - rhw + 0.55, roofWalkY + pH + 0.625, altar.z + m);
      extBatcher.addBox(unitSlabGeo, materials.golemBasalt, 1.15, 1.25, 2.1, altar.x + rhw - 0.55, roofWalkY + pH + 0.625, altar.z + m);
    }
    extBatcher.flush(towerGroup);
  }

  function buildCircularTower(
    altar: BossAltarInfo,
    gy: number,
    towerGroup: THREE.Group,
    accentMat: THREE.Material,
    stepRuneMat: THREE.Material,
    wallMirrorMat: THREE.Material,
  ) {
    const isDeer = altar.id === 'deer';
    const wallBaseMat = isDeer ? materials.deerLimestone : materials.stoneMossy;
    const wallTrimMat = isDeer ? materials.deerCedar : materials.treeRedwood;

    const R = TOWER_CIRCULAR_RADIUS; // Base outer radius = 55.0m
    const slabT = TOWER_SLAB_THICKNESS;
    const H = TOWER_FLOOR_HEIGHT; // 21.6m
    const numJumps = 16;
    const stepRise = H / numJumps; // 1.35m
    const segs = 16;
    const segAng = (Math.PI * 2) / segs;
    const gateSegIdx = isDeer ? 8 : 0;

    const gateW = 7.6;
    const gateH = 6.8;
    const treeCanopyMatrices: THREE.Matrix4[] = [];
    const dummyObj = new THREE.Object3D();
    const extBatcher = new InstanceBatcher();

    for (let f = 0; f < TOWER_FLOORS - 1; f++) {
      const fy = gy + f * H;
      const tierR = getTowerTierWallExtent(altar.id, f);
      const chordW = 2 * tierR * Math.sin(segAng * 0.5) + 1.2;
      const bayChordW = 2 * tierR * Math.sin(segAng * 0.5) - 2.6;
      const sideWingLen = (chordW - gateW) * 0.5;
      const floorGroup = floorInteriorGroups.get(floorKey(altar.id, f + 1)) ?? towerGroup;
      const floorBatcher = new InstanceBatcher();

      // Exterior biome silhouette accents per floor
      for (let i = 0; i < segs; i++) {
        const ang = i * segAng;
        const wx = altar.x + Math.sin(ang) * tierR;
        const wz = altar.z + Math.cos(ang) * tierR;
        const isGate = f === 0 && i === gateSegIdx;
        const tangentX = Math.cos(ang);
        const tangentZ = -Math.sin(ang);

        const pAng = ang + segAng * 0.5;
        const pxOut = altar.x + Math.sin(pAng) * (tierR + 0.4);
        const pzOut = altar.z + Math.cos(pAng) * (tierR + 0.4);
        addRotatedBox(
          towerGroup,
          isDeer ? 3.2 : 3.8,
          H,
          isDeer ? 3.2 : 4.0,
          pxOut,
          fy,
          pzOut,
          pAng,
          wallTrimMat,
          true,
          true,
        );

        if (isDeer) {
          if (f === 1 || f === 3 || f === 5) {
            extBatcher.addBox(
              unitSlabGeo,
              materials.deerCedar,
              chordW + 2.4,
              1.1,
              4.6,
              altar.x + Math.sin(ang) * (tierR + 1.7),
              fy + H - 0.7,
              altar.z + Math.cos(ang) * (tierR + 1.7),
              ang,
              0.22,
              0,
            );
          }
          if (i % 2 === 0) {
            extBatcher.addBox(
              unitSlabGeo,
              materials.deerCedar,
              0.95,
              9.8,
              0.95,
              altar.x + Math.sin(pAng) * (tierR + 3.1),
              fy + H * 0.62,
              altar.z + Math.cos(pAng) * (tierR + 3.1),
              pAng,
              0.46,
              0,
            );
            extBatcher.addBox(
              unitConeGeo,
              materials.brass,
              0.55,
              2.2,
              0.55,
              altar.x + Math.sin(pAng) * (tierR + 5.3),
              fy + H * 0.62 + 4.9,
              altar.z + Math.cos(pAng) * (tierR + 5.3),
              pAng,
              0.3,
              0,
            );
          }
        } else {
          if (f === 0) {
            extBatcher.addBox(
              unitSlabGeo,
              materials.treeRedwood,
              3.2,
              20.5,
              9.5,
              altar.x + Math.sin(pAng) * (tierR + 3.8),
              fy + 8.2,
              altar.z + Math.cos(pAng) * (tierR + 3.8),
              pAng,
              -0.34,
              0,
            );
          }
          extBatcher.addBox(
            unitSlabGeo,
            stepRuneMat,
            0.42,
            H - 3.0,
            0.35,
            altar.x + Math.sin(pAng) * (tierR + 2.35),
            fy + H * 0.5,
            altar.z + Math.cos(pAng) * (tierR + 2.35),
            pAng,
          );

          if (f === 1 || f === 3 || f === 4 || f === 5) {
            const fRad = tierR + 3.2;
            dummyObj.position.set(
              altar.x + Math.sin(pAng) * fRad,
              fy + H - 1.5 + (i % 2) * 1.4,
              altar.z + Math.cos(pAng) * fRad,
            );
            dummyObj.rotation.set(i * 0.4, pAng, f * 0.5);
            dummyObj.scale.set(1.55, 1.05, 1.45);
            dummyObj.updateMatrix();
            treeCanopyMatrices.push(dummyObj.matrix.clone());
          }
        }

        if (isGate) {
          const wingOffset = gateW * 0.5 + sideWingLen * 0.5;
          addRotatedBox(
            towerGroup,
            sideWingLen,
            H,
            1.8,
            wx - tangentX * wingOffset,
            fy,
            wz - tangentZ * wingOffset,
            ang,
            wallBaseMat,
            true,
            true,
          );
          addRotatedBox(
            towerGroup,
            sideWingLen,
            H,
            1.8,
            wx + tangentX * wingOffset,
            fy,
            wz + tangentZ * wingOffset,
            ang,
            wallBaseMat,
            true,
            true,
          );
          addRotatedBox(towerGroup, gateW + 1.0, H - gateH, 1.9, wx, fy + gateH, wz, ang, wallTrimMat, true, true);
          addRotatedBox(
            towerGroup,
            gateW + 1.6,
            slabT,
            4.8,
            wx + Math.sin(ang) * 3.2,
            fy,
            wz + Math.cos(ang) * 3.2,
            ang,
            wallTrimMat,
            true,
            false,
          );
          addAutoDoubleDoor(towerGroup, wx, fy + slabT, wz, ang, gateW - 0.2, gateH - 0.6, 10.5, accentMat, true);

          for (const bSign of [-1, 1]) {
            const bx = wx + Math.sin(ang) * 3.0 + tangentX * bSign * 5.2;
            const bz = wz + Math.cos(ang) * 3.0 + tangentZ * bSign * 5.2;
            addBox(towerGroup, 1.35, 3.0, 1.35, bx, fy, bz, wallTrimMat, true, false);
            extBatcher.addBox(unitOctGeo, accentMat, 0.58, 0.58, 0.58, bx, fy + 3.6, bz);
            extBatcher.addBox(
              unitSlabGeo,
              wallTrimMat,
              0.85,
              7.2,
              0.85,
              wx + Math.sin(ang) * 1.4 + tangentX * bSign * 4.4,
              fy + gateH + 2.6,
              wz + Math.cos(ang) * 1.4 + tangentZ * bSign * 4.4,
              ang,
              0,
              bSign * 0.42,
            );

            if (!isSoftwareGl) {
              lightAnchors.push({
                x: bx,
                y: fy + 3.9,
                z: bz,
                colorHex: new THREE.Color(altar.accentHex).getHex(),
                baseIntensity: 3.6,
                distance: 28,
                decay: 1.3,
              });
            }
          }
        } else {
          const botH = 2.4;
          const topH = 2.6;
          const winH = H - botH - topH;
          addRotatedBox(towerGroup, bayChordW, botH, 1.65, wx, fy, wz, ang, wallBaseMat, true, true);
          addRotatedBox(towerGroup, bayChordW, topH, 1.85, wx, fy + H - topH, wz, ang, wallBaseMat, true, true);

          // Direct invisible collider + 2-triangle PlaneGeometry glass pane
          pushRotatedBoxCollider(chordW, winH, 0.75, wx, fy + botH, wz, ang);
          extBatcher.addBox(unitPlaneGeo, wallMirrorMat, bayChordW, winH, 1, wx, fy + botH + winH * 0.5, wz, ang);

          for (const mOff of [-5.2, 0, 5.2]) {
            extBatcher.addBox(
              unitSlabGeo,
              wallTrimMat,
              1.05,
              winH,
              0.95,
              wx + tangentX * mOff,
              fy + botH + winH * 0.5,
              wz + tangentZ * mOff,
              ang,
            );
          }
          extBatcher.addBox(
            unitSlabGeo,
            wallTrimMat,
            bayChordW,
            0.8,
            0.9,
            wx,
            fy + botH + winH * 0.52 + 0.4,
            wz,
            ang,
          );
        }
      }

      // 8 Interior Structural Pillars with Biome Collars & Arches at r = 21m (culled with floor)
      for (let p = 0; p < 8; p++) {
        const pa = p * (Math.PI * 0.25) + 0.15;
        const px = altar.x + Math.sin(pa) * 21.0;
        const pz = altar.z + Math.cos(pa) * 21.0;
        addRotatedBox(
          floorGroup,
          1.9,
          H - slabT,
          1.9,
          px,
          fy + slabT,
          pz,
          pa,
          wallTrimMat,
          true,
          true,
          false,
        );
        if (isDeer) {
          floorBatcher.addBox(unitSlabGeo, materials.brass, 2.4, 0.45, 2.4, px, fy + H * 0.65 + 0.225, pz, pa);
          floorBatcher.addBox(unitSlabGeo, lanternGlowMat, 0.45, 0.75, 0.45, px + Math.sin(pa) * 1.1, fy + 4.4, pz + Math.cos(pa) * 1.1);
        } else {
          floorBatcher.addBox(
            unitSlabGeo,
            materials.treeRedwood,
            1.1,
            6.2,
            1.1,
            px - Math.sin(pa) * 2.1,
            fy + H - 2.6,
            pz - Math.cos(pa) * 2.1,
            pa,
            -0.58,
            0,
          );
        }
      }
      floorBatcher.flush(floorGroup);
    }

    addCylinder(towerGroup, R + 0.8, R + 0.8, slabT, 20, altar.x, gy, altar.z, wallBaseMat, true, true);

    const holes = getTowerFloorShaftHoles(altar.id);
    const gateAng = gateSegIdx * segAng;
    const gateDirX = Math.sin(gateAng);
    const gateDirZ = Math.cos(gateAng);

    // Floors 2..6 (f = 1..5) Circular Slabs tapered dynamically to match tierR - 0.8
    for (let idx = 0; idx < 5; idx++) {
      const f = idx + 1;
      const fy = gy + f * H;
      const hole = holes[idx];
      const tierR = getTowerTierWallExtent(altar.id, f);
      const rOuter = tierR - 0.8;
      const mat =
        f % 2 === 1
          ? wallBaseMat
          : isDeer
            ? materials.stoneTrim
            : materials.treeRedwood;

      const hx1 = hole.cx - hole.hw;
      const hx2 = hole.cx + hole.hw;
      const hz1 = hole.cz - hole.hd;
      const hz2 = hole.cz + hole.hd;

      const floorShape = new THREE.Shape();
      floorShape.absarc(0, 0, rOuter, 0, Math.PI * 2, false);
      const holePath = new THREE.Path();
      holePath.moveTo(hx1, -hz1);
      holePath.lineTo(hx2, -hz1);
      holePath.lineTo(hx2, -hz2);
      holePath.lineTo(hx1, -hz2);
      holePath.closePath();
      floorShape.holes.push(holePath);

      addExtrudedFloor(towerGroup, floorShape, slabT, altar.x, fy, altar.z, mat, 20);
      pushCircularFloorSlabWithHole(rOuter, fy, fy + slabT, altar.x, altar.z, hole);
      const fg = floorInteriorGroups.get(floorKey(altar.id, f + 1)) ?? towerGroup;
      addShaftHoleFrame(fg, altar.x, fy + slabT, altar.z, hole, stepRuneMat);
    }

    // Spacious Branching Climbs + Decluttered Arenas + Rest Landings across Floors 1..6 (Circular Towers)
    for (let f = 0; f < TOWER_FLOORS - 1; f++) {
      const floorNum = f + 1;
      const walkY = gy + f * H + slabT;
      const ascendHole = holes[f];
      const dropHole = f > 0 ? holes[f - 1] : null;
      const restLanding = getTowerRestLanding(altar, floorNum);
      const rng = createTowerRng(7703 + f * 419 + altar.id.charCodeAt(0) * 19);
      const floorGroup = floorInteriorGroups.get(floorKey(altar.id, floorNum)) ?? towerGroup;

      if (f === 0) {
        addFloorRunner(
          floorGroup,
          altar.x + gateDirX * 53.5,
          altar.z + gateDirZ * 53.5,
          altar.x + gateDirX * 48.0,
          altar.z + gateDirZ * 48.0,
          walkY,
          2.4,
          stepRuneMat,
        );
      }

      // Hazard-free Sanctuary Rest Landing Dais
      buildRestLandingDais(floorGroup, restLanding.x, walkY, restLanding.z, wallTrimMat, accentMat);

      const desc: FloorClimbLayoutDescriptor = {
        bossType: altar.id,
        towerX: altar.x,
        towerZ: altar.z,
        floor: floorNum,
        walkY,
        stepRise,
        isSquare: false,
        ascendHole,
        dropHole,
        gateDirX,
        gateDirZ,
        restLx: restLanding.lx,
        restLz: restLanding.lz,
        slots: [],
      };
      const initialNodes = generateBranchClimbNodes(desc, rng);
      for (let k = 0; k < MAX_CLIMB_SLOTS_PER_FLOOR; k++) {
        const n = initialNodes[k] ?? initialNodes[initialNodes.length - 1];
        const isSummit = k >= initialNodes.length - 3 && k < initialNodes.length;
        const slot = addTrapPad(
          floorGroup,
          altar.id,
          altar.x,
          altar.z,
          floorNum,
          k,
          n.w,
          n.d,
          n.x,
          n.topY,
          n.z,
          n.rotY,
          n.isMovingCandidate,
          n.ampX,
          n.ampZ,
          0.95,
          k * 1.15,
          isSummit ? materials.brass : wallTrimMat,
          stepRuneMat,
          'climb',
        );
        desc.slots.push(slot);
      }
      floorClimbLayouts.push(desc);

      // Stepped Central Sanctum Hub (only on floors where center (0,0) isn't a shaft hole or rest zone)
      const centerOccupied =
        isInsideHoleRect(0, 0, dropHole, 6.8) ||
        isInsideHoleRect(0, 0, ascendHole, 9.0) ||
        Math.hypot(restLanding.lx, restLanding.lz) < 10.5;
      if (!centerOccupied) {
        addCylinder(floorGroup, 5.2, 5.6, 0.52, 14, altar.x, walkY, altar.z, wallBaseMat, true, false, false);
        addCylinder(floorGroup, 2.7, 3.1, 0.52, 10, altar.x, walkY + 0.52, altar.z, wallTrimMat, true, false, false);
        addCylinder(floorGroup, 0.85, 1.0, 2.4, 8, altar.x, walkY + 1.04, altar.z, stepRuneMat, true, false, false);
      }

      // Open stepped treasure chest daises
      const chestSpots = getTowerFloorChestSpots(altar, f);
      for (const sp of chestSpots) {
        buildChestDais(
          floorGroup,
          sp.x,
          walkY,
          sp.z,
          sp.rotY,
          sp.pedestalHeight,
          wallBaseMat,
          wallTrimMat,
          stepRuneMat,
        );
      }

      const tierInnerR = getTowerTierWallExtent(altar.id, f) - 4.0;
      const isPolarBlocked = (lx: number, lz: number, padR: number): boolean => {
        const rad = Math.hypot(lx, lz);
        if (rad > tierInnerR - padR) return true;
        if (!centerOccupied && rad < 7.5 + padR) return true;
        if (Math.hypot(lx - restLanding.lx, lz - restLanding.lz) < TOWER_REST_LANDING_RADIUS + 1.5 + padR) {
          return true;
        }
        if (f === 0 && rad > 40.0 && Math.hypot(lx - gateDirX * 50, lz - gateDirZ * 50) < 10.5 + padR) {
          return true;
        }
        for (let p = 0; p < 8; p++) {
          const pa = p * (Math.PI * 0.25) + 0.15;
          if (Math.hypot(lx - Math.sin(pa) * 21.0, lz - Math.cos(pa) * 21.0) < 2.2 + padR) return true;
        }
        if (isInsideHoleRect(lx, lz, dropHole, padR + 1.2)) return true;
        if (isInsideHoleRect(lx, lz, ascendHole, padR + 3.6)) return true;
        for (const sp of chestSpots) {
          if (Math.hypot(lx - sp.lx, lz - sp.lz) < 4.5 + padR) return true;
        }
        return false;
      };

      // Sculpted concentric architectural biome plinths (decluttered)
      const placedBlocks: Array<[number, number]> = [];
      let blockTries = 0;
      while (placedBlocks.length < 8 && blockTries < 70) {
        blockTries++;
        const ang = rng() * Math.PI * 2;
        const rad = 11.0 + rng() * Math.max(12.0, tierInnerR - 14.0);
        const bx = Math.sin(ang) * rad;
        const bz = Math.cos(ang) * rad;
        if (isPolarBlocked(bx, bz, 3.0)) continue;
        if (placedBlocks.some(([ox, oz]) => Math.hypot(bx - ox, bz - oz) < 7.5)) continue;
        placedBlocks.push([bx, bz]);
        const tier = placedBlocks.length % 3;
        const bw = tier === 0 ? 4.6 : tier === 1 ? 3.2 : 2.1;
        const bh = tier === 0 ? 0.52 : tier === 1 ? 0.85 : 1.35;
        addRotatedBox(
          floorGroup,
          bw,
          bh,
          bw,
          altar.x + bx,
          walkY,
          altar.z + bz,
          ang,
          tier === 0 ? wallBaseMat : wallTrimMat,
          true,
          false,
          false,
        );
      }

      // Arena floor-hazard trap pads (decluttered)
      let floorTrapIdx = 0;
      const placedHazards: Array<[number, number]> = [];
      const outerRingR = Math.min(41.5, tierInnerR - 3.5);
      for (let pass = 0; pass < 3 && floorTrapIdx < 7; pass++) {
        const ringRad = pass === 0 ? 16.0 : pass === 1 ? 29.0 : outerRingR;
        for (let s = 0; s < 16 && floorTrapIdx < 7; s += 2) {
          const ang = (s + (pass % 2)) * segAng;
          const hx = Math.sin(ang) * ringRad;
          const hz = Math.cos(ang) * ringRad;
          if (isPolarBlocked(hx, hz, 2.9)) continue;
          if (placedBlocks.some(([ox, oz]) => Math.hypot(hx - ox, hz - oz) < 5.0)) continue;
          if (placedHazards.some(([px, pz]) => Math.hypot(hx - px, hz - pz) < 8.5)) continue;
          placedHazards.push([hx, hz]);
          addTrapPad(
            floorGroup,
            altar.id,
            altar.x,
            altar.z,
            floorNum,
            100 + floorTrapIdx,
            4.5,
            4.5,
            altar.x + hx,
            walkY + 0.14,
            altar.z + hz,
            ang,
            false,
            0,
            0,
            0,
            0,
            wallTrimMat,
            stepRuneMat,
            'floor_hazard',
          );
          floorTrapIdx++;
        }
      }
    }

    // 7th Floor Rooftop Crown
    const roofBaseY = gy + (TOWER_FLOORS - 1) * H;
    const roofWalkY = roofBaseY + slabT;
    const roofR = R + 1.5;
    const roofHole = holes[5];

    {
      const roofShape = new THREE.Shape();
      roofShape.absarc(0, 0, 56.0, 0, Math.PI * 2, false);
      const hatchHole = new THREE.Path();
      hatchHole.moveTo(roofHole.cx - roofHole.hw, -(roofHole.cz - roofHole.hd));
      hatchHole.lineTo(roofHole.cx + roofHole.hw, -(roofHole.cz - roofHole.hd));
      hatchHole.lineTo(roofHole.cx + roofHole.hw, -(roofHole.cz + roofHole.hd));
      hatchHole.lineTo(roofHole.cx - roofHole.hw, -(roofHole.cz + roofHole.hd));
      hatchHole.closePath();
      roofShape.holes.push(hatchHole);
      addExtrudedFloor(towerGroup, roofShape, slabT, altar.x, roofBaseY, altar.z, wallBaseMat, 20);
    }

    pushCircularFloorSlabWithHole(55.8, roofBaseY, roofBaseY + slabT, altar.x, altar.z, roofHole);
    buildRoofHatchEnclosure(
      towerGroup,
      altar.x,
      roofWalkY,
      altar.z,
      roofHole,
      accentMat,
      wallBaseMat,
      wallTrimMat,
    );

    // Underside Deck Support Ribs bridging F6 wall -> F7 roof edge (batched)
    const f6WallR = getTowerTierWallExtent(altar.id, 5);
    for (let i = 0; i < 16; i++) {
      const a = i * segAng;
      const midR = (f6WallR + 55.2) * 0.5;
      extBatcher.addBox(
        unitSlabGeo,
        wallTrimMat,
        1.5,
        1.4,
        9.2,
        altar.x + Math.sin(a) * midR,
        roofBaseY - 1.5,
        altar.z + Math.cos(a) * midR,
        a,
        -0.38,
        0,
      );
    }

    const batSegs = 32;
    const batAng = (Math.PI * 2) / batSegs;
    const batChord = 2 * roofR * Math.sin(batAng * 0.5) + 0.45;
    for (let i = 0; i < batSegs; i++) {
      const a = i * batAng;
      const bx = altar.x + Math.sin(a) * (roofR - 0.55);
      const bz = altar.z + Math.cos(a) * (roofR - 0.55);
      extBatcher.addBox(unitSlabGeo, wallTrimMat, batChord, 2.1, 1.1, bx, roofWalkY + 1.05, bz, a);
      pushRotatedBoxCollider(batChord, 2.1, 1.1, bx, roofWalkY, bz, a);
      if (i % 2 === 0) {
        extBatcher.addBox(unitSlabGeo, wallBaseMat, batChord * 0.55, 1.25, 1.15, bx, roofWalkY + 2.725, bz, a);
      }
    }

    if (isDeer) {
      for (let h = 0; h < 8; h++) {
        const a = h * (Math.PI * 0.25);
        const hx = altar.x + Math.sin(a) * (roofR - 1.2);
        const hz = altar.z + Math.cos(a) * (roofR - 1.2);
        extBatcher.addBox(unitSlabGeo, materials.deerCedar, 1.5, 12.5, 1.5, hx, roofWalkY + 5.8, hz, a, -0.28, 0);
        extBatcher.addBox(
          unitConeGeo,
          materials.brass,
          0.9,
          3.0,
          0.9,
          altar.x + Math.sin(a) * (roofR - 3.6),
          roofWalkY + 12.8,
          altar.z + Math.cos(a) * (roofR - 3.6),
          a,
          -0.28,
          0,
        );
      }
    } else {
      for (let i = 0; i < 16; i++) {
        const a = i * segAng;
        extBatcher.addBox(
          unitSlabGeo,
          materials.treeRedwood,
          2.0,
          10.8,
          2.0,
          altar.x + Math.sin(a) * (roofR - 1.1),
          roofWalkY + 5.0,
          altar.z + Math.cos(a) * (roofR - 1.1),
          a,
          -0.35,
          0,
        );

        dummyObj.position.set(
          altar.x + Math.sin(a) * (roofR - 2.6),
          roofWalkY + 10.4 + (i % 2) * 1.2,
          altar.z + Math.cos(a) * (roofR - 2.6),
        );
        dummyObj.rotation.set(i * 0.3, a, 0.2);
        dummyObj.scale.set(2.1, 1.35, 1.85);
        dummyObj.updateMatrix();
        treeCanopyMatrices.push(dummyObj.matrix.clone());
      }

      if (treeCanopyMatrices.length > 0) {
        const canopyInst = new THREE.InstancedMesh(
          treeCanopyClusterGeo,
          treeCanopyDeepMat,
          treeCanopyMatrices.length,
        );
        for (let idx = 0; idx < treeCanopyMatrices.length; idx++) {
          canopyInst.setMatrixAt(idx, treeCanopyMatrices[idx]);
        }
        canopyInst.instanceMatrix.needsUpdate = true;
        canopyInst.castShadow = false;
        canopyInst.receiveShadow = true;
        canopyInst.computeBoundingSphere();
        towerGroup.add(canopyInst);
      }
    }
    extBatcher.flush(towerGroup);
  }

  const applyTrapConfigToSlot = (
    slot: TowerTrapPlatform,
    motionMode: PlatformMotionMode,
    hazards: TrapHazardKind[],
  ) => {
    slot.motionMode = motionMode;
    slot.hazards.clear();
    for (const h of hazards) slot.hazards.add(h);

    // Sync world-anchored sub-groups (falling boulder & gullet turret) with latest climb slot transform
    if (slot.fallingObjGroup) {
      slot.fallingObjGroup.position.set(slot.baseX, slot.baseTopY, slot.baseZ);
    }
    const perpX = Math.cos(slot.baseRotY);
    const perpZ = -Math.sin(slot.baseRotY);
    slot.gulletStartX = slot.baseX + perpX * 4.1;
    slot.gulletStartZ = slot.baseZ + perpZ * 4.1;
    slot.gulletDirX = -perpX;
    slot.gulletDirZ = -perpZ;
    if (slot.gulletGroup && slot.gulletNozzle) {
      slot.gulletGroup.position.set(slot.gulletStartX, slot.baseTopY, slot.gulletStartZ);
      slot.gulletNozzle.rotation.y = Math.atan2(slot.gulletDirX, slot.gulletDirZ);
      if (slot.gulletGroup.children[0]) {
        slot.gulletGroup.children[0].rotation.y = slot.baseRotY;
      }
    }

    // Reset platform spatial & physics state cleanly using unitSlabGeo scaling
    slot.isHiddenSlot = false;
    slot.isDormant = false;
    slot.platformGroup.visible = true;
    slot.platformGroup.position.set(slot.baseX, slot.baseTopY, slot.baseZ);
    slot.platformGroup.rotation.y = slot.baseRotY;
    slot.slabMesh.position.set(0, -slot.slabThickness * 0.5, 0);
    const isRotating = motionMode === 'rotating';
    const scaleX = isRotating ? 1.18 : 1;
    const scaleZ = isRotating ? 0.68 : 1;
    slot.slabMesh.scale.set(slot.baseW * scaleX, slot.slabThickness, slot.baseD * scaleZ);
    slot.trimMesh.scale.set(slot.baseW * 0.78 * scaleX, 0.08, slot.baseD * 0.78 * scaleZ);
    slot.prevX = slot.baseX;
    slot.prevZ = slot.baseZ;
    slot.deltaX = 0;
    slot.deltaZ = 0;
    slot.prevRotY = slot.baseRotY;
    slot.deltaRotY = 0;

    slot.collider.cx = slot.baseX;
    slot.collider.cz = slot.baseZ;
    slot.collider.halfW = slot.baseHalfW * scaleX;
    slot.collider.halfD = slot.baseHalfD * scaleZ;
    slot.collider.rotY = slot.baseRotY;
    slot.collider.minY = slot.baseTopY - slot.slabThickness;
    slot.collider.maxY = slot.baseTopY;

    // Reset per-trap states (guarded for biome-specific optional rigs)
    if (slot.bounceGroup && slot.bounceCap) {
      slot.bounceGroup.visible = motionMode === 'bouncing';
      slot.bounceCap.position.y = 0.16;
    }
    slot.bounceCooldown = 0;
    slot.bounceRecoil = 0;

    slot.fallState = 'idle';
    slot.fallTimer = 0;
    slot.fallOffset = 0;
    slot.fallVel = 0;

    slot.shrinkScale = 1;
    slot.shrinkTimer = 0;
    slot.shrinkVanished = false;
    slot.shrinkGrace = 0;

    if (slot.spikeGroup) {
      slot.spikeGroup.visible = slot.hazards.has('spikes');
    }
    slot.spikeCycle = (slot.stepIndex * 0.75 + Math.random() * 1.4) % 3.8;
    slot.spikeHitCooldown = 0;

    if (slot.bombGroup && slot.bombBody && slot.bombFuse && slot.bombBlast) {
      slot.bombGroup.visible = slot.hazards.has('bomb');
      slot.bombBody.visible = true;
      slot.bombFuse.visible = true;
      slot.bombBlast.visible = false;
    }
    slot.bombState = 'ready';
    slot.bombTimer = 0;

    const hasPusher = slot.hazards.has('pusher');
    if (slot.pusherGroup && slot.pusherCollider) {
      slot.pusherGroup.visible = hasPusher;
      if (!hasPusher) {
        slot.pusherCollider.minY = -9999;
        slot.pusherCollider.maxY = -9999;
      } else {
        slot.pusherCollider.minY = slot.baseTopY + 0.05;
        slot.pusherCollider.maxY = slot.baseTopY + 1.05;
      }
    }
    slot.pusherPhase = Math.random() * Math.PI * 2;
    slot.pusherPrevOffset = 0;
    slot.pusherHitCooldown = 0;

    if (slot.fallingObjGroup) {
      slot.fallingObjGroup.visible = slot.hazards.has('falling_object');
    }
    slot.fallingObjCycle = (slot.stepIndex * 0.8 + Math.random() * 1.6) % 3.6;
    slot.fallingObjImpacted = false;

    if (slot.gulletGroup && slot.gulletBolt) {
      slot.gulletGroup.visible = slot.hazards.has('gullets');
      slot.gulletBolt.visible = false;
    }
    slot.gulletCycle = (slot.stepIndex * 0.6 + Math.random() * 1.4) % 2.7;
    slot.gulletBoltActive = false;

    if (slot.pendulumGroup) {
      slot.pendulumGroup.visible = slot.hazards.has('pendulum_blade');
    }
    slot.pendulumPhase = slot.stepIndex * 0.9 + Math.random() * Math.PI;
    slot.pendulumHitCooldown = 0;

    if (slot.frostVentGroup && slot.frostPlume) {
      slot.frostVentGroup.visible = slot.hazards.has('frost_vent');
      slot.frostPlume.visible = false;
    }
    slot.frostCycle = (slot.stepIndex * 0.7 + Math.random() * 1.5) % 3.6;
    slot.frostHitCooldown = 0;

    if (slot.sporeGroup && slot.sporeCloud && slot.sporePod) {
      slot.sporeGroup.visible = slot.hazards.has('poison_spore');
      slot.sporeCloud.visible = false;
      slot.sporePod.scale.setScalar(1);
    }
    slot.sporeState = 'idle';
    slot.sporeTimer = 0;
    slot.sporeHitCooldown = 0;

    if (slot.snareGroup) {
      slot.snareGroup.visible = slot.hazards.has('thorny_snare');
    }
    slot.snareCycle = (slot.stepIndex * 0.65 + Math.random() * 1.4) % 3.5;
    slot.snareHitCooldown = 0;

    if (slot.sawGroup) {
      slot.sawGroup.visible = slot.hazards.has('saw_blade');
    }
    slot.sawPhase = slot.stepIndex * 0.75 + Math.random() * Math.PI;
    slot.sawHitCooldown = 0;

    if (slot.laserGroup) {
      slot.laserGroup.visible = slot.hazards.has('laser_sweeper');
    }
    slot.laserAngle = slot.stepIndex * 0.8 + Math.random() * Math.PI;
    slot.laserHitCooldown = 0;

    // Scale rotating speed by tower difficulty
    const diffProf = TOWER_DIFFICULTY_PROFILES[slot.bossType];
    slot.rotSpeed =
      (slot.stepIndex % 2 === 0 ? 1 : -1) * (1.05 * diffProf.speedMult);

    // Color-code slab material clearly by platform trap mechanic so player can read traps on sight
    if (motionMode === 'bouncing') slot.slabMesh.material = trapBounceMat;
    else if (motionMode === 'shrinking') slot.slabMesh.material = trapShrinkMat;
    else if (motionMode === 'falling_platform') slot.slabMesh.material = trapFallMat;
    else if (motionMode === 'rotating') slot.slabMesh.material = trapRotateMat;
    else slot.slabMesh.material = materials.stoneTrim;
  };

  const shuffleIndexList = (len: number): number[] => {
    const arr = Array.from({ length: len }, (_, idx) => idx);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  };

  const hideUnusedClimbSlot = (slot: TowerTrapPlatform) => {
    slot.isHiddenSlot = true;
    slot.isDormant = true;
    slot.motionMode = 'normal';
    slot.hazards.clear();
    slot.platformGroup.visible = false;
    if (slot.bounceGroup) slot.bounceGroup.visible = false;
    if (slot.spikeGroup) slot.spikeGroup.visible = false;
    if (slot.bombGroup) slot.bombGroup.visible = false;
    if (slot.pusherGroup) slot.pusherGroup.visible = false;
    if (slot.fallingObjGroup) slot.fallingObjGroup.visible = false;
    if (slot.gulletGroup) slot.gulletGroup.visible = false;
    if (slot.gulletBolt) slot.gulletBolt.visible = false;
    slot.gulletBoltActive = false;
    if (slot.pendulumGroup) slot.pendulumGroup.visible = false;
    if (slot.frostVentGroup) slot.frostVentGroup.visible = false;
    if (slot.sporeGroup) slot.sporeGroup.visible = false;
    if (slot.snareGroup) slot.snareGroup.visible = false;
    if (slot.sawGroup) slot.sawGroup.visible = false;
    if (slot.laserGroup) slot.laserGroup.visible = false;
    slot.collider.minY = -9999;
    slot.collider.maxY = -9999;
    if (slot.pusherCollider) {
      slot.pusherCollider.minY = -9999;
      slot.pusherCollider.maxY = -9999;
    }
  };

  const randomizeFloorTraps = (bossType: BossType, floor: number): void => {
    if (floor < 1 || floor > 6) return;
    const diffProfile = TOWER_DIFFICULTY_PROFILES[bossType];

    // 1. Re-roll 3..5 randomized branching platform paths when entering floor 1..6
    const desc = floorClimbLayouts.find(
      (d) => d.bossType === bossType && d.floor === floor,
    );
    if (desc) {
      const climbRng = createTowerRng(
        Math.floor(Math.random() * 1_000_000) ^ (floor * 4999 + bossType.charCodeAt(0) * 97),
      );
      const nodes = generateBranchClimbNodes(desc, climbRng);

      for (let i = 0; i < desc.slots.length; i++) {
        const slot = desc.slots[i];
        if (i < nodes.length) {
          const node = nodes[i];
          slot.isHiddenSlot = false;
          slot.baseX = node.x;
          slot.baseTopY = node.topY;
          slot.baseZ = node.z;
          slot.baseW = node.w;
          slot.baseD = node.d;
          slot.baseHalfW = node.w * 0.5;
          slot.baseHalfD = node.d * 0.5;
          slot.baseRotY = node.rotY;
          slot.ampX = node.ampX;
          slot.ampZ = node.ampZ;
          slot.moveSpeed = 0.95 * diffProfile.speedMult;
          slot.isMovingSlot =
            node.isMovingCandidate && Math.random() < diffProfile.movingSlotChance;
        } else {
          hideUnusedClimbSlot(slot);
        }
      }
    }

    const allSlots = trapPlatforms.filter(
      (s) => s.bossType === bossType && s.floor === floor,
    );
    if (allSlots.length === 0) return;

    const climbSlots = allSlots.filter((s) => s.slotKind === 'climb' && !s.isHiddenSlot);
    const floorSlots = allSlots.filter((s) => s.slotKind === 'floor_hazard');

    const assignTrapsToSlot = (
      slot: TowerTrapPlatform,
      pool: TowerTrapKind[],
      mixChance: number,
    ) => {
      const filteredPool = slot.isMovingSlot
        ? pool.filter((t) => !MOTION_TRAPS.has(t))
        : pool;
      const primary = filteredPool[Math.floor(Math.random() * filteredPool.length)];
      const picks: TowerTrapKind[] = [primary];

      if (Math.random() < mixChance) {
        const extraPool = pool.filter((u) => !picks.includes(u) && !MOTION_TRAPS.has(u));
        if (extraPool.length > 0) {
          picks.push(extraPool[Math.floor(Math.random() * extraPool.length)]);
        }
      }

      let motionMode: PlatformMotionMode = slot.isMovingSlot ? 'moving' : 'normal';
      const hazards: TrapHazardKind[] = [];
      for (const t of picks) {
        if (MOTION_TRAPS.has(t)) {
          if (!slot.isMovingSlot && motionMode === 'normal') {
            motionMode = t as PlatformMotionMode;
          }
        } else {
          const hz = t as TrapHazardKind;
          if (!hazards.includes(hz)) hazards.push(hz);
        }
      }
      if (motionMode === 'normal' && hazards.length === 0) {
        hazards.push(diffProfile.arenaPool[0]);
      }
      applyTrapConfigToSlot(slot, motionMode, hazards);
    };

    // 2. Per-tower difficulty trap ratio across branching climb platforms
    if (climbSlots.length > 0) {
      const trapCount = Math.round(climbSlots.length * diffProfile.trapRatio);
      const order = shuffleIndexList(climbSlots.length);
      for (let i = 0; i < order.length; i++) {
        const slot = climbSlots[order[i]];
        if (i < trapCount) {
          assignTrapsToSlot(slot, diffProfile.climbPool, diffProfile.mixChance);
        } else {
          applyTrapConfigToSlot(slot, slot.isMovingSlot ? 'moving' : 'normal', []);
        }
      }
    }

    // 3. Per-tower difficulty trap ratio across arena floor pads
    if (floorSlots.length > 0) {
      const floorTrapCount = Math.round(floorSlots.length * diffProfile.trapRatio);
      const order = shuffleIndexList(floorSlots.length);
      for (let i = 0; i < order.length; i++) {
        const slot = floorSlots[order[i]];
        if (i < floorTrapCount) {
          assignTrapsToSlot(
            slot,
            diffProfile.arenaPool,
            diffProfile.mixChance * 0.85,
          );
        } else {
          applyTrapConfigToSlot(slot, 'normal', []);
        }
      }
    }
  };

  // Initialize distinct randomized traps & branching paths on every tower floor 1..6
  for (const altar of BOSS_ALTARS) {
    for (let floor = 1; floor <= 6; floor++) {
      randomizeFloorTraps(altar.id, floor);
    }
  }

  const deactivateTrapSlot = (s: TowerTrapPlatform) => {
    s.deltaX = 0;
    s.deltaZ = 0;
    s.deltaRotY = 0;
    s.prevX = s.platformGroup.position.x;
    s.prevZ = s.platformGroup.position.z;
    s.prevRotY = s.platformGroup.rotation.y;
    s.collider.cx = s.prevX;
    s.collider.cz = s.prevZ;
    s.collider.rotY = s.prevRotY;

    if (s.motionMode === 'bouncing') {
      s.bounceCooldown = 0;
      s.bounceRecoil = 0;
      if (s.bounceCap) s.bounceCap.position.y = 0.16;
    } else if (s.motionMode === 'falling_platform') {
      s.fallState = 'idle';
      s.fallTimer = 0;
      s.fallOffset = 0;
      s.fallVel = 0;
      s.platformGroup.visible = true;
      s.platformGroup.position.y = s.baseTopY;
      s.slabMesh.position.x = 0;
      s.slabMesh.material = trapFallMat;
      s.collider.minY = s.baseTopY - s.slabThickness;
      s.collider.maxY = s.baseTopY;
    } else if (s.motionMode === 'shrinking') {
      s.shrinkVanished = false;
      s.shrinkTimer = 0;
      s.shrinkGrace = 0;
      s.shrinkScale = 1.0;
      s.platformGroup.visible = true;
      s.slabMesh.scale.set(s.baseW, s.slabThickness, s.baseD);
      s.trimMesh.scale.set(s.baseW * 0.78, 0.08, s.baseD * 0.78);
      s.collider.halfW = s.baseHalfW;
      s.collider.halfD = s.baseHalfD;
      s.collider.minY = s.baseTopY - s.slabThickness;
      s.collider.maxY = s.baseTopY;
    }

    if (s.hazards.has('spikes') && s.spikeRing && s.spikeMeshes) {
      s.spikeHitCooldown = 0;
      s.spikeCycle = (s.stepIndex * 0.55) % 1.5;
      s.spikeRing.material = trapIronMat;
      for (const sm of s.spikeMeshes) {
        sm.position.y = -0.32;
      }
    }

    if (s.hazards.has('bomb') && s.bombBody && s.bombFuse && s.bombBlast && s.bombRing) {
      s.bombState = 'ready';
      s.bombTimer = 0;
      s.bombBody.visible = true;
      s.bombBody.scale.setScalar(1);
      s.bombFuse.visible = true;
      s.bombFuse.scale.setScalar(1);
      s.bombBlast.visible = false;
      s.bombRing.material = trapWarnMat;
    }

    if (s.hazards.has('pusher') && s.pusherMesh && s.pusherCollider) {
      s.pusherHitCooldown = 0;
      s.pusherPhase = 0;
      s.pusherPrevOffset = 0;
      s.pusherMesh.position.x = 0;
      s.pusherCollider.cx = s.collider.cx;
      s.pusherCollider.cz = s.collider.cz;
      s.pusherCollider.rotY = s.collider.rotY;
      s.pusherCollider.minY = s.baseTopY + 0.05;
      s.pusherCollider.maxY = s.baseTopY + 1.08;
    }

    if (s.hazards.has('falling_object') && s.fallingBoulder && s.fallingTargetRing) {
      s.fallingObjCycle = 0;
      s.fallingObjImpacted = false;
      s.fallingBoulder.position.y = 6.2;
      s.fallingTargetRing.material = trapIronMat;
    }

    if (s.hazards.has('gullets') && s.gulletBolt && s.gulletNozzle) {
      s.gulletCycle = 0;
      s.gulletBoltActive = false;
      s.gulletBoltDist = 0;
      s.gulletBolt.visible = false;
      s.gulletNozzle.material = trapWarnMat;
    }

    if (s.hazards.has('pendulum_blade') && s.pendulumArm) {
      s.pendulumHitCooldown = 0;
      s.pendulumArm.rotation.z = 0;
    }

    if (s.hazards.has('frost_vent') && s.frostPlume && s.frostRing) {
      s.frostHitCooldown = 0;
      s.frostCycle = 0;
      s.frostPlume.visible = false;
      s.frostRing.material = trapShrinkMat;
    }

    if (s.hazards.has('poison_spore') && s.sporeCloud && s.sporePod && s.sporeRing) {
      s.sporeState = 'idle';
      s.sporeTimer = 0;
      s.sporeHitCooldown = 0;
      s.sporeCloud.visible = false;
      s.sporePod.scale.setScalar(1);
      s.sporeRing.material = trapBounceMat;
    }

    if (s.hazards.has('thorny_snare') && s.snareRing && s.snareClaws) {
      s.snareHitCooldown = 0;
      s.snareCycle = 0;
      s.snareRing.material = trapBriarMat;
      for (const claw of s.snareClaws) {
        claw.position.y = -0.3;
      }
    }

    if (s.hazards.has('saw_blade') && s.sawDisc) {
      s.sawHitCooldown = 0;
      s.sawDisc.position.x = 0;
    }

    if (s.hazards.has('laser_sweeper')) {
      s.laserHitCooldown = 0;
    }

    s.isDormant = true;
  };

  const updateTowerTraps = (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isGrounded: boolean,
    isDead: boolean,
  ): TowerTrapTickResult => {
    const out: TowerTrapTickResult = {
      carryDx: 0,
      carryDz: 0,
      bounceVy: 0,
      pushX: 0,
      pushZ: 0,
      slowFactor: 1,
      hitDamage: 0,
      knockX: 0,
      knockY: 0,
      knockZ: 0,
    };

    // Determine exact tower & floor (1..6) player is inside, plus exterior proximity for doorway peeking
    let activeBossType: BossType | null = null;
    let activeFloor = 0;
    let activeLocalFloorY = 0;
    let peekBossType: BossType | null = null;
    let peekFloor = 0;

    for (const altar of BOSS_ALTARS) {
      const baseY = getTowerBaseY(altar);
      const roofY = getTowerRooftopY(altar);
      const sq = isTowerSquare(altar.id);
      const insideXZ = sq
        ? Math.abs(playerPos.x - altar.x) <= TOWER_SQUARE_HALF + 0.5 &&
          Math.abs(playerPos.z - altar.z) <= TOWER_SQUARE_HALF + 0.5
        : Math.hypot(playerPos.x - altar.x, playerPos.z - altar.z) <= TOWER_CIRCULAR_RADIUS + 0.5;

      if (insideXZ && playerPos.y >= baseY - 1.5 && playerPos.y < roofY - 0.15) {
        const heightAboveBase = Math.max(0, playerPos.y - baseY);
        const floor = Math.min(
          TOWER_FLOORS - 1,
          Math.floor(
            Math.max(0, heightAboveBase - (TOWER_SLAB_THICKNESS - 0.15)) /
              TOWER_FLOOR_HEIGHT,
          ) + 1,
        );
        activeBossType = altar.id;
        activeFloor = floor;
        activeLocalFloorY = heightAboveBase - (floor - 1) * TOWER_FLOOR_HEIGHT;
        break;
      }

      // If on rooftop hatch looking down, show F6
      if (insideXZ && playerPos.y >= roofY - 0.15 && playerPos.y <= roofY + 8.0) {
        peekBossType = altar.id;
        peekFloor = 6;
        break;
      }

      // If approaching ground-floor entrance gate from outside, show ONLY that tower's F1 so doorway isn't empty
      if (playerPos.y < baseY + 14.0) {
        const tierExtent = getTowerTierWallExtent(altar.id, 0);
        const distXZ = sq
          ? Math.max(Math.abs(playerPos.x - altar.x), Math.abs(playerPos.z - altar.z))
          : Math.hypot(playerPos.x - altar.x, playerPos.z - altar.z);
        if (distXZ <= tierExtent + 28.0) {
          peekBossType = altar.id;
          peekFloor = 1;
        }
      }
    }

    // Per-floor interior visibility culling (zero allocations)
    const showLowerAdj = activeBossType !== null && activeFloor > 1 && activeLocalFloorY < 7.5;
    const showUpperAdj = activeBossType !== null && activeFloor < 6 && activeLocalFloorY > TOWER_FLOOR_HEIGHT - 8.5;
    for (const [key, grp] of floorInteriorGroups) {
      let shouldShow = false;
      if (activeBossType !== null) {
        if (key === floorKey(activeBossType, activeFloor)) shouldShow = true;
        else if (showLowerAdj && key === floorKey(activeBossType, activeFloor - 1)) shouldShow = true;
        else if (showUpperAdj && key === floorKey(activeBossType, activeFloor + 1)) shouldShow = true;
      } else if (peekBossType !== null && key === floorKey(peekBossType, peekFloor)) {
        shouldShow = true;
      }
      if (grp.visible !== shouldShow) {
        grp.visible = shouldShow;
      }
    }

    // Animate unlocked Wind-Lifts on player's active floor (zero allocations)
    if (activeBossType && activeFloor >= 1) {
      for (let i = 0; i < windLiftRuntimes.length; i++) {
        const w = windLiftRuntimes[i];
        if (!w.unlocked) continue;
        if (w.spot.bossType !== activeBossType || w.spot.sourceFloor !== activeFloor) continue;
        w.innerRingMesh.rotation.z += dt * 3.1;
        w.crystalMesh.rotation.y += dt * 2.4;
        w.crystalMesh.position.y = 1.45 + Math.sin(elapsed * 3.2 + i) * 0.16;
        w.beamMesh.rotation.y -= dt * 1.9;
      }
    }

    // O(active floor) trap iteration — deactivate previous floor once on transition
    const activeKey = activeBossType && activeFloor >= 1 ? floorKey(activeBossType, activeFloor) : '';
    if (activeKey !== lastActiveTrapKey) {
      if (lastActiveTrapKey) {
        const prevSlots = slotsByFloor.get(lastActiveTrapKey);
        if (prevSlots) {
          for (let i = 0; i < prevSlots.length; i++) {
            const ps = prevSlots[i];
            if (!ps.isHiddenSlot && !ps.isDormant) {
              deactivateTrapSlot(ps);
            }
          }
        }
      }
      lastActiveTrapKey = activeKey;
    }

    if (!activeKey) return out;
    const activeSlots = slotsByFloor.get(activeKey);
    if (!activeSlots) return out;

    const pRad = 0.34;
    for (let i = 0; i < activeSlots.length; i++) {
      const s = activeSlots[i];
      if (s.isHiddenSlot) continue;

      const towerProfile = TOWER_DIFFICULTY_PROFILES[s.bossType];
      const floorStepDt = dt * towerProfile.speedMult * (1 + (s.floor - 1) * 0.05);
      const slotDmg = towerProfile.damagePct;

      s.isDormant = false;
      s.prevX = s.platformGroup.position.x;
      s.prevZ = s.platformGroup.position.z;
      s.prevRotY = s.platformGroup.rotation.y;

      // 1. Moving platform slot update
      if (s.motionMode === 'moving') {
        const sv = Math.sin(elapsed * s.moveSpeed + s.movePhase);
        const nx = s.baseX + s.ampX * sv;
        const nz = s.baseZ + s.ampZ * sv;
        s.deltaX = nx - s.prevX;
        s.deltaZ = nz - s.prevZ;
        s.platformGroup.position.x = nx;
        s.platformGroup.position.z = nz;
        s.collider.cx = nx;
        s.collider.cz = nz;
      } else {
        s.deltaX = 0;
        s.deltaZ = 0;
      }

      // 2. Rotating platform update
      if (s.motionMode === 'rotating') {
        const nextRot = s.prevRotY + s.rotSpeed * dt;
        s.deltaRotY = nextRot - s.prevRotY;
        s.platformGroup.rotation.y = nextRot;
        s.collider.rotY = nextRot;
      } else {
        s.deltaRotY = 0;
      }

      // 3. Falling platform update
      if (s.motionMode === 'falling_platform') {
        if (s.fallState === 'shaking') {
          s.fallTimer -= dt;
          s.slabMesh.position.x = Math.sin(elapsed * 48) * 0.08;
          s.slabMesh.material = trapWarnMat;
          if (s.fallTimer <= 0) {
            s.fallState = 'falling';
            s.fallVel = 0;
            s.slabMesh.position.x = 0;
          }
        } else if (s.fallState === 'falling') {
          s.fallVel += 22.0 * dt;
          s.fallOffset += s.fallVel * dt;
          s.platformGroup.position.y = s.baseTopY - s.fallOffset;
          if (s.fallOffset > 0.65) {
            s.collider.minY = -9999;
            s.collider.maxY = -9999;
          } else {
            s.collider.minY = s.platformGroup.position.y - s.slabThickness;
            s.collider.maxY = s.platformGroup.position.y;
          }
          if (s.fallOffset >= 9.5) {
            s.platformGroup.visible = false;
            s.fallState = 'respawning';
            s.fallTimer = 2.0;
          }
        } else if (s.fallState === 'respawning') {
          s.fallTimer -= dt;
          if (s.fallTimer <= 0) {
            s.fallState = 'idle';
            s.fallOffset = 0;
            s.platformGroup.visible = true;
            s.platformGroup.position.y = s.baseTopY;
            s.slabMesh.material = trapFallMat;
            s.collider.minY = s.baseTopY - s.slabThickness;
            s.collider.maxY = s.baseTopY;
          }
        }
      }

      // 4. Shrinking platform update
      if (s.motionMode === 'shrinking') {
        if (s.shrinkVanished) {
          s.shrinkTimer -= dt;
          if (s.shrinkTimer <= 0) {
            s.shrinkVanished = false;
            s.shrinkScale = 1.0;
            s.platformGroup.visible = true;
            s.slabMesh.scale.set(s.baseW, s.slabThickness, s.baseD);
            s.trimMesh.scale.set(s.baseW * 0.78, 0.08, s.baseD * 0.78);
            s.collider.halfW = s.baseHalfW;
            s.collider.halfD = s.baseHalfD;
            s.collider.minY = s.baseTopY - s.slabThickness;
            s.collider.maxY = s.baseTopY;
          }
        } else if (s.shrinkGrace <= 0 && s.shrinkScale < 1.0) {
          s.shrinkScale = Math.min(1.0, s.shrinkScale + dt * 0.42);
          s.slabMesh.scale.set(s.baseW * s.shrinkScale, s.slabThickness, s.baseD * s.shrinkScale);
          s.trimMesh.scale.set(s.baseW * 0.78 * s.shrinkScale, 0.08, s.baseD * 0.78 * s.shrinkScale);
          s.collider.halfW = s.baseHalfW * s.shrinkScale;
          s.collider.halfD = s.baseHalfD * s.shrinkScale;
        }
        s.shrinkGrace = Math.max(0, s.shrinkGrace - dt);
      }

      // 5. Bouncing cap recoil
      if (s.motionMode === 'bouncing' && s.bounceCap) {
        s.bounceCooldown = Math.max(0, s.bounceCooldown - dt);
        s.bounceRecoil = THREE.MathUtils.damp(s.bounceRecoil, 0, 14, dt);
        s.bounceCap.position.y = 0.16 + s.bounceRecoil * 0.22;
      }

      // Check if player is currently standing on this platform
      const curTopY = s.collider.maxY;
      const dxP = playerPos.x - s.collider.cx;
      const dzP = playerPos.z - s.collider.cz;
      const cosR = Math.cos(s.collider.rotY);
      const sinR = Math.sin(s.collider.rotY);
      const localX = dxP * cosR - dzP * sinR;
      const localZ = dxP * sinR + dzP * cosR;
      const onFootprint =
        curTopY > -9000 &&
        Math.abs(localX) < s.collider.halfW + pRad &&
        Math.abs(localZ) < s.collider.halfD + pRad;
      const standingOn =
        !isDead &&
        isGrounded &&
        onFootprint &&
        Math.abs(playerPos.y - curTopY) < 0.34;

      if (standingOn) {
        if (s.motionMode === 'moving') {
          out.carryDx += s.deltaX;
          out.carryDz += s.deltaZ;
        }
        if (s.motionMode === 'rotating' && Math.abs(s.deltaRotY) > 0.00001) {
          const cD = Math.cos(s.deltaRotY);
          const sD = Math.sin(s.deltaRotY);
          const nx = dxP * cD + dzP * sD;
          const nz = -dxP * sD + dzP * cD;
          out.carryDx += nx - dxP;
          out.carryDz += nz - dzP;
        }
        if (s.motionMode === 'bouncing' && s.bounceCooldown <= 0) {
          s.bounceCooldown = 0.32;
          s.bounceRecoil = 1.0;
          out.bounceVy = Math.max(out.bounceVy, 12.8);
        }
        if (s.motionMode === 'falling_platform' && s.fallState === 'idle') {
          s.fallState = 'shaking';
          s.fallTimer = 0.55;
        }
        if (s.motionMode === 'shrinking' && !s.shrinkVanished) {
          s.shrinkGrace = 0.45;
          s.shrinkScale = Math.max(0.18, s.shrinkScale - dt * 0.56);
          s.slabMesh.scale.set(s.baseW * s.shrinkScale, s.slabThickness, s.baseD * s.shrinkScale);
          s.trimMesh.scale.set(s.baseW * 0.78 * s.shrinkScale, 0.08, s.baseD * 0.78 * s.shrinkScale);
          s.collider.halfW = s.baseHalfW * s.shrinkScale;
          s.collider.halfD = s.baseHalfD * s.shrinkScale;
          if (s.shrinkScale <= 0.22) {
            s.shrinkVanished = true;
            s.shrinkTimer = 2.1;
            s.platformGroup.visible = false;
            s.collider.minY = -9999;
            s.collider.maxY = -9999;
          }
        }
      }

      // 6. Hazard: Spikes (Deer Tower)
      if (s.hazards.has('spikes') && s.platformGroup.visible && s.spikeRing && s.spikeMeshes) {
        s.spikeHitCooldown = Math.max(0, s.spikeHitCooldown - dt);
        s.spikeCycle = (s.spikeCycle + floorStepDt) % 3.8;
        let spikeH = -0.32;
        const extended = s.spikeCycle >= 2.35;
        if (extended) {
          spikeH = 0.28;
          s.spikeRing.material = trapDangerMat;
        } else if (s.spikeCycle >= 1.75) {
          spikeH = -0.08 + Math.sin(elapsed * 32) * 0.03;
          s.spikeRing.material = trapWarnMat;
        } else {
          s.spikeRing.material = trapIronMat;
        }
        for (const sm of s.spikeMeshes) {
          sm.position.y = spikeH;
        }
        if (
          !isDead &&
          extended &&
          s.spikeHitCooldown <= 0 &&
          Math.abs(localX) < 1.32 &&
          Math.abs(localZ) < 1.32 &&
          playerPos.y >= curTopY - 0.25 &&
          playerPos.y <= curTopY + 0.95
        ) {
          s.spikeHitCooldown = 0.85;
          out.hitDamage = Math.max(out.hitDamage, slotDmg);
          const dist = Math.hypot(dxP, dzP) || 1;
          out.knockX += (dxP / dist) * 3.8;
          out.knockZ += (dzP / dist) * 3.8;
          out.knockY = Math.max(out.knockY, 5.4);
        }
      }

      // 7. Hazard: Bomb (Golem Tower)
      if (s.hazards.has('bomb') && s.platformGroup.visible && s.bombBody && s.bombFuse && s.bombBlast && s.bombRing) {
        if (s.bombState === 'ready') {
          s.bombFuse.scale.setScalar(0.9 + Math.sin(elapsed * 6) * 0.15);
          if (
            !isDead &&
            Math.hypot(dxP, dzP) < 2.25 &&
            Math.abs(playerPos.y - curTopY) < 1.8
          ) {
            s.bombState = 'armed';
            s.bombTimer = 0.85 / towerProfile.speedMult;
          }
        } else if (s.bombState === 'armed') {
          s.bombTimer -= dt;
          const pulse = 1.0 + Math.sin(elapsed * 36) * 0.22;
          s.bombBody.scale.setScalar(pulse);
          s.bombRing.material = trapDangerMat;
          if (s.bombTimer <= 0) {
            s.bombState = 'exploding';
            s.bombTimer = 0.32;
            s.bombBody.visible = false;
            s.bombFuse.visible = false;
            s.bombBlast.visible = true;
            s.bombBlast.scale.setScalar(0.5);
            if (
              !isDead &&
              Math.hypot(dxP, dzP) < 2.75 &&
              Math.abs(playerPos.y - curTopY) < 2.2
            ) {
              out.hitDamage = Math.max(out.hitDamage, slotDmg);
              const dist = Math.hypot(dxP, dzP) || 1;
              out.knockX += (dxP / dist) * 6.2;
              out.knockZ += (dzP / dist) * 6.2;
              out.knockY = Math.max(out.knockY, 6.2);
            }
          }
        } else if (s.bombState === 'exploding') {
          s.bombTimer -= dt;
          const prog = 1 - Math.max(0, s.bombTimer / 0.32);
          s.bombBlast.scale.setScalar(0.5 + prog * 2.2);
          if (s.bombTimer <= 0) {
            s.bombState = 'cooldown';
            s.bombTimer = 3.2;
            s.bombBlast.visible = false;
          }
        } else if (s.bombState === 'cooldown') {
          s.bombTimer -= floorStepDt;
          if (s.bombTimer <= 0) {
            s.bombState = 'ready';
            s.bombBody.visible = true;
            s.bombBody.scale.setScalar(1);
            s.bombFuse.visible = true;
            s.bombRing.material = trapWarnMat;
          }
        }
      }

      // 8. Hazard: Pusher Obstacle (Golem Tower)
      if (s.pusherCollider) {
        if (s.hazards.has('pusher') && s.platformGroup.visible && s.pusherMesh) {
          s.pusherHitCooldown = Math.max(0, s.pusherHitCooldown - dt);
          s.pusherPhase += floorStepDt * 2.35;
          const amp = Math.max(0.7, s.collider.halfW - 0.55);
          const offset = Math.sin(s.pusherPhase) * amp;
          const offsetVel = (offset - s.pusherPrevOffset) / Math.max(dt, 0.001);
          s.pusherPrevOffset = offset;

          s.pusherMesh.position.x = offset;
          const worldCos = Math.cos(s.collider.rotY);
          const worldSin = Math.sin(s.collider.rotY);
          const px = s.collider.cx + offset * worldCos;
          const pz = s.collider.cz - offset * worldSin;
          s.pusherCollider.cx = px;
          s.pusherCollider.cz = pz;
          s.pusherCollider.rotY = s.collider.rotY;
          s.pusherCollider.minY = curTopY + 0.05;
          s.pusherCollider.maxY = curTopY + 1.08;

          if (
            !isDead &&
            playerPos.y >= curTopY - 0.1 &&
            playerPos.y <= curTopY + 1.35 &&
            Math.abs(localX - offset) < 0.92 &&
            Math.abs(localZ) < 0.88
          ) {
            const dirSign = offsetVel >= 0 ? 1 : -1;
            out.pushX += worldCos * dirSign * 6.5 * dt;
            out.pushZ += -worldSin * dirSign * 6.5 * dt;
            if (s.pusherHitCooldown <= 0) {
              s.pusherHitCooldown = 0.35;
              out.knockX += worldCos * dirSign * 5.2;
              out.knockZ += -worldSin * dirSign * 5.2;
            }
          }
        } else {
          s.pusherCollider.minY = -9999;
          s.pusherCollider.maxY = -9999;
        }
      }

      // 9. Hazard: Falling Object (Tree Tower)
      if (s.hazards.has('falling_object') && s.fallingBoulder && s.fallingTargetRing) {
        s.fallingObjCycle = (s.fallingObjCycle + floorStepDt) % 3.6;
        if (s.fallingObjCycle < 1.55) {
          s.fallingBoulder.position.y = 6.2;
          s.fallingTargetRing.material = trapIronMat;
          s.fallingObjImpacted = false;
        } else if (s.fallingObjCycle < 2.35) {
          s.fallingBoulder.position.y = 6.2 - Math.sin(elapsed * 28) * 0.12;
          s.fallingTargetRing.material = trapDangerMat;
          s.fallingObjImpacted = false;
        } else if (s.fallingObjCycle < 2.75) {
          const dropT = (s.fallingObjCycle - 2.35) / 0.4;
          s.fallingBoulder.position.y = THREE.MathUtils.lerp(6.2, 0.68, dropT * dropT);
          s.fallingTargetRing.material = trapDangerMat;
          if (dropT > 0.72 && !s.fallingObjImpacted) {
            s.fallingObjImpacted = true;
            if (
              !isDead &&
              Math.hypot(playerPos.x - s.baseX, playerPos.z - s.baseZ) < 1.65 &&
              playerPos.y >= s.baseTopY - 0.25 &&
              playerPos.y <= s.baseTopY + 1.8
            ) {
              out.hitDamage = Math.max(out.hitDamage, slotDmg);
              const d = Math.hypot(playerPos.x - s.baseX, playerPos.z - s.baseZ) || 1;
              out.knockX += ((playerPos.x - s.baseX) / d) * 4.6;
              out.knockZ += ((playerPos.z - s.baseZ) / d) * 4.6;
              out.knockY = Math.max(out.knockY, 3.8);
            }
          }
        } else {
          const riseT = (s.fallingObjCycle - 2.75) / 0.85;
          s.fallingBoulder.position.y = THREE.MathUtils.lerp(0.68, 6.2, riseT);
          s.fallingTargetRing.material = trapWarnMat;
        }
      }

      // 10. Hazard: Gullets (Tree Tower)
      if (s.hazards.has('gullets') && s.gulletNozzle && s.gulletBolt) {
        s.gulletCycle = (s.gulletCycle + floorStepDt) % 2.7;
        if (s.gulletCycle < 0.55) {
          s.gulletNozzle.material = trapDangerMat;
          s.gulletBoltActive = false;
          s.gulletBolt.visible = false;
        } else {
          if (!s.gulletBoltActive && s.gulletCycle < 0.75) {
            s.gulletBoltActive = true;
            s.gulletBoltDist = 0.5;
            s.gulletBolt.visible = true;
          }
          s.gulletNozzle.material = trapWarnMat;
          if (s.gulletBoltActive) {
            s.gulletBoltDist += 10.2 * towerProfile.speedMult * dt;
            s.gulletBolt.position.set(
              s.gulletDirX * s.gulletBoltDist,
              0.96,
              s.gulletDirZ * s.gulletBoltDist,
            );
            const wx = s.gulletStartX + s.gulletDirX * s.gulletBoltDist;
            const wy = s.baseTopY + 0.96;
            const wz = s.gulletStartZ + s.gulletDirZ * s.gulletBoltDist;
            if (
              !isDead &&
              Math.hypot(playerPos.x - wx, playerPos.z - wz) < 0.82 &&
              Math.abs(playerPos.y + 0.85 - wy) < 1.05
            ) {
              s.gulletBoltActive = false;
              s.gulletBolt.visible = false;
              out.hitDamage = Math.max(out.hitDamage, slotDmg);
              out.knockX += s.gulletDirX * 4.8;
              out.knockZ += s.gulletDirZ * 4.8;
              out.knockY = Math.max(out.knockY, 3.0);
            } else if (s.gulletBoltDist > 8.6) {
              s.gulletBoltActive = false;
              s.gulletBolt.visible = false;
            }
          }
        }
      }

      // 11. Hazard: Pendulum Blade (Deer Tower)
      if (s.hazards.has('pendulum_blade') && s.platformGroup.visible && s.pendulumArm) {
        s.pendulumHitCooldown = Math.max(0, s.pendulumHitCooldown - dt);
        s.pendulumPhase += floorStepDt * 2.15;
        const swingAngle = Math.sin(s.pendulumPhase) * 0.92;
        s.pendulumArm.rotation.z = swingAngle;
        const bladeLocalX = Math.sin(swingAngle) * 2.35;
        const bladeLocalY = 3.15 - Math.cos(swingAngle) * 2.35;
        if (
          !isDead &&
          s.pendulumHitCooldown <= 0 &&
          Math.abs(localX - bladeLocalX) < 0.85 &&
          Math.abs(localZ) < 0.72 &&
          playerPos.y + 1.0 >= curTopY + bladeLocalY - 0.55 &&
          playerPos.y <= curTopY + bladeLocalY + 0.55
        ) {
          s.pendulumHitCooldown = 0.75;
          out.hitDamage = Math.max(out.hitDamage, slotDmg);
          const swingSign = Math.cos(s.pendulumPhase) >= 0 ? 1 : -1;
          const worldCos = Math.cos(s.collider.rotY);
          const worldSin = Math.sin(s.collider.rotY);
          out.knockX += worldCos * swingSign * 5.2;
          out.knockZ += -worldSin * swingSign * 5.2;
          out.knockY = Math.max(out.knockY, 4.4);
        }
      }

      // 12. Hazard: Frost Vent (Deer Tower)
      if (s.hazards.has('frost_vent') && s.platformGroup.visible && s.frostCore && s.frostPlume && s.frostRing) {
        s.frostHitCooldown = Math.max(0, s.frostHitCooldown - dt);
        s.frostCycle = (s.frostCycle + floorStepDt) % 3.6;
        s.frostCore.rotation.y += dt * 3.0;
        const erupting = s.frostCycle >= 2.35;
        const charging = s.frostCycle >= 1.65 && !erupting;
        s.frostPlume.visible = erupting;
        if (erupting) {
          s.frostRing.material = trapDangerMat;
          s.frostPlume.rotation.y += dt * 8.0;
          if (
            !isDead &&
            Math.hypot(localX, localZ) < 1.38 &&
            playerPos.y >= curTopY - 0.2 &&
            playerPos.y <= curTopY + 3.4
          ) {
            out.slowFactor = Math.min(out.slowFactor, 0.65);
            if (s.frostHitCooldown <= 0) {
              s.frostHitCooldown = 0.85;
              out.hitDamage = Math.max(out.hitDamage, slotDmg);
              out.bounceVy = Math.max(out.bounceVy, 11.0);
              const dist = Math.hypot(dxP, dzP) || 1;
              out.knockX += (dxP / dist) * 4.5;
              out.knockZ += (dzP / dist) * 4.5;
            }
          }
        } else if (charging) {
          s.frostRing.material = trapWarnMat;
          s.frostCore.scale.setScalar(1.0 + Math.sin(elapsed * 28) * 0.18);
        } else {
          s.frostRing.material = trapShrinkMat;
          s.frostCore.scale.setScalar(1);
        }
      }

      // 13. Hazard: Poison Spore Pod (Tree Tower)
      if (s.hazards.has('poison_spore') && s.platformGroup.visible && s.sporePod && s.sporeCloud && s.sporeRing) {
        s.sporeHitCooldown = Math.max(0, s.sporeHitCooldown - dt);
        if (s.sporeState === 'idle') {
          s.sporePod.scale.setScalar(1 + Math.sin(elapsed * 3.2) * 0.06);
          if (
            !isDead &&
            Math.hypot(dxP, dzP) < 2.3 &&
            Math.abs(playerPos.y - curTopY) < 1.8
          ) {
            s.sporeState = 'swelling';
            s.sporeTimer = 0.75 / towerProfile.speedMult;
            s.sporeRing.material = trapWarnMat;
          }
        } else if (s.sporeState === 'swelling') {
          s.sporeTimer -= dt;
          s.sporePod.scale.setScalar(1.25 + Math.sin(elapsed * 32) * 0.18);
          s.sporeRing.material = trapDangerMat;
          if (s.sporeTimer <= 0) {
            s.sporeState = 'cloud';
            s.sporeTimer = 2.0;
            s.sporeCloud.visible = true;
            s.sporeCloud.scale.setScalar(0.8);
          }
        } else if (s.sporeState === 'cloud') {
          s.sporeTimer -= dt;
          const t = 1 - Math.max(0, s.sporeTimer / 2.0);
          const cloudR = 1.6 + Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5) * 1.05;
          s.sporeCloud.scale.setScalar(cloudR);
          s.sporeCloud.rotation.y += dt * 1.8;
          if (
            !isDead &&
            s.sporeHitCooldown <= 0 &&
            Math.hypot(dxP, dzP) < cloudR + 0.35 &&
            playerPos.y >= curTopY - 0.3 &&
            playerPos.y <= curTopY + 2.35
          ) {
            s.sporeHitCooldown = 0.75;
            out.hitDamage = Math.max(out.hitDamage, slotDmg);
            const dist = Math.hypot(dxP, dzP) || 1;
            out.knockX += (dxP / dist) * 3.8;
            out.knockZ += (dzP / dist) * 3.8;
          }
          if (s.sporeTimer <= 0) {
            s.sporeState = 'cooldown';
            s.sporeTimer = 2.4;
            s.sporeCloud.visible = false;
            s.sporePod.scale.setScalar(0.65);
            s.sporeRing.material = trapIronMat;
          }
        } else {
          s.sporeTimer -= floorStepDt;
          if (s.sporeTimer <= 0) {
            s.sporeState = 'idle';
            s.sporePod.scale.setScalar(1);
            s.sporeRing.material = trapBounceMat;
          }
        }
      }

      // 14. Hazard: Thorny Snare (Tree Tower)
      if (s.hazards.has('thorny_snare') && s.platformGroup.visible && s.snareRing && s.snareClaws) {
        s.snareHitCooldown = Math.max(0, s.snareHitCooldown - dt);
        s.snareCycle = (s.snareCycle + floorStepDt) % 3.5;
        const snapped = s.snareCycle >= 2.05;
        const arming = s.snareCycle >= 1.4 && !snapped;
        const clawY = snapped ? 0.45 : arming ? 0.05 : -0.3;
        for (const claw of s.snareClaws) {
          claw.position.y = clawY;
        }
        s.snareRing.material = snapped
          ? trapDangerMat
          : arming
            ? trapWarnMat
            : trapBriarMat;
        if (
          !isDead &&
          snapped &&
          Math.hypot(localX, localZ) < 1.55 &&
          playerPos.y >= curTopY - 0.25 &&
          playerPos.y <= curTopY + 1.2
        ) {
          out.slowFactor = Math.min(out.slowFactor, 0.42);
          if (s.snareHitCooldown <= 0) {
            s.snareHitCooldown = 0.85;
            out.hitDamage = Math.max(out.hitDamage, slotDmg);
          }
        }
      }

      // 15. Hazard: Saw Blade Track (Golem Tower)
      if (s.hazards.has('saw_blade') && s.platformGroup.visible && s.sawDisc) {
        s.sawHitCooldown = Math.max(0, s.sawHitCooldown - dt);
        s.sawPhase += floorStepDt * 2.5;
        const amp = Math.max(0.75, s.collider.halfW - 0.45);
        const sawX = Math.sin(s.sawPhase) * amp;
        s.sawDisc.position.x = sawX;
        s.sawDisc.rotation.y += dt * 16.0;
        if (
          !isDead &&
          s.sawHitCooldown <= 0 &&
          Math.abs(localX - sawX) < 0.88 &&
          Math.abs(localZ) < 0.65 &&
          playerPos.y >= curTopY - 0.2 &&
          playerPos.y <= curTopY + 1.35
        ) {
          s.sawHitCooldown = 0.7;
          out.hitDamage = Math.max(out.hitDamage, slotDmg);
          const dirSign = Math.cos(s.sawPhase) >= 0 ? 1 : -1;
          const worldCos = Math.cos(s.collider.rotY);
          const worldSin = Math.sin(s.collider.rotY);
          out.knockX += worldCos * dirSign * 5.6;
          out.knockZ += -worldSin * dirSign * 5.6;
          out.knockY = Math.max(out.knockY, 4.6);
        }
      }

      // 16. Hazard: Laser Sweeper Prism (Golem Tower)
      if (s.hazards.has('laser_sweeper') && s.platformGroup.visible && s.laserBeam) {
        s.laserHitCooldown = Math.max(0, s.laserHitCooldown - dt);
        s.laserAngle += floorStepDt * 1.95;
        s.laserBeam.rotation.y = s.laserAngle;
        const beamCos = Math.cos(s.laserAngle);
        const beamSin = Math.sin(s.laserAngle);
        const proj = localX * beamCos - localZ * beamSin;
        const perp = Math.abs(localX * beamSin + localZ * beamCos);
        if (
          !isDead &&
          s.laserHitCooldown <= 0 &&
          Math.abs(proj) < 2.25 &&
          perp < 0.48 &&
          playerPos.y >= curTopY - 0.15 &&
          playerPos.y <= curTopY + 1.05
        ) {
          s.laserHitCooldown = 0.75;
          out.hitDamage = Math.max(out.hitDamage, slotDmg);
          const d = Math.hypot(dxP, dzP) || 1;
          out.knockX += (dxP / d) * 5.2;
          out.knockZ += (dzP / d) * 5.2;
          out.knockY = Math.max(out.knockY, 4.2);
        }
      }
    }

    return out;
  };

  const syncTowerShortcuts = (shortcuts: Record<BossType, number>): void => {
    for (let i = 0; i < windLiftRuntimes.length; i++) {
      const w = windLiftRuntimes[i];
      const unlocked = (shortcuts[w.spot.bossType] ?? 0) >= w.spot.targetFloor;
      w.unlocked = unlocked;
      w.ringMesh.material = unlocked ? w.accentMat : windLiftLockedMat;
      w.innerRingMesh.visible = unlocked;
      w.crystalMesh.material = unlocked ? windLiftActiveCrystalMat : windLiftLockedMat;
      w.beamMesh.visible = unlocked;
    }
  };

  return {
    cameraBlockers,
    dynamicColliders,
    doors,
    movingPlatforms,
    altarSigils,
    randomizeFloorTraps,
    syncTowerShortcuts,
    updateTowerTraps,
  };
}
