import * as THREE from 'three';
import { BossManager } from './bosses';
import { Enemy, EnemyManager } from './enemies';
import { MaterialPalette } from './materials';
import { getTowerFloorSurfaceAt } from './terrain';
import {
  BossType,
  EnemyType,
  FireballComputedStats,
  FireballUpgrades,
  IvoryArrowComputedStats,
  IvoryArrowUpgrades,
  MAX_SKILL_QUANTITY_LEVEL,
  MeteorComputedStats,
  MeteorUpgrades,
  TomeComputedBonuses,
  UnlockedSkills,
  WoodenShurikenComputedStats,
  WoodenShurikenUpgrades,
} from './types';

const NEUTRAL_TOMES: TomeComputedBonuses = {
  lifestealPct: 0,
  attackSpeedMult: 1,
  critChanceBonus: 0,
  damageMult: 1,
  expMultBonus: 0,
};

interface FireballProjectile {
  kind: 'fireball';
  group: THREE.Group;
  shellMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  velocity: THREE.Vector3;
  damage: number;
  radius: number;
  maxTargets: number;
  hitIds: Set<number>;
  life: number;
}

interface IvoryArrowProjectile {
  kind: 'ivory_arrow';
  group: THREE.Group;
  velocity: THREE.Vector3;
  damage: number;
  critChance: number;
  critMultiplier: number;
  radius: number;
  maxTargets: number;
  hitIds: Set<number>;
  life: number;
}

interface WoodenShurikenProjectile {
  kind: 'wooden_shuriken';
  group: THREE.Group;
  velocity: THREE.Vector3;
  speed: number;
  damage: number;
  remainingBounces: number;
  hitIds: Set<number>;
  life: number;
}

interface MeteorProjectile {
  kind: 'meteor';
  group: THREE.Group;
  velocity: THREE.Vector3;
  damage: number;
  critChance: number;
  critMultiplier: number;
  blastRadius: number;
  life: number;
}

interface MeteorBlastWave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  maxRadius: number;
  age: number;
  duration: number;
}

type ActiveProjectile =
  | FireballProjectile
  | IvoryArrowProjectile
  | WoodenShurikenProjectile
  | MeteorProjectile;

export interface AllSkillUpgrades {
  fireball: FireballUpgrades;
  ivoryArrow: IvoryArrowUpgrades;
  woodenShuriken: WoodenShurikenUpgrades;
  meteor: MeteorUpgrades;
}

interface TargetCandidate {
  id: number;
  x: number;
  y: number;
  z: number;
}

const _dir = new THREE.Vector3();
const _kbDir = new THREE.Vector3();
const _originCenter = new THREE.Vector3();
const _shotOrigin = new THREE.Vector3();
const _shotDir = new THREE.Vector3();
const _baseDir = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _meteorSpawnPos = new THREE.Vector3();
const _hitPos = new THREE.Vector3();
const _bounceOrigin = new THREE.Vector3();
const _enemySnapshot: Enemy[] = [];
const _nearTargetPool: TargetCandidate[] = [];
const _farTargetPool: TargetCandidate[] = [];
const _nearTargetStore: TargetCandidate[] = [];
const _farTargetStore: TargetCandidate[] = [];

export function rollSkillDamage(
  baseDamage: number,
  critChance: number,
  critMultiplier: number,
): { damage: number; isCrit: boolean } {
  const overflow = Math.max(0, critChance - 1);
  const isCrit = critChance >= 1 || Math.random() < critChance;
  if (!isCrit) {
    return { damage: baseDamage, isCrit: false };
  }
  // Crit overflow above 100% directly scales the critical damage multiplier
  const effectiveMultiplier = critMultiplier * (1 + overflow);
  return {
    damage: Math.round(baseDamage * effectiveMultiplier),
    isCrit: true,
  };
}

export function computeFireballStats(
  upgrades: FireballUpgrades,
  tomes: TomeComputedBonuses = NEUTRAL_TOMES,
): FireballComputedStats {
  const fireRate = 1 * tomes.attackSpeedMult;
  const interval = 1 / fireRate;
  const quantity = Math.min(
    MAX_SKILL_QUANTITY_LEVEL,
    Math.max(1, upgrades.quantity),
  );
  const damage = Math.round((22 + (upgrades.damage - 1) * 10) * tomes.damageMult);
  const radius = 0.22 + (upgrades.size - 1) * 0.02;
  const maxTargets = upgrades.size <= 1 ? 1 : upgrades.size * 2;
  return {
    fireRate,
    interval,
    quantity,
    damage,
    radius,
    maxTargets,
  };
}

export function computeIvoryArrowStats(
  upgrades: IvoryArrowUpgrades,
  tomes: TomeComputedBonuses = NEUTRAL_TOMES,
): IvoryArrowComputedStats {
  const fireRate = (1 / 1.35) * tomes.attackSpeedMult;
  const interval = 1 / fireRate;
  const qtyLevel = Math.min(
    MAX_SKILL_QUANTITY_LEVEL,
    Math.max(1, upgrades.quantity),
  );
  const quantity = 2 + (qtyLevel - 1);
  const baseDamage = Math.round(18 * tomes.damageMult);
  const critChance = 0.2 + (upgrades.critChance - 1) * 0.18 + tomes.critChanceBonus;
  const critMultiplier = 1.8 + (upgrades.critDamage - 1) * 0.35;
  const overflow = Math.max(0, critChance - 1);
  const effectiveCritMultiplier = critMultiplier * (1 + overflow);
  const overflowBonusPct = Math.round(overflow * 100);
  const radius = 0.36 + (upgrades.size - 1) * 0.02;
  return {
    fireRate,
    interval,
    quantity,
    baseDamage,
    critChance,
    critMultiplier,
    effectiveCritMultiplier,
    overflowBonusPct,
    radius,
  };
}

export function computeWoodenShurikenStats(
  upgrades: WoodenShurikenUpgrades,
  tomes: TomeComputedBonuses = NEUTRAL_TOMES,
): WoodenShurikenComputedStats {
  const fireRate = 1.05 * tomes.attackSpeedMult;
  const interval = 1 / fireRate;
  const quantity = Math.min(
    MAX_SKILL_QUANTITY_LEVEL,
    Math.max(1, upgrades.quantity),
  );
  const bounces = upgrades.bounce;
  const damage = Math.round((18 + (upgrades.damage - 1) * 9) * tomes.damageMult);
  return {
    fireRate,
    interval,
    quantity,
    bounces,
    damage,
  };
}

export function computeMeteorStats(
  upgrades: MeteorUpgrades,
  tomes: TomeComputedBonuses = NEUTRAL_TOMES,
): MeteorComputedStats {
  const fireRate = (1 / 2.4) * tomes.attackSpeedMult;
  const interval = 1 / fireRate;
  const quantity = Math.min(
    MAX_SKILL_QUANTITY_LEVEL,
    Math.max(1, upgrades.quantity),
  );
  const blastRadius = 1.35 + (upgrades.size - 1) * 0.02;
  const damage = Math.round((44 + (upgrades.damage - 1) * 18) * tomes.damageMult);
  const critChance = 0.22 + (upgrades.critChance - 1) * 0.18 + tomes.critChanceBonus;
  const critMultiplier = 2.0;
  const overflow = Math.max(0, critChance - 1);
  const effectiveCritMultiplier = critMultiplier * (1 + overflow);
  const overflowBonusPct = Math.round(overflow * 100);
  return {
    fireRate,
    interval,
    quantity,
    blastRadius,
    damage,
    critChance,
    critMultiplier,
    effectiveCritMultiplier,
    overflowBonusPct,
  };
}

export class SkillManager {
  private scene: THREE.Scene;
  private materials: MaterialPalette;
  private projectiles: ActiveProjectile[] = [];
  private blastWaves: MeteorBlastWave[] = [];
  private fireballPool: FireballProjectile[] = [];
  private ivoryArrowPool: IvoryArrowProjectile[] = [];
  private shurikenPool: WoodenShurikenProjectile[] = [];
  private meteorPool: MeteorProjectile[] = [];
  private blastWavePool: MeteorBlastWave[] = [];

  private fireballTimer = 0.25;
  private ivoryTimer = 0.35;
  private shurikenTimer = 0.4;
  private meteorTimer = 0.7;
  private castSoundCooldown = 0;

  private geometries: THREE.BufferGeometry[] = [];
  private ownMaterials: THREE.Material[] = [];

  private coreGeo: THREE.BufferGeometry;
  private shellGeo: THREE.BufferGeometry;
  private ringGeo: THREE.BufferGeometry;

  private arrowShaftGeo: THREE.BufferGeometry;
  private arrowTipGeo: THREE.BufferGeometry;
  private arrowFletchGeo: THREE.BufferGeometry;
  private ivoryMat: THREE.MeshStandardMaterial;

  private shurikenBladeGeo: THREE.BufferGeometry;
  private shurikenHubGeo: THREE.BufferGeometry;
  private shurikenMat: THREE.MeshStandardMaterial;

  private meteorRockGeo: THREE.BufferGeometry;
  private meteorHaloGeo: THREE.BufferGeometry;
  private meteorMat: THREE.MeshStandardMaterial;
  private blastRingGeo: THREE.BufferGeometry;

  constructor(scene: THREE.Scene, materials: MaterialPalette) {
    this.scene = scene;
    this.materials = materials;

    const track = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.ownMaterials.push(m);
      return m;
    };

    // Fireball
    this.coreGeo = track(new THREE.SphereGeometry(0.55, 10, 8));
    this.shellGeo = track(new THREE.DodecahedronGeometry(1.0, 1));
    this.ringGeo = track(new THREE.TorusGeometry(1.12, 0.1, 6, 16));

    // Ivory Arrow
    this.arrowShaftGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 1.15, 7));
    this.arrowShaftGeo.rotateX(Math.PI / 2);
    this.arrowTipGeo = track(new THREE.ConeGeometry(0.14, 0.38, 6));
    this.arrowTipGeo.rotateX(Math.PI / 2);
    this.arrowFletchGeo = track(new THREE.BoxGeometry(0.24, 0.02, 0.24));
    this.ivoryMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.6,
        roughness: 0.25,
        metalness: 0.2,
      }),
    );

    // Wooden Shuriken
    this.shurikenBladeGeo = track(new THREE.BoxGeometry(0.92, 0.08, 0.22));
    this.shurikenHubGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10));
    this.shurikenMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x854d0e,
        emissive: 0x166534,
        emissiveIntensity: 0.28,
        roughness: 0.62,
        metalness: 0.08,
      }),
    );

    // Meteor
    this.meteorRockGeo = track(new THREE.DodecahedronGeometry(0.85, 1));
    this.meteorHaloGeo = track(new THREE.SphereGeometry(1.08, 10, 8));
    this.meteorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7c2d12,
        emissive: 0xea580c,
        emissiveIntensity: 1.25,
        roughness: 0.5,
        metalness: 0.1,
      }),
    );
    this.blastRingGeo = track(new THREE.RingGeometry(0.65, 1.0, 28));
    this.blastRingGeo.rotateX(-Math.PI / 2);
  }

  private retireProjectile(p: ActiveProjectile): void {
    p.group.visible = false;
    if (p.kind === 'fireball') {
      p.hitIds.clear();
      this.fireballPool.push(p);
    } else if (p.kind === 'ivory_arrow') {
      p.hitIds.clear();
      this.ivoryArrowPool.push(p);
    } else if (p.kind === 'wooden_shuriken') {
      p.hitIds.clear();
      this.shurikenPool.push(p);
    } else {
      this.meteorPool.push(p);
    }
  }

  private retireBlastWave(b: MeteorBlastWave): void {
    b.mesh.visible = false;
    this.blastWavePool.push(b);
  }

  public clearAll(): void {
    for (let i = 0; i < this.projectiles.length; i++) {
      this.retireProjectile(this.projectiles[i]);
    }
    this.projectiles.length = 0;
    for (let i = 0; i < this.blastWaves.length; i++) {
      this.retireBlastWave(this.blastWaves[i]);
    }
    this.blastWaves.length = 0;
    this.fireballTimer = 0.25;
    this.ivoryTimer = 0.35;
    this.shurikenTimer = 0.4;
    this.meteorTimer = 0.7;
    this.castSoundCooldown = 0;
  }

  private getEnemyCenterY(enemy: Enemy): number {
    return enemy.isFlying
      ? enemy.group.position.y
      : enemy.group.position.y + 0.55;
  }

  private buildTargetPool(
    origin: THREE.Vector3,
    enemies: readonly Enemy[],
    bossManager: BossManager,
    excludeIds?: Set<number>,
    maxRange = 55,
    preferRange = 36,
  ): TargetCandidate[] {
    const preferSq = preferRange * preferRange;
    const maxSq = maxRange * maxRange;
    _nearTargetPool.length = 0;
    _farTargetPool.length = 0;
    let nearIdx = 0;
    let farIdx = 0;

    const pushNear = (id: number, x: number, y: number, z: number) => {
      let slot = _nearTargetStore[nearIdx];
      if (!slot) {
        slot = { id, x, y, z };
        _nearTargetStore[nearIdx] = slot;
      } else {
        slot.id = id;
        slot.x = x;
        slot.y = y;
        slot.z = z;
      }
      nearIdx++;
      _nearTargetPool.push(slot);
    };

    const pushFar = (id: number, x: number, y: number, z: number) => {
      let slot = _farTargetStore[farIdx];
      if (!slot) {
        slot = { id, x, y, z };
        _farTargetStore[farIdx] = slot;
      } else {
        slot.id = id;
        slot.x = x;
        slot.y = y;
        slot.z = z;
      }
      farIdx++;
      _farTargetPool.push(slot);
    };

    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (excludeIds?.has(enemy.id)) continue;
      const ex = enemy.group.position.x;
      const ey = this.getEnemyCenterY(enemy);
      const ez = enemy.group.position.z;
      const dx = ex - origin.x;
      const dy = ey - origin.y;
      const dz = ez - origin.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq <= maxSq) {
        if (distSq <= preferSq) {
          pushNear(enemy.id, ex, ey, ez);
        } else {
          pushFar(enemy.id, ex, ey, ez);
        }
      }
    }

    const boss = bossManager.getActiveBoss();
    if (boss && !excludeIds?.has(-1)) {
      const bx = boss.group.position.x;
      const by = boss.group.position.y + 1.5;
      const bz = boss.group.position.z;
      const dx = bx - origin.x;
      const dy = by - origin.y;
      const dz = bz - origin.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq <= maxSq) {
        if (distSq <= preferSq) {
          pushNear(-1, bx, by, bz);
        } else {
          pushFar(-1, bx, by, bz);
        }
      }
    }

    return _nearTargetPool.length > 0 ? _nearTargetPool : _farTargetPool;
  }

  private findRandomTarget(
    origin: THREE.Vector3,
    enemies: readonly Enemy[],
    bossManager: BossManager,
    excludeIds?: Set<number>,
    maxRange = 55,
    preferRange = 36,
  ): TargetCandidate | null {
    const pool = this.buildTargetPool(
      origin,
      enemies,
      bossManager,
      excludeIds,
      maxRange,
      preferRange,
    );
    if (pool.length === 0) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private enforceProjectileCap(): void {
    while (this.projectiles.length >= 280) {
      const oldest = this.projectiles.shift();
      if (oldest) {
        this.retireProjectile(oldest);
      }
    }
  }

  private spawnFireball(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    stats: FireballComputedStats,
  ): void {
    this.enforceProjectileCap();
    const speed = 16.0;
    let p = this.fireballPool.pop();
    if (!p) {
      const group = new THREE.Group();
      const coreMesh = new THREE.Mesh(this.coreGeo, this.materials.fireballCore);
      const shellMesh = new THREE.Mesh(this.shellGeo, this.materials.fireballShell);
      const ringMesh = new THREE.Mesh(this.ringGeo, this.materials.slashRing);
      group.add(coreMesh, shellMesh, ringMesh);
      this.scene.add(group);
      p = {
        kind: 'fireball',
        group,
        shellMesh,
        ringMesh,
        velocity: new THREE.Vector3(),
        damage: stats.damage,
        radius: stats.radius,
        maxTargets: stats.maxTargets,
        hitIds: new Set<number>(),
        life: 2.4,
      };
    }

    p.group.position.copy(origin);
    p.group.rotation.set(0, 0, 0);
    p.group.scale.setScalar(stats.radius);
    p.shellMesh.rotation.set(0, 0, 0);
    p.ringMesh.rotation.set(0, 0, 0);
    p.group.visible = true;
    p.velocity.copy(direction).multiplyScalar(speed);
    p.damage = stats.damage;
    p.radius = stats.radius;
    p.maxTargets = stats.maxTargets;
    p.hitIds.clear();
    p.life = 2.4;
    this.projectiles.push(p);
  }

  private spawnIvoryArrow(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    stats: IvoryArrowComputedStats,
    sizeLevel: number,
  ): void {
    this.enforceProjectileCap();
    let p = this.ivoryArrowPool.pop();
    if (!p) {
      const group = new THREE.Group();
      const shaft = new THREE.Mesh(this.arrowShaftGeo, this.ivoryMat);
      const tip = new THREE.Mesh(this.arrowTipGeo, this.materials.brass);
      tip.position.z = 0.65;
      const fletch = new THREE.Mesh(this.arrowFletchGeo, this.materials.brass);
      fletch.position.z = -0.5;
      group.add(shaft, tip, fletch);
      this.scene.add(group);
      p = {
        kind: 'ivory_arrow',
        group,
        velocity: new THREE.Vector3(),
        damage: stats.baseDamage,
        critChance: stats.critChance,
        critMultiplier: stats.critMultiplier,
        radius: stats.radius,
        maxTargets: Math.max(1, sizeLevel),
        hitIds: new Set<number>(),
        life: 1.75,
      };
    }

    const scale = 0.85 + (sizeLevel - 1) * 0.02;
    p.group.position.copy(origin);
    p.group.scale.setScalar(scale);
    _lookTarget.copy(origin).add(direction);
    p.group.lookAt(_lookTarget);
    p.group.visible = true;
    p.velocity.copy(direction).multiplyScalar(23.5);
    p.damage = stats.baseDamage;
    p.critChance = stats.critChance;
    p.critMultiplier = stats.critMultiplier;
    p.radius = stats.radius;
    p.maxTargets = Math.max(1, sizeLevel);
    p.hitIds.clear();
    p.life = 1.75;
    this.projectiles.push(p);
  }

  private spawnWoodenShuriken(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    stats: WoodenShurikenComputedStats,
  ): void {
    this.enforceProjectileCap();
    const speed = 19.0;
    let p = this.shurikenPool.pop();
    if (!p) {
      const group = new THREE.Group();
      const bladeA = new THREE.Mesh(this.shurikenBladeGeo, this.shurikenMat);
      const bladeB = new THREE.Mesh(this.shurikenBladeGeo, this.shurikenMat);
      bladeB.rotation.y = Math.PI / 2;
      const hub = new THREE.Mesh(this.shurikenHubGeo, this.materials.brass);
      group.add(bladeA, bladeB, hub);
      this.scene.add(group);
      p = {
        kind: 'wooden_shuriken',
        group,
        velocity: new THREE.Vector3(),
        speed,
        damage: stats.damage,
        remainingBounces: stats.bounces,
        hitIds: new Set<number>(),
        life: 2.8,
      };
    }

    p.group.position.copy(origin);
    p.group.rotation.set(0, 0, 0);
    p.group.visible = true;
    p.velocity.copy(direction).multiplyScalar(speed);
    p.speed = speed;
    p.damage = stats.damage;
    p.remainingBounces = stats.bounces;
    p.hitIds.clear();
    p.life = 2.8;
    this.projectiles.push(p);
  }

  private spawnMeteor(
    targetX: number,
    targetY: number,
    targetZ: number,
    stats: MeteorComputedStats,
  ): void {
    this.enforceProjectileCap();
    let p = this.meteorPool.pop();
    if (!p) {
      const group = new THREE.Group();
      const rock = new THREE.Mesh(this.meteorRockGeo, this.meteorMat);
      const halo = new THREE.Mesh(this.meteorHaloGeo, this.materials.fireballShell);
      group.add(rock, halo);
      this.scene.add(group);
      p = {
        kind: 'meteor',
        group,
        velocity: new THREE.Vector3(),
        damage: stats.damage,
        critChance: stats.critChance,
        critMultiplier: stats.critMultiplier,
        blastRadius: stats.blastRadius,
        life: 1.6,
      };
    }

    _meteorSpawnPos.set(
      targetX + (Math.random() - 0.5) * 3.5,
      targetY + 13.5,
      targetZ + (Math.random() - 0.5) * 3.5,
    );
    p.group.position.copy(_meteorSpawnPos);
    p.group.rotation.set(0, 0, 0);
    const visualScale = Math.max(0.45, 0.52 + (stats.blastRadius - 1.35));
    p.group.scale.setScalar(visualScale);
    p.group.visible = true;

    p.velocity
      .set(
        targetX - _meteorSpawnPos.x,
        targetY - _meteorSpawnPos.y,
        targetZ - _meteorSpawnPos.z,
      )
      .normalize()
      .multiplyScalar(22.0);
    p.damage = stats.damage;
    p.critChance = stats.critChance;
    p.critMultiplier = stats.critMultiplier;
    p.blastRadius = stats.blastRadius;
    p.life = 1.6;
    this.projectiles.push(p);
  }

  private spawnBlastWave(pos: THREE.Vector3, maxRadius: number): void {
    let wave = this.blastWavePool.pop();
    if (!wave) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.blastRingGeo, mat);
      this.scene.add(mesh);
      wave = {
        mesh,
        mat,
        maxRadius,
        age: 0,
        duration: 0.38,
      };
    }

    const gy = getTowerFloorSurfaceAt(pos.x, pos.z, pos.y + 0.5);
    wave.mesh.position.set(pos.x, gy + 0.16, pos.z);
    wave.mesh.scale.setScalar(0.4);
    wave.mat.opacity = 0.85;
    wave.mesh.visible = true;
    wave.maxRadius = maxRadius;
    wave.age = 0;
    wave.duration = 0.38;
    this.blastWaves.push(wave);
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    _playerYaw: number,
    unlocked: UnlockedSkills,
    upgrades: AllSkillUpgrades,
    tomes: TomeComputedBonuses,
    enemyManager: EnemyManager,
    bossManager: BossManager,
    playerIsDead: boolean,
    autoShootEnabled: boolean,
    onCast: () => void,
    onHitEnemy: (
      pos: THREE.Vector3,
      defeated: boolean,
      species: EnemyType,
      expValue: number,
      damageDealt: number,
    ) => void,
    onHitBoss: (
      pos: THREE.Vector3,
      defeated: boolean,
      bossType: BossType,
      damageDealt: number,
    ) => void,
  ): void {
    const enemies = enemyManager.getEnemies();
    const activeBoss = bossManager.getActiveBoss();
    _originCenter.set(playerPos.x, playerPos.y + 1.05, playerPos.z);

    this.castSoundCooldown = Math.max(0, this.castSoundCooldown - dt);
    let anySkillCastThisFrame = false;
    const targetPool =
      !playerIsDead && autoShootEnabled
        ? this.buildTargetPool(_originCenter, enemies, bossManager)
        : null;
    const pickTarget = () =>
      targetPool && targetPool.length > 0
        ? targetPool[Math.floor(Math.random() * targetPool.length)]
        : null;

    // 1. Fireball (Sequential straight-line shots spaced evenly across interval, aimed at random enemies)
    if (!playerIsDead && autoShootEnabled && unlocked.fireball) {
      const fbStats = computeFireballStats(upgrades.fireball, tomes);
      const evenInterval = Math.max(0.012, fbStats.interval / Math.max(1, fbStats.quantity));
      this.fireballTimer -= dt;
      let fired = 0;
      while (this.fireballTimer <= 0 && fired < 6) {
        const target = pickTarget();
        if (!target) {
          this.fireballTimer = 0;
          break;
        }
        this.fireballTimer += evenInterval;
        _dir
          .set(
            target.x - _originCenter.x,
            target.y - _originCenter.y,
            target.z - _originCenter.z,
          )
          .normalize();
        _shotOrigin.copy(_originCenter).addScaledVector(_dir, 0.65);
        this.spawnFireball(_shotOrigin, _dir, fbStats);
        anySkillCastThisFrame = true;
        fired++;
      }
      if (this.fireballTimer < -evenInterval * 2) {
        this.fireballTimer = 0;
      }
    }

    // 2. Ivory Arrow (Chaotic burst volley targeting random nearby enemies)
    if (!playerIsDead && autoShootEnabled && unlocked.ivory_arrow) {
      const iaStats = computeIvoryArrowStats(upgrades.ivoryArrow, tomes);
      const castInterval = Math.max(0.04, iaStats.interval);
      this.ivoryTimer -= dt;
      let casts = 0;
      while (this.ivoryTimer <= 0 && casts < 3) {
        const firstTarget = pickTarget();
        if (!firstTarget) {
          this.ivoryTimer = 0;
          break;
        }
        this.ivoryTimer += castInterval;
        const count = iaStats.quantity;
        const spreadStep = Math.min(0.14, 0.7 / Math.max(1, count));
        for (let k = 0; k < count; k++) {
          const shotTarget = k === 0 ? firstTarget : pickTarget() ?? firstTarget;
          _baseDir
            .set(
              shotTarget.x - _originCenter.x,
              shotTarget.y - _originCenter.y,
              shotTarget.z - _originCenter.z,
            )
            .normalize();
          const baseYaw = Math.atan2(_baseDir.x, _baseDir.z);
          const jitter =
            shotTarget.id === firstTarget.id && count > 1
              ? (k - (count - 1) / 2) * spreadStep
              : (Math.random() - 0.5) * 0.08;
          _shotDir
            .set(Math.sin(baseYaw + jitter), _baseDir.y, Math.cos(baseYaw + jitter))
            .normalize();
          _shotOrigin.copy(_originCenter).addScaledVector(_shotDir, 0.65);
          this.spawnIvoryArrow(_shotOrigin, _shotDir, iaStats, upgrades.ivoryArrow.size);
        }
        anySkillCastThisFrame = true;
        casts++;
      }
      if (this.ivoryTimer < -castInterval * 2) {
        this.ivoryTimer = 0;
      }
    }

    // 3. Wooden Shuriken (Straight-line throws toward random enemies + Ricochet Bounce, spaced evenly per second)
    if (!playerIsDead && autoShootEnabled && unlocked.wooden_shuriken) {
      const wsStats = computeWoodenShurikenStats(upgrades.woodenShuriken, tomes);
      const evenInterval = Math.max(0.012, wsStats.interval / Math.max(1, wsStats.quantity));
      this.shurikenTimer -= dt;
      let fired = 0;
      while (this.shurikenTimer <= 0 && fired < 6) {
        const target = pickTarget();
        if (!target) {
          this.shurikenTimer = 0;
          break;
        }
        this.shurikenTimer += evenInterval;
        _shotDir
          .set(
            target.x - _originCenter.x,
            target.y - _originCenter.y,
            target.z - _originCenter.z,
          )
          .normalize();
        _shotOrigin.copy(_originCenter).addScaledVector(_shotDir, 0.65);
        this.spawnWoodenShuriken(_shotOrigin, _shotDir, wsStats);
        anySkillCastThisFrame = true;
        fired++;
      }
      if (this.shurikenTimer < -evenInterval * 2) {
        this.shurikenTimer = 0;
      }
    }

    // 4. Meteor (Sky impact AoE targeting random enemies, spaced evenly across interval)
    if (!playerIsDead && autoShootEnabled && unlocked.meteor) {
      const mStats = computeMeteorStats(upgrades.meteor, tomes);
      const evenInterval = Math.max(0.018, mStats.interval / Math.max(1, mStats.quantity));
      this.meteorTimer -= dt;
      let fired = 0;
      while (this.meteorTimer <= 0 && fired < 6) {
        const target = pickTarget();
        if (!target) {
          this.meteorTimer = 0;
          break;
        }
        this.meteorTimer += evenInterval;
        this.spawnMeteor(target.x, target.y, target.z, mStats);
        anySkillCastThisFrame = true;
        fired++;
      }
      if (this.meteorTimer < -evenInterval * 2) {
        this.meteorTimer = 0;
      }
    }

    if (anySkillCastThisFrame && this.castSoundCooldown <= 0) {
      this.castSoundCooldown = 0.06;
      onCast();
    }

    // Animate expanding meteor blast rings
    for (let i = this.blastWaves.length - 1; i >= 0; i--) {
      const b = this.blastWaves[i];
      b.age += dt;
      const t = Math.min(1, b.age / b.duration);
      b.mesh.scale.setScalar(0.4 + t * b.maxRadius);
      b.mat.opacity = Math.max(0, (1 - t) * 0.85);
      if (b.age >= b.duration) {
        this.retireBlastWave(b);
        this.blastWaves.splice(i, 1);
      }
    }

    // Simulate all active projectiles (non-homing straight/ballistic paths)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      p.group.position.addScaledVector(p.velocity, dt);

      if (p.kind === 'fireball') {
        p.shellMesh.rotation.x += dt * 7;
        p.shellMesh.rotation.y += dt * 9;
        p.ringMesh.rotation.z += dt * 11;
        p.ringMesh.rotation.x += dt * 5;
      } else if (p.kind === 'wooden_shuriken') {
        p.group.rotation.y += dt * 24;
      } else if (p.kind === 'meteor') {
        p.group.rotation.x += dt * 6;
        p.group.rotation.z += dt * 5;
      }

      let expired = p.life <= 0;
      const groundY = getTowerFloorSurfaceAt(p.group.position.x, p.group.position.z, p.group.position.y + 0.5);

      if (p.kind === 'meteor') {
        let detonated = p.group.position.y <= groundY + 0.45;
        if (!detonated) {
          for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
            const enemy = enemies[eIdx];
            const dx = enemy.group.position.x - p.group.position.x;
            const dy = this.getEnemyCenterY(enemy) - p.group.position.y;
            const dz = enemy.group.position.z - p.group.position.z;
            const r = enemy.hitRadius + 0.8;
            if (dx * dx + dy * dy + dz * dz <= r * r) {
              detonated = true;
              break;
            }
          }
          if (!detonated && activeBoss) {
            const dx = activeBoss.group.position.x - p.group.position.x;
            const dy = activeBoss.group.position.y + 1.5 - p.group.position.y;
            const dz = activeBoss.group.position.z - p.group.position.z;
            const r = activeBoss.hitRadius + 0.9;
            if (dx * dx + dy * dy + dz * dz <= r * r) {
              detonated = true;
            }
          }
        }

        if (detonated) {
          this.spawnBlastWave(p.group.position, p.blastRadius);
          _enemySnapshot.length = 0;
          for (let k = 0; k < enemies.length; k++) {
            _enemySnapshot.push(enemies[k]);
          }
          for (let k = 0; k < _enemySnapshot.length; k++) {
            const enemy = _enemySnapshot[k];
            const distXZ = Math.hypot(
              enemy.group.position.x - p.group.position.x,
              enemy.group.position.z - p.group.position.z,
            );
            if (distXZ <= p.blastRadius + enemy.hitRadius) {
              const rolled = rollSkillDamage(p.damage, p.critChance, p.critMultiplier);
              _kbDir.set(
                enemy.group.position.x - p.group.position.x,
                0,
                enemy.group.position.z - p.group.position.z,
              );
              if (_kbDir.lengthSq() > 0.001) _kbDir.normalize();
              else _kbDir.set(0, 0, 1);
              _hitPos.copy(enemy.group.position);
              const defeated = enemyManager.damageEnemy(
                enemy,
                rolled.damage,
                _kbDir,
                6.5,
              );
              onHitEnemy(_hitPos, defeated, enemy.species, enemy.expValue, rolled.damage);
            }
          }
          if (activeBoss) {
            const distXZ = Math.hypot(
              activeBoss.group.position.x - p.group.position.x,
              activeBoss.group.position.z - p.group.position.z,
            );
            if (distXZ <= p.blastRadius + activeBoss.hitRadius) {
              const rolled = rollSkillDamage(p.damage, p.critChance, p.critMultiplier);
              _kbDir.set(
                activeBoss.group.position.x - p.group.position.x,
                0,
                activeBoss.group.position.z - p.group.position.z,
              );
              if (_kbDir.lengthSq() > 0.001) _kbDir.normalize();
              else _kbDir.set(0, 0, 1);
              const res = bossManager.damageBoss(rolled.damage, _kbDir, 2.0);
              if (res) onHitBoss(res.pos, res.defeated, res.bossType, rolled.damage);
            }
          }
          expired = true;
        }
      } else {
        const projRadius = p.kind === 'wooden_shuriken' ? 0.55 : p.radius;
        if (p.group.position.y - projRadius * 0.45 <= groundY) {
          expired = true;
        }

        if (!expired) {
          _enemySnapshot.length = 0;
          for (let k = 0; k < enemies.length; k++) {
            _enemySnapshot.push(enemies[k]);
          }
          for (let k = 0; k < _enemySnapshot.length; k++) {
            const enemy = _enemySnapshot[k];
            if (p.hitIds.has(enemy.id)) continue;

            const dx = enemy.group.position.x - p.group.position.x;
            const dy = this.getEnemyCenterY(enemy) - p.group.position.y;
            const dz = enemy.group.position.z - p.group.position.z;
            const hitDist = projRadius + enemy.hitRadius;

            if (dx * dx + dy * dy + dz * dz <= hitDist * hitDist) {
              p.hitIds.add(enemy.id);
              _kbDir.set(p.velocity.x, 0, p.velocity.z);
              if (_kbDir.lengthSq() > 0.001) _kbDir.normalize();
              else _kbDir.set(0, 0, 1);

              const dmg =
                p.kind === 'ivory_arrow'
                  ? rollSkillDamage(p.damage, p.critChance, p.critMultiplier).damage
                  : tomes.critChanceBonus > 0
                    ? rollSkillDamage(p.damage, tomes.critChanceBonus, 1.8).damage
                    : p.damage;

              _hitPos.copy(enemy.group.position);
              const defeated = enemyManager.damageEnemy(enemy, dmg, _kbDir, 4.8);
              onHitEnemy(_hitPos, defeated, enemy.species, enemy.expValue, dmg);

              if (p.kind === 'wooden_shuriken') {
                if (p.remainingBounces > 0) {
                  p.remainingBounces -= 1;
                  _bounceOrigin.copy(p.group.position);
                  const next = this.findRandomTarget(
                    _bounceOrigin,
                    enemyManager.getEnemies(),
                    bossManager,
                    p.hitIds,
                    18,
                    16,
                  );
                  if (next) {
                    p.velocity
                      .set(
                        next.x - p.group.position.x,
                        next.y - p.group.position.y,
                        next.z - p.group.position.z,
                      )
                      .normalize()
                      .multiplyScalar(p.speed);
                  } else {
                    expired = true;
                  }
                } else {
                  expired = true;
                }
                break;
              } else if (p.hitIds.size >= p.maxTargets) {
                expired = true;
                break;
              }
            }
          }
        }

        if (!expired && activeBoss && !p.hitIds.has(-1)) {
          const dx = activeBoss.group.position.x - p.group.position.x;
          const dy = activeBoss.group.position.y + 1.5 - p.group.position.y;
          const dz = activeBoss.group.position.z - p.group.position.z;
          const hitDist = projRadius + activeBoss.hitRadius;

          if (dx * dx + dy * dy + dz * dz <= hitDist * hitDist) {
            p.hitIds.add(-1);
            _kbDir.set(p.velocity.x, 0, p.velocity.z);
            if (_kbDir.lengthSq() > 0.001) _kbDir.normalize();
            else _kbDir.set(0, 0, 1);

            const dmg =
              p.kind === 'ivory_arrow'
                ? rollSkillDamage(p.damage, p.critChance, p.critMultiplier).damage
                : tomes.critChanceBonus > 0
                  ? rollSkillDamage(p.damage, tomes.critChanceBonus, 1.8).damage
                  : p.damage;

            const res = bossManager.damageBoss(dmg, _kbDir, 1.5);
            if (res) {
              onHitBoss(res.pos, res.defeated, res.bossType, dmg);
            }

            if (p.kind === 'wooden_shuriken') {
              if (p.remainingBounces > 0) {
                p.remainingBounces -= 1;
                _bounceOrigin.copy(p.group.position);
                const next = this.findRandomTarget(
                  _bounceOrigin,
                  enemyManager.getEnemies(),
                  bossManager,
                  p.hitIds,
                  18,
                  16,
                );
                if (next) {
                  p.velocity
                    .set(
                      next.x - p.group.position.x,
                      next.y - p.group.position.y,
                      next.z - p.group.position.z,
                    )
                    .normalize()
                    .multiplyScalar(p.speed);
                } else {
                  expired = true;
                }
              } else {
                expired = true;
              }
            } else if (p.hitIds.size >= p.maxTargets) {
              expired = true;
            }
          }
        }
      }

      if (expired) {
        this.retireProjectile(p);
        this.projectiles.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    this.clearAll();
    for (const p of this.fireballPool) this.scene.remove(p.group);
    for (const p of this.ivoryArrowPool) this.scene.remove(p.group);
    for (const p of this.shurikenPool) this.scene.remove(p.group);
    for (const p of this.meteorPool) this.scene.remove(p.group);
    for (const b of this.blastWavePool) {
      this.scene.remove(b.mesh);
      b.mat.dispose();
    }
    this.fireballPool.length = 0;
    this.ivoryArrowPool.length = 0;
    this.shurikenPool.length = 0;
    this.meteorPool.length = 0;
    this.blastWavePool.length = 0;
    this.geometries.forEach((g) => g.dispose());
    this.ownMaterials.forEach((m) => m.dispose());
  }
}
