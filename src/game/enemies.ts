import * as THREE from 'three';
import type { BuildingManager } from './building';
import { MaterialPalette } from './materials';
import type { ColliderSpatialHash } from './spatial';
import {
  BIOMES,
  BOSS_ALTARS,
  SETTLEMENT_HOMES,
  SETTLEMENT_WINDMILLS,
  TOWER_FLOORS,
  TOWER_FLOOR_HEIGHT,
  TOWER_SLAB_THICKNESS,
  WORLD_PLAYABLE_LIMIT,
  biomeAt,
  getTowerAtPoint,
  getTowerBaseY,
  getTowerFloorSurfaceAt,
  getTowerRooftopY,
  groundHeightAt,
  isTowerSquare,
  riverCenterAtZ,
} from './terrain';
import { BiomeId, BossType, EnemyType, WorldCollider } from './types';

const _enemyBoltOrigin = new THREE.Vector3();
const _enemyBoltTarget = new THREE.Vector3();
const _enemyHitDir = new THREE.Vector3();
const _enemyStreamPos = new THREE.Vector3();
const _enemyQueryBuf: WorldCollider[] = [];
const _enemyColliderBuf: WorldCollider[] = [];

interface ClusterMemberRecord {
  homeX: number;
  homeZ: number;
  homeY?: number;
  towerBoss?: BossType;
  species: EnemyType;
  alive: boolean;
  spawned: boolean;
}

interface WorldCluster {
  x: number;
  z: number;
  biome: BiomeId;
  members: ClusterMemberRecord[];
}

export interface Enemy {
  id: number;
  species: EnemyType;
  biome: BiomeId;
  group: THREE.Group;
  visualRoot: THREE.Group;
  bodyMeshes: THREE.Mesh[];
  wings: THREE.Object3D[];
  legs: THREE.Object3D[];
  segments: THREE.Object3D[];
  tail: THREE.Object3D | null;
  hpBarGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  expValue: number;
  hitRadius: number;
  isFlying: boolean;
  velocity: THREE.Vector3;
  hitFlashTimer: number;
  isFlashing: boolean;
  attackCooldown: number;
  rangedCooldown: number;
  lungeCooldown: number;
  isRoaming: boolean;
  isWaveSpawn: boolean;
  clusterMember?: ClusterMemberRecord;
  homeX: number;
  homeZ: number;
  homeY?: number;
  towerBoss?: BossType;
  wanderX: number;
  wanderZ: number;
  wanderTimer: number;
  retreatTimer: number;
  retreatOriginX: number;
  retreatOriginZ: number;
  retreatTargetX: number;
  retreatTargetZ: number;
  phase: number;
  chillTimer: number;
  chillFactor: number;
  isGrounded: boolean;
  jumpCooldown: number;
  stuckTimer: number;
  unreachableTimer: number;
  lastProgressX: number;
  lastProgressZ: number;
}

interface EnemyProjectile {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  damage: number;
  life: number;
  shooter?: Enemy;
}

interface SpeciesSpec {
  hpMult: number;
  speedMult: number;
  dmgMult: number;
  expBase: number;
  hitRadius: number;
  isFlying: boolean;
  hpBarHeight: number;
  bodyHex: number;
  secondaryHex: number;
  roughness: number;
}

const SPECIES_SPECS: Record<EnemyType, SpeciesSpec> = {
  bat: {
    hpMult: 1.0,
    speedMult: 1.0,
    dmgMult: 1.0,
    expBase: 35,
    hitRadius: 0.48,
    isFlying: true,
    hpBarHeight: 0.56,
    bodyHex: 0x362a42,
    secondaryHex: 0x1d1626,
    roughness: 0.72,
  },
  bird: {
    hpMult: 0.85,
    speedMult: 1.24,
    dmgMult: 0.9,
    expBase: 32,
    hitRadius: 0.48,
    isFlying: true,
    hpBarHeight: 0.62,
    bodyHex: 0x2563eb,
    secondaryHex: 0xf59e0b,
    roughness: 0.66,
  },
  mushroom: {
    hpMult: 1.2,
    speedMult: 0.74,
    dmgMult: 1.0,
    expBase: 38,
    hitRadius: 0.54,
    isFlying: false,
    hpBarHeight: 1.28,
    bodyHex: 0xdc3c3c,
    secondaryHex: 0xf5ebd6,
    roughness: 0.62,
  },
  worms: {
    hpMult: 0.9,
    speedMult: 0.68,
    dmgMult: 0.85,
    expBase: 28,
    hitRadius: 0.55,
    isFlying: false,
    hpBarHeight: 0.72,
    bodyHex: 0x9c6644,
    secondaryHex: 0xd4a373,
    roughness: 0.45,
  },
  dog: {
    hpMult: 1.0,
    speedMult: 1.15,
    dmgMult: 1.0,
    expBase: 35,
    hitRadius: 0.55,
    isFlying: false,
    hpBarHeight: 1.12,
    bodyHex: 0xc98a4b,
    secondaryHex: 0x6b4423,
    roughness: 0.8,
  },
  cat: {
    hpMult: 0.88,
    speedMult: 1.25,
    dmgMult: 0.95,
    expBase: 34,
    hitRadius: 0.5,
    isFlying: false,
    hpBarHeight: 1.05,
    bodyHex: 0xe68a3e,
    secondaryHex: 0xfaf0e6,
    roughness: 0.78,
  },
  fox: {
    hpMult: 0.95,
    speedMult: 1.22,
    dmgMult: 1.05,
    expBase: 40,
    hitRadius: 0.52,
    isFlying: false,
    hpBarHeight: 1.08,
    bodyHex: 0xd95d24,
    secondaryHex: 0xf8f3eb,
    roughness: 0.82,
  },
  wolf: {
    hpMult: 1.35,
    speedMult: 1.18,
    dmgMult: 1.25,
    expBase: 48,
    hitRadius: 0.62,
    isFlying: false,
    hpBarHeight: 1.28,
    bodyHex: 0x64748b,
    secondaryHex: 0xcbd5e1,
    roughness: 0.84,
  },
  bear: {
    hpMult: 2.2,
    speedMult: 0.78,
    dmgMult: 1.5,
    expBase: 72,
    hitRadius: 0.82,
    isFlying: false,
    hpBarHeight: 1.72,
    bodyHex: 0x5c3a21,
    secondaryHex: 0x8c5a37,
    roughness: 0.88,
  },
  monkey: {
    hpMult: 1.05,
    speedMult: 1.12,
    dmgMult: 1.05,
    expBase: 38,
    hitRadius: 0.54,
    isFlying: false,
    hpBarHeight: 1.32,
    bodyHex: 0x7c4d2b,
    secondaryHex: 0xe2b89b,
    roughness: 0.8,
  },
  snake: {
    hpMult: 0.95,
    speedMult: 1.12,
    dmgMult: 1.15,
    expBase: 40,
    hitRadius: 0.56,
    isFlying: false,
    hpBarHeight: 0.8,
    bodyHex: 0x2e7d47,
    secondaryHex: 0xa3e635,
    roughness: 0.36,
  },
  alligator: {
    hpMult: 1.75,
    speedMult: 0.84,
    dmgMult: 1.35,
    expBase: 58,
    hitRadius: 0.76,
    isFlying: false,
    hpBarHeight: 0.98,
    bodyHex: 0x3b5323,
    secondaryHex: 0x6b7f44,
    roughness: 0.58,
  },
  crocodile: {
    hpMult: 2.0,
    speedMult: 0.92,
    dmgMult: 1.48,
    expBase: 68,
    hitRadius: 0.8,
    isFlying: false,
    hpBarHeight: 1.04,
    bodyHex: 0x284d35,
    secondaryHex: 0x587d56,
    roughness: 0.52,
  },
};

export class EnemyManager {
  private scene: THREE.Scene;
  private materials: MaterialPalette;
  private enemies: Enemy[] = [];
  private enemyPools: Partial<Record<EnemyType, Enemy[]>> = {};
  private worldClusters: WorldCluster[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private rangedBoltPool: EnemyProjectile[] = [];
  private nextId = 1;
  private spawnTimer = 0;
  private clusterSyncTimer = 0;
  private wasShouldSpawn = false;
  private activeBodyCollector: THREE.Mesh[] | null = null;
  private activeBodyMatRef: THREE.Material | null = null;

  // Shared procedural primitives & materials for all 13 monster species
  private geometries: THREE.BufferGeometry[] = [];
  private ownMaterials: THREE.Material[] = [];
  private speciesBodyMats: Partial<Record<EnemyType, THREE.MeshStandardMaterial>> = {};
  private speciesSecondaryMats: Partial<Record<EnemyType, THREE.MeshStandardMaterial>> = {};
  private hitFlashMat: THREE.MeshStandardMaterial;
  private unitBox: THREE.BufferGeometry;
  private unitSphere: THREE.BufferGeometry;
  private unitCone: THREE.BufferGeometry;
  private unitCylinder: THREE.BufferGeometry;
  private hpBgGeo: THREE.BufferGeometry;
  private hpFillGeo: THREE.BufferGeometry;
  private rangedBoltGeo: THREE.BufferGeometry;
  private rangedBoltMat: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene, materials: MaterialPalette) {
    this.scene = scene;
    this.materials = materials;

    const track = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };

    this.unitBox = track(new THREE.BoxGeometry(1, 1, 1));
    this.unitSphere = track(new THREE.SphereGeometry(0.5, 10, 8));
    this.unitCone = track(new THREE.ConeGeometry(0.5, 1, 8));
    this.unitCylinder = track(new THREE.CylinderGeometry(0.5, 0.5, 1, 8));
    this.hpBgGeo = track(new THREE.PlaneGeometry(0.84, 0.095));
    this.hpFillGeo = track(new THREE.PlaneGeometry(0.8, 0.065));
    this.rangedBoltGeo = track(new THREE.OctahedronGeometry(0.24, 0));
    this.rangedBoltMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 1.15,
      roughness: 0.25,
    });
    this.hitFlashMat = new THREE.MeshStandardMaterial({
      color: 0xff5a52,
      emissive: 0xff3b30,
      emissiveIntensity: 0.95,
      roughness: 0.4,
    });
    this.ownMaterials.push(this.rangedBoltMat, this.hitFlashMat);

    const tex = this.materials.textures;
    for (const species of Object.keys(SPECIES_SPECS) as EnemyType[]) {
      const spec = SPECIES_SPECS[species];
      const useScales =
        species === 'alligator' ||
        species === 'crocodile' ||
        species === 'snake' ||
        species === 'worms' ||
        species === 'mushroom';
      const bodyMap = useScales ? tex.scales : tex.fur;
      const bodyBump = useScales ? tex.scalesBump : tex.furBump;
      const secondaryMap =
        species === 'bat' ? tex.leather : useScales ? tex.scales : tex.fur;
      const secondaryBump =
        species === 'bat' ? tex.leatherBump : useScales ? tex.scalesBump : tex.furBump;
      const bMat = new THREE.MeshStandardMaterial({
        color: spec.bodyHex,
        roughness: spec.roughness,
        metalness: 0.05,
        map: bodyMap,
        bumpMap: bodyBump,
        bumpScale: useScales ? 0.03 : 0.028,
      });
      const sMat = new THREE.MeshStandardMaterial({
        color: spec.secondaryHex,
        roughness: Math.min(0.95, spec.roughness + 0.12),
        metalness: 0.03,
        map: secondaryMap,
        bumpMap: secondaryBump,
        bumpScale: species === 'bat' ? 0.026 : useScales ? 0.022 : 0.02,
      });
      this.speciesBodyMats[species] = bMat;
      this.speciesSecondaryMats[species] = sMat;
      this.ownMaterials.push(bMat, sMat);
    }
  }

  public getEnemies(): Enemy[] {
    return this.enemies;
  }

  public getActiveCount(): number {
    return this.enemies.length;
  }

  private retireEnemy(enemy: Enemy): void {
    enemy.group.visible = false;
    enemy.clusterMember = undefined;
    enemy.towerBoss = undefined;
    enemy.homeY = undefined;
    const pool = this.enemyPools[enemy.species] ?? (this.enemyPools[enemy.species] = []);
    pool.push(enemy);
  }

  private retireRangedBolt(proj: EnemyProjectile): void {
    proj.mesh.visible = false;
    proj.shooter = undefined;
    this.rangedBoltPool.push(proj);
  }

  public clearAll(): void {
    for (let i = 0; i < this.enemies.length; i++) {
      this.retireEnemy(this.enemies[i]);
    }
    this.enemies.length = 0;
    this.worldClusters = [];
    for (let i = 0; i < this.enemyProjectiles.length; i++) {
      this.retireRangedBolt(this.enemyProjectiles[i]);
    }
    this.enemyProjectiles.length = 0;
    this.spawnTimer = 0;
    this.clusterSyncTimer = 0;
    this.wasShouldSpawn = false;
  }

  private addPart(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    scale: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    castShadow = true,
  ): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.scale.set(scale[0], scale[1], scale[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = castShadow;
    parent.add(m);
    if (this.activeBodyCollector && mat === this.activeBodyMatRef) {
      this.activeBodyCollector.push(m);
    }
    return m;
  }

  private buildQuadruped(
    visualRoot: THREE.Group,
    bodyMat: THREE.Material,
    secondaryMat: THREE.Material,
    opts: {
      bodyScale: [number, number, number];
      bodyY: number;
      headPos: [number, number, number];
      headScale: [number, number, number];
      snoutScale: [number, number, number];
      snoutZ: number;
      earType: 'pointed' | 'floppy' | 'round';
      earPos: [number, number, number];
      legScale: [number, number, number];
      legSpreadX: number;
      legSpreadZ: number;
      tailScale: [number, number, number];
      tailPos: [number, number, number];
      tailRotX: number;
      eyeMat: THREE.Material;
    },
  ): { legs: THREE.Object3D[]; tail: THREE.Object3D } {
    // Torso
    this.addPart(visualRoot, this.unitBox, bodyMat, [0, opts.bodyY, 0], opts.bodyScale);

    // Chest / belly accent
    this.addPart(
      visualRoot,
      this.unitBox,
      secondaryMat,
      [0, opts.bodyY - opts.bodyScale[1] * 0.12, opts.bodyScale[2] * 0.14],
      [opts.bodyScale[0] * 0.78, opts.bodyScale[1] * 0.65, opts.bodyScale[2] * 0.7],
    );

    // Head + Snout + Nose + Eyes
    const headGroup = new THREE.Group();
    headGroup.position.set(opts.headPos[0], opts.headPos[1], opts.headPos[2]);
    visualRoot.add(headGroup);

    this.addPart(headGroup, this.unitBox, bodyMat, [0, 0, 0], opts.headScale);
    this.addPart(
      headGroup,
      this.unitBox,
      secondaryMat,
      [0, -opts.headScale[1] * 0.16, opts.snoutZ],
      opts.snoutScale,
    );
    this.addPart(
      headGroup,
      this.unitSphere,
      this.materials.enemyNose,
      [0, -opts.headScale[1] * 0.06, opts.snoutZ + opts.snoutScale[2] * 0.5],
      [0.09, 0.07, 0.08],
      [0, 0, 0],
      false,
    );

    const eyeX = opts.headScale[0] * 0.28;
    const eyeY = opts.headScale[1] * 0.12;
    const eyeZ = opts.headScale[2] * 0.51;
    this.addPart(headGroup, this.unitSphere, opts.eyeMat, [-eyeX, eyeY, eyeZ], [0.065, 0.065, 0.05], [0, 0, 0], false);
    this.addPart(headGroup, this.unitSphere, opts.eyeMat, [eyeX, eyeY, eyeZ], [0.065, 0.065, 0.05], [0, 0, 0], false);

    // Ears (no shadow needed on tiny parts)
    for (const side of [-1, 1]) {
      if (opts.earType === 'pointed') {
        this.addPart(
          headGroup,
          this.unitCone,
          bodyMat,
          [side * opts.earPos[0], opts.earPos[1], opts.earPos[2]],
          [0.14, 0.22, 0.12],
          [0.12, 0, -side * 0.22],
          false,
        );
      } else if (opts.earType === 'floppy') {
        this.addPart(
          headGroup,
          this.unitBox,
          secondaryMat,
          [side * opts.earPos[0], opts.earPos[1], opts.earPos[2]],
          [0.09, 0.22, 0.14],
          [0.08, 0, side * 0.28],
          false,
        );
      } else {
        this.addPart(
          headGroup,
          this.unitSphere,
          bodyMat,
          [side * opts.earPos[0], opts.earPos[1], opts.earPos[2]],
          [0.14, 0.14, 0.09],
          [0, 0, 0],
          false,
        );
      }
    }

    // 4 Articulated Legs pivoted at hip/shoulder
    const legs: THREE.Object3D[] = [];
    const corners: Array<[number, number]> = [
      [-opts.legSpreadX, opts.legSpreadZ],
      [opts.legSpreadX, opts.legSpreadZ],
      [-opts.legSpreadX, -opts.legSpreadZ],
      [opts.legSpreadX, -opts.legSpreadZ],
    ];
    for (const [lx, lz] of corners) {
      const legPivot = new THREE.Group();
      legPivot.position.set(lx, opts.legScale[1], lz);
      this.addPart(
        legPivot,
        this.unitBox,
        bodyMat,
        [0, -opts.legScale[1] * 0.5, 0],
        opts.legScale,
        [0, 0, 0],
        false,
      );
      visualRoot.add(legPivot);
      legs.push(legPivot);
    }

    // Tail pivot
    const tailPivot = new THREE.Group();
    tailPivot.position.set(opts.tailPos[0], opts.tailPos[1], opts.tailPos[2]);
    tailPivot.rotation.x = opts.tailRotX;
    this.addPart(
      tailPivot,
      this.unitBox,
      secondaryMat,
      [0, 0, -opts.tailScale[2] * 0.5],
      opts.tailScale,
      [0, 0, 0],
      false,
    );
    visualRoot.add(tailPivot);

    return { legs, tail: tailPivot };
  }

  private buildReptile(
    visualRoot: THREE.Group,
    bodyMat: THREE.Material,
    secondaryMat: THREE.Material,
    isCroc: boolean,
  ): { legs: THREE.Object3D[]; tail: THREE.Object3D } {
    // Low armored torso
    this.addPart(visualRoot, this.unitBox, bodyMat, [0, 0.26, 0], [0.58, 0.24, 1.08]);
    // Dorsal scutes ridge
    for (let i = 0; i < 4; i++) {
      this.addPart(
        visualRoot,
        this.unitCone,
        secondaryMat,
        [0, 0.42, -0.34 + i * 0.22],
        [0.14, 0.12, 0.16],
        [0, 0, 0],
        false,
      );
    }

    // Head + Snout (Crocodile has longer narrower snout + visible teeth)
    const snoutW = isCroc ? 0.26 : 0.38;
    const snoutLen = isCroc ? 0.56 : 0.44;
    this.addPart(visualRoot, this.unitBox, bodyMat, [0, 0.3, 0.64], [0.42, 0.2, 0.34]);
    this.addPart(
      visualRoot,
      this.unitBox,
      bodyMat,
      [0, 0.26, 0.8 + snoutLen * 0.35],
      [snoutW, 0.13, snoutLen],
    );

    // Eyes on top ridge
    this.addPart(visualRoot, this.unitSphere, this.materials.enemyEyeYellow, [-0.14, 0.41, 0.68], [0.065, 0.065, 0.065], [0, 0, 0], false);
    this.addPart(visualRoot, this.unitSphere, this.materials.enemyEyeYellow, [0.14, 0.41, 0.68], [0.065, 0.065, 0.065], [0, 0, 0], false);

    // Teeth pips for crocodile/alligator menace
    for (let t = 0; t < (isCroc ? 3 : 2); t++) {
      const tz = 0.86 + t * 0.14;
      this.addPart(visualRoot, this.unitCone, this.materials.enemyWhite, [-snoutW * 0.44, 0.2, tz], [0.04, 0.08, 0.04], [Math.PI, 0, 0], false);
      this.addPart(visualRoot, this.unitCone, this.materials.enemyWhite, [snoutW * 0.44, 0.2, tz], [0.04, 0.08, 0.04], [Math.PI, 0, 0], false);
    }

    // 4 splayed legs
    const legs: THREE.Object3D[] = [];
    const legCoords: Array<[number, number]> = [
      [-0.34, 0.34],
      [0.34, 0.34],
      [-0.34, -0.34],
      [0.34, -0.34],
    ];
    for (const [lx, lz] of legCoords) {
      const legPivot = new THREE.Group();
      legPivot.position.set(lx, 0.2, lz);
      this.addPart(legPivot, this.unitBox, secondaryMat, [Math.sign(lx) * 0.06, -0.1, 0], [0.18, 0.2, 0.18], [0, 0, 0], false);
      visualRoot.add(legPivot);
      legs.push(legPivot);
    }

    // Heavy armored tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.24, -0.54);
    this.addPart(tailPivot, this.unitBox, bodyMat, [0, 0, -0.34], [0.34, 0.18, 0.68], [0, 0, 0], false);
    this.addPart(tailPivot, this.unitBox, secondaryMat, [0, -0.02, -0.78], [0.18, 0.11, 0.45], [0, 0, 0], false);
    visualRoot.add(tailPivot);

    return { legs, tail: tailPivot };
  }

  private createEnemy(
    species: EnemyType,
    biome: BiomeId,
    playerLevel: number,
    elapsedSeconds: number,
    difficultyMult = 1,
  ): Enemy {
    const spec = SPECIES_SPECS[species];
    const group = new THREE.Group();
    const visualRoot = new THREE.Group();
    group.add(visualRoot);

    const bodyMat = this.speciesBodyMats[species]!;
    const secondaryMat = this.speciesSecondaryMats[species]!;
    const bodyMeshes: THREE.Mesh[] = [];
    this.activeBodyCollector = bodyMeshes;
    this.activeBodyMatRef = bodyMat;

    let wings: THREE.Object3D[] = [];
    let legs: THREE.Object3D[] = [];
    const segments: THREE.Object3D[] = [];
    let tail: THREE.Object3D | null = null;

    if (species === 'bat') {
      this.addPart(visualRoot, this.unitSphere, bodyMat, [0, 0, 0], [0.42, 0.54, 0.58]);
      this.addPart(visualRoot, this.unitSphere, bodyMat, [0, 0.14, 0.22], [0.32, 0.32, 0.32]);
      this.addPart(visualRoot, this.unitCone, bodyMat, [-0.085, 0.29, 0.2], [0.11, 0.17, 0.11], [0, 0, 0.25]);
      this.addPart(visualRoot, this.unitCone, bodyMat, [0.085, 0.29, 0.2], [0.11, 0.17, 0.11], [0, 0, -0.25]);
      this.addPart(visualRoot, this.unitSphere, this.materials.batEye, [-0.065, 0.16, 0.36], [0.06, 0.06, 0.06], [0, 0, 0], false);
      this.addPart(visualRoot, this.unitSphere, this.materials.batEye, [0.065, 0.16, 0.36], [0.06, 0.06, 0.06], [0, 0, 0], false);

      for (const side of [-1, 1] as const) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.16, 0.05, 0.02);
        this.addPart(pivot, this.unitBox, this.materials.batWing, [side * 0.21, 0, -0.02], [0.42, 0.025, 0.28]);
        this.addPart(pivot, this.unitCone, this.materials.batWing, [side * 0.54, -0.01, -0.04], [0.28, 0.42, 0.05], [0, 0, side * (Math.PI / 2)]);
        visualRoot.add(pivot);
        wings.push(pivot);
      }
    } else if (species === 'bird') {
      // Crested gale hawk/jay
      this.addPart(visualRoot, this.unitSphere, bodyMat, [0, 0, 0], [0.36, 0.34, 0.58]);
      this.addPart(visualRoot, this.unitSphere, bodyMat, [0, 0.16, 0.24], [0.26, 0.26, 0.26]);
      this.addPart(visualRoot, this.unitCone, secondaryMat, [0, 0.31, 0.2], [0.09, 0.18, 0.12], [-0.35, 0, 0]);
      // Golden beak
      this.addPart(visualRoot, this.unitCone, secondaryMat, [0, 0.14, 0.42], [0.1, 0.22, 0.1], [Math.PI / 2, 0, 0]);
      this.addPart(visualRoot, this.unitSphere, this.materials.enemyEyeDark, [-0.08, 0.2, 0.32], [0.05, 0.05, 0.05], [0, 0, 0], false);
      this.addPart(visualRoot, this.unitSphere, this.materials.enemyEyeDark, [0.08, 0.2, 0.32], [0.05, 0.05, 0.05], [0, 0, 0], false);
      // Tail fan
      this.addPart(visualRoot, this.unitBox, secondaryMat, [0, 0.03, -0.38], [0.28, 0.04, 0.34], [0.15, 0, 0]);

      for (const side of [-1, 1] as const) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.16, 0.06, 0.04);
        this.addPart(pivot, this.unitBox, bodyMat, [side * 0.26, 0, -0.02], [0.52, 0.04, 0.26]);
        this.addPart(pivot, this.unitBox, secondaryMat, [side * 0.58, 0, -0.05], [0.24, 0.03, 0.2]);
        visualRoot.add(pivot);
        wings.push(pivot);
      }
    } else if (species === 'mushroom') {
      // Stalk + wide red spotted cap + eyes
      this.addPart(visualRoot, this.unitCylinder, secondaryMat, [0, 0.28, 0], [0.36, 0.56, 0.36]);
      this.addPart(visualRoot, this.unitCone, bodyMat, [0, 0.72, 0], [0.95, 0.46, 0.95]);
      // Cream cap spots
      this.addPart(visualRoot, this.unitSphere, secondaryMat, [-0.22, 0.78, 0.18], [0.16, 0.1, 0.16], [0, 0, 0], false);
      this.addPart(visualRoot, this.unitSphere, secondaryMat, [0.24, 0.75, -0.14], [0.18, 0.1, 0.18], [0, 0, 0], false);
      this.addPart(visualRoot, this.unitSphere, secondaryMat, [0.02, 0.85, -0.22], [0.14, 0.1, 0.14], [0, 0, 0], false);
      this.addPart(visualRoot, this.unitSphere, this.materials.enemyEyeDark, [-0.08, 0.36, 0.17], [0.07, 0.08, 0.05], [0, 0, 0], false);
      this.addPart(visualRoot, this.unitSphere, this.materials.enemyEyeDark, [0.08, 0.36, 0.17], [0.07, 0.08, 0.05], [0, 0, 0], false);
    } else if (species === 'worms') {
      // 5 undulating earthy segments
      const radii = [0.34, 0.38, 0.35, 0.3, 0.24];
      for (let s = 0; s < radii.length; s++) {
        const seg = new THREE.Group();
        seg.position.set(0, radii[s] * 0.52, 0.48 - s * 0.26);
        this.addPart(
          seg,
          this.unitSphere,
          s % 2 === 0 ? bodyMat : secondaryMat,
          [0, 0, 0],
          [radii[s], radii[s], radii[s] * 1.15],
        );
        if (s === 0) {
          this.addPart(seg, this.unitSphere, this.materials.enemyEyeDark, [-0.07, 0.06, 0.16], [0.05, 0.05, 0.05], [0, 0, 0], false);
          this.addPart(seg, this.unitSphere, this.materials.enemyEyeDark, [0.07, 0.06, 0.16], [0.05, 0.05, 0.05], [0, 0, 0], false);
        }
        visualRoot.add(seg);
        segments.push(seg);
      }
    } else if (species === 'snake') {
      // Raised hood/head + fangs + 5 sinuous body segments
      const headSeg = new THREE.Group();
      headSeg.position.set(0, 0.36, 0.5);
      this.addPart(headSeg, this.unitBox, bodyMat, [0, 0, 0], [0.28, 0.18, 0.34]);
      this.addPart(headSeg, this.unitSphere, this.materials.enemyEyeYellow, [-0.1, 0.05, 0.14], [0.055, 0.055, 0.05], [0, 0, 0], false);
      this.addPart(headSeg, this.unitSphere, this.materials.enemyEyeYellow, [0.1, 0.05, 0.14], [0.055, 0.055, 0.05], [0, 0, 0], false);
      this.addPart(headSeg, this.unitCone, this.materials.enemyWhite, [-0.06, -0.09, 0.15], [0.035, 0.08, 0.035], [Math.PI, 0, 0], false);
      this.addPart(headSeg, this.unitCone, this.materials.enemyWhite, [0.06, -0.09, 0.15], [0.035, 0.08, 0.035], [Math.PI, 0, 0], false);
      visualRoot.add(headSeg);
      segments.push(headSeg);

      for (let s = 1; s <= 5; s++) {
        const seg = new THREE.Group();
        const r = Math.max(0.14, 0.28 - s * 0.025);
        seg.position.set(0, r * 0.55, 0.5 - s * 0.24);
        this.addPart(
          seg,
          this.unitSphere,
          s % 2 === 1 ? secondaryMat : bodyMat,
          [0, 0, 0],
          [r, r * 0.85, r * 1.35],
        );
        visualRoot.add(seg);
        segments.push(seg);
      }
    } else if (species === 'dog') {
      const built = this.buildQuadruped(visualRoot, bodyMat, secondaryMat, {
        bodyScale: [0.38, 0.34, 0.72],
        bodyY: 0.44,
        headPos: [0, 0.66, 0.42],
        headScale: [0.3, 0.28, 0.3],
        snoutScale: [0.18, 0.14, 0.22],
        snoutZ: 0.2,
        earType: 'floppy',
        earPos: [0.17, 0.02, -0.02],
        legScale: [0.11, 0.3, 0.11],
        legSpreadX: 0.13,
        legSpreadZ: 0.24,
        tailScale: [0.08, 0.08, 0.3],
        tailPos: [0, 0.56, -0.35],
        tailRotX: 0.55,
        eyeMat: this.materials.enemyEyeDark,
      });
      legs = built.legs;
      tail = built.tail;
    } else if (species === 'cat') {
      const built = this.buildQuadruped(visualRoot, bodyMat, secondaryMat, {
        bodyScale: [0.3, 0.28, 0.64],
        bodyY: 0.38,
        headPos: [0, 0.58, 0.36],
        headScale: [0.27, 0.25, 0.25],
        snoutScale: [0.14, 0.1, 0.12],
        snoutZ: 0.14,
        earType: 'pointed',
        earPos: [0.1, 0.18, 0],
        legScale: [0.09, 0.26, 0.09],
        legSpreadX: 0.1,
        legSpreadZ: 0.22,
        tailScale: [0.065, 0.065, 0.42],
        tailPos: [0, 0.48, -0.3],
        tailRotX: 0.9,
        eyeMat: this.materials.enemyEyeYellow,
      });
      legs = built.legs;
      tail = built.tail;
    } else if (species === 'fox') {
      const built = this.buildQuadruped(visualRoot, bodyMat, secondaryMat, {
        bodyScale: [0.34, 0.3, 0.7],
        bodyY: 0.4,
        headPos: [0, 0.6, 0.4],
        headScale: [0.28, 0.26, 0.28],
        snoutScale: [0.14, 0.11, 0.24],
        snoutZ: 0.21,
        earType: 'pointed',
        earPos: [0.11, 0.2, -0.02],
        legScale: [0.09, 0.28, 0.09],
        legSpreadX: 0.12,
        legSpreadZ: 0.24,
        tailScale: [0.16, 0.16, 0.46],
        tailPos: [0, 0.44, -0.34],
        tailRotX: 0.25,
        eyeMat: this.materials.enemyEyeYellow,
      });
      legs = built.legs;
      tail = built.tail;
    } else if (species === 'wolf') {
      const built = this.buildQuadruped(visualRoot, bodyMat, secondaryMat, {
        bodyScale: [0.46, 0.42, 0.92],
        bodyY: 0.56,
        headPos: [0, 0.82, 0.54],
        headScale: [0.36, 0.34, 0.36],
        snoutScale: [0.2, 0.15, 0.28],
        snoutZ: 0.25,
        earType: 'pointed',
        earPos: [0.13, 0.24, -0.03],
        legScale: [0.13, 0.4, 0.13],
        legSpreadX: 0.16,
        legSpreadZ: 0.32,
        tailScale: [0.14, 0.14, 0.44],
        tailPos: [0, 0.64, -0.44],
        tailRotX: 0.2,
        eyeMat: this.materials.batEye,
      });
      legs = built.legs;
      tail = built.tail;
    } else if (species === 'bear') {
      const built = this.buildQuadruped(visualRoot, bodyMat, secondaryMat, {
        bodyScale: [0.82, 0.72, 1.18],
        bodyY: 0.78,
        headPos: [0, 1.06, 0.66],
        headScale: [0.54, 0.5, 0.48],
        snoutScale: [0.28, 0.22, 0.24],
        snoutZ: 0.28,
        earType: 'round',
        earPos: [0.22, 0.24, -0.02],
        legScale: [0.22, 0.48, 0.22],
        legSpreadX: 0.28,
        legSpreadZ: 0.4,
        tailScale: [0.16, 0.16, 0.18],
        tailPos: [0, 0.82, -0.58],
        tailRotX: -0.2,
        eyeMat: this.materials.enemyEyeDark,
      });
      legs = built.legs;
      tail = built.tail;
    } else if (species === 'monkey') {
      // Agile semi-upright monkey with long curled tail
      this.addPart(visualRoot, this.unitBox, bodyMat, [0, 0.54, 0], [0.34, 0.44, 0.28], [0.22, 0, 0]);
      this.addPart(visualRoot, this.unitBox, secondaryMat, [0, 0.52, 0.11], [0.24, 0.32, 0.1], [0.22, 0, 0]);
      // Head + pale muzzle + round ears
      this.addPart(visualRoot, this.unitSphere, bodyMat, [0, 0.88, 0.1], [0.32, 0.32, 0.3]);
      this.addPart(visualRoot, this.unitSphere, secondaryMat, [0, 0.82, 0.22], [0.22, 0.16, 0.14]);
      this.addPart(visualRoot, this.unitSphere, secondaryMat, [-0.18, 0.9, 0.08], [0.12, 0.14, 0.06]);
      this.addPart(visualRoot, this.unitSphere, secondaryMat, [0.18, 0.9, 0.08], [0.12, 0.14, 0.06]);
      this.addPart(visualRoot, this.unitSphere, this.materials.enemyEyeDark, [-0.06, 0.9, 0.25], [0.05, 0.05, 0.04], [0, 0, 0], false);
      this.addPart(visualRoot, this.unitSphere, this.materials.enemyEyeDark, [0.06, 0.9, 0.25], [0.05, 0.05, 0.04], [0, 0, 0], false);

      // 4 limbs
      const limbOffsets: Array<[number, number, number]> = [
        [-0.2, 0.64, 0.08],
        [0.2, 0.64, 0.08],
        [-0.12, 0.34, -0.02],
        [0.12, 0.34, -0.02],
      ];
      for (const [lx, ly, lz] of limbOffsets) {
        const pivot = new THREE.Group();
        pivot.position.set(lx, ly, lz);
        this.addPart(pivot, this.unitBox, bodyMat, [0, -0.17, 0], [0.1, 0.34, 0.1]);
        visualRoot.add(pivot);
        legs.push(pivot);
      }

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.42, -0.16);
      this.addPart(tailPivot, this.unitBox, bodyMat, [0, 0.18, -0.2], [0.06, 0.06, 0.46], [0.7, 0, 0]);
      visualRoot.add(tailPivot);
      tail = tailPivot;
    } else {
      const built = this.buildReptile(
        visualRoot,
        bodyMat,
        secondaryMat,
        species === 'crocodile',
      );
      legs = built.legs;
      tail = built.tail;
    }

    this.activeBodyCollector = null;
    this.activeBodyMatRef = null;

    // World-space floating HP bar above monster
    const hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, spec.hpBarHeight, 0);
    group.add(hpBarGroup);

    const bgMesh = new THREE.Mesh(this.hpBgGeo, this.materials.batHpBg);
    hpBarGroup.add(bgMesh);

    const hpFillMesh = new THREE.Mesh(this.hpFillGeo, this.materials.batHpFill);
    hpFillMesh.position.z = 0.005;
    hpBarGroup.add(hpFillMesh);

    const nightHpMult = 1;
    const baseHp = 38 + (playerLevel - 1) * 10 + Math.floor(elapsedSeconds * 0.55);
    const maxHp = Math.max(12, Math.round(baseHp * spec.hpMult * difficultyMult * nightHpMult));
    const baseDamage = 11 + Math.floor((playerLevel - 1) * 2 + elapsedSeconds * 0.12);
    const damage = Math.max(4, Math.round(baseDamage * spec.dmgMult * difficultyMult));
    const baseSpeed = 3.25 + Math.min(2.4, (playerLevel - 1) * 0.12 + elapsedSeconds * 0.015);
    const speed = baseSpeed * spec.speedMult * (0.9 + Math.min(0.25, difficultyMult * 0.1));

    return {
      id: this.nextId++,
      species,
      biome,
      group,
      visualRoot,
      bodyMeshes,
      wings,
      legs,
      segments,
      tail,
      hpBarGroup,
      hpFillMesh,
      hp: maxHp,
      maxHp,
      damage,
      speed,
      expValue: Math.round(spec.expBase * (1 + Math.floor(elapsedSeconds / 60) * 0.15)),
      hitRadius: spec.hitRadius,
      isFlying: spec.isFlying,
      velocity: new THREE.Vector3(),
      hitFlashTimer: 0,
      isFlashing: false,
      attackCooldown: 0,
      rangedCooldown: 1.5 + Math.random() * 1.5,
      lungeCooldown: 1.2 + Math.random() * 1.4,
      isRoaming: false,
      isWaveSpawn: false,
      homeX: 0,
      homeZ: 0,
      wanderX: 0,
      wanderZ: 0,
      wanderTimer: 0,
      retreatTimer: 0,
      retreatOriginX: 0,
      retreatOriginZ: 0,
      retreatTargetX: 0,
      retreatTargetZ: 0,
      phase: Math.random() * Math.PI * 2,
      chillTimer: 0,
      chillFactor: 1,
      isGrounded: true,
      jumpCooldown: 0,
      stuckTimer: 0,
      unreachableTimer: 0,
      lastProgressX: 0,
      lastProgressZ: 0,
    };
  }

  private acquireEnemy(
    species: EnemyType,
    biome: BiomeId,
    playerLevel: number,
    elapsedSeconds: number,
    difficultyMult = 1,
  ): Enemy {
    const pool = this.enemyPools[species];
    if (pool && pool.length > 0) {
      const enemy = pool.pop()!;
      const spec = SPECIES_SPECS[species];
      const baseHp = 38 + (playerLevel - 1) * 10 + Math.floor(elapsedSeconds * 0.55);
      const maxHp = Math.max(12, Math.round(baseHp * spec.hpMult * difficultyMult));
      const baseDamage = 11 + Math.floor((playerLevel - 1) * 2 + elapsedSeconds * 0.12);
      const damage = Math.max(4, Math.round(baseDamage * spec.dmgMult * difficultyMult));
      const baseSpeed = 3.25 + Math.min(2.4, (playerLevel - 1) * 0.12 + elapsedSeconds * 0.015);
      const speed = baseSpeed * spec.speedMult * (0.9 + Math.min(0.25, difficultyMult * 0.1));

      enemy.biome = biome;
      enemy.hp = maxHp;
      enemy.maxHp = maxHp;
      enemy.damage = damage;
      enemy.speed = speed;
      enemy.expValue = Math.round(spec.expBase * (1 + Math.floor(elapsedSeconds / 60) * 0.15));
      enemy.velocity.set(0, 0, 0);
      enemy.hitFlashTimer = 0;
      if (enemy.isFlashing) {
        enemy.isFlashing = false;
        const baseMat = this.speciesBodyMats[species]!;
        for (let i = 0; i < enemy.bodyMeshes.length; i++) {
          enemy.bodyMeshes[i].material = baseMat;
        }
      }
      enemy.attackCooldown = 0;
      enemy.rangedCooldown = 1.5 + Math.random() * 1.5;
      enemy.lungeCooldown = 1.2 + Math.random() * 1.4;
      enemy.isRoaming = false;
      enemy.isWaveSpawn = false;
      enemy.clusterMember = undefined;
      enemy.homeX = 0;
      enemy.homeZ = 0;
      enemy.homeY = undefined;
      enemy.towerBoss = undefined;
      enemy.wanderX = 0;
      enemy.wanderZ = 0;
      enemy.wanderTimer = 0;
      enemy.retreatTimer = 0;
      enemy.retreatOriginX = 0;
      enemy.retreatOriginZ = 0;
      enemy.retreatTargetX = 0;
      enemy.retreatTargetZ = 0;
      enemy.chillTimer = 0;
      enemy.chillFactor = 1;
      enemy.isGrounded = !enemy.isFlying;
      enemy.jumpCooldown = 0;
      enemy.stuckTimer = 0;
      enemy.unreachableTimer = 0;

      enemy.hpFillMesh.scale.x = 1;
      enemy.hpFillMesh.position.x = 0;
      enemy.hpBarGroup.visible = false;

      enemy.visualRoot.position.set(0, 0, 0);
      enemy.visualRoot.scale.set(1, 1, 1);
      for (let i = 0; i < enemy.wings.length; i++) enemy.wings[i].rotation.z = 0;
      for (let i = 0; i < enemy.legs.length; i++) enemy.legs[i].rotation.x = 0;
      if (enemy.tail) enemy.tail.rotation.y = 0;
      if (species === 'worms') {
        for (let sIdx = 0; sIdx < enemy.segments.length; sIdx++) {
          enemy.segments[sIdx].position.z = 0.48 - sIdx * 0.26;
          enemy.segments[sIdx].scale.setScalar(1);
        }
      } else if (species === 'snake') {
        for (let sIdx = 0; sIdx < enemy.segments.length; sIdx++) {
          enemy.segments[sIdx].position.x = 0;
        }
      }

      enemy.group.visible = true;
      return enemy;
    }

    const fresh = this.createEnemy(species, biome, playerLevel, elapsedSeconds, difficultyMult);
    this.scene.add(fresh.group);
    return fresh;
  }

  /**
   * Generate dense clusters of roaming monsters spaced every ~20m radius across all 3 biomes,
   * with pack members spaced ~1m apart from each other. Streamed around the player seamlessly.
   */
  public populateRoamingMonsters(playerLevel: number, difficultyMult = 1): void {
    this.worldClusters = [];

    const hash = (a: number, b: number, salt: number): number => {
      const s = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const clusterSpacing = 24;
    const minCoord = -324;
    const maxCoord = 336;

    for (let gx = minCoord; gx <= maxCoord; gx += clusterSpacing) {
      for (let gz = minCoord; gz <= maxCoord; gz += clusterSpacing) {
        const jx = (hash(gx, gz, 1) - 0.5) * 6.5;
        const jz = (hash(gx, gz, 2) - 0.5) * 6.5;
        const cx = THREE.MathUtils.clamp(gx + jx, -342, 345);
        const cz = THREE.MathUtils.clamp(gz + jz, -342, 342);

        // Keep central starting base courtyard peaceful
        if (Math.hypot(cx, cz) < 35) continue;

        // Avoid Desert River Canyon channel & deep water basins
        if (Math.abs(cx - riverCenterAtZ(cz)) < 36) continue;
        const groundY = groundHeightAt(cx, cz);
        if (groundY < -0.7) continue;

        // Avoid spawning clusters inside colossal boss tower footprints
        let nearAltar = false;
        for (const altar of BOSS_ALTARS) {
          if (Math.hypot(cx - altar.x, cz - altar.z) < 62) {
            nearAltar = true;
            break;
          }
        }
        if (nearAltar) continue;

        // Avoid spawning roaming monster clusters inside houses/yards or windmills
        if (SETTLEMENT_HOMES.some((h) => Math.hypot(cx - h.x, cz - h.z) < 13.5)) continue;
        if (SETTLEMENT_WINDMILLS.some((m) => Math.hypot(cx - m.x, cz - m.z) < 9.0)) continue;

        const biome = biomeAt(cx, cz);
        const roster = BIOMES[biome].roster;
        const packCount = 4 + Math.floor(hash(gx, gz, 3) * 3); // 4-6 monsters per cluster
        const primarySpecies = roster[Math.floor(hash(gx, gz, 4) * roster.length)];
        const secondarySpecies = roster[Math.floor(hash(gx, gz, 5) * roster.length)];

        const members: ClusterMemberRecord[] = [];
        const baseAngle = hash(gx, gz, 6) * Math.PI * 2;
        const ringCount = packCount - 1;

        // Member 0 near pack center, others ~1.1m-1.6m radius apart around it
        for (let m = 0; m < packCount; m++) {
          let ox = 0;
          let oz = 0;
          if (m > 0) {
            const ang = baseAngle + ((m - 1) / ringCount) * Math.PI * 2 + (hash(gx + m, gz, 7) - 0.5) * 0.3;
            const ringRadius = 1.25 + hash(gx, gz + m, 8) * 0.65;
            ox = Math.cos(ang) * ringRadius;
            oz = Math.sin(ang) * ringRadius;
          } else {
            ox = (hash(gx, gz, 9) - 0.5) * 0.35;
            oz = (hash(gx, gz, 10) - 0.5) * 0.35;
          }
          const mx = cx + ox;
          const mz = cz + oz;
          if (groundHeightAt(mx, mz) < -0.8) continue;

          members.push({
            homeX: mx,
            homeZ: mz,
            species: m % 3 === 2 ? secondarySpecies : primarySpecies,
            alive: true,
            spawned: false,
          });
        }

        if (members.length > 0) {
          this.worldClusters.push({ x: cx, z: cz, biome, members });
        }
      }
    }

    // Populate All 7 Floors of All 3 Colossal Boss Towers with Patrolling Guards!
    const squareCutouts: Array<{ sx: -1 | 1; sz: -1 | 1 }> = [
      { sx: 1, sz: -1 },
      { sx: 1, sz: 1 },
      { sx: -1, sz: 1 },
      { sx: -1, sz: -1 },
      { sx: 1, sz: -1 },
    ];
    const circularCutStarts = [1, 5, 9, 13, 1];
    const segAng = (Math.PI * 2) / 16;

    for (const altar of BOSS_ALTARS) {
      const tBiome: BiomeId =
        altar.id === 'deer' ? 'grassland' : altar.id === 'tree' ? 'deep_forest' : 'desert';
      const roster = BIOMES[tBiome].roster;
      const baseY = getTowerBaseY(altar);
      const square = isTowerSquare(altar.id);

      for (let f = 0; f < TOWER_FLOORS - 1; f++) {
        const walkY = baseY + f * TOWER_FLOOR_HEIGHT + TOWER_SLAB_THICKNESS;
        const members: ClusterMemberRecord[] = [];

        if (square) {
          const hole = f > 0 ? squareCutouts[f - 1] : null;
          const spots: Array<[number, number]> = [
            [-18, -18],
            [18, -18],
            [-18, 18],
            [18, 18],
            [0, -21],
            [0, 21],
            [-20, 0],
          ];
          const valid = spots.filter(([lx, lz]) => {
            if (!hole) return true;
            const inX = hole.sx > 0 ? lx >= 10.0 : lx <= -10.0;
            const inZ = hole.sz > 0 ? lz >= 3.0 : lz <= -3.0;
            return !(inX && inZ);
          });
          for (let g = 0; g < 4 && g < valid.length; g++) {
            const [lx, lz] = valid[(g * 2 + f) % valid.length];
            members.push({
              homeX: altar.x + lx,
              homeZ: altar.z + lz,
              homeY: walkY,
              towerBoss: altar.id,
              species: roster[(f + g) % roster.length],
              alive: true,
              spawned: false,
            });
          }
        } else {
          const holeCs = f > 0 ? circularCutStarts[f - 1] : null;
          const skipped = holeCs !== null
            ? new Set([holeCs % 16, (holeCs + 1) % 16, (holeCs + 2) % 16, (holeCs + 3) % 16])
            : new Set<number>();
          for (let g = 0; g < 4; g++) {
            const inner = g < 2;
            const sIdx = inner ? (f * 3 + g * 7 + 1) % 16 : (f * 4 + g * 5 + 6) % 16;
            const safeIdx = !inner && skipped.has(sIdx) ? (sIdx + 5) % 16 : sIdx;
            const ang = safeIdx * segAng;
            const rad = inner ? 18.0 : 41.5;
            members.push({
              homeX: altar.x + Math.sin(ang) * rad,
              homeZ: altar.z + Math.cos(ang) * rad,
              homeY: walkY,
              towerBoss: altar.id,
              species: roster[(f + g) % roster.length],
              alive: true,
              spawned: false,
            });
          }
        }

        if (members.length > 0) {
          this.worldClusters.push({ x: altar.x, z: altar.z, biome: tBiome, members });
        }
      }

      // Floor 7 Rooftop Outer Rim Sentries (clear of the central Boss Altar dais)
      const roofY = getTowerRooftopY(altar);
      const roofMembers: ClusterMemberRecord[] = [];
      for (let g = 0; g < 3; g++) {
        const a = g * ((Math.PI * 2) / 3) + 0.6;
        const rad = square ? 23.5 : 43.0;
        roofMembers.push({
          homeX: altar.x + Math.sin(a) * rad,
          homeZ: altar.z + Math.cos(a) * rad,
          homeY: roofY,
          towerBoss: altar.id,
          species: roster[(g + 1) % roster.length],
          alive: true,
          spawned: false,
        });
      }
      this.worldClusters.push({ x: altar.x, z: altar.z, biome: tBiome, members: roofMembers });
    }

    // Materialize initial visible clusters around starting plateau
    _enemyStreamPos.set(0, 0, 2.5);
    this.syncClusterStreaming(_enemyStreamPos, playerLevel, difficultyMult);
  }

  private syncClusterStreaming(
    playerPos: THREE.Vector3,
    playerLevel: number,
    difficultyMult: number,
  ): void {
    const activateDistSq = 92 * 92;
    for (let c = 0; c < this.worldClusters.length; c++) {
      const cluster = this.worldClusters[c];
      const dx = cluster.x - playerPos.x;
      if (dx > 92 || dx < -92) continue;
      const dz = cluster.z - playerPos.z;
      if (dz > 92 || dz < -92) continue;
      if (dx * dx + dz * dz > activateDistSq) continue;

      for (let m = 0; m < cluster.members.length; m++) {
        const member = cluster.members[m];
        if (!member.alive || member.spawned) continue;
        member.spawned = true;
        const enemy = this.acquireEnemy(
          member.species,
          cluster.biome,
          playerLevel,
          0,
          difficultyMult,
        );
        enemy.isRoaming = true;
        enemy.isWaveSpawn = false;
        enemy.clusterMember = member;
        enemy.homeX = member.homeX;
        enemy.homeZ = member.homeZ;
        enemy.homeY = member.homeY;
        enemy.towerBoss = member.towerBoss;
        enemy.wanderX = member.homeX + (Math.random() - 0.5) * 1.8;
        enemy.wanderZ = member.homeZ + (Math.random() - 0.5) * 1.8;
        enemy.wanderTimer = 1.5 + Math.random() * 3.0;
        const gy = member.homeY !== undefined ? member.homeY : groundHeightAt(member.homeX, member.homeZ);
        const sy = enemy.isFlying ? gy + 1.5 : gy;
        enemy.group.position.set(member.homeX, sy, member.homeZ);
        enemy.lastProgressX = member.homeX;
        enemy.lastProgressZ = member.homeZ;
        enemy.group.rotation.y = Math.random() * Math.PI * 2;
        this.enemies.push(enemy);
      }
    }
  }

  private resolveActiveApproachBiome(
    playerPos: THREE.Vector3,
    playerBiome: BiomeId,
    bossesDefeated?: Record<BossType, number>,
  ): BiomeId | null {
    const isAlive = (boss: BossType) => !bossesDefeated || (bossesDefeated[boss] ?? 0) === 0;
    const playerTower = getTowerAtPoint(playerPos.x, playerPos.z);
    if (playerTower && playerPos.y >= getTowerBaseY(playerTower) - 0.5 && isAlive(playerTower.id)) {
      return playerTower.id === 'deer'
        ? 'grassland'
        : playerTower.id === 'tree'
          ? 'deep_forest'
          : 'desert';
    }

    const distFromCenter = Math.hypot(playerPos.x, playerPos.z);
    const forestLine = -65 + Math.sin(playerPos.x * 0.025) * 14;
    const riverCx = riverCenterAtZ(playerPos.z);
    const desertBoundary = riverCx + 18;

    if (
      (playerBiome === 'deep_forest' ||
        (playerPos.z <= forestLine + 18 && playerPos.x < desertBoundary - 14)) &&
      isAlive('tree')
    ) {
      return 'deep_forest';
    }

    if ((playerBiome === 'desert' || playerPos.x >= riverCx - 26) && isAlive('golem')) {
      return 'desert';
    }

    if (distFromCenter > 26 && playerBiome === 'grassland' && isAlive('deer')) {
      return 'grassland';
    }

    return null;
  }

  private isInsideWallAt(
    x: number,
    y: number,
    z: number,
    radius: number,
    worldColliders: WorldCollider[],
    colliderHash?: ColliderSpatialHash,
  ): boolean {
    let list = worldColliders;
    if (colliderHash) {
      colliderHash.queryBox(x - radius - 1.5, x + radius + 1.5, z - radius - 1.5, z + radius + 1.5, _enemyQueryBuf);
      list = _enemyQueryBuf;
    }
    const entityHeight = 1.25;
    for (let cIdx = 0; cIdx < list.length; cIdx++) {
      const col = list[cIdx];
      if (y >= col.maxY - 0.34 || y + entityHeight <= col.minY + 0.05) continue;
      if (col.type === 'box') {
        const cx = THREE.MathUtils.clamp(x, col.minX, col.maxX);
        const cz = THREE.MathUtils.clamp(z, col.minZ, col.maxZ);
        if ((x - cx) * (x - cx) + (z - cz) * (z - cz) < radius * radius) return true;
      } else if (col.type === 'cylinder') {
        if (Math.hypot(x - col.x, z - col.z) < col.radius + radius) return true;
      } else if (col.type === 'rotated_box') {
        const dx = x - col.cx;
        const dz = z - col.cz;
        const cosR = Math.cos(col.rotY);
        const sinR = Math.sin(col.rotY);
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;
        const cx = THREE.MathUtils.clamp(lx, -col.halfW, col.halfW);
        const cz = THREE.MathUtils.clamp(lz, -col.halfD, col.halfD);
        if ((lx - cx) * (lx - cx) + (lz - cz) * (lz - cz) < radius * radius) return true;
      }
    }
    return false;
  }

  private findWalkableSpotNearPlayer(
    playerPos: THREE.Vector3,
    minDist: number,
    maxDist: number,
    worldColliders: WorldCollider[],
    buildingManager?: BuildingManager,
    colliderHash?: ColliderSpatialHash,
  ): { x: number; y: number; z: number } | null {
    const playerTower = getTowerAtPoint(playerPos.x, playerPos.z);
    const inTower = Boolean(playerTower && playerPos.y >= getTowerBaseY(playerTower) - 0.5);

    for (let attempt = 0; attempt < 24; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * Math.max(1, maxDist - minDist);
      let candX = THREE.MathUtils.clamp(
        playerPos.x + Math.cos(angle) * dist,
        -WORLD_PLAYABLE_LIMIT,
        WORLD_PLAYABLE_LIMIT,
      );
      let candZ = THREE.MathUtils.clamp(
        playerPos.z + Math.sin(angle) * dist,
        -WORLD_PLAYABLE_LIMIT,
        WORLD_PLAYABLE_LIMIT,
      );

      if (inTower && playerTower) {
        // Keep tower spawns safely inside the tower interior/rooftop bounds
        const onRoof = playerPos.y >= getTowerRooftopY(playerTower) - 2.0;
        if (isTowerSquare(playerTower.id)) {
          const lim = onRoof ? 29.5 : 26.8;
          candX = THREE.MathUtils.clamp(candX, playerTower.x - lim, playerTower.x + lim);
          candZ = THREE.MathUtils.clamp(candZ, playerTower.z - lim, playerTower.z + lim);
        } else {
          const maxR = onRoof ? 52.5 : 51.0;
          const tx = candX - playerTower.x;
          const tz = candZ - playerTower.z;
          const d = Math.hypot(tx, tz);
          if (d > maxR) {
            candX = playerTower.x + (tx / d) * maxR;
            candZ = playerTower.z + (tz / d) * maxR;
          }
        }
      }

      if (Math.hypot(candX - playerPos.x, candZ - playerPos.z) < 3.6) continue;

      const surfY =
        worldColliders.length > 0 || colliderHash
          ? this.getSurfaceHeightAt(candX, candZ, playerPos.y + 2.4, 0.45, worldColliders, buildingManager, colliderHash)
          : Math.max(groundHeightAt(candX, candZ), getTowerFloorSurfaceAt(candX, candZ, playerPos.y + 2.0));

      if (surfY < -0.75) continue;
      if (Math.abs(surfY - playerPos.y) > 3.6) continue;
      if ((worldColliders.length > 0 || colliderHash) && this.isInsideWallAt(candX, surfY, candZ, 0.5, worldColliders, colliderHash)) {
        continue;
      }
      return { x: candX, y: surfY, z: candZ };
    }

    // Fallback for narrow mid-climb challenge pads: pick a nearby platform/structure surface at player's elevation
    let bestSpot: { x: number; y: number; z: number } | null = null;
    let bestScore = Infinity;
    const considerCandidate = (cx: number, cz: number, topY: number) => {
      if (Math.abs(topY - playerPos.y) > 3.8) return;
      const d = Math.hypot(cx - playerPos.x, cz - playerPos.z);
      if (d < 3.2 || d > 16.5) return;
      if ((worldColliders.length > 0 || colliderHash) && this.isInsideWallAt(cx, topY, cz, 0.45, worldColliders, colliderHash)) return;
      const score = Math.abs(d - 6.5) + Math.abs(topY - playerPos.y) * 1.5;
      if (score < bestScore) {
        bestScore = score;
        bestSpot = { x: cx, y: topY, z: cz };
      }
    };

    let candList = worldColliders;
    if (colliderHash) {
      colliderHash.queryBox(playerPos.x - 17, playerPos.x + 17, playerPos.z - 17, playerPos.z + 17, _enemyColliderBuf);
      candList = _enemyColliderBuf;
    }
    for (let i = 0; i < candList.length; i++) {
      const col = candList[i];
      if (col.type === 'box') {
        considerCandidate((col.minX + col.maxX) * 0.5, (col.minZ + col.maxZ) * 0.5, col.maxY);
      } else if (col.type === 'rotated_box') {
        considerCandidate(col.cx, col.cz, col.maxY);
      }
    }
    if (buildingManager) {
      const structs = buildingManager.getStructures();
      for (let sIdx = 0; sIdx < structs.length; sIdx++) {
        const fc = structs[sIdx].frameColliders;
        for (let k = 0; k < fc.length; k++) {
          const col = fc[k];
          considerCandidate((col.minX + col.maxX) * 0.5, (col.minZ + col.maxZ) * 0.5, col.maxY);
        }
      }
    }
    return bestSpot;
  }

  public spawnEnemyNearPlayer(
    playerPos: THREE.Vector3,
    playerLevel: number,
    elapsedSeconds: number,
    difficultyMult = 1,
    isNight = false,
    forcedBiome?: BiomeId | null,
    worldColliders: WorldCollider[] = [],
    buildingManager?: BuildingManager,
    colliderHash?: ColliderSpatialHash,
  ): void {
    const targetBiome = forcedBiome ?? biomeAt(playerPos.x, playerPos.z);
    const playerTower = getTowerAtPoint(playerPos.x, playerPos.z);
    const inTower = Boolean(playerTower && playerPos.y >= getTowerBaseY(playerTower) - 0.5);

    let sx = THREE.MathUtils.clamp(playerPos.x + 12, -WORLD_PLAYABLE_LIMIT, WORLD_PLAYABLE_LIMIT);
    let sz = THREE.MathUtils.clamp(playerPos.z + 6, -WORLD_PLAYABLE_LIMIT, WORLD_PLAYABLE_LIMIT);
    let sy = groundHeightAt(sx, sz);
    let chosenBiome: BiomeId = targetBiome;

    if (inTower) {
      const spot = this.findWalkableSpotNearPlayer(
        playerPos,
        6.0,
        14.5,
        worldColliders,
        buildingManager,
        colliderHash,
      );
      if (spot) {
        sx = spot.x;
        sy = spot.y;
        sz = spot.z;
      } else {
        // Fallback right behind/beside player on current tower floor
        sx = playerPos.x + (Math.random() < 0.5 ? -4.2 : 4.2);
        sz = playerPos.z + (Math.random() < 0.5 ? -4.2 : 4.2);
        sy =
          worldColliders.length > 0 || colliderHash
            ? this.getSurfaceHeightAt(sx, sz, playerPos.y + 1.5, 0.45, worldColliders, buildingManager, colliderHash)
            : getTowerFloorSurfaceAt(sx, sz, playerPos.y + 1.5);
        if (Math.abs(sy - playerPos.y) > 4.5) {
          sx = playerPos.x;
          sz = playerPos.z;
          sy = playerPos.y;
        }
      }
    } else {
      let foundDry = false;
      for (let attempt = 0; attempt < 10; attempt++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 11 + Math.random() * 7;
        const candX = THREE.MathUtils.clamp(
          playerPos.x + Math.cos(angle) * dist,
          -WORLD_PLAYABLE_LIMIT,
          WORLD_PLAYABLE_LIMIT,
        );
        const candZ = THREE.MathUtils.clamp(
          playerPos.z + Math.sin(angle) * dist,
          -WORLD_PLAYABLE_LIMIT,
          WORLD_PLAYABLE_LIMIT,
        );
        const gy = groundHeightAt(candX, candZ);
        const candBiome = biomeAt(candX, candZ);
        if (gy > -0.75 && (!forcedBiome || candBiome === targetBiome || attempt >= 5)) {
          sx = candX;
          sz = candZ;
          chosenBiome = forcedBiome ?? candBiome;
          foundDry = true;
          break;
        }
        if (!foundDry) {
          sx = candX;
          sz = candZ;
        }
      }
      const terrainY = groundHeightAt(sx, sz);
      const floorSurfaceY = getTowerFloorSurfaceAt(sx, sz, playerPos.y + 1.5);
      sy = Math.max(terrainY, floorSurfaceY);
    }

    const roster = BIOMES[chosenBiome].roster;
    const species = roster[Math.floor(Math.random() * roster.length)];
    const enemy = this.acquireEnemy(
      species,
      chosenBiome,
      playerLevel,
      elapsedSeconds,
      difficultyMult,
    );

    if (isNight) {
      enemy.maxHp = Math.round(enemy.maxHp * 1.48);
      enemy.hp = enemy.maxHp;
      enemy.speed *= 1.32;
      enemy.damage = Math.round(enemy.damage * 1.18);
    }

    const finalY = enemy.isFlying ? sy + 1.55 + Math.random() * 0.75 : sy;
    enemy.group.position.set(sx, finalY, sz);
    enemy.isGrounded = !enemy.isFlying;
    enemy.lastProgressX = sx;
    enemy.lastProgressZ = sz;
    enemy.isRoaming = false;
    enemy.isWaveSpawn = true;

    this.enemies.push(enemy);
  }

  private startMonsterFallbackWander(enemy: Enemy, hitFromX: number, hitFromZ: number): void {
    enemy.retreatTimer = 3.0;
    enemy.retreatOriginX = hitFromX;
    enemy.retreatOriginZ = hitFromZ;
    const awayX = enemy.group.position.x - hitFromX;
    const awayZ = enemy.group.position.z - hitFromZ;
    const baseAngle =
      Math.hypot(awayX, awayZ) > 0.05
        ? Math.atan2(awayZ, awayX)
        : Math.random() * Math.PI * 2;
    const wanderAngle = baseAngle + (Math.random() - 0.5) * 1.4;
    const dist = 5.5 + Math.random() * 4.5;
    enemy.retreatTargetX = THREE.MathUtils.clamp(
      enemy.group.position.x + Math.cos(wanderAngle) * dist,
      -WORLD_PLAYABLE_LIMIT + 4,
      WORLD_PLAYABLE_LIMIT - 4,
    );
    enemy.retreatTargetZ = THREE.MathUtils.clamp(
      enemy.group.position.z + Math.sin(wanderAngle) * dist,
      -WORLD_PLAYABLE_LIMIT + 4,
      WORLD_PLAYABLE_LIMIT - 4,
    );
    enemy.wanderTimer = 0.8 + Math.random() * 0.6;
  }

  private spawnRangedBolt(
    origin: THREE.Vector3,
    target: THREE.Vector3,
    damage: number,
    shooter?: Enemy,
  ): void {
    const dx = target.x - origin.x;
    const dy = target.y - origin.y;
    const dz = target.z - origin.z;
    const lenSq = dx * dx + dy * dy + dz * dz;
    if (lenSq < 0.001) return;
    const invLen = 1 / Math.sqrt(lenSq);

    const pooled = this.rangedBoltPool.pop();
    if (pooled) {
      pooled.mesh.position.copy(origin);
      pooled.mesh.rotation.set(0, 0, 0);
      pooled.mesh.visible = true;
      pooled.velocity.set(dx * invLen * 13.5, dy * invLen * 13.5, dz * invLen * 13.5);
      pooled.damage = damage;
      pooled.life = 2.6;
      pooled.shooter = shooter;
      this.enemyProjectiles.push(pooled);
      return;
    }

    const mesh = new THREE.Mesh(this.rangedBoltGeo, this.rangedBoltMat);
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.enemyProjectiles.push({
      mesh,
      velocity: new THREE.Vector3(dx * invLen * 13.5, dy * invLen * 13.5, dz * invLen * 13.5),
      damage,
      life: 2.6,
      shooter,
    });
  }

  public damageEnemy(
    enemy: Enemy,
    amount: number,
    knockbackDir: THREE.Vector3,
    knockbackStrength = 6.2,
  ): boolean {
    enemy.isRoaming = false;
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hitFlashTimer = 0.16;
    enemy.velocity.addScaledVector(knockbackDir, knockbackStrength);
    if (enemy.isFlying) {
      enemy.velocity.y += 2.0;
    }

    const ratio = Math.max(0.001, enemy.hp / enemy.maxHp);
    enemy.hpFillMesh.scale.x = ratio;
    enemy.hpFillMesh.position.x = -(1 - ratio) * 0.4;

    if (enemy.hp <= 0) {
      if (enemy.clusterMember) {
        enemy.clusterMember.alive = false;
        enemy.clusterMember.spawned = false;
      }
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) this.enemies.splice(idx, 1);
      this.retireEnemy(enemy);
      return true;
    }
    return false;
  }

  public applyChill(enemy: Enemy, slowMult: number, duration: number): void {
    enemy.chillFactor = Math.min(enemy.chillFactor, THREE.MathUtils.clamp(slowMult, 0.15, 1));
    enemy.chillTimer = Math.max(enemy.chillTimer, duration);
  }

  private computeSpawnQuantity(
    biome: BiomeId,
    dayNumber: number,
    dayPhase: 'Dawn' | 'Day' | 'Dusk' | 'Night',
    isNight: boolean,
    difficultyMult: number,
  ): number {
    const biomeBonus = biome === 'desert' ? 2 : biome === 'deep_forest' ? 1 : 0;
    const dayBonus = Math.min(4, Math.floor(Math.max(0, dayNumber - 1) / 2));
    const timeBonus =
      isNight || dayPhase === 'Night' ? 2 : dayPhase === 'Dusk' ? 1 : 0;
    const baseCount = 1 + biomeBonus + dayBonus + timeBonus;
    const scaled =
      difficultyMult >= 1.4
        ? Math.round(baseCount * 1.2)
        : difficultyMult <= 0.75
          ? Math.max(1, baseCount - 1)
          : baseCount;
    return THREE.MathUtils.clamp(scaled, 1, 6);
  }

  private getSurfaceHeightAt(
    x: number,
    z: number,
    footY: number,
    radius: number,
    worldColliders: WorldCollider[],
    buildingManager?: BuildingManager,
    colliderHash?: ColliderSpatialHash,
  ): number {
    let bestY = groundHeightAt(x, z);
    const stepTol = 0.38;

    let list = worldColliders;
    if (colliderHash) {
      colliderHash.queryBox(x - radius - 1.5, x + radius + 1.5, z - radius - 1.5, z + radius + 1.5, _enemyQueryBuf);
      list = _enemyQueryBuf;
    }

    for (let cIdx = 0; cIdx < list.length; cIdx++) {
      const col = list[cIdx];
      if (footY < col.maxY - stepTol) continue;

      if (col.type === 'box') {
        if (
          x + radius > col.minX &&
          x - radius < col.maxX &&
          z + radius > col.minZ &&
          z - radius < col.maxZ &&
          col.maxY > bestY
        ) {
          bestY = col.maxY;
        }
      } else if (col.type === 'cylinder') {
        const d = Math.hypot(x - col.x, z - col.z);
        if (d < col.radius + radius * 0.75 && col.maxY > bestY) {
          bestY = col.maxY;
        }
      } else if (col.type === 'rotated_box') {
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

    if (buildingManager) {
      const structs = buildingManager.getStructures();
      for (let sIdx = 0; sIdx < structs.length; sIdx++) {
        const fcList = structs[sIdx].frameColliders;
        for (let k = 0; k < fcList.length; k++) {
          const col = fcList[k];
          if (
            footY >= col.maxY - stepTol &&
            x + radius > col.minX &&
            x - radius < col.maxX &&
            z + radius > col.minZ &&
            z - radius < col.maxZ &&
            col.maxY > bestY
          ) {
            bestY = col.maxY;
          }
        }
      }
    }
    return bestY;
  }

  private resolveWorldHorizontalCollisions(
    pos: THREE.Vector3,
    radius: number,
    worldColliders: WorldCollider[],
    colliderHash?: ColliderSpatialHash,
  ): { hitWall: boolean; jumpableStepTopY: number } {
    const entityHeight = 1.25;
    let hitWall = false;
    let jumpableStepTopY = -9999;

    let list = worldColliders;
    if (colliderHash) {
      colliderHash.queryBox(pos.x - radius - 1.5, pos.x + radius + 1.5, pos.z - radius - 1.5, pos.z + radius + 1.5, _enemyColliderBuf);
      list = _enemyColliderBuf;
    }

    for (let cIdx = 0; cIdx < list.length; cIdx++) {
      const col = list[cIdx];
      if (pos.y >= col.maxY - 0.34 || pos.y + entityHeight <= col.minY + 0.05) {
        continue;
      }

      if (col.type === 'box') {
        const cx = THREE.MathUtils.clamp(pos.x, col.minX, col.maxX);
        const cz = THREE.MathUtils.clamp(pos.z, col.minZ, col.maxZ);
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          hitWall = true;
          if (col.maxY > pos.y + 0.3 && col.maxY <= pos.y + 2.15 && col.maxY > jumpableStepTopY) {
            jumpableStepTopY = col.maxY;
          }
          if (distSq > 0.00001) {
            const d = Math.sqrt(distSq);
            const overlap = radius - d;
            pos.x += (dx / d) * overlap;
            pos.z += (dz / d) * overlap;
          } else {
            const pL = Math.abs(pos.x - col.minX);
            const pR = Math.abs(col.maxX - pos.x);
            const pF = Math.abs(pos.z - col.minZ);
            const pB = Math.abs(col.maxZ - pos.z);
            const minP = Math.min(pL, pR, pF, pB);
            if (minP === pL) pos.x = col.minX - radius;
            else if (minP === pR) pos.x = col.maxX + radius;
            else if (minP === pF) pos.z = col.minZ - radius;
            else pos.z = col.maxZ + radius;
          }
        }
      } else if (col.type === 'cylinder') {
        const dx = pos.x - col.x;
        const dz = pos.z - col.z;
        const dist = Math.hypot(dx, dz);
        const minDist = col.radius + radius;
        if (dist < minDist) {
          hitWall = true;
          if (col.maxY > pos.y + 0.3 && col.maxY <= pos.y + 2.15 && col.maxY > jumpableStepTopY) {
            jumpableStepTopY = col.maxY;
          }
          if (dist > 0.0001) {
            const push = minDist - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            pos.z += minDist;
          }
        }
      } else if (col.type === 'rotated_box') {
        const dx = pos.x - col.cx;
        const dz = pos.z - col.cz;
        const cosR = Math.cos(col.rotY);
        const sinR = Math.sin(col.rotY);
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;

        const cx = THREE.MathUtils.clamp(lx, -col.halfW, col.halfW);
        const cz = THREE.MathUtils.clamp(lz, -col.halfD, col.halfD);
        const pdx = lx - cx;
        const pdz = lz - cz;
        const distSq = pdx * pdx + pdz * pdz;

        if (distSq < radius * radius) {
          hitWall = true;
          if (col.maxY > pos.y + 0.3 && col.maxY <= pos.y + 2.15 && col.maxY > jumpableStepTopY) {
            jumpableStepTopY = col.maxY;
          }
          let pushLX = 0;
          let pushLZ = 0;
          if (distSq > 0.00001) {
            const d = Math.sqrt(distSq);
            const overlap = radius - d;
            pushLX = (pdx / d) * overlap;
            pushLZ = (pdz / d) * overlap;
          } else {
            const pL = Math.abs(lx + col.halfW);
            const pR = Math.abs(col.halfW - lx);
            const pF = Math.abs(lz + col.halfD);
            const pB = Math.abs(col.halfD - lz);
            const minP = Math.min(pL, pR, pF, pB);
            if (minP === pL) pushLX = -(pL + radius);
            else if (minP === pR) pushLX = pR + radius;
            else if (minP === pF) pushLZ = -(pF + radius);
            else pushLZ = pB + radius;
          }
          pos.x += pushLX * cosR + pushLZ * sinR;
          pos.z += -pushLX * sinR + pushLZ * cosR;
        }
      }
    }

    return { hitWall, jumpableStepTopY };
  }

  private findNextClimbPlatformTarget(
    enemyPos: THREE.Vector3,
    goalX: number,
    goalZ: number,
    worldColliders: WorldCollider[],
    buildingManager?: BuildingManager,
    colliderHash?: ColliderSpatialHash,
  ): { x: number; z: number; topY: number } | null {
    const minTop = enemyPos.y + 0.42;
    const maxTop = enemyPos.y + 2.05;
    let bestScore = Infinity;
    let bestX = 0;
    let bestZ = 0;
    let bestTopY = 0;
    let found = false;

    const considerPoint = (px: number, pz: number, topY: number) => {
      const distEnemy = Math.hypot(px - enemyPos.x, pz - enemyPos.z);
      if (distEnemy > 9.5) return;
      const distGoal = Math.hypot(px - goalX, pz - goalZ);
      const score = distEnemy * 1.35 + distGoal * 0.16;
      if (score < bestScore) {
        bestScore = score;
        bestX = px;
        bestZ = pz;
        bestTopY = topY;
        found = true;
      }
    };

    let list = worldColliders;
    if (colliderHash) {
      colliderHash.queryBox(enemyPos.x - 10.5, enemyPos.x + 10.5, enemyPos.z - 10.5, enemyPos.z + 10.5, _enemyQueryBuf);
      list = _enemyQueryBuf;
    }

    for (let cIdx = 0; cIdx < list.length; cIdx++) {
      const col = list[cIdx];
      if (col.maxY < minTop || col.maxY > maxTop) continue;

      if (col.type === 'box') {
        const nx = THREE.MathUtils.clamp(enemyPos.x, col.minX, col.maxX);
        const nz = THREE.MathUtils.clamp(enemyPos.z, col.minZ, col.maxZ);
        const cx = (col.minX + col.maxX) * 0.5;
        const cz = (col.minZ + col.maxZ) * 0.5;
        const w = col.maxX - col.minX;
        const d = col.maxZ - col.minZ;
        if (w <= 8.5 && d <= 8.5) {
          considerPoint(cx, cz, col.maxY);
        } else {
          // Large landing slab rim: step slightly inward from nearest rim point
          const toCenterX = cx - nx;
          const toCenterZ = cz - nz;
          const len = Math.hypot(toCenterX, toCenterZ) || 1;
          considerPoint(nx + (toCenterX / len) * 1.1, nz + (toCenterZ / len) * 1.1, col.maxY);
        }
      } else if (col.type === 'rotated_box') {
        const dx = enemyPos.x - col.cx;
        const dz = enemyPos.z - col.cz;
        const cosR = Math.cos(col.rotY);
        const sinR = Math.sin(col.rotY);
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;
        if (col.halfW <= 4.5 && col.halfD <= 4.5) {
          considerPoint(col.cx, col.cz, col.maxY);
        } else {
          const nlx = THREE.MathUtils.clamp(lx, -col.halfW + 0.9, col.halfW - 0.9);
          const nlz = THREE.MathUtils.clamp(lz, -col.halfD + 0.9, col.halfD - 0.9);
          const wx = col.cx + nlx * cosR + nlz * sinR;
          const wz = col.cz - nlx * sinR + nlz * cosR;
          considerPoint(wx, wz, col.maxY);
        }
      } else if (col.type === 'cylinder') {
        considerPoint(col.x, col.z, col.maxY);
      }
    }

    if (buildingManager) {
      const structs = buildingManager.getStructures();
      for (let sIdx = 0; sIdx < structs.length; sIdx++) {
        const fcList = structs[sIdx].frameColliders;
        for (let k = 0; k < fcList.length; k++) {
          const col = fcList[k];
          if (col.maxY < minTop || col.maxY > maxTop) continue;
          const cx = (col.minX + col.maxX) * 0.5;
          const cz = (col.minZ + col.maxZ) * 0.5;
          considerPoint(cx, cz, col.maxY);
        }
      }
    }

    return found ? { x: bestX, z: bestZ, topY: bestTopY } : null;
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerLevel: number,
    cameraPos: THREE.Vector3,
    playerIsDead: boolean,
    onPlayerHit: (damage: number, hitDir: THREE.Vector3) => void,
    buildingManager?: BuildingManager,
    difficultyMult = 1,
    isNight = false,
    bossesDefeated?: Record<BossType, number>,
    dayNumber = 1,
    dayPhase: 'Dawn' | 'Day' | 'Dusk' | 'Night' = 'Day',
    worldColliders: WorldCollider[] = [],
    colliderHash?: ColliderSpatialHash,
  ): void {
    const playerBiome = biomeAt(playerPos.x, playerPos.z);

    // Keep dense world clusters streamed cleanly within sight range (throttled ~8Hz)
    this.clusterSyncTimer -= dt;
    if (this.clusterSyncTimer <= 0) {
      this.clusterSyncTimer = 0.12;
      this.syncClusterStreaming(playerPos, playerLevel, difficultyMult);
    }

    // Spawning Rules:
    // - Night ALWAYS spawns night enemies
    // - Day spawns every 3 seconds when approaching a biome whose boss is not yet defeated, and stops once defeated
    const activeApproachBiome = this.resolveActiveApproachBiome(
      playerPos,
      playerBiome,
      bossesDefeated,
    );
    const shouldSpawn = isNight || activeApproachBiome !== null;

    const targetBiome = isNight ? playerBiome : (activeApproachBiome ?? playerBiome);
    const currentSpawnInterval = isNight
      ? Math.max(1.8, 3.0 / Math.max(0.85, difficultyMult))
      : 3.0;
    const biomeCapBonus =
      targetBiome === 'desert' ? 10 : targetBiome === 'deep_forest' ? 5 : 0;
    const dayCapBonus = Math.min(20, Math.max(0, dayNumber - 1) * 3);
    const currentMaxWaveEnemies = Math.min(
      72,
      Math.round(
        ((isNight ? 32 : 24) + biomeCapBonus + dayCapBonus) *
          Math.max(0.75, difficultyMult),
      ),
    );

    if (!playerIsDead && shouldSpawn) {
      if (!this.wasShouldSpawn) {
        this.spawnTimer = Math.max(this.spawnTimer, currentSpawnInterval - 0.8);
      }
      this.spawnTimer += dt;
      if (this.spawnTimer >= currentSpawnInterval) {
        this.spawnTimer -= currentSpawnInterval;
        let activeWaveCount = 0;
        for (let k = 0; k < this.enemies.length; k++) {
          if (this.enemies[k].isWaveSpawn) activeWaveCount++;
        }
        const qtyPerSpawn = this.computeSpawnQuantity(
          targetBiome,
          dayNumber,
          dayPhase,
          isNight,
          difficultyMult,
        );
        const slotsAvailable = Math.max(0, currentMaxWaveEnemies - activeWaveCount);
        const toSpawn = Math.min(qtyPerSpawn, slotsAvailable);
        for (let s = 0; s < toSpawn; s++) {
          this.spawnEnemyNearPlayer(
            playerPos,
            playerLevel,
            elapsed,
            difficultyMult,
            isNight,
            targetBiome,
            worldColliders,
            buildingManager,
            colliderHash,
          );
        }
      }
    } else if (!shouldSpawn) {
      this.spawnTimer = 0;
    }
    this.wasShouldSpawn = shouldSpawn;

    // Update enemy ranged projectiles (Deep Forest ranged attacks)
    for (let pIdx = this.enemyProjectiles.length - 1; pIdx >= 0; pIdx--) {
      const proj = this.enemyProjectiles[pIdx];
      proj.life -= dt;
      proj.mesh.position.addScaledVector(proj.velocity, dt);
      proj.mesh.rotation.x += dt * 7;
      proj.mesh.rotation.y += dt * 9;

      let remove = proj.life <= 0;
      const gy = getTowerFloorSurfaceAt(
        proj.mesh.position.x,
        proj.mesh.position.z,
        proj.mesh.position.y + 0.5,
      );
      if (proj.mesh.position.y <= gy + 0.15) remove = true;

      if (!remove && !playerIsDead) {
        const pdx = playerPos.x - proj.mesh.position.x;
        const pdy = playerPos.y + 0.9 - proj.mesh.position.y;
        const pdz = playerPos.z - proj.mesh.position.z;
        if (pdx * pdx + pdy * pdy + pdz * pdz <= 0.72 * 0.72) {
          _enemyHitDir.set(proj.velocity.x, 0, proj.velocity.z);
          if (_enemyHitDir.lengthSq() > 0.0001) _enemyHitDir.normalize();
          else _enemyHitDir.set(0, 0, 1);
          onPlayerHit(proj.damage, _enemyHitDir);
          if (proj.shooter && proj.shooter.hp > 0 && proj.shooter.group.visible) {
            this.startMonsterFallbackWander(proj.shooter, playerPos.x, playerPos.z);
          }
          remove = true;
        }
      }

      if (!remove && buildingManager) {
        const hitStruct = buildingManager.findStructureAtPoint(proj.mesh.position, 0.35);
        if (hitStruct) {
          buildingManager.damageStructureByMonster(hitStruct);
          if (proj.shooter && proj.shooter.hp > 0 && proj.shooter.group.visible) {
            this.startMonsterFallbackWander(
              proj.shooter,
              hitStruct.position.x,
              hitStruct.position.z,
            );
          }
          remove = true;
        }
      }

      if (remove) {
        this.retireRangedBolt(proj);
        this.enemyProjectiles.splice(pIdx, 1);
      }
    }

    const flyerTargetY = playerPos.y + 1.05;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const pdx = playerPos.x - enemy.group.position.x;
      const pdz = playerPos.z - enemy.group.position.z;
      const distPlayerXZ = Math.hypot(pdx, pdz);

      // Recycle untouched far-away cluster members cleanly back into stream pool
      if (enemy.isRoaming && enemy.clusterMember && distPlayerXZ > 112) {
        enemy.clusterMember.spawned = false;
        this.enemies.splice(i, 1);
        this.retireEnemy(enemy);
        continue;
      }

      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
      enemy.rangedCooldown = Math.max(0, enemy.rangedCooldown - dt);
      enemy.lungeCooldown = Math.max(0, enemy.lungeCooldown - dt);
      enemy.jumpCooldown = Math.max(0, enemy.jumpCooldown - dt);
      enemy.retreatTimer = Math.max(0, enemy.retreatTimer - dt);
      if (enemy.chillTimer > 0) {
        enemy.chillTimer = Math.max(0, enemy.chillTimer - dt);
        if (enemy.chillTimer <= 0) {
          enemy.chillFactor = 1;
        }
      }

      if (enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer -= dt;
        if (!enemy.isFlashing) {
          enemy.isFlashing = true;
          for (const bm of enemy.bodyMeshes) bm.material = this.hitFlashMat;
        }
      } else if (enemy.isFlashing) {
        enemy.isFlashing = false;
        const baseBodyMat = this.speciesBodyMats[enemy.species]!;
        for (const bm of enemy.bodyMeshes) bm.material = baseBodyMat;
      }

      // Skip detailed AI/animation/collision beyond 75m (keeps framerate high with hundreds of cluster monsters)
      if (enemy.isRoaming && distPlayerXZ > 75) {
        enemy.group.visible = distPlayerXZ < 94;
        continue;
      }
      enemy.group.visible = true;

      // Wake up roaming biome & tower monsters when player approaches on same elevation
      if (enemy.isRoaming) {
        const sameTowerBand = enemy.towerBoss
          ? Math.abs(playerPos.y - enemy.group.position.y) < 10.5 && distPlayerXZ < 28
          : distPlayerXZ < 22 || (playerBiome === enemy.biome && distPlayerXZ < 30 && Math.abs(playerPos.y - enemy.group.position.y) < 12);
        if (sameTowerBand) {
          enemy.isRoaming = false;
        }
      }

      // Determine target position: fallback/wander (3s post-hit), roaming, or Night structure/player pursuit
      let targetX = playerPos.x;
      let targetY = enemy.isFlying ? flyerTargetY : playerPos.y;
      let targetZ = playerPos.z;
      let targetingStructure = false;
      const isFallingBackWander = !enemy.isRoaming && enemy.retreatTimer > 0;

      if (enemy.isRoaming) {
        enemy.wanderTimer -= dt;
        if (
          enemy.wanderTimer <= 0 ||
          Math.hypot(enemy.wanderX - enemy.group.position.x, enemy.wanderZ - enemy.group.position.z) < 0.9
        ) {
          enemy.wanderTimer = 3.0 + Math.random() * 3.5;
          const ang = Math.random() * Math.PI * 2;
          const rad = 0.6 + Math.random() * 1.4;
          enemy.wanderX = enemy.homeX + Math.cos(ang) * rad;
          enemy.wanderZ = enemy.homeZ + Math.sin(ang) * rad;
        }
        targetX = enemy.wanderX;
        targetZ = enemy.wanderZ;
        const baseY = enemy.homeY !== undefined ? enemy.homeY : groundHeightAt(targetX, targetZ);
        targetY = baseY + (enemy.isFlying ? 1.5 : 0);
      } else if (isFallingBackWander) {
        enemy.wanderTimer -= dt;
        if (
          enemy.wanderTimer <= 0 ||
          Math.hypot(enemy.retreatTargetX - enemy.group.position.x, enemy.retreatTargetZ - enemy.group.position.z) < 1.1
        ) {
          enemy.wanderTimer = 0.75 + Math.random() * 0.75;
          const awayX = enemy.group.position.x - enemy.retreatOriginX;
          const awayZ = enemy.group.position.z - enemy.retreatOriginZ;
          const awayBase =
            Math.hypot(awayX, awayZ) > 0.05
              ? Math.atan2(awayZ, awayX)
              : Math.random() * Math.PI * 2;
          const ang = awayBase + (Math.random() - 0.5) * 2.4;
          const rad = 3.2 + Math.random() * 4.2;
          enemy.retreatTargetX = THREE.MathUtils.clamp(
            enemy.group.position.x + Math.cos(ang) * rad,
            -WORLD_PLAYABLE_LIMIT + 4,
            WORLD_PLAYABLE_LIMIT - 4,
          );
          enemy.retreatTargetZ = THREE.MathUtils.clamp(
            enemy.group.position.z + Math.sin(ang) * rad,
            -WORLD_PLAYABLE_LIMIT + 4,
            WORLD_PLAYABLE_LIMIT - 4,
          );
        }
        targetX = enemy.retreatTargetX;
        targetZ = enemy.retreatTargetZ;
        targetY = enemy.group.position.y + (enemy.isFlying ? 0.45 : 0);
      } else if (isNight && buildingManager && !playerIsDead) {
        const prio = buildingManager.findNightPriorityStructure(enemy.group.position, 95);
        if (prio) {
          targetX = prio.position.x;
          targetZ = prio.position.z;
          targetY = prio.position.y + (enemy.isFlying ? 1.5 : 0);
          targetingStructure = true;
        }
      }

      // If a ground monster is chasing an elevated target (e.g. up tower platforms, bridges, or player roofs),
      // steer toward the next reachable step platform within jump reach so it climbs right up behind the player!
      let climbingPlatformTarget = false;
      if (
        !enemy.isFlying &&
        !enemy.isRoaming &&
        !isFallingBackWander &&
        !playerIsDead &&
        targetY > enemy.group.position.y + 0.85 &&
        (worldColliders.length > 0 || colliderHash)
      ) {
        const nextStep = this.findNextClimbPlatformTarget(
          enemy.group.position,
          targetX,
          targetZ,
          worldColliders,
          buildingManager,
          colliderHash,
        );
        if (nextStep) {
          targetX = nextStep.x;
          targetZ = nextStep.z;
          targetY = nextStep.topY;
          climbingPlatformTarget = true;
        }
      }

      const dx = targetX - enemy.group.position.x;
      const dy = targetY - enemy.group.position.y;
      const dz = targetZ - enemy.group.position.z;
      const distXZ = Math.hypot(dx, dz);
      const dist3D = Math.hypot(dx, dy, dz);

      const baseMoveSpeed = enemy.isRoaming
        ? enemy.speed * 0.3
        : isFallingBackWander
          ? enemy.speed * 0.78
          : isNight
            ? enemy.speed * 1.18
            : enemy.speed;
      const effectiveSpeed = baseMoveSpeed * enemy.chillFactor;

      // Deep Forest Biome 2-Attack Patterns (1 Melee Lunge + 1 Ranged Thorn Orb)
      if (!enemy.isRoaming && !isFallingBackWander && !playerIsDead && enemy.biome === 'deep_forest') {
        if (!targetingStructure && distPlayerXZ >= 4.5 && distPlayerXZ <= 17.5 && enemy.rangedCooldown <= 0) {
          enemy.rangedCooldown = 3.1 + Math.random() * 1.1;
          _enemyBoltOrigin.set(
            enemy.group.position.x,
            enemy.group.position.y + 0.85,
            enemy.group.position.z,
          );
          _enemyBoltTarget.set(playerPos.x, playerPos.y + 0.9, playerPos.z);
          this.spawnRangedBolt(
            _enemyBoltOrigin,
            _enemyBoltTarget,
            Math.max(4, Math.round(enemy.damage * 0.8)),
            enemy,
          );
        } else if (distXZ > 1.2 && distXZ <= 5.2 && enemy.lungeCooldown <= 0) {
          enemy.lungeCooldown = 2.6 + Math.random() * 0.9;
          if (distXZ > 0.01) {
            enemy.velocity.x += (dx / distXZ) * 7.8;
            enemy.velocity.z += (dz / distXZ) * 7.8;
          }
        }
      }

      if (!playerIsDead && distXZ > 0.01) {
        if (enemy.isFlying && dist3D > 0.01) {
          const desiredVx = (dx / dist3D) * effectiveSpeed;
          const desiredVy =
            (dy / dist3D) * effectiveSpeed + Math.sin(elapsed * 4.5 + enemy.phase) * 0.45;
          const desiredVz = (dz / dist3D) * effectiveSpeed;

          enemy.velocity.x = THREE.MathUtils.damp(enemy.velocity.x, desiredVx, 4.5, dt);
          enemy.velocity.y = THREE.MathUtils.damp(enemy.velocity.y, desiredVy, 4.5, dt);
          enemy.velocity.z = THREE.MathUtils.damp(enemy.velocity.z, desiredVz, 4.5, dt);
        } else {
          const moveSpeedXZ = enemy.isGrounded ? effectiveSpeed : Math.max(effectiveSpeed * 1.18, 5.4);
          const desiredVx = (dx / distXZ) * moveSpeedXZ;
          const desiredVz = (dz / distXZ) * moveSpeedXZ;
          const horizLambda = enemy.isGrounded ? 6.5 : 5.4;
          enemy.velocity.x = THREE.MathUtils.damp(enemy.velocity.x, desiredVx, horizLambda, dt);
          enemy.velocity.z = THREE.MathUtils.damp(enemy.velocity.z, desiredVz, horizLambda, dt);
        }

        if (distPlayerXZ < 45) {
          for (let j = i - 1; j >= 0; j--) {
            const other = this.enemies[j];
            if (Math.abs(enemy.group.position.y - other.group.position.y) > 1.5) continue;
            const sx = enemy.group.position.x - other.group.position.x;
            const sz = enemy.group.position.z - other.group.position.z;
            if (Math.abs(sx) > 2.2 || Math.abs(sz) > 2.2) continue;
            const sDist = Math.hypot(sx, sz);
            const minSep = enemy.hitRadius + other.hitRadius + 0.12;
            if (sDist > 0.01 && sDist < minSep) {
              const push = ((minSep - sDist) / minSep) * 3.8 * dt;
              enemy.velocity.x += (sx / sDist) * push;
              enemy.velocity.z += (sz / sDist) * push;
              other.velocity.x -= (sx / sDist) * push;
              other.velocity.z -= (sz / sDist) * push;
            }
          }
        }

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - enemy.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        enemy.group.rotation.y += diff * (1 - Math.exp(-8.5 * dt));
      } else {
        enemy.velocity.x *= Math.exp(-3 * dt);
        enemy.velocity.z *= Math.exp(-3 * dt);
        if (enemy.isFlying) enemy.velocity.y *= Math.exp(-3 * dt);
      }

      // Gravity for non-flying monsters so they jump, arc, and land cleanly across platforms!
      if (!enemy.isFlying) {
        enemy.velocity.y -= 24.0 * dt;
        enemy.velocity.y = Math.max(enemy.velocity.y, -28);
      }

      enemy.group.position.addScaledVector(enemy.velocity, dt);

      // Collide horizontally with static world/tower geometry (walls, ledges, doors, rocks)
      let worldHitWall = false;
      let jumpableStepTopY = -9999;
      if ((worldColliders.length > 0 || colliderHash) && (distPlayerXZ < 65 || !enemy.isRoaming)) {
        const res = this.resolveWorldHorizontalCollisions(
          enemy.group.position,
          Math.max(0.28, enemy.hitRadius * 0.72),
          worldColliders,
          colliderHash,
        );
        worldHitWall = res.hitWall;
        jumpableStepTopY = res.jumpableStepTopY;
      }

      // Collide with & attack blocking or targeted player-built structures
      let structHit = false;
      let structTopY = -9999;
      if (buildingManager) {
        const hitStruct = buildingManager.findStructureAtPoint(
          enemy.group.position,
          enemy.hitRadius + 0.45,
        );
        if (hitStruct) {
          structHit = true;
          const c = hitStruct.collider;
          if (c.maxY > enemy.group.position.y + 0.25 && c.maxY <= enemy.group.position.y + 2.2) {
            structTopY = c.maxY;
          }
          const r = enemy.hitRadius + 0.25;
          const closestX = THREE.MathUtils.clamp(enemy.group.position.x, c.minX, c.maxX);
          const closestZ = THREE.MathUtils.clamp(enemy.group.position.z, c.minZ, c.maxZ);
          const ox = enemy.group.position.x - closestX;
          const oz = enemy.group.position.z - closestZ;
          const distSq = ox * ox + oz * oz;
          if (distSq > 0.0001 && distSq < r * r) {
            const d = Math.sqrt(distSq);
            const push = r - d;
            enemy.group.position.x += (ox / d) * push;
            enemy.group.position.z += (oz / d) * push;
          } else if (distSq <= 0.0001) {
            const penL = Math.abs(enemy.group.position.x - c.minX);
            const penR = Math.abs(c.maxX - enemy.group.position.x);
            const penF = Math.abs(enemy.group.position.z - c.minZ);
            const penB = Math.abs(c.maxZ - enemy.group.position.z);
            const minP = Math.min(penL, penR, penF, penB);
            if (minP === penL) enemy.group.position.x = c.minX - r;
            else if (minP === penR) enemy.group.position.x = c.maxX + r;
            else if (minP === penF) enemy.group.position.z = c.minZ - r;
            else enemy.group.position.z = c.maxZ + r;
          }

          if (!playerIsDead && enemy.attackCooldown <= 0 && !isFallingBackWander) {
            enemy.attackCooldown = isNight ? 0.82 : 1.0;
            const pushDirX = enemy.group.position.x - hitStruct.position.x;
            const pushDirZ = enemy.group.position.z - hitStruct.position.z;
            const len = Math.hypot(pushDirX, pushDirZ) || 1;
            enemy.velocity.x = (pushDirX / len) * 3.8;
            enemy.velocity.z = (pushDirZ / len) * 3.8;
            buildingManager.damageStructureByMonster(hitStruct);
            this.startMonsterFallbackWander(enemy, hitStruct.position.x, hitStruct.position.z);
          }
        }
      }

      // Full 3D surface grounding (Terrain + Tower Floors + Challenge Pads + Player Structures)
      if (enemy.isFlying) {
        const supportY =
          (worldColliders.length > 0 || colliderHash) && distPlayerXZ < 65
            ? this.getSurfaceHeightAt(
                enemy.group.position.x,
                enemy.group.position.z,
                enemy.group.position.y,
                enemy.hitRadius * 0.65,
                worldColliders,
                buildingManager,
                colliderHash,
              )
            : groundHeightAt(enemy.group.position.x, enemy.group.position.z);
        const minFlyY = supportY + 0.72;
        if (enemy.group.position.y < minFlyY) {
          enemy.group.position.y = minFlyY;
          if (enemy.velocity.y < 0) enemy.velocity.y = 0;
        }
        enemy.isGrounded = false;
      } else {
        const supportY =
          (worldColliders.length > 0 || colliderHash) && (distPlayerXZ < 65 || !enemy.isRoaming)
            ? this.getSurfaceHeightAt(
                enemy.group.position.x,
                enemy.group.position.z,
                enemy.group.position.y,
                enemy.hitRadius * 0.65,
                worldColliders,
                buildingManager,
                colliderHash,
              )
            : groundHeightAt(enemy.group.position.x, enemy.group.position.z);

        if (enemy.group.position.y <= supportY + 0.02 && enemy.velocity.y <= 0.1) {
          enemy.group.position.y = supportY;
          enemy.velocity.y = 0;
          enemy.isGrounded = true;
        } else if (enemy.group.position.y > supportY + 0.12) {
          enemy.isGrounded = false;
        }

        // Smart Monster Jump AI: Leap up steps/challenges, cross platform gaps, and scale roofs/ledges!
        if (!enemy.isRoaming && !isFallingBackWander && !playerIsDead && enemy.isGrounded && enemy.jumpCooldown <= 0) {
          const movedSinceCheck = Math.hypot(
            enemy.group.position.x - enemy.lastProgressX,
            enemy.group.position.z - enemy.lastProgressZ,
          );
          if (movedSinceCheck < effectiveSpeed * dt * 0.28 && distXZ > 1.35) {
            enemy.stuckTimer += dt;
          } else {
            enemy.stuckTimer = Math.max(0, enemy.stuckTimer - dt * 2.0);
          }

          let shouldJump = false;
          let jumpVy = 11.0;
          let launchSpeed = Math.max(effectiveSpeed * 1.2, effectiveSpeed + 1.8);

          // 1) Directly adjacent to a climbable ledge, stair pad, or structure block
          if (jumpableStepTopY > -9000 || structTopY > -9000) {
            shouldJump = true;
            jumpVy = 11.2;
            launchSpeed = Math.max(effectiveSpeed * 1.25, effectiveSpeed + 2.6);
          }
          // 2) Approaching next platform pad while pursuing an elevated target
          else if (climbingPlatformTarget && distXZ < 6.4 && distXZ > 0.6) {
            const nx = dx / Math.max(0.01, distXZ);
            const nz = dz / Math.max(0.01, distXZ);
            const aheadSupport = this.getSurfaceHeightAt(
              enemy.group.position.x + nx * 1.05,
              enemy.group.position.z + nz * 1.05,
              enemy.group.position.y,
              enemy.hitRadius * 0.5,
              worldColliders,
              buildingManager,
              colliderHash,
            );
            if (aheadSupport < enemy.group.position.y - 0.35 || distXZ < 2.85) {
              shouldJump = true;
              jumpVy = 11.35;
              // Ballistically match horizontal leap speed to reliably reach pad center
              launchSpeed = THREE.MathUtils.clamp(distXZ / 0.58, effectiveSpeed * 1.25, 9.2);
            }
          }
          // 3) Anti-fall gap jump when crossing over edges/bridges toward player
          else if (distXZ > 1.4 && (targetY >= enemy.group.position.y - 1.2 || worldHitWall)) {
            const nx = dx / Math.max(0.01, distXZ);
            const nz = dz / Math.max(0.01, distXZ);
            const aheadSupport = this.getSurfaceHeightAt(
              enemy.group.position.x + nx * 1.25,
              enemy.group.position.z + nz * 1.25,
              enemy.group.position.y,
              enemy.hitRadius * 0.55,
              worldColliders,
              buildingManager,
              colliderHash,
            );
            if (aheadSupport < enemy.group.position.y - 1.0) {
              shouldJump = true;
              jumpVy = 10.9;
              launchSpeed = Math.max(effectiveSpeed * 1.2, effectiveSpeed + 3.0);
            }
          }

          // 4) Stuck hop against terrain/obstacle while target is higher up
          if (!shouldJump && (worldHitWall || structHit || enemy.stuckTimer > 0.42) && targetY > enemy.group.position.y + 0.5) {
            shouldJump = true;
            jumpVy = 11.1;
            launchSpeed = Math.max(effectiveSpeed * 1.2, effectiveSpeed + 2.2);
          }

          if (shouldJump) {
            enemy.velocity.y = jumpVy;
            if (distXZ > 0.01) {
              enemy.velocity.x = (dx / distXZ) * launchSpeed;
              enemy.velocity.z = (dz / distXZ) * launchSpeed;
            }
            enemy.isGrounded = false;
            enemy.jumpCooldown = 0.44;
            enemy.stuckTimer = 0;
          }
        }

        // Fail-safe Vertical Catch-Up Respawn: If a chasing monster falls far below or gets blocked by 5+ platforms/floors,
        // relocate/re-spawn it onto a valid walkable floor or platform near the player so monsters follow everywhere!
        if (!enemy.isRoaming && !isFallingBackWander && !playerIsDead && !targetingStructure) {
          const verticalGap = playerPos.y - enemy.group.position.y;
          const farBelowOrBlocked =
            verticalGap > 3.6 ||
            (Math.abs(verticalGap) > 2.4 && enemy.stuckTimer > 0.9) ||
            (distPlayerXZ > 34 && verticalGap > 2.0);
          if (farBelowOrBlocked) {
            enemy.unreachableTimer += dt;
          } else if (verticalGap < 1.8 && !worldHitWall) {
            enemy.unreachableTimer = Math.max(0, enemy.unreachableTimer - dt * 1.8);
          }

          const shouldRelocate =
            enemy.unreachableTimer >= 2.1 ||
            (verticalGap > 6.8 && enemy.isGrounded && enemy.unreachableTimer >= 0.85);
          if (shouldRelocate && distPlayerXZ < 72) {
            const spot = this.findWalkableSpotNearPlayer(
              playerPos,
              5.5,
              13.5,
              worldColliders,
              buildingManager,
              colliderHash,
            );
            if (spot) {
              enemy.group.position.set(spot.x, spot.y + 0.05, spot.z);
              enemy.velocity.set(0, 0, 0);
              enemy.isGrounded = true;
              enemy.unreachableTimer = 0;
              enemy.stuckTimer = 0;
              enemy.lastProgressX = spot.x;
              enemy.lastProgressZ = spot.z;
            } else {
              enemy.unreachableTimer = 1.2;
            }
          }
        }

        enemy.lastProgressX = enemy.group.position.x;
        enemy.lastProgressZ = enemy.group.position.z;
      }

      // Species-specific procedural animations
      const moveAmt = Math.min(1, Math.hypot(enemy.velocity.x, enemy.velocity.z) / Math.max(0.5, effectiveSpeed));
      if (enemy.wings.length === 2) {
        const freq = enemy.species === 'bat' ? 14.5 : 11.5;
        const flap = Math.sin(elapsed * freq + enemy.phase) * 0.72;
        enemy.wings[0].rotation.z = flap;
        enemy.wings[1].rotation.z = -flap;
      }

      if (enemy.legs.length === 4) {
        const strideFreq = enemy.species === 'bear' ? 7 : 11;
        const swing = Math.sin(elapsed * strideFreq + enemy.phase) * 0.55 * moveAmt;
        enemy.legs[0].rotation.x = swing;
        enemy.legs[1].rotation.x = -swing;
        enemy.legs[2].rotation.x = -swing;
        enemy.legs[3].rotation.x = swing;
        enemy.visualRoot.position.y = Math.abs(Math.sin(elapsed * strideFreq + enemy.phase)) * 0.055 * moveAmt;
      }

      if (enemy.tail) {
        const tailFreq = enemy.species === 'dog' ? 12 : 6;
        enemy.tail.rotation.y = Math.sin(elapsed * tailFreq + enemy.phase) * 0.38;
      }

      if (enemy.species === 'mushroom') {
        const hop = Math.abs(Math.sin(elapsed * 5.2 + enemy.phase));
        enemy.visualRoot.position.y = hop * 0.22 * moveAmt;
        enemy.visualRoot.scale.set(
          1 + (1 - hop) * 0.08,
          0.92 + hop * 0.14,
          1 + (1 - hop) * 0.08,
        );
      } else if (enemy.species === 'worms') {
        for (let sIdx = 0; sIdx < enemy.segments.length; sIdx++) {
          const seg = enemy.segments[sIdx];
          const wave = Math.sin(elapsed * 7.5 + enemy.phase - sIdx * 0.9);
          seg.position.z = 0.48 - sIdx * 0.26 + wave * 0.045;
          seg.scale.setScalar(1 + wave * 0.12);
        }
      } else if (enemy.species === 'snake') {
        for (let sIdx = 0; sIdx < enemy.segments.length; sIdx++) {
          const amp = sIdx === 0 ? 0.04 : 0.14;
          enemy.segments[sIdx].position.x = Math.sin(elapsed * 8.5 + enemy.phase - sIdx * 0.85) * amp;
        }
      }

      const showHpBar = distPlayerXZ < 34 || enemy.hp < enemy.maxHp;
      enemy.hpBarGroup.visible = showHpBar;
      if (showHpBar) {
        enemy.hpBarGroup.lookAt(cameraPos);
      }

      // Contact hit check against player
      const reach = enemy.hitRadius + 0.52;
      if (
        !playerIsDead &&
        !isFallingBackWander &&
        distPlayerXZ < reach &&
        Math.abs(enemy.group.position.y - playerPos.y) < 1.8 &&
        enemy.attackCooldown <= 0
      ) {
        enemy.attackCooldown = 1.0;
        _enemyHitDir.set(pdx, 0, pdz);
        if (_enemyHitDir.lengthSq() > 0.0001) _enemyHitDir.normalize();
        else _enemyHitDir.set(0, 0, 1);

        enemy.velocity.addScaledVector(_enemyHitDir, -4.2);
        if (enemy.isFlying) enemy.velocity.y += 1.4;
        onPlayerHit(enemy.damage, _enemyHitDir);
        this.startMonsterFallbackWander(enemy, playerPos.x, playerPos.z);
      }
    }
  }

  public dispose(): void {
    this.clearAll();
    const speciesKeys = Object.keys(this.enemyPools) as EnemyType[];
    for (let k = 0; k < speciesKeys.length; k++) {
      const pool = this.enemyPools[speciesKeys[k]];
      if (pool) {
        for (let i = 0; i < pool.length; i++) {
          this.scene.remove(pool[i].group);
        }
      }
    }
    this.enemyPools = {};
    for (let i = 0; i < this.rangedBoltPool.length; i++) {
      this.scene.remove(this.rangedBoltPool[i].mesh);
    }
    this.rangedBoltPool.length = 0;
    this.geometries.forEach((g) => g.dispose());
    this.ownMaterials.forEach((m) => m.dispose());
  }
}
