import * as THREE from 'three';
import type { BuildingManager } from './building';
import { MaterialPalette } from './materials';
import {
  BOSS_ALTARS,
  TOWER_CIRCULAR_RADIUS,
  TOWER_SQUARE_ROOF_HALF,
  getTowerFloorSurfaceAt,
  getTowerRooftopY,
  isTowerSquare,
} from './terrain';
import { ActiveBossHud, BossType } from './types';

export interface ActiveBossEntity {
  type: BossType;
  name: string;
  title: string;
  group: THREE.Group;
  visualRoot: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshStandardMaterial;
  limbs: THREE.Object3D[];
  arms: THREE.Object3D[];
  headPivot: THREE.Object3D | null;
  hp: number;
  maxHp: number;
  baseDamage: number;
  speed: number;
  hitRadius: number;
  velocity: THREE.Vector3;
  hitFlashTimer: number;
  contactCooldown: number;
  // 5-skill AI state machine
  skillList: string[];
  skillIndex: number;
  currentSkill: string;
  aiPhase: 'chase' | 'telegraph' | 'execute' | 'recover';
  aiTimer: number;
  subTick: number;
  chargeDir: THREE.Vector3;
  leapStartY: number;
  chillTimer: number;
  chillFactor: number;
  arenaCenterX: number;
  arenaCenterZ: number;
  arenaY: number;
  arenaHalfExtent: number;
  isSquareArena: boolean;
}

interface BossProjectile {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  velocity: THREE.Vector3;
  gravity: number;
  radius: number;
  damage: number;
  life: number;
  explodeRadius: number;
}

interface BossShockwave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  origin: THREE.Vector3;
  radius: number;
  maxRadius: number;
  expandSpeed: number;
  damage: number;
  hitPlayer: boolean;
}

interface BossHazardZone {
  ringMesh: THREE.Mesh;
  spikeMesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  radius: number;
  delay: number;
  eruptTimer: number;
  erupted: boolean;
  hitPlayer: boolean;
  damage: number;
}

const BOSS_CONFIG: Record<
  BossType,
  {
    name: string;
    title: string;
    maxHp: number;
    baseDamage: number;
    speed: number;
    hitRadius: number;
    skills: string[];
  }
> = {
  deer: {
    name: 'Giant Deer',
    title: 'Sovereign of Grassland',
    maxHp: 560,
    baseDamage: 22,
    speed: 4.5,
    hitRadius: 1.35,
    skills: [
      'Antler Charge',
      'Hoof Shockwave',
      'Gale Antler Volley',
      'Stag Leap Slam',
      "Nature's Whirl",
    ],
  },
  tree: {
    name: 'Giant Tree',
    title: 'Elder Warden of Deep Forest',
    maxHp: 680,
    baseDamage: 24,
    speed: 3.1,
    hitRadius: 1.55,
    skills: [
      'Root Eruption',
      'Timber Sweep',
      'Spore Mortar',
      'Thorn Volley',
      'Canopy Quake',
    ],
  },
  golem: {
    name: 'Giant Golem',
    title: 'Colossus of Desert',
    maxHp: 760,
    baseDamage: 27,
    speed: 3.3,
    hitRadius: 1.6,
    skills: [
      'Boulder Toss',
      'Seismic Fist Slam',
      'Granite Rush',
      'Crystal Shard Nova',
      'Quake Eruption',
    ],
  },
};

const _bossToPlayer = new THREE.Vector3();
const _bossShotOrigin = new THREE.Vector3();
const _bossShotDir = new THREE.Vector3();
const _bossHazardPos = new THREE.Vector3();
const _bossHitDir = new THREE.Vector3();
const _bossDmgPos = new THREE.Vector3();

export class BossManager {
  private scene: THREE.Scene;
  private materials: MaterialPalette;
  private activeBoss: ActiveBossEntity | null = null;
  private projectiles: BossProjectile[] = [];
  private shockwaves: BossShockwave[] = [];
  private hazards: BossHazardZone[] = [];
  private projectilePool: BossProjectile[] = [];
  private shockwavePool: BossShockwave[] = [];
  private hazardPool: BossHazardZone[] = [];

  private geometries: THREE.BufferGeometry[] = [];
  private unitBox: THREE.BufferGeometry;
  private unitSphere: THREE.BufferGeometry;
  private unitCylinder: THREE.BufferGeometry;
  private unitCone: THREE.BufferGeometry;
  private projGeo: THREE.BufferGeometry;
  private ringGeo: THREE.BufferGeometry;
  private spikeGeo: THREE.BufferGeometry;

  constructor(scene: THREE.Scene, materials: MaterialPalette) {
    this.scene = scene;
    this.materials = materials;
    const track = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    this.unitBox = track(new THREE.BoxGeometry(1, 1, 1));
    this.unitSphere = track(new THREE.SphereGeometry(0.5, 12, 10));
    this.unitCylinder = track(new THREE.CylinderGeometry(0.5, 0.5, 1, 10));
    this.unitCone = track(new THREE.ConeGeometry(0.5, 1, 9));
    this.projGeo = track(new THREE.DodecahedronGeometry(0.32, 0));
    this.ringGeo = track(new THREE.RingGeometry(0.76, 1.0, 28));
    this.ringGeo.rotateX(-Math.PI / 2);
    this.spikeGeo = track(new THREE.ConeGeometry(0.45, 2.2, 7));
    this.spikeGeo.translate(0, 1.1, 0);
  }

  public getActiveBoss(): ActiveBossEntity | null {
    return this.activeBoss;
  }

  public getActiveBossHud(): ActiveBossHud | null {
    if (!this.activeBoss) return null;
    return {
      bossType: this.activeBoss.type,
      name: this.activeBoss.name,
      title: this.activeBoss.title,
      hp: Math.ceil(this.activeBoss.hp),
      maxHp: this.activeBoss.maxHp,
      currentSkill:
        this.activeBoss.aiPhase === 'chase'
          ? 'Pursuing'
          : this.activeBoss.currentSkill,
    };
  }

  private retireProjectile(p: BossProjectile): void {
    p.mesh.visible = false;
    this.projectilePool.push(p);
  }

  private retireShockwave(s: BossShockwave): void {
    s.mesh.visible = false;
    this.shockwavePool.push(s);
  }

  private retireHazard(h: BossHazardZone): void {
    h.ringMesh.visible = false;
    h.spikeMesh.visible = false;
    this.hazardPool.push(h);
  }

  public clearAll(): void {
    if (this.activeBoss) {
      this.scene.remove(this.activeBoss.group);
      this.activeBoss.bodyMat.dispose();
      this.activeBoss.accentMat.dispose();
      this.activeBoss.coreMat.dispose();
      this.activeBoss = null;
    }
    for (let i = 0; i < this.projectiles.length; i++) {
      this.retireProjectile(this.projectiles[i]);
    }
    this.projectiles.length = 0;
    for (let i = 0; i < this.shockwaves.length; i++) {
      this.retireShockwave(this.shockwaves[i]);
    }
    this.shockwaves.length = 0;
    for (let i = 0; i < this.hazards.length; i++) {
      this.retireHazard(this.hazards[i]);
    }
    this.hazards.length = 0;
  }

  private addPart(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    scale: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
  ): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.scale.set(scale[0], scale[1], scale[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  public summonBoss(
    bossType: BossType,
    playerLevel: number,
    difficultyMult = 1,
    combatContext?: { estimatedDps: number; playerMaxHp: number },
  ): boolean {
    if (this.activeBoss) return false;
    const altar = BOSS_ALTARS.find((a) => a.id === bossType);
    if (!altar) return false;

    const cfg = BOSS_CONFIG[bossType];
    const group = new THREE.Group();
    const visualRoot = new THREE.Group();
    group.add(visualRoot);

    const limbs: THREE.Object3D[] = [];
    const arms: THREE.Object3D[] = [];
    let headPivot: THREE.Object3D | null = null;

    let bodyMat: THREE.MeshStandardMaterial;
    let accentMat: THREE.MeshStandardMaterial;
    let coreMat: THREE.MeshStandardMaterial;

    const tex = this.materials.textures;

    if (bossType === 'deer') {
      bodyMat = new THREE.MeshStandardMaterial({
        color: 0x8d522c,
        roughness: 0.76,
        metalness: 0.04,
        map: tex.fur,
        bumpMap: tex.furBump,
        bumpScale: 0.032,
      });
      accentMat = new THREE.MeshStandardMaterial({
        color: 0xf4e3c1,
        roughness: 0.55,
        metalness: 0.12,
        map: tex.fur,
        bumpMap: tex.furBump,
        bumpScale: 0.022,
      });
      coreMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.3,
        map: tex.metal,
        bumpMap: tex.metalBump,
        bumpScale: 0.015,
      });

      // Massive noble stag torso + chest mane
      this.addPart(visualRoot, this.unitBox, bodyMat, [0, 1.55, 0], [1.05, 0.95, 2.05]);
      this.addPart(visualRoot, this.unitBox, accentMat, [0, 1.5, 0.72], [0.88, 0.92, 0.78]);

      // Neck & Head with branching golden antlers
      const head = new THREE.Group();
      head.position.set(0, 2.05, 0.95);
      visualRoot.add(head);
      headPivot = head;

      this.addPart(head, this.unitBox, bodyMat, [0, 0.35, 0.12], [0.46, 0.85, 0.52], [0.22, 0, 0]);
      this.addPart(head, this.unitBox, bodyMat, [0, 0.85, 0.34], [0.5, 0.45, 0.78]);
      this.addPart(head, this.unitSphere, coreMat, [-0.22, 0.92, 0.54], [0.12, 0.12, 0.1]);
      this.addPart(head, this.unitSphere, coreMat, [0.22, 0.92, 0.54], [0.12, 0.12, 0.1]);

      // Sweeping antlers
      for (const side of [-1, 1]) {
        this.addPart(head, this.unitCylinder, coreMat, [side * 0.36, 1.48, 0.16], [0.09, 1.05, 0.09], [-0.18, 0, -side * 0.42]);
        this.addPart(head, this.unitCylinder, coreMat, [side * 0.74, 1.95, 0.14], [0.07, 0.75, 0.07], [0.1, 0, -side * 0.2]);
        this.addPart(head, this.unitCone, accentMat, [side * 0.52, 1.68, 0.45], [0.1, 0.55, 0.1], [0.55, 0, -side * 0.25]);
      }

      // 4 long powerful legs
      const legOffsets: Array<[number, number]> = [
        [-0.4, 0.76],
        [0.4, 0.76],
        [-0.4, -0.76],
        [0.4, -0.76],
      ];
      for (const [lx, lz] of legOffsets) {
        const leg = new THREE.Group();
        leg.position.set(lx, 1.15, lz);
        this.addPart(leg, this.unitBox, bodyMat, [0, -0.55, 0], [0.22, 1.15, 0.24]);
        this.addPart(leg, this.unitBox, accentMat, [0, -1.08, 0.04], [0.24, 0.18, 0.3]);
        visualRoot.add(leg);
        limbs.push(leg);
      }
    } else if (bossType === 'tree') {
      bodyMat = new THREE.MeshStandardMaterial({
        color: 0x573d29,
        roughness: 0.92,
        metalness: 0.02,
        map: tex.bark,
        bumpMap: tex.barkBump,
        bumpScale: 0.052,
      });
      accentMat = new THREE.MeshStandardMaterial({
        color: 0x357d46,
        roughness: 0.84,
        metalness: 0.0,
        map: tex.foliage,
        bumpMap: tex.foliageBump,
        bumpScale: 0.035,
      });
      coreMat = new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x16a34a,
        emissiveIntensity: 1.0,
        roughness: 0.2,
        metalness: 0.1,
        bumpMap: tex.scalesBump,
        bumpScale: 0.02,
      });

      // Massive gnarled treant trunk + buttress roots
      this.addPart(visualRoot, this.unitCylinder, bodyMat, [0, 1.75, 0], [1.25, 2.6, 1.15]);
      this.addPart(visualRoot, this.unitSphere, coreMat, [0, 1.8, 0.52], [0.46, 0.58, 0.28]);
      // Eyes
      this.addPart(visualRoot, this.unitSphere, coreMat, [-0.26, 2.55, 0.55], [0.16, 0.14, 0.12]);
      this.addPart(visualRoot, this.unitSphere, coreMat, [0.26, 2.55, 0.55], [0.16, 0.14, 0.12]);

      // Leafy canopy crown
      this.addPart(visualRoot, this.unitCone, accentMat, [0, 3.65, 0], [2.6, 1.85, 2.6]);
      this.addPart(visualRoot, this.unitCone, accentMat, [0, 4.65, 0], [1.85, 1.4, 1.85]);

      // Heavy branch arms
      for (const side of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(side * 0.85, 2.35, 0);
        this.addPart(arm, this.unitBox, bodyMat, [side * 0.45, -0.35, 0.2], [0.42, 1.45, 0.42], [0.3, 0, side * 0.35]);
        this.addPart(arm, this.unitSphere, accentMat, [side * 0.75, -0.9, 0.4], [0.65, 0.5, 0.65]);
        visualRoot.add(arm);
        arms.push(arm);
      }

      // 2 rooted legs
      for (const side of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(side * 0.48, 0.72, 0);
        this.addPart(leg, this.unitCylinder, bodyMat, [0, -0.36, 0], [0.48, 0.76, 0.54]);
        visualRoot.add(leg);
        limbs.push(leg);
      }
    } else {
      // Giant Golem
      bodyMat = new THREE.MeshStandardMaterial({
        color: 0x5a6774,
        roughness: 0.88,
        metalness: 0.08,
        map: tex.rock,
        bumpMap: tex.rockBump,
        bumpScale: 0.052,
      });
      accentMat = new THREE.MeshStandardMaterial({
        color: 0x5c7269,
        roughness: 0.72,
        metalness: 0.14,
        map: tex.stone,
        bumpMap: tex.stoneBump,
        bumpScale: 0.042,
      });
      coreMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.15,
        roughness: 0.15,
        metalness: 0.3,
        map: tex.metal,
        bumpMap: tex.metalBump,
        bumpScale: 0.018,
      });

      // Broad monolithic torso + chest rune core + head monolith
      this.addPart(visualRoot, this.unitBox, bodyMat, [0, 1.95, 0], [1.75, 1.45, 1.1]);
      this.addPart(visualRoot, this.unitBox, accentMat, [0, 2.5, 0], [2.15, 0.45, 1.2]);
      this.addPart(visualRoot, this.unitSphere, coreMat, [0, 1.95, 0.56], [0.52, 0.52, 0.28]);

      const head = new THREE.Group();
      head.position.set(0, 2.9, 0.1);
      visualRoot.add(head);
      headPivot = head;
      this.addPart(head, this.unitBox, bodyMat, [0, 0.18, 0], [0.74, 0.62, 0.68]);
      this.addPart(head, this.unitBox, coreMat, [0, 0.22, 0.35], [0.46, 0.12, 0.08]);

      // Colossal stone arms & fists
      for (const side of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(side * 1.25, 2.35, 0);
        this.addPart(arm, this.unitBox, accentMat, [0, 0, 0], [0.65, 0.65, 0.65]);
        this.addPart(arm, this.unitBox, bodyMat, [side * 0.12, -0.95, 0.12], [0.54, 1.25, 0.54]);
        this.addPart(arm, this.unitBox, bodyMat, [side * 0.14, -1.65, 0.18], [0.68, 0.62, 0.68]);
        visualRoot.add(arm);
        arms.push(arm);
      }

      // Pillar legs
      for (const side of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(side * 0.52, 1.15, 0);
        this.addPart(leg, this.unitBox, bodyMat, [0, -0.58, 0], [0.58, 1.16, 0.62]);
        visualRoot.add(leg);
        limbs.push(leg);
      }
    }

    const gy = getTowerRooftopY(altar);
    const isSquareArena = isTowerSquare(bossType);
    const arenaHalfExtent = isSquareArena
      ? TOWER_SQUARE_ROOF_HALF - 1.2
      : TOWER_CIRCULAR_RADIUS + 0.2;
    group.position.set(altar.x, gy, altar.z);
    this.scene.add(group);

    // Scale boss HP from character's actual DPS so fights last 30s min .. 300s (5m) max
    const estimatedDps = Math.max(12, combatContext?.estimatedDps ?? (18 + playerLevel * 4));
    const playerMaxHp = Math.max(100, combatContext?.playerMaxHp ?? 100);
    const tierBaseDuration = bossType === 'deer' ? 58 : bossType === 'tree' ? 88 : 122;
    const diffDurationMult =
      difficultyMult < 0.9 ? 0.8 : difficultyMult > 1.7 ? 1.55 : difficultyMult > 1.2 ? 1.28 : 1.0;
    const targetSeconds = Math.max(
      30,
      Math.min(300, tierBaseDuration * diffDurationMult + Math.min(45, playerLevel * 1.1)),
    );
    const minHp = Math.max(240, Math.round(estimatedDps * 30));
    const maxAllowedHp = Math.max(minHp, Math.round(estimatedDps * 300));
    const maxHp = Math.max(minHp, Math.min(maxAllowedHp, Math.round(estimatedDps * targetSeconds)));

    // Prevent bosses from ever 1-hitting the character (cap strongest 1.15x skill hit <= 34% maxHp)
    const rawDamage = Math.round(
      cfg.baseDamage * (1 + (playerLevel - 1) * 0.14) * Math.min(1.5, Math.max(0.7, difficultyMult)),
    );
    const maxSafeBaseDamage = Math.max(8, Math.floor((playerMaxHp * 0.34) / 1.15));
    const baseDamage = Math.max(8, Math.min(rawDamage, maxSafeBaseDamage));

    this.activeBoss = {
      type: bossType,
      name: cfg.name,
      title: cfg.title,
      group,
      visualRoot,
      bodyMat,
      accentMat,
      coreMat,
      limbs,
      arms,
      headPivot,
      hp: maxHp,
      maxHp,
      baseDamage,
      speed: cfg.speed,
      hitRadius: cfg.hitRadius,
      velocity: new THREE.Vector3(),
      hitFlashTimer: 0,
      contactCooldown: 0,
      skillList: cfg.skills,
      skillIndex: 0,
      currentSkill: cfg.skills[0],
      aiPhase: 'chase',
      aiTimer: 2.0,
      subTick: 0,
      chargeDir: new THREE.Vector3(0, 0, 1),
      leapStartY: gy,
      chillTimer: 0,
      chillFactor: 1,
      arenaCenterX: altar.x,
      arenaCenterZ: altar.z,
      arenaY: gy,
      arenaHalfExtent,
      isSquareArena,
    };

    return true;
  }

  public damageBoss(
    amount: number,
    _knockbackDir: THREE.Vector3,
    _knockbackStrength = 0,
  ): { defeated: boolean; pos: THREE.Vector3; bossType: BossType } | null {
    if (!this.activeBoss) return null;
    const boss = this.activeBoss;
    boss.hp = Math.max(0, boss.hp - amount);
    boss.hitFlashTimer = 0.14;
    // Bosses are immune to knockback

    if (boss.hp <= 0) {
      _bossDmgPos.copy(boss.group.position);
      const bossType = boss.type;
      this.scene.remove(boss.group);
      boss.bodyMat.dispose();
      boss.accentMat.dispose();
      boss.coreMat.dispose();
      this.activeBoss = null;
      return { defeated: true, pos: _bossDmgPos, bossType };
    }
    _bossDmgPos.copy(boss.group.position);
    return { defeated: false, pos: _bossDmgPos, bossType: boss.type };
  }

  public applyChill(slowMult: number, duration: number): void {
    if (!this.activeBoss) return;
    this.activeBoss.chillFactor = Math.min(
      this.activeBoss.chillFactor,
      THREE.MathUtils.clamp(slowMult, 0.25, 1),
    );
    this.activeBoss.chillTimer = Math.max(this.activeBoss.chillTimer, duration);
  }

  private spawnProjectile(
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    colorHex: number,
    radius: number,
    damage: number,
    gravity = 0,
    explodeRadius = 0,
  ): void {
    let p = this.projectilePool.pop();
    if (!p) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      const mesh = new THREE.Mesh(this.projGeo, mat);
      this.scene.add(mesh);
      p = {
        mesh,
        mat,
        velocity: new THREE.Vector3(),
        gravity,
        radius,
        damage,
        life: 4.0,
        explodeRadius,
      };
    }

    p.mat.color.setHex(colorHex);
    p.mesh.position.copy(origin);
    p.mesh.rotation.set(0, 0, 0);
    p.mesh.scale.setScalar(radius / 0.32);
    p.mesh.visible = true;
    p.velocity.copy(velocity);
    p.gravity = gravity;
    p.radius = radius;
    p.damage = damage;
    p.life = 4.0;
    p.explodeRadius = explodeRadius;
    this.projectiles.push(p);
  }

  private spawnShockwave(
    origin: THREE.Vector3,
    colorHex: number,
    maxRadius: number,
    expandSpeed: number,
    damage: number,
  ): void {
    let s = this.shockwavePool.pop();
    if (!s) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      this.scene.add(mesh);
      s = {
        mesh,
        mat,
        origin: new THREE.Vector3(),
        radius: 0.8,
        maxRadius,
        expandSpeed,
        damage,
        hitPlayer: false,
      };
    }

    const gy = getTowerFloorSurfaceAt(origin.x, origin.z, origin.y + 0.5);
    s.mat.color.setHex(colorHex);
    s.mat.opacity = 0.85;
    s.mesh.position.set(origin.x, gy + 0.14, origin.z);
    s.mesh.scale.setScalar(0.8);
    s.mesh.visible = true;
    s.origin.set(origin.x, gy, origin.z);
    s.radius = 0.8;
    s.maxRadius = maxRadius;
    s.expandSpeed = expandSpeed;
    s.damage = damage;
    s.hitPlayer = false;
    this.shockwaves.push(s);
  }

  private spawnHazard(
    pos: THREE.Vector3,
    colorHex: number,
    radius: number,
    delay: number,
    damage: number,
  ): void {
    let h = this.hazardPool.pop();
    if (!h) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(this.ringGeo, mat);
      const spikeMesh = new THREE.Mesh(this.spikeGeo, mat);
      this.scene.add(ringMesh);
      this.scene.add(spikeMesh);
      h = {
        ringMesh,
        spikeMesh,
        mat,
        pos: new THREE.Vector3(),
        radius,
        delay,
        eruptTimer: 0.65,
        erupted: false,
        hitPlayer: false,
        damage,
      };
    }

    const gy = getTowerFloorSurfaceAt(pos.x, pos.z, pos.y + 0.5);
    h.mat.color.setHex(colorHex);
    h.mat.opacity = 0.72;
    h.ringMesh.position.set(pos.x, gy + 0.1, pos.z);
    h.ringMesh.rotation.set(0, 0, 0);
    h.ringMesh.scale.setScalar(radius);
    h.ringMesh.visible = true;
    h.spikeMesh.position.set(pos.x, gy - 0.1, pos.z);
    h.spikeMesh.scale.set(radius * 0.7, 0.01, radius * 0.7);
    h.spikeMesh.visible = false;
    h.pos.set(pos.x, gy, pos.z);
    h.radius = radius;
    h.delay = delay;
    h.eruptTimer = 0.65;
    h.erupted = false;
    h.hitPlayer = false;
    h.damage = damage;
    this.hazards.push(h);
  }

  private executeBossSkillStart(
    boss: ActiveBossEntity,
    playerPos: THREE.Vector3,
  ): void {
    const origin = boss.group.position;
    const dx = playerPos.x - origin.x;
    const dz = playerPos.z - origin.z;
    _bossToPlayer.set(dx, 0, dz);
    if (_bossToPlayer.lengthSq() > 0.001) _bossToPlayer.normalize();
    else _bossToPlayer.set(0, 0, 1);

    const skill = boss.currentSkill;
    const skillColor =
      boss.type === 'deer'
        ? 0xfbbf24
        : boss.type === 'tree'
          ? 0x4ade80
          : 0x38bdf8;

    if (skill === 'Antler Charge' || skill === 'Granite Rush') {
      boss.chargeDir.copy(_bossToPlayer);
      boss.aiTimer = 0.85;
    } else if (skill === 'Hoof Shockwave' || skill === 'Seismic Fist Slam') {
      this.spawnShockwave(origin, skillColor, 7.2, 8.5, boss.baseDamage);
      boss.aiTimer = 0.75;
    } else if (skill === 'Gale Antler Volley' || skill === 'Thorn Volley') {
      const count = skill === 'Thorn Volley' ? 6 : 5;
      const baseYaw = Math.atan2(_bossToPlayer.x, _bossToPlayer.z);
      _bossShotOrigin.set(origin.x, origin.y + 1.4, origin.z);
      for (let k = 0; k < count; k++) {
        const offset = (k - (count - 1) / 2) * 0.22;
        _bossShotDir
          .set(Math.sin(baseYaw + offset), 0, Math.cos(baseYaw + offset))
          .multiplyScalar(13.5);
        this.spawnProjectile(
          _bossShotOrigin,
          _bossShotDir,
          skillColor,
          0.34,
          Math.round(boss.baseDamage * 0.8),
        );
      }
      boss.aiTimer = 0.75;
    } else if (skill === 'Stag Leap Slam') {
      boss.chargeDir.copy(_bossToPlayer);
      boss.leapStartY = origin.y;
      boss.aiTimer = 0.9;
    } else if (skill === "Nature's Whirl" || skill === 'Crystal Shard Nova') {
      _bossShotOrigin.set(origin.x, origin.y + 1.45, origin.z);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        _bossShotDir.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(11.5);
        this.spawnProjectile(
          _bossShotOrigin,
          _bossShotDir,
          skillColor,
          0.38,
          Math.round(boss.baseDamage * 0.85),
        );
      }
      boss.aiTimer = 0.8;
    } else if (skill === 'Root Eruption' || skill === 'Quake Eruption') {
      const count = skill === 'Root Eruption' ? 4 : 3;
      for (let k = 0; k < count; k++) {
        const angle = (k / count) * Math.PI * 2;
        const hx = playerPos.x + (k === 0 ? 0 : Math.cos(angle) * 2.6);
        const hz = playerPos.z + (k === 0 ? 0 : Math.sin(angle) * 2.6);
        _bossHazardPos.set(hx, origin.y, hz);
        this.spawnHazard(
          _bossHazardPos,
          skillColor,
          1.45,
          0.95 + k * 0.18,
          boss.baseDamage,
        );
      }
      boss.aiTimer = 0.9;
    } else if (skill === 'Timber Sweep') {
      const distXZ = Math.hypot(dx, dz);
      if (distXZ < 4.2) {
        this.spawnShockwave(origin, 0x22c55e, 4.4, 12.0, Math.round(boss.baseDamage * 1.1));
      } else {
        this.spawnShockwave(origin, 0x22c55e, 4.6, 11.0, boss.baseDamage);
      }
      boss.aiTimer = 0.7;
    } else if (skill === 'Spore Mortar') {
      _bossShotOrigin.set(origin.x, origin.y + 2.6, origin.z);
      for (let k = 0; k < 3; k++) {
        const spreadX = playerPos.x + (k - 1) * 2.2 - origin.x;
        const spreadZ = playerPos.z + (k % 2 === 0 ? 0 : 1.8) - origin.z;
        const flightTime = 1.05;
        _bossShotDir.set(spreadX / flightTime, 9.5, spreadZ / flightTime);
        this.spawnProjectile(
          _bossShotOrigin,
          _bossShotDir,
          0xef4444,
          0.45,
          boss.baseDamage,
          18.0,
          2.1,
        );
      }
      boss.aiTimer = 0.85;
    } else if (skill === 'Canopy Quake') {
      boss.subTick = 1;
      this.spawnShockwave(origin, 0x4ade80, 6.2, 8.0, boss.baseDamage);
      boss.aiTimer = 0.95;
    } else if (skill === 'Boulder Toss') {
      _bossShotOrigin.set(origin.x, origin.y + 2.2, origin.z);
      _bossShotDir
        .set(
          playerPos.x - origin.x,
          playerPos.y + 0.8 - (origin.y + 2.2),
          playerPos.z - origin.z,
        )
        .normalize()
        .multiplyScalar(15.5);
      this.spawnProjectile(
        _bossShotOrigin,
        _bossShotDir,
        0x94a3b8,
        0.65,
        Math.round(boss.baseDamage * 1.15),
        3.5,
        2.2,
      );
      boss.aiTimer = 0.8;
    }
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerIsGrounded: boolean,
    playerIsDead: boolean,
    onPlayerHit: (damage: number, hitDir: THREE.Vector3) => void,
    buildingManager?: BuildingManager,
  ): void {
    // Update active boss projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.gravity > 0) {
        p.velocity.y -= p.gravity * dt;
      }
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 5;

      const gy = getTowerFloorSurfaceAt(p.mesh.position.x, p.mesh.position.z, p.mesh.position.y + 0.5);
      const hitGround = p.mesh.position.y <= gy + 0.2;
      const distPlayer = Math.hypot(
        p.mesh.position.x - playerPos.x,
        p.mesh.position.y - (playerPos.y + 0.95),
        p.mesh.position.z - playerPos.z,
      );

      let remove = p.life <= 0 || hitGround;
      if (!playerIsDead && distPlayer < p.radius + 0.55) {
        _bossHitDir.set(p.velocity.x, 0, p.velocity.z);
        if (_bossHitDir.lengthSq() > 0.001) _bossHitDir.normalize();
        else _bossHitDir.set(0, 0, 1);
        onPlayerHit(p.damage, _bossHitDir);
        remove = true;
      } else if (buildingManager) {
        const hitStruct = buildingManager.findStructureAtPoint(
          p.mesh.position,
          p.radius + 0.25,
        );
        if (hitStruct) {
          buildingManager.damageStructureByMonster(hitStruct);
          remove = true;
        }
      }
      if (!remove && hitGround && p.explodeRadius > 0) {
        this.spawnShockwave(
          p.mesh.position,
          p.mat.color.getHex(),
          p.explodeRadius,
          9.5,
          p.damage,
        );
      }

      if (remove) {
        this.retireProjectile(p);
        this.projectiles.splice(i, 1);
      }
    }

    // Update shockwave rings (jumpable with Space!)
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.radius += s.expandSpeed * dt;
      s.mesh.scale.setScalar(s.radius);
      const t = s.radius / s.maxRadius;
      s.mat.opacity = Math.max(0, (1 - t) * 0.85);

      if (!playerIsDead && !s.hitPlayer) {
        const distXZ = Math.hypot(
          playerPos.x - s.origin.x,
          playerPos.z - s.origin.z,
        );
        const heightAboveWave = playerPos.y - s.origin.y;
        if (
          Math.abs(distXZ - s.radius) < 0.72 &&
          (playerIsGrounded || heightAboveWave < 0.85)
        ) {
          s.hitPlayer = true;
          _bossHitDir.set(playerPos.x - s.origin.x, 0, playerPos.z - s.origin.z);
          if (_bossHitDir.lengthSq() > 0.001) _bossHitDir.normalize();
          else _bossHitDir.set(0, 0, 1);
          onPlayerHit(s.damage, _bossHitDir);
        }
      }

      if (s.radius >= s.maxRadius) {
        this.retireShockwave(s);
        this.shockwaves.splice(i, 1);
      }
    }

    // Update delayed ground hazards (Root Eruption / Quake Eruption)
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (!h.erupted) {
        h.delay -= dt;
        h.ringMesh.rotation.y += dt * 2.5;
        if (h.delay <= 0) {
          h.erupted = true;
          h.spikeMesh.visible = true;
          h.spikeMesh.scale.y = 1;
        }
      } else {
        h.eruptTimer -= dt;
        h.mat.opacity = Math.max(0, (h.eruptTimer / 0.65) * 0.85);
        if (!playerIsDead && !h.hitPlayer) {
          const distXZ = Math.hypot(playerPos.x - h.pos.x, playerPos.z - h.pos.z);
          if (distXZ < h.radius && playerPos.y < h.pos.y + 1.8) {
            h.hitPlayer = true;
            _bossHitDir.set(playerPos.x - h.pos.x, 0, playerPos.z - h.pos.z);
            if (_bossHitDir.lengthSq() > 0.001) _bossHitDir.normalize();
            else _bossHitDir.set(0, 0, 1);
            onPlayerHit(h.damage, _bossHitDir);
          }
        }
        if (h.eruptTimer <= 0) {
          this.retireHazard(h);
          this.hazards.splice(i, 1);
        }
      }
    }

    const boss = this.activeBoss;
    if (!boss) return;

    boss.contactCooldown = Math.max(0, boss.contactCooldown - dt);
    if (boss.chillTimer > 0) {
      boss.chillTimer = Math.max(0, boss.chillTimer - dt);
      if (boss.chillTimer <= 0) {
        boss.chillFactor = 1;
      }
    }

    if (boss.hitFlashTimer > 0) {
      boss.hitFlashTimer -= dt;
      boss.bodyMat.emissive.setHex(0xff3b30);
      boss.bodyMat.emissiveIntensity = 0.75;
    } else {
      boss.bodyMat.emissive.setHex(0x000000);
      boss.bodyMat.emissiveIntensity = 0;
    }

    const dx = playerPos.x - boss.group.position.x;
    const dz = playerPos.z - boss.group.position.z;
    const distXZ = Math.hypot(dx, dz);

    // Face player except mid-charge
    if (boss.aiPhase !== 'execute' && distXZ > 0.01) {
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - boss.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      boss.group.rotation.y += diff * (1 - Math.exp(-7 * dt));
    }

    boss.aiTimer -= dt;

    if (boss.aiPhase === 'chase') {
      if (!playerIsDead && distXZ > 0.5) {
        const effectiveBossSpeed = boss.speed * boss.chillFactor;
        boss.velocity.x = THREE.MathUtils.damp(
          boss.velocity.x,
          (dx / distXZ) * effectiveBossSpeed,
          5,
          dt,
        );
        boss.velocity.z = THREE.MathUtils.damp(
          boss.velocity.z,
          (dz / distXZ) * effectiveBossSpeed,
          5,
          dt,
        );
      } else {
        boss.velocity.multiplyScalar(Math.exp(-4 * dt));
      }
      if (boss.aiTimer <= 0 && !playerIsDead) {
        boss.currentSkill = boss.skillList[boss.skillIndex % boss.skillList.length];
        boss.skillIndex += 1;
        boss.aiPhase = 'telegraph';
        boss.aiTimer = 0.85;
      }
    } else if (boss.aiPhase === 'telegraph') {
      boss.velocity.multiplyScalar(Math.exp(-8 * dt));
      boss.coreMat.emissiveIntensity = 1.8 + Math.sin(elapsed * 22) * 0.6;
      if (boss.aiTimer <= 0) {
        boss.coreMat.emissiveIntensity = 1.0;
        boss.aiPhase = 'execute';
        this.executeBossSkillStart(boss, playerPos);
      }
    } else if (boss.aiPhase === 'execute') {
      if (
        boss.currentSkill === 'Antler Charge' ||
        boss.currentSkill === 'Granite Rush'
      ) {
        const chargeSpeed = boss.currentSkill === 'Antler Charge' ? 14.5 : 11.5;
        boss.velocity.x = boss.chargeDir.x * chargeSpeed;
        boss.velocity.z = boss.chargeDir.z * chargeSpeed;
      } else if (boss.currentSkill === 'Stag Leap Slam') {
        const progress = 1 - Math.max(0, boss.aiTimer / 0.9);
        boss.velocity.x = boss.chargeDir.x * 10.5;
        boss.velocity.z = boss.chargeDir.z * 10.5;
        const arc = Math.sin(progress * Math.PI) * 3.8;
        boss.visualRoot.position.y = arc;
        if (boss.aiTimer <= 0.04 && boss.subTick === 0) {
          boss.subTick = 1;
          this.spawnShockwave(boss.group.position, 0xfbbf24, 6.0, 9.0, boss.baseDamage);
        }
      } else if (
        boss.currentSkill === 'Canopy Quake' &&
        boss.subTick === 1 &&
        boss.aiTimer < 0.45
      ) {
        boss.subTick = 0;
        this.spawnShockwave(boss.group.position, 0x4ade80, 7.5, 9.0, boss.baseDamage);
      } else {
        boss.velocity.multiplyScalar(Math.exp(-6 * dt));
      }

      if (boss.aiTimer <= 0) {
        boss.subTick = 0;
        boss.visualRoot.position.y = 0;
        boss.aiPhase = 'recover';
        boss.aiTimer = 0.6;
      }
    } else {
      boss.velocity.multiplyScalar(Math.exp(-6 * dt));
      if (boss.aiTimer <= 0) {
        boss.aiPhase = 'chase';
        boss.aiTimer = 1.85;
      }
    }

    boss.group.position.addScaledVector(boss.velocity, dt);

    // Boss pushes against & smashes player-built structures in its path
    if (buildingManager) {
      const hitStruct = buildingManager.findStructureAtPoint(
        boss.group.position,
        boss.hitRadius + 0.45,
      );
      if (hitStruct) {
        const c = hitStruct.collider;
        const r = boss.hitRadius + 0.35;
        const closestX = THREE.MathUtils.clamp(boss.group.position.x, c.minX, c.maxX);
        const closestZ = THREE.MathUtils.clamp(boss.group.position.z, c.minZ, c.maxZ);
        const ox = boss.group.position.x - closestX;
        const oz = boss.group.position.z - closestZ;
        const distSq = ox * ox + oz * oz;
        if (distSq > 0.0001 && distSq < r * r) {
          const d = Math.sqrt(distSq);
          const push = r - d;
          boss.group.position.x += (ox / d) * push;
          boss.group.position.z += (oz / d) * push;
        }
        if (!playerIsDead && boss.contactCooldown <= 0) {
          boss.contactCooldown = 0.9;
          buildingManager.damageStructureByMonster(hitStruct);
        }
      }
    }

    const limit = Math.max(3.0, boss.arenaHalfExtent - boss.hitRadius - 0.55);
    if (boss.isSquareArena) {
      boss.group.position.x = THREE.MathUtils.clamp(
        boss.group.position.x,
        boss.arenaCenterX - limit,
        boss.arenaCenterX + limit,
      );
      boss.group.position.z = THREE.MathUtils.clamp(
        boss.group.position.z,
        boss.arenaCenterZ - limit,
        boss.arenaCenterZ + limit,
      );
    } else {
      const adx = boss.group.position.x - boss.arenaCenterX;
      const adz = boss.group.position.z - boss.arenaCenterZ;
      const distArena = Math.hypot(adx, adz);
      if (distArena > limit) {
        const s = limit / distArena;
        boss.group.position.x = boss.arenaCenterX + adx * s;
        boss.group.position.z = boss.arenaCenterZ + adz * s;
      }
    }
    boss.group.position.y = boss.arenaY;

    // Boss limb & arm animations
    const moveAmt = Math.min(1, Math.hypot(boss.velocity.x, boss.velocity.z) / boss.speed);
    boss.limbs.forEach((limb, idx) => {
      const phaseOffset = idx % 2 === 0 ? 0 : Math.PI;
      limb.rotation.x = Math.sin(elapsed * 6.5 + phaseOffset) * 0.45 * moveAmt;
    });
    if (boss.arms.length === 2) {
      if (boss.aiPhase === 'telegraph') {
        boss.arms[0].rotation.x = -1.35;
        boss.arms[1].rotation.x = -1.35;
      } else if (boss.aiPhase === 'execute') {
        boss.arms[0].rotation.x = 0.55;
        boss.arms[1].rotation.x = 0.55;
      } else {
        boss.arms[0].rotation.x = Math.sin(elapsed * 4.5) * 0.35 * moveAmt;
        boss.arms[1].rotation.x = -Math.sin(elapsed * 4.5) * 0.35 * moveAmt;
      }
    }

    // Contact collision with player
    if (
      !playerIsDead &&
      distXZ < boss.hitRadius + 0.55 &&
      Math.abs(playerPos.y - boss.group.position.y) < 2.6 &&
      boss.contactCooldown <= 0
    ) {
      boss.contactCooldown = 1.0;
      _bossHitDir.set(dx, 0, dz);
      if (_bossHitDir.lengthSq() > 0.001) _bossHitDir.normalize();
      else _bossHitDir.set(0, 0, 1);
      onPlayerHit(boss.baseDamage, _bossHitDir);
    }
  }

  public dispose(): void {
    this.clearAll();
    for (const p of this.projectilePool) {
      this.scene.remove(p.mesh);
      p.mat.dispose();
    }
    for (const s of this.shockwavePool) {
      this.scene.remove(s.mesh);
      s.mat.dispose();
    }
    for (const h of this.hazardPool) {
      this.scene.remove(h.ringMesh);
      this.scene.remove(h.spikeMesh);
      h.mat.dispose();
    }
    this.projectilePool.length = 0;
    this.shockwavePool.length = 0;
    this.hazardPool.length = 0;
    this.geometries.forEach((g) => g.dispose());
  }
}
