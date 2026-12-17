import * as THREE from 'three';
import { MaterialPalette } from './materials';
import {
  BOSS_ALTARS,
  TOWER_CIRCULAR_RADIUS,
  TOWER_FLOORS,
  TOWER_FLOOR_HEIGHT,
  TOWER_SLAB_THICKNESS,
  TOWER_SQUARE_HALF,
  TOWER_SQUARE_ROOF_HALF,
  TowerShaftHole,
  getTowerBaseY,
  getTowerFloorChestSpots,
  getTowerFloorShaftHoles,
  getTowerRooftopY,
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

export type TrapHazardKind = 'spikes' | 'bomb' | 'pusher' | 'falling_object' | 'gullets';

interface TowerTrapPlatform {
  bossType: BossType;
  towerX: number;
  towerZ: number;
  floor: number; // 1..6
  stepIndex: number;
  slotKind: 'climb' | 'floor_hazard';
  isHiddenSlot: boolean;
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

  // Bouncing
  bounceGroup: THREE.Group;
  bounceCap: THREE.Mesh;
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
  spikeGroup: THREE.Group;
  spikeMeshes: THREE.Mesh[];
  spikeRing: THREE.Mesh;
  spikeCycle: number;
  spikeHitCooldown: number;

  // Bomb
  bombGroup: THREE.Group;
  bombBody: THREE.Mesh;
  bombFuse: THREE.Mesh;
  bombBlast: THREE.Mesh;
  bombRing: THREE.Mesh;
  bombState: 'ready' | 'armed' | 'exploding' | 'cooldown';
  bombTimer: number;

  // Pusher
  pusherGroup: THREE.Group;
  pusherMesh: THREE.Mesh;
  pusherCollider: RotatedBoxCollider;
  pusherPhase: number;
  pusherPrevOffset: number;
  pusherHitCooldown: number;

  // Falling object
  fallingObjGroup: THREE.Group;
  fallingBoulder: THREE.Mesh;
  fallingTargetRing: THREE.Mesh;
  fallingObjCycle: number;
  fallingObjImpacted: boolean;

  // Gullets
  gulletGroup: THREE.Group;
  gulletNozzle: THREE.Mesh;
  gulletBolt: THREE.Mesh;
  gulletCycle: number;
  gulletBoltActive: boolean;
  gulletDirX: number;
  gulletDirZ: number;
  gulletStartX: number;
  gulletStartZ: number;
  gulletBoltDist: number;
}

export interface TowerTrapTickResult {
  carryDx: number;
  carryDz: number;
  bounceVy: number;
  pushX: number;
  pushZ: number;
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
  updateTowerTraps: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isGrounded: boolean,
    isDead: boolean,
  ) => TowerTrapTickResult;
}

const ALL_TOWER_TRAPS: TowerTrapKind[] = [
  'spikes',
  'falling_platform',
  'bouncing',
  'shrinking',
  'rotating',
  'pusher',
  'falling_object',
  'bomb',
  'gullets',
];

const FLOOR_ARENA_HAZARDS: TrapHazardKind[] = [
  'spikes',
  'bomb',
  'pusher',
  'falling_object',
  'gullets',
];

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

  const sigilGeo = track(new THREE.OctahedronGeometry(0.95, 0));
  const runeRingGeo = track(new THREE.TorusGeometry(4.1, 0.12, 8, 36));
  runeRingGeo.rotateX(Math.PI / 2);

  // Shared Trap Geometries & Materials (zero GC & shared GPU buffers)
  const unitSlabGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const spikeConeGeo = track(new THREE.ConeGeometry(0.14, 0.56, 6));
  const trapRingGeo = track(new THREE.RingGeometry(0.95, 1.32, 20));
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
    curveSegments = 32,
  ) => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: false,
      curveSegments,
    });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(track(geo), mat);
    mesh.position.set(cx, bottomY, cz);
    mesh.castShadow = true;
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
      leftJamb.castShadow = true;
      leftJamb.receiveShadow = true;
      frameGroup.add(leftJamb);
      cameraBlockers.push(leftJamb);

      const rightJamb = new THREE.Mesh(jambGeo, materials.stoneTrim);
      rightJamb.position.set(halfDoor + 0.42, (doorHeight + 0.65) * 0.5, 0);
      rightJamb.castShadow = true;
      rightJamb.receiveShadow = true;
      frameGroup.add(rightJamb);
      cameraBlockers.push(rightJamb);

      const lintel = new THREE.Mesh(
        track(new THREE.BoxGeometry(doorWidth + 2.0, 1.0, 1.45)),
        materials.stonePrimary,
      );
      lintel.position.set(0, doorHeight + 0.85, 0);
      lintel.castShadow = true;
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
      leaf.castShadow = true;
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
    slabMesh.castShadow = slotKind === 'climb';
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

    // 1. Bouncing spring sub-group
    const bounceGroup = new THREE.Group();
    bounceGroup.visible = false;
    platformGroup.add(bounceGroup);
    const coil = new THREE.Mesh(springCoilGeo, materials.brass);
    coil.position.set(0, 0.08, 0);
    bounceGroup.add(coil);
    const bounceCap = new THREE.Mesh(springCapGeo, trapBounceMat);
    bounceCap.position.set(0, 0.16, 0);
    bounceGroup.add(bounceCap);

    // 2. Spikes sub-group
    const spikeGroup = new THREE.Group();
    spikeGroup.visible = false;
    platformGroup.add(spikeGroup);
    const spikeRing = new THREE.Mesh(trapRingGeo, trapWarnMat);
    spikeRing.position.set(0, 0.055, 0);
    spikeGroup.add(spikeRing);
    const spikeMeshes: THREE.Mesh[] = [];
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

    // 3. Bomb sub-group
    const bombGroup = new THREE.Group();
    bombGroup.visible = false;
    platformGroup.add(bombGroup);
    const bombRing = new THREE.Mesh(trapRingGeo, trapWarnMat);
    bombRing.position.set(0, 0.055, 0);
    bombGroup.add(bombRing);
    const bombBody = new THREE.Mesh(bombBodyGeo, trapIronMat);
    bombBody.position.set(0, 0.36, 0);
    bombGroup.add(bombBody);
    const collar = new THREE.Mesh(bombCollarGeo, materials.brass);
    collar.position.set(0, 0.68, 0);
    bombGroup.add(collar);
    const bombFuse = new THREE.Mesh(bombFuseGeo, trapDangerMat);
    bombFuse.position.set(0, 0.82, 0);
    bombGroup.add(bombFuse);
    const bombBlast = new THREE.Mesh(bombBlastGeo, trapBlastMat);
    bombBlast.position.set(0, 0.55, 0);
    bombBlast.visible = false;
    bombGroup.add(bombBlast);

    // 4. Pusher sweeping obstacle sub-group
    const pusherGroup = new THREE.Group();
    pusherGroup.visible = false;
    platformGroup.add(pusherGroup);
    const pusherMesh = new THREE.Mesh(pusherBodyGeo, trapIronMat);
    pusherMesh.position.set(0, 0.54, 0);
    pusherMesh.castShadow = true;
    const pStripe = new THREE.Mesh(pusherStripeGeo, trapWarnMat);
    pusherMesh.add(pStripe);
    pusherGroup.add(pusherMesh);

    const pusherCollider: RotatedBoxCollider = {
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

    // 5. Falling Object (world-anchored above platform)
    const fallingObjGroup = new THREE.Group();
    fallingObjGroup.position.set(px, topY, pz);
    fallingObjGroup.visible = false;
    parent.add(fallingObjGroup);
    const fallingTargetRing = new THREE.Mesh(fallingTargetGeo, trapWarnMat);
    fallingTargetRing.position.set(0, 0.055, 0);
    fallingObjGroup.add(fallingTargetRing);
    const fallingBoulder = new THREE.Mesh(fallingBoulderGeo, trapIronMat);
    fallingBoulder.position.set(0, 6.2, 0);
    fallingBoulder.castShadow = true;
    const bCore = new THREE.Mesh(bombCollarGeo, trapDangerMat);
    bCore.scale.set(2.4, 2.4, 2.4);
    fallingBoulder.add(bCore);
    fallingObjGroup.add(fallingBoulder);

    // 6. Gullet Turret (world-anchored 4.1m beside platform perpendicular to rotY)
    const perpX = Math.cos(rotY);
    const perpZ = -Math.sin(rotY);
    const gulletStartX = px + perpX * 4.1;
    const gulletStartZ = pz + perpZ * 4.1;
    const gulletDirX = -perpX;
    const gulletDirZ = -perpZ;

    const gulletGroup = new THREE.Group();
    gulletGroup.position.set(gulletStartX, topY, gulletStartZ);
    gulletGroup.visible = false;
    parent.add(gulletGroup);

    const gBase = new THREE.Mesh(gulletBaseGeo, materials.stoneTrim);
    gBase.position.set(0, 0.52, 0);
    gBase.rotation.y = rotY;
    gulletGroup.add(gBase);

    const gulletNozzle = new THREE.Mesh(gulletNozzleGeo, trapWarnMat);
    gulletNozzle.position.set(0, 0.96, 0);
    gulletNozzle.rotation.y = Math.atan2(gulletDirX, gulletDirZ);
    gulletGroup.add(gulletNozzle);

    const gulletBolt = new THREE.Mesh(gulletBoltGeo, trapDangerMat);
    gulletBolt.position.set(0, 0.96, 0);
    gulletBolt.visible = false;
    gulletGroup.add(gulletBolt);

    const slot: TowerTrapPlatform = {
      bossType,
      towerX,
      towerZ,
      floor,
      slotKind,
      isHiddenSlot: false,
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
    };
    trapPlatforms.push(slot);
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

  const MAX_CLIMB_SLOTS_PER_FLOOR = 60;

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
      addBox(parent, 1.1, wallH, encD, altarX + hx1 - 0.5, roofWalkY, altarZ + hole.cz, materials.stoneTrim, true, true, false);
    }
    if (doorFace !== 'east') {
      addBox(parent, 1.1, wallH, encD, altarX + hx2 + 0.5, roofWalkY, altarZ + hole.cz, materials.stoneTrim, true, true, false);
    }
    if (doorFace !== 'north') {
      addBox(parent, encW, wallH, 1.1, altarX + hole.cx, roofWalkY, altarZ + hz1 - 0.5, materials.stoneTrim, true, true, false);
    }
    if (doorFace !== 'south') {
      addBox(parent, encW, wallH, 1.1, altarX + hole.cx, roofWalkY, altarZ + hz2 + 0.5, materials.stoneTrim, true, true, false);
    }

    // Ceiling cap over the hatch enclosure
    addBox(parent, encW + 1.0, 1.0, encD + 1.0, altarX + hole.cx, roofWalkY + wallH, altarZ + hole.cz, materials.stonePrimary, true, true, false);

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

  // Generates 3 to 5 distinct randomized platform branches per floor converging onto ascendHole (which can be anywhere on the floor)
  const generateBranchClimbNodes = (
    desc: FloorClimbLayoutDescriptor,
    rng: () => number,
  ): ClimbNodeDef[] => {
    const {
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
    } = desc;

    const branchCount = 3 + Math.floor(rng() * 3); // 3, 4, or 5 branches per floor
    const radialPadLimit = isSquare ? 26.2 : 51.2;

    const isPadPointClear = (lx: number, lz: number, allowInsideAscend: boolean): boolean => {
      if (isSquare) {
        if (Math.abs(lx) > radialPadLimit || Math.abs(lz) > radialPadLimit) return false;
        // Avoid 4 structural pillars at (±10.5, ±10.5)
        if (Math.abs(Math.abs(lx) - 10.5) < 2.6 && Math.abs(Math.abs(lz) - 10.5) < 2.6) {
          return false;
        }
      } else {
        if (Math.hypot(lx, lz) > radialPadLimit) return false;
        // Avoid 8 structural pillars at r = 21m
        for (let p = 0; p < 8; p++) {
          const pa = p * (Math.PI * 0.25) + 0.15;
          if (Math.hypot(lx - Math.sin(pa) * 21.0, lz - Math.cos(pa) * 21.0) < 2.6) {
            return false;
          }
        }
      }
      if (!allowInsideAscend && isInsideHoleRect(lx, lz, ascendHole, 1.5)) return false;
      if (isInsideHoleRect(lx, lz, dropHole, 2.2)) return false;
      return true;
    };

    // Measure unobstructed launch reach around ascendHole across 16 angles
    const candAngles: Array<{ ang: number; reach: number }> = [];
    const baseSpin = rng() * Math.PI * 2;
    for (let i = 0; i < 16; i++) {
      const ang = baseSpin + (i * Math.PI * 2) / 16;
      const ux = Math.cos(ang);
      const uz = Math.sin(ang);
      let reach = 0;
      for (let dist = 9.0; dist <= 24.0; dist += 1.5) {
        const px = ascendHole.cx + ux * dist;
        const pz = ascendHole.cz + uz * dist;
        if (!isPadPointClear(px, pz, false)) break;
        // On ground floor keep front entrance corridor open
        if (floor === 1 && Math.hypot(px - gateDirX * 26, pz - gateDirZ * 26) < 7.0) {
          break;
        }
        reach = dist;
      }
      if (reach >= 11.0) {
        candAngles.push({ ang, reach });
      }
    }

    // Pick branchCount well-separated approach directions (even if shaft is near one side!)
    const pickedDirs: Array<{ ang: number; reach: number }> = [];
    if (candAngles.length >= branchCount) {
      // Greedy max-min angular separation starting from a random valid candidate
      const firstIdx = Math.floor(rng() * candAngles.length);
      pickedDirs.push(candAngles[firstIdx]);
      while (pickedDirs.length < branchCount) {
        let bestCand = candAngles[0];
        let bestScore = -1;
        for (const cand of candAngles) {
          if (pickedDirs.some((p) => Math.abs(Math.atan2(Math.sin(cand.ang - p.ang), Math.cos(cand.ang - p.ang))) < 0.55)) {
            continue;
          }
          let minSep = Math.PI;
          for (const p of pickedDirs) {
            const sep = Math.abs(Math.atan2(Math.sin(cand.ang - p.ang), Math.cos(cand.ang - p.ang)));
            if (sep < minSep) minSep = sep;
          }
          const score = minSep * 10 + cand.reach * 0.25;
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
      pickedDirs.push({ ang, reach: 14.5 });
    }

    const nodes: ClimbNodeDef[] = [];
    const branchMids: Array<{ x: number; z: number; lvl: number }> = [];
    const branchLasts: Array<{ x: number; z: number; lvl: number }> = [];

    for (let b = 0; b < pickedDirs.length; b++) {
      const dir = pickedDirs[b];
      const baseAng = dir.ang;
      const rStart = Math.min(dir.reach - 1.2, 17.5 + rng() * 2.5);
      const rEnd = Math.min(ascendHole.hw, ascendHole.hd) + 1.6;
      const sweepDir = b % 2 === 0 ? 1 : -1;
      const lateralWiggle = 2.0 + rng() * 1.4;

      let prevX = ascendHole.cx + Math.cos(baseAng) * (rStart + 2.5);
      let prevZ = ascendHole.cz + Math.sin(baseAng) * (rStart + 2.5);

      // 10 crisp jumpable steps per branch (deltaY = 1.62m per step, easily reachable!)
      const stepsPerBranch = 10;
      for (let s = 0; s < stepsPerBranch; s++) {
        const t = s / (stepsPerBranch - 1);
        const lvl = 1.0 + s * 1.2; // 1.0 -> 11.8
        const rad = THREE.MathUtils.lerp(rStart, rEnd, t);
        // Smooth S-curve & gentle corkscrew so vertical pads never stack directly overhead
        const curveAng =
          baseAng +
          sweepDir * (0.28 * Math.sin(t * Math.PI) + 0.14 * Math.sin(t * Math.PI * 2.2));
        const ux = Math.cos(curveAng);
        const uz = Math.sin(curveAng);
        const perpX = -uz;
        const perpZ = ux;
        const wiggle = Math.sin(t * Math.PI * 2.0 + b) * lateralWiggle * (1 - t * 0.45);

        let px = ascendHole.cx + ux * rad + perpX * wiggle + (rng() - 0.5) * 0.45;
        let pz = ascendHole.cz + uz * rad + perpZ * wiggle + (rng() - 0.5) * 0.45;

        // Clamp cleanly inside walls
        if (isSquare) {
          px = THREE.MathUtils.clamp(px, -25.8, 25.8);
          pz = THREE.MathUtils.clamp(pz, -25.8, 25.8);
        } else {
          const rCur = Math.hypot(px, pz);
          if (rCur > 50.8) {
            px *= 50.8 / rCur;
            pz *= 50.8 / rCur;
          }
        }

        // Nudge out of structural pillars
        if (isSquare) {
          for (const sx of [-10.5, 10.5]) {
            for (const sz of [-10.5, 10.5]) {
              const d = Math.hypot(px - sx, pz - sz);
              if (d < 2.8) {
                const nx = d > 0.01 ? (px - sx) / d : 1;
                const nz = d > 0.01 ? (pz - sz) / d : 0;
                px = sx + nx * 2.9;
                pz = sz + nz * 2.9;
              }
            }
          }
        } else {
          for (let p = 0; p < 8; p++) {
            const pa = p * (Math.PI * 0.25) + 0.15;
            const sx = Math.sin(pa) * 21.0;
            const sz = Math.cos(pa) * 21.0;
            const d = Math.hypot(px - sx, pz - sz);
            if (d < 2.8) {
              const nx = d > 0.01 ? (px - sx) / d : 1;
              const nz = d > 0.01 ? (pz - sz) / d : 0;
              px = sx + nx * 2.9;
              pz = sz + nz * 2.9;
            }
          }
        }

        // Keep jumpable horizontal step distance [3.3m .. 4.35m] from previous pad in branch
        if (s > 0) {
          const dx = px - prevX;
          const dz = pz - prevZ;
          const dist = Math.hypot(dx, dz);
          if (dist < 3.3 && dist > 0.01) {
            px = prevX + (dx / dist) * 3.4;
            pz = prevZ + (dz / dist) * 3.4;
          } else if (dist > 4.4) {
            px = prevX + (dx / dist) * 4.2;
            pz = prevZ + (dz / dist) * 4.2;
          }
        }

        prevX = px;
        prevZ = pz;
        const movCand = s >= 2 && s <= 8 && s % 3 === 1;
        const moveAng = curveAng + Math.PI * 0.5;
        nodes.push({
          x: towerX + px,
          topY: walkY + lvl * stepRise,
          z: towerZ + pz,
          w: 3.6,
          d: 3.6,
          rotY: Math.atan2(ascendHole.cx - px, ascendHole.cz - pz),
          ampX: movCand ? Math.cos(moveAng) * 1.15 : 0,
          ampZ: movCand ? Math.sin(moveAng) * 1.15 : 0,
          isMovingCandidate: movCand,
        });

        if (s === 5) {
          branchMids.push({ x: px, z: pz, lvl });
        }
        if (s === stepsPerBranch - 1) {
          branchLasts.push({ x: px, z: pz, lvl });
        }
      }

      // 11th step bridging cleanly from branch end toward Central Golden Summit Hub
      const last = branchLasts[b];
      const toCenterX = ascendHole.cx - last.x;
      const toCenterZ = ascendHole.cz - last.z;
      const toDist = Math.hypot(toCenterX, toCenterZ) || 1;
      const rimDist = Math.min(4.7, toDist * 0.52);
      const rx = last.x + (toCenterX / toDist) * (toDist - rimDist);
      const rz = last.z + (toCenterZ / toDist) * (toDist - rimDist);
      nodes.push({
        x: towerX + rx,
        topY: walkY + 13.05 * stepRise,
        z: towerZ + rz,
        w: 3.7,
        d: 3.7,
        rotY: Math.atan2(toCenterX, toCenterZ),
        ampX: 0,
        ampZ: 0,
        isMovingCandidate: false,
      });
    }

    // Add 1-2 mid-climb cross-bridges between neighboring branches so players can switch paths mid-climb
    let bridgesAdded = 0;
    for (let b = 0; b < branchMids.length - 1 && bridgesAdded < 2; b++) {
      const a = branchMids[b];
      const c = branchMids[b + 1];
      const d = Math.hypot(c.x - a.x, c.z - a.z);
      if (d <= 9.2 && d >= 3.2) {
        nodes.push({
          x: towerX + (a.x + c.x) * 0.5,
          topY: walkY + ((a.lvl + c.lvl) * 0.5 + 0.3) * stepRise,
          z: towerZ + (a.z + c.z) * 0.5,
          w: 3.5,
          d: 3.5,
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
      topY: walkY + 14.25 * stepRise,
      z: towerZ + ascendHole.cz,
      w: 4.5,
      d: 4.5,
      rotY: 0,
      ampX: 0,
      ampZ: 0,
      isMovingCandidate: false,
    });
    if (floor === 6) {
      // Align exit pad directly with the Roof Hatch double door face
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
        w: 3.8,
        d: 3.8,
        rotY: 0,
        ampX: 0,
        ampZ: 0,
        isMovingCandidate: false,
      });
      nodes.push({
        x: towerX + ascendHole.cx + ascendHole.hw * 0.52,
        topY: walkY + 15.1 * stepRise,
        z: towerZ + ascendHole.cz,
        w: 3.8,
        d: 3.8,
        rotY: 0,
        ampX: 0,
        ampZ: 0,
        isMovingCandidate: false,
      });
    }

    return nodes.slice(0, MAX_CLIMB_SLOTS_PER_FLOOR);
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
      new THREE.MeshPhysicalMaterial({
        color: mirrorTint,
        emissive: new THREE.Color(altar.accentHex),
        emissiveIntensity: 0.16,
        roughness: 0.08,
        metalness: 0.88,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.9,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      }),
    );

    if (square) {
      buildSquareTower(altar, gy, towerGroup, accentMat, stepRuneMat, wallMirrorMat);
    } else {
      buildCircularTower(altar, gy, towerGroup, accentMat, stepRuneMat, wallMirrorMat);
    }

    // 7th Floor Rooftop Colossal Boss Altar Dais
    const rooftopY = getTowerRooftopY(altar);
    addCylinder(towerGroup, 4.6, 5.1, 0.34, 20, altar.x, rooftopY, altar.z, materials.stonePrimary, true, false);
    addCylinder(towerGroup, 3.1, 3.4, 0.34, 16, altar.x, rooftopY + 0.32, altar.z, materials.stoneTrim, true, false);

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
    const hw = TOWER_SQUARE_HALF; // 30.0m -> 60m x 60m colossal citadel
    const innerB = 28.5; // 57m x 57m interior
    const slabT = TOWER_SLAB_THICKNESS;
    const H = TOWER_FLOOR_HEIGHT; // 21.6m cathedral floor height!
    const numJumps = 16;
    const stepRise = H / numJumps; // 1.35m per jump

    // 4 Giant Corner Buttress Bastions spanning all 6 lower floors (129.6m tall!)
    const shaftHeight = H * (TOWER_FLOORS - 1);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(
          towerGroup,
          4.8,
          shaftHeight + 1.2,
          4.8,
          altar.x + sx * hw,
          gy,
          altar.z + sz * hw,
          materials.stoneTrim,
          true,
          true,
        );
      }
    }

    // Exterior Wall Bays across floors 1..6
    const wallLen = hw * 2 - 4.8; // 55.2m
    const gateW = 7.6;
    const gateH = 6.8;
    const sideWingLen = (wallLen - gateW) * 0.5;
    for (let f = 0; f < TOWER_FLOORS - 1; f++) {
      const fy = gy + f * H;
      const faces = [
        { cx: 0, cz: -hw, rotY: Math.PI, isGate: false },
        { cx: 0, cz: hw, rotY: 0, isGate: false },
        { cx: hw, cz: 0, rotY: Math.PI * 0.5, isGate: false },
        { cx: -hw, cz: 0, rotY: -Math.PI * 0.5, isGate: f === 0 },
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
            1.8,
            wx - tangentX * wingOffset,
            fy,
            wz - tangentZ * wingOffset,
            face.rotY,
            materials.stonePrimary,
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
            face.rotY,
            materials.stonePrimary,
            true,
            true,
          );
          addRotatedBox(
            towerGroup,
            gateW + 1.0,
            H - gateH,
            1.9,
            wx,
            fy + gateH,
            wz,
            face.rotY,
            materials.stoneTrim,
            true,
            true,
          );
          addRotatedBox(
            towerGroup,
            gateW + 1.6,
            slabT,
            6.4,
            wx - 2.4,
            fy,
            wz,
            face.rotY,
            materials.stoneTrim,
            true,
            false,
          );
          addAutoDoubleDoor(towerGroup, wx, fy + slabT, wz, face.rotY, gateW - 0.2, gateH - 0.6, 10.5, accentMat, true);

          for (const bSign of [-1, 1]) {
            const bx = wx - 2.6;
            const bz = wz + bSign * 5.2;
            addBox(towerGroup, 1.3, 2.8, 1.3, bx, fy, bz, materials.stoneTrim, true, false);
            const flame = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.55, 0)), accentMat);
            flame.position.set(bx, fy + 3.4, bz);
            towerGroup.add(flame);
            if (!isSoftwareGl) {
              lightAnchors.push({
                x: bx,
                y: fy + 3.8,
                z: bz,
                colorHex: new THREE.Color(altar.accentHex).getHex(),
                baseIntensity: 3.6,
                distance: 28,
                decay: 1.3,
              });
            }
          }
        } else {
          const botH = 2.2;
          const topH = 2.4;
          const winH = H - botH - topH;
          addRotatedBox(towerGroup, wallLen, botH, 1.6, wx, fy, wz, face.rotY, materials.stonePrimary, true, true);
          addRotatedBox(towerGroup, wallLen, topH, 1.85, wx, fy + H - topH, wz, face.rotY, materials.stonePrimary, true, true);
          addRotatedBox(
            towerGroup,
            wallLen,
            winH,
            0.75,
            wx,
            fy + botH,
            wz,
            face.rotY,
            wallMirrorMat,
            true,
            false,
            false,
          ).visible = false;
          // Visible reflective mirror pane between mullions so players clearly see solid wall bounds
          addRotatedBox(
            towerGroup,
            wallLen,
            winH,
            0.18,
            wx,
            fy + botH,
            wz,
            face.rotY,
            wallMirrorMat,
            false,
            false,
            false,
          );

          for (const mOff of [-20, -10, 0, 10, 20]) {
            addRotatedBox(
              towerGroup,
              1.05,
              winH,
              0.95,
              wx + tangentX * mOff,
              fy + botH,
              wz + tangentZ * mOff,
              face.rotY,
              materials.stoneTrim,
              false,
              true,
              false,
            );
          }
          addRotatedBox(
            towerGroup,
            wallLen,
            0.75,
            0.9,
            wx,
            fy + botH + winH * 0.52,
            wz,
            face.rotY,
            materials.stoneTrim,
            false,
            true,
            false,
          );
        }
      }

      for (const px of [-10.5, 10.5]) {
        for (const pz of [-10.5, 10.5]) {
          addBox(
            towerGroup,
            1.9,
            H - slabT,
            1.9,
            altar.x + px,
            fy + slabT,
            altar.z + pz,
            materials.stoneTrim,
            true,
            true,
            false,
          );
        }
      }
    }

    // Floor 1 Solid Base Slab
    addBox(towerGroup, 58.4, slabT, 58.4, altar.x, gy, altar.z, materials.stonePrimary, true, true);

    const holes = getTowerFloorShaftHoles(altar.id);

    // Floors 2..6 (f = 1..5) Floor Slabs with varied interior shaft openings
    for (let idx = 0; idx < 5; idx++) {
      const f = idx + 1;
      const fy = gy + f * H;
      const hole = holes[idx];
      const mat = f % 2 === 0 ? materials.stoneTrim : materials.stoneMossy;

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
      addShaftHoleFrame(towerGroup, altar.x, fy + slabT, altar.z, hole, stepRuneMat);
    }

    // Randomized 3-5 Branching Climbs across Floors 1..6 (Square Tower)
    for (let f = 0; f < TOWER_FLOORS - 1; f++) {
      const floorNum = f + 1;
      const walkY = gy + f * H + slabT;
      const ascendHole = holes[f];
      const dropHole = f > 0 ? holes[f - 1] : null;
      const rng = createTowerRng(9011 + f * 317 + altar.id.charCodeAt(0) * 13);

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
        slots: [],
      };
      const initialNodes = generateBranchClimbNodes(desc, rng);
      for (let k = 0; k < MAX_CLIMB_SLOTS_PER_FLOOR; k++) {
        const n = initialNodes[k] ?? initialNodes[initialNodes.length - 1];
        const isSummit = k >= initialNodes.length - 3 && k < initialNodes.length;
        const slot = addTrapPad(
          towerGroup,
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
          isSummit ? materials.brass : materials.stoneTrim,
          stepRuneMat,
          'climb',
        );
        desc.slots.push(slot);
      }
      floorClimbLayouts.push(desc);
    }

    // Pure-Trap Open Arenas + Open Chest Daises + Relief Blocks on Floors 1..6 (Square Tower)
    for (let f = 0; f < TOWER_FLOORS - 1; f++) {
      const floorNum = f + 1;
      const rng = createTowerRng(9011 + f * 317 + altar.id.charCodeAt(0) * 13);
      const walkY = gy + f * H + slabT;
      const chestSpots = getTowerFloorChestSpots(altar, f);
      const hole = f > 0 ? holes[f - 1] : null;
      const stairCut = holes[f];

      for (const sp of chestSpots) {
        buildChestDais(
          towerGroup,
          sp.x,
          walkY,
          sp.z,
          sp.rotY,
          sp.pedestalHeight,
          materials.stonePrimary,
          materials.stoneTrim,
          stepRuneMat,
        );
      }

      const isBlockedSpot = (lx: number, lz: number, padRadius: number): boolean => {
        if (Math.abs(lx) > 25.0 || Math.abs(lz) > 25.0) return true;
        // Ground-floor entry gate corridor (-X face)
        if (f === 0 && lx < -16.5 && Math.abs(lz) < 8.5) return true;
        // Floor drop-hole from floor f - 1
        if (isInsideHoleRect(lx, lz, hole, padRadius + 1.0)) return true;
        // Ascending branching climb shaft
        if (isInsideHoleRect(lx, lz, stairCut, padRadius + 3.5)) return true;
        // Four structural pillars (±10.5, ±10.5)
        if (Math.abs(Math.abs(lx) - 10.5) < 2.2 + padRadius && Math.abs(Math.abs(lz) - 10.5) < 2.2 + padRadius) return true;
        for (const sp of chestSpots) {
          if (Math.hypot(lx - sp.lx, lz - sp.lz) < 4.5 + padRadius) return true;
        }
        return false;
      };

      // Sculpted architectural stone terraces & low cover plinths so floors are non-flat
      const placedBlocks: Array<[number, number]> = [];
      let blockAttempts = 0;
      while (placedBlocks.length < 14 && blockAttempts < 90) {
        blockAttempts++;
        const bx = (rng() - 0.5) * 44;
        const bz = (rng() - 0.5) * 44;
        if (isBlockedSpot(bx, bz, 2.8)) continue;
        if (placedBlocks.some(([ox, oz]) => Math.hypot(bx - ox, bz - oz) < 5.2)) continue;
        placedBlocks.push([bx, bz]);
        const tier = placedBlocks.length % 3;
        const bw = tier === 0 ? 4.4 : tier === 1 ? 3.2 : 2.1;
        const bh = tier === 0 ? 0.52 : tier === 1 ? 0.85 : 1.35;
        addBox(
          towerGroup,
          bw,
          bh,
          bw,
          altar.x + bx,
          walkY,
          altar.z + bz,
          tier === 0 ? materials.stoneMossy : materials.stoneTrim,
          true,
          false,
          false,
        );
      }

      // Arena floor-hazard trap pads (10 slots per floor; 80% active hazards, Mix & Match!)
      const floorCandidates: Array<[number, number]> = [
        [-18, -16], [-6, -18], [6, -18], [18, -16],
        [-19, 0], [0, -6], [0, 6], [19, 0],
        [-18, 16], [-6, 18], [6, 18], [18, 16],
        [-12, -19], [12, -19], [-19, -8], [19, 8],
        [-12, 12], [12, -12], [0, 0], [-8, 0],
      ];
      let floorTrapIdx = 0;
      const placedHazards: Array<[number, number]> = [];
      for (const [fx, fz] of floorCandidates) {
        if (floorTrapIdx >= 10) break;
        const jx = fx + (rng() - 0.5) * 2.0;
        const jz = fz + (rng() - 0.5) * 2.0;
        if (isBlockedSpot(jx, jz, 2.7)) continue;
        if (placedBlocks.some(([ox, oz]) => Math.hypot(jx - ox, jz - oz) < 4.5)) continue;
        if (placedHazards.some(([hx, hz]) => Math.hypot(jx - hx, jz - hz) < 6.4)) continue;
        placedHazards.push([jx, jz]);
        addTrapPad(
          towerGroup,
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
          materials.stoneTrim,
          stepRuneMat,
          'floor_hazard',
        );
        floorTrapIdx++;
      }
    }

    // 7th Floor Rooftop Colossal Flared Crown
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
      addExtrudedFloor(towerGroup, roofShape, slabT, altar.x, roofBaseY, altar.z, materials.stonePrimary, 4);
    }
    pushSquareFloorSlabWithHole(rhw, roofBaseY, roofBaseY + slabT, altar.x, altar.z, roofHole);
    buildRoofHatchEnclosure(towerGroup, altar.x, roofWalkY, altar.z, roofHole, accentMat);

    const pH = 2.1;
    addBox(towerGroup, rhw * 2, pH, 1.1, altar.x, roofWalkY, altar.z - rhw + 0.55, materials.stoneTrim, true, true, false);
    addBox(towerGroup, rhw * 2, pH, 1.1, altar.x, roofWalkY, altar.z + rhw - 0.55, materials.stoneTrim, true, true, false);
    addBox(towerGroup, 1.1, pH, rhw * 2, altar.x - rhw + 0.55, roofWalkY, altar.z, materials.stoneTrim, true, true, false);
    addBox(towerGroup, 1.1, pH, rhw * 2, altar.x + rhw - 0.55, roofWalkY, altar.z, materials.stoneTrim, true, true, false);
    for (let m = -30.0; m <= 30.0; m += 5.0) {
      addBox(towerGroup, 2.1, 1.25, 1.15, altar.x + m, roofWalkY + pH, altar.z - rhw + 0.55, materials.stonePrimary, false, false);
      addBox(towerGroup, 2.1, 1.25, 1.15, altar.x + m, roofWalkY + pH, altar.z + rhw - 0.55, materials.stonePrimary, false, false);
      addBox(towerGroup, 1.15, 1.25, 2.1, altar.x - rhw + 0.55, roofWalkY + pH, altar.z + m, materials.stonePrimary, false, false);
      addBox(towerGroup, 1.15, 1.25, 2.1, altar.x + rhw - 0.55, roofWalkY + pH, altar.z + m, materials.stonePrimary, false, false);
    }
  }

  function buildCircularTower(
    altar: BossAltarInfo,
    gy: number,
    towerGroup: THREE.Group,
    accentMat: THREE.Material,
    stepRuneMat: THREE.Material,
    wallMirrorMat: THREE.Material,
  ) {
    const R = TOWER_CIRCULAR_RADIUS; // 55.0m
    const slabT = TOWER_SLAB_THICKNESS;
    const H = TOWER_FLOOR_HEIGHT; // 21.6m
    const numJumps = 16;
    const stepRise = H / numJumps; // 1.35m
    const segs = 16;
    const segAng = (Math.PI * 2) / segs;
    const chordW = 2 * R * Math.sin(segAng * 0.5) + 1.2;
    const gateSegIdx = altar.id === 'deer' ? 8 : 0;

    const gateW = 7.6;
    const gateH = 6.8;
    const sideWingLen = (chordW - gateW) * 0.5;

    for (let f = 0; f < TOWER_FLOORS - 1; f++) {
      const fy = gy + f * H;
      for (let i = 0; i < segs; i++) {
        const ang = i * segAng;
        const wx = altar.x + Math.sin(ang) * R;
        const wz = altar.z + Math.cos(ang) * R;
        const isGate = f === 0 && i === gateSegIdx;
        const tangentX = Math.cos(ang);
        const tangentZ = -Math.sin(ang);

        const pAng = ang + segAng * 0.5;
        addRotatedBox(
          towerGroup,
          3.4,
          H,
          3.4,
          altar.x + Math.sin(pAng) * (R + 0.35),
          fy,
          altar.z + Math.cos(pAng) * (R + 0.35),
          pAng,
          materials.stoneTrim,
          true,
          true,
        );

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
            materials.stonePrimary,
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
            materials.stonePrimary,
            true,
            true,
          );
          addRotatedBox(towerGroup, gateW + 1.0, H - gateH, 1.9, wx, fy + gateH, wz, ang, materials.stoneTrim, true, true);
          addRotatedBox(
            towerGroup,
            gateW + 1.6,
            slabT,
            4.8,
            wx + Math.sin(ang) * 3.2,
            fy,
            wz + Math.cos(ang) * 3.2,
            ang,
            materials.stoneTrim,
            true,
            false,
          );
          addAutoDoubleDoor(towerGroup, wx, fy + slabT, wz, ang, gateW - 0.2, gateH - 0.6, 10.5, accentMat, true);

          for (const bSign of [-1, 1]) {
            const bx = wx + Math.sin(ang) * 3.0 + tangentX * bSign * 5.2;
            const bz = wz + Math.cos(ang) * 3.0 + tangentZ * bSign * 5.2;
            addBox(towerGroup, 1.3, 2.8, 1.3, bx, fy, bz, materials.stoneTrim, true, false);
            const flame = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.55, 0)), accentMat);
            flame.position.set(bx, fy + 3.4, bz);
            towerGroup.add(flame);
            if (!isSoftwareGl) {
              lightAnchors.push({
                x: bx,
                y: fy + 3.8,
                z: bz,
                colorHex: new THREE.Color(altar.accentHex).getHex(),
                baseIntensity: 3.6,
                distance: 28,
                decay: 1.3,
              });
            }
          }
        } else {
          const botH = 2.2;
          const topH = 2.4;
          const winH = H - botH - topH;
          const bayChordW = 2 * R * Math.sin(segAng * 0.5) - 2.6; // Fits cleanly between 3.4m corner pillars
          addRotatedBox(towerGroup, bayChordW, botH, 1.6, wx, fy, wz, ang, materials.stonePrimary, true, true);
          addRotatedBox(towerGroup, bayChordW, topH, 1.85, wx, fy + H - topH, wz, ang, materials.stonePrimary, true, true);
          addRotatedBox(
            towerGroup,
            chordW,
            winH,
            0.75,
            wx,
            fy + botH,
            wz,
            ang,
            wallMirrorMat,
            true,
            false,
            false,
          ).visible = false;
          // Visible reflective mirror pane fitted cleanly between corner pillars without overlap
          addRotatedBox(
            towerGroup,
            bayChordW,
            winH,
            0.18,
            wx,
            fy + botH,
            wz,
            ang,
            wallMirrorMat,
            false,
            false,
            false,
          );

          for (const mOff of [-5.8, 0, 5.8]) {
            addRotatedBox(
              towerGroup,
              0.95,
              winH,
              0.9,
              wx + tangentX * mOff,
              fy + botH,
              wz + tangentZ * mOff,
              ang,
              materials.stoneTrim,
              false,
              true,
              false,
            );
          }
          addRotatedBox(
            towerGroup,
            chordW,
            0.75,
            0.85,
            wx,
            fy + botH + winH * 0.52,
            wz,
            ang,
            materials.stoneTrim,
            false,
            true,
            false,
          );
        }
      }

      for (let p = 0; p < 8; p++) {
        const pa = p * (Math.PI * 0.25) + 0.15;
        addRotatedBox(
          towerGroup,
          1.9,
          H - slabT,
          1.9,
          altar.x + Math.sin(pa) * 21.0,
          fy + slabT,
          altar.z + Math.cos(pa) * 21.0,
          pa,
          materials.stoneTrim,
          true,
          true,
          false,
        );
      }
    }

    addCylinder(towerGroup, R + 0.8, R + 0.8, slabT, 36, altar.x, gy, altar.z, materials.stonePrimary, true, true);

    const holes = getTowerFloorShaftHoles(altar.id);
    const gateAng = gateSegIdx * segAng;
    const gateDirX = Math.sin(gateAng);
    const gateDirZ = Math.cos(gateAng);

    // Floors 2..6 (f = 1..5) Circular Slabs with varied interior shaft openings
    for (let idx = 0; idx < 5; idx++) {
      const f = idx + 1;
      const fy = gy + f * H;
      const hole = holes[idx];
      const mat = f % 2 === 0 ? materials.stoneTrim : materials.stoneMossy;
      const rOuter = R - 0.8;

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

      addExtrudedFloor(towerGroup, floorShape, slabT, altar.x, fy, altar.z, mat, 32);
      pushCircularFloorSlabWithHole(rOuter, fy, fy + slabT, altar.x, altar.z, hole);
      addShaftHoleFrame(towerGroup, altar.x, fy + slabT, altar.z, hole, stepRuneMat);
    }

    // Randomized 3-5 Branching Climbs + Open Pure-Trap Arenas across Floors 1..6 (Circular Tower)
    for (let f = 0; f < TOWER_FLOORS - 1; f++) {
      const floorNum = f + 1;
      const walkY = gy + f * H + slabT;
      const ascendHole = holes[f];
      const dropHole = f > 0 ? holes[f - 1] : null;
      const rng = createTowerRng(7703 + f * 419 + altar.id.charCodeAt(0) * 19);

      if (f === 0) {
        addFloorRunner(
          towerGroup,
          altar.x + gateDirX * 53.5,
          altar.z + gateDirZ * 53.5,
          altar.x + gateDirX * 48.0,
          altar.z + gateDirZ * 48.0,
          walkY,
          2.4,
          stepRuneMat,
        );
      }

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
        slots: [],
      };
      const initialNodes = generateBranchClimbNodes(desc, rng);
      for (let k = 0; k < MAX_CLIMB_SLOTS_PER_FLOOR; k++) {
        const n = initialNodes[k] ?? initialNodes[initialNodes.length - 1];
        const isSummit = k >= initialNodes.length - 3 && k < initialNodes.length;
        const slot = addTrapPad(
          towerGroup,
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
          isSummit ? materials.brass : f === 3 ? materials.stoneMossy : materials.stoneTrim,
          stepRuneMat,
          'climb',
        );
        desc.slots.push(slot);
      }
      floorClimbLayouts.push(desc);

      // Stepped Central Sanctum Hub (only on floors where center (0,0) isn't a shaft hole or climb zone)
      const centerOccupied =
        isInsideHoleRect(0, 0, dropHole, 6.8) ||
        isInsideHoleRect(0, 0, ascendHole, 9.0);
      if (!centerOccupied) {
        addCylinder(towerGroup, 5.2, 5.6, 0.52, 16, altar.x, walkY, altar.z, materials.stoneMossy, true, false, false);
        addCylinder(towerGroup, 2.7, 3.1, 0.52, 12, altar.x, walkY + 0.52, altar.z, materials.stoneTrim, true, false, false);
        addCylinder(towerGroup, 0.85, 1.0, 2.4, 8, altar.x, walkY + 1.04, altar.z, stepRuneMat, true, false, false);
      }

      // Open stepped treasure chest daises
      const chestSpots = getTowerFloorChestSpots(altar, f);
      for (const sp of chestSpots) {
        buildChestDais(
          towerGroup,
          sp.x,
          walkY,
          sp.z,
          sp.rotY,
          sp.pedestalHeight,
          materials.stonePrimary,
          materials.stoneTrim,
          stepRuneMat,
        );
      }

      const isPolarBlocked = (lx: number, lz: number, padR: number): boolean => {
        const rad = Math.hypot(lx, lz);
        if (rad > 51.0 - padR) return true;
        if (!centerOccupied && rad < 7.5 + padR) return true;
        // Entry doorway sector on Ground floor
        if (f === 0 && rad > 41.0 && Math.hypot(lx - gateDirX * 51, lz - gateDirZ * 51) < 10.0 + padR) {
          return true;
        }
        // 8 inner columns at r = 21m
        for (let p = 0; p < 8; p++) {
          const pa = p * (Math.PI * 0.25) + 0.15;
          if (Math.hypot(lx - Math.sin(pa) * 21.0, lz - Math.cos(pa) * 21.0) < 2.2 + padR) return true;
        }
        // Drop hole & ascending shaft clear zones
        if (isInsideHoleRect(lx, lz, dropHole, padR + 1.2)) return true;
        if (isInsideHoleRect(lx, lz, ascendHole, padR + 3.6)) return true;
        for (const sp of chestSpots) {
          if (Math.hypot(lx - sp.lx, lz - sp.lz) < 4.5 + padR) return true;
        }
        return false;
      };

      // Sculpted concentric architectural stone blocks (non-flat arena terrain)
      const placedBlocks: Array<[number, number]> = [];
      let blockTries = 0;
      while (placedBlocks.length < 14 && blockTries < 90) {
        blockTries++;
        const ang = rng() * Math.PI * 2;
        const rad = 11.0 + rng() * 36.0;
        const bx = Math.sin(ang) * rad;
        const bz = Math.cos(ang) * rad;
        if (isPolarBlocked(bx, bz, 2.8)) continue;
        if (placedBlocks.some(([ox, oz]) => Math.hypot(bx - ox, bz - oz) < 6.0)) continue;
        placedBlocks.push([bx, bz]);
        const tier = placedBlocks.length % 3;
        const bw = tier === 0 ? 4.6 : tier === 1 ? 3.2 : 2.1;
        const bh = tier === 0 ? 0.52 : tier === 1 ? 0.85 : 1.35;
        addRotatedBox(
          towerGroup,
          bw,
          bh,
          bw,
          altar.x + bx,
          walkY,
          altar.z + bz,
          ang,
          tier === 0 ? materials.stoneMossy : materials.stoneTrim,
          true,
          false,
          false,
        );
      }

      // Arena floor-hazard trap pads (10 slots per floor; 80% active hazards)
      let floorTrapIdx = 0;
      const placedHazards: Array<[number, number]> = [];
      for (let pass = 0; pass < 3 && floorTrapIdx < 10; pass++) {
        const ringRad = pass === 0 ? 15.0 : pass === 1 ? 28.5 : 42.5;
        for (let s = 0; s < 16 && floorTrapIdx < 10; s += 2) {
          const ang = (s + (pass % 2)) * segAng;
          const hx = Math.sin(ang) * ringRad;
          const hz = Math.cos(ang) * ringRad;
          if (isPolarBlocked(hx, hz, 2.7)) continue;
          if (placedBlocks.some(([ox, oz]) => Math.hypot(hx - ox, hz - oz) < 4.5)) continue;
          if (placedHazards.some(([px, pz]) => Math.hypot(hx - px, hz - pz) < 7.0)) continue;
          placedHazards.push([hx, hz]);
          addTrapPad(
            towerGroup,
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
            materials.stoneTrim,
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
      addExtrudedFloor(towerGroup, roofShape, slabT, altar.x, roofBaseY, altar.z, materials.stonePrimary, 36);
    }

    pushCircularFloorSlabWithHole(55.8, roofBaseY, roofBaseY + slabT, altar.x, altar.z, roofHole);
    buildRoofHatchEnclosure(towerGroup, altar.x, roofWalkY, altar.z, roofHole, accentMat);

    const batSegs = 40;
    const batAng = (Math.PI * 2) / batSegs;
    const batChord = 2 * roofR * Math.sin(batAng * 0.5) + 0.45;
    for (let i = 0; i < batSegs; i++) {
      const a = i * batAng;
      const bx = altar.x + Math.sin(a) * (roofR - 0.55);
      const bz = altar.z + Math.cos(a) * (roofR - 0.55);
      addRotatedBox(towerGroup, batChord, 2.1, 1.1, bx, roofWalkY, bz, a, materials.stoneTrim, true, true, false);
      if (i % 2 === 0) {
        addRotatedBox(towerGroup, batChord * 0.55, 1.25, 1.15, bx, roofWalkY + 2.1, bz, a, materials.stonePrimary, false, false);
      }
    }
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
    slot.fallingObjGroup.position.set(slot.baseX, slot.baseTopY, slot.baseZ);
    const perpX = Math.cos(slot.baseRotY);
    const perpZ = -Math.sin(slot.baseRotY);
    slot.gulletStartX = slot.baseX + perpX * 4.1;
    slot.gulletStartZ = slot.baseZ + perpZ * 4.1;
    slot.gulletDirX = -perpX;
    slot.gulletDirZ = -perpZ;
    slot.gulletGroup.position.set(slot.gulletStartX, slot.baseTopY, slot.gulletStartZ);
    slot.gulletNozzle.rotation.y = Math.atan2(slot.gulletDirX, slot.gulletDirZ);
    if (slot.gulletGroup.children[0]) {
      slot.gulletGroup.children[0].rotation.y = slot.baseRotY;
    }

    // Reset platform spatial & physics state cleanly using unitSlabGeo scaling
    slot.isHiddenSlot = false;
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

    // Reset per-trap states
    slot.bounceGroup.visible = motionMode === 'bouncing';
    slot.bounceCooldown = 0;
    slot.bounceRecoil = 0;
    slot.bounceCap.position.y = 0.16;

    slot.fallState = 'idle';
    slot.fallTimer = 0;
    slot.fallOffset = 0;
    slot.fallVel = 0;

    slot.shrinkScale = 1;
    slot.shrinkTimer = 0;
    slot.shrinkVanished = false;
    slot.shrinkGrace = 0;

    slot.spikeGroup.visible = slot.hazards.has('spikes');
    slot.spikeCycle = (slot.stepIndex * 0.75 + Math.random() * 1.4) % 3.8;
    slot.spikeHitCooldown = 0;

    slot.bombGroup.visible = slot.hazards.has('bomb');
    slot.bombState = 'ready';
    slot.bombTimer = 0;
    slot.bombBody.visible = true;
    slot.bombFuse.visible = true;
    slot.bombBlast.visible = false;

    const hasPusher = slot.hazards.has('pusher');
    slot.pusherGroup.visible = hasPusher;
    slot.pusherPhase = Math.random() * Math.PI * 2;
    slot.pusherPrevOffset = 0;
    slot.pusherHitCooldown = 0;
    if (!hasPusher) {
      slot.pusherCollider.minY = -9999;
      slot.pusherCollider.maxY = -9999;
    } else {
      slot.pusherCollider.minY = slot.baseTopY + 0.05;
      slot.pusherCollider.maxY = slot.baseTopY + 1.05;
    }

    slot.fallingObjGroup.visible = slot.hazards.has('falling_object');
    slot.fallingObjCycle = (slot.stepIndex * 0.8 + Math.random() * 1.6) % 3.6;
    slot.fallingObjImpacted = false;

    slot.gulletGroup.visible = slot.hazards.has('gullets');
    slot.gulletCycle = (slot.stepIndex * 0.6 + Math.random() * 1.4) % 2.7;
    slot.gulletBoltActive = false;
    slot.gulletBolt.visible = false;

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
    slot.motionMode = 'normal';
    slot.hazards.clear();
    slot.platformGroup.visible = false;
    slot.bounceGroup.visible = false;
    slot.spikeGroup.visible = false;
    slot.bombGroup.visible = false;
    slot.pusherGroup.visible = false;
    slot.fallingObjGroup.visible = false;
    slot.gulletGroup.visible = false;
    slot.gulletBolt.visible = false;
    slot.gulletBoltActive = false;
    slot.collider.minY = -9999;
    slot.collider.maxY = -9999;
    slot.pusherCollider.minY = -9999;
    slot.pusherCollider.maxY = -9999;
  };

  const randomizeFloorTraps = (bossType: BossType, floor: number): void => {
    if (floor < 1 || floor > 6) return;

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
          slot.isMovingSlot = node.isMovingCandidate && Math.random() < 0.28;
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
        hazards.push('spikes');
      }
      applyTrapConfigToSlot(slot, motionMode, hazards);
    };

    // 2. Exact 80% trapped ratio across branching climb platforms
    if (climbSlots.length > 0) {
      const trapCount = Math.round(climbSlots.length * 0.8);
      const order = shuffleIndexList(climbSlots.length);
      for (let i = 0; i < order.length; i++) {
        const slot = climbSlots[order[i]];
        if (i < trapCount) {
          assignTrapsToSlot(slot, ALL_TOWER_TRAPS, 0.45);
        } else {
          applyTrapConfigToSlot(slot, slot.isMovingSlot ? 'moving' : 'normal', []);
        }
      }
    }

    // 3. Exact 80% trapped ratio across pure-trap arena floor pads
    if (floorSlots.length > 0) {
      const floorTrapCount = Math.round(floorSlots.length * 0.8);
      const order = shuffleIndexList(floorSlots.length);
      for (let i = 0; i < order.length; i++) {
        const slot = floorSlots[order[i]];
        if (i < floorTrapCount) {
          assignTrapsToSlot(slot, FLOOR_ARENA_HAZARDS, 0.35);
        } else {
          applyTrapConfigToSlot(slot, 'normal', []);
        }
      }
    }
  };

  // Initialize default randomized traps & branching paths on every tower floor 1..6
  for (const altar of BOSS_ALTARS) {
    for (let floor = 1; floor <= 6; floor++) {
      randomizeFloorTraps(altar.id, floor);
    }
  }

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
      hitDamage: 0,
      knockX: 0,
      knockY: 0,
      knockZ: 0,
    };

    const pRad = 0.34;
    for (let i = 0; i < trapPlatforms.length; i++) {
      const s = trapPlatforms[i];
      if (s.isHiddenSlot) continue;
      // Fast coarse tower distance check so inactive distant towers cost ~0
      if (
        Math.abs(playerPos.x - s.towerX) > 68 ||
        Math.abs(playerPos.z - s.towerZ) > 68
      ) {
        continue;
      }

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
            // Completely fallen -> start respawn timer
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
      if (s.motionMode === 'bouncing') {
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

      // 6. Hazard: Spikes
      if (s.hazards.has('spikes') && s.platformGroup.visible) {
        s.spikeHitCooldown = Math.max(0, s.spikeHitCooldown - dt);
        s.spikeCycle = (s.spikeCycle + dt) % 3.8;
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
          out.hitDamage = Math.max(out.hitDamage, 25);
          const dist = Math.hypot(dxP, dzP) || 1;
          out.knockX += (dxP / dist) * 3.8;
          out.knockZ += (dzP / dist) * 3.8;
          out.knockY = Math.max(out.knockY, 5.4);
        }
      }

      // 7. Hazard: Bomb
      if (s.hazards.has('bomb') && s.platformGroup.visible) {
        if (s.bombState === 'ready') {
          s.bombFuse.scale.setScalar(0.9 + Math.sin(elapsed * 6) * 0.15);
          if (
            !isDead &&
            Math.hypot(dxP, dzP) < 2.25 &&
            Math.abs(playerPos.y - curTopY) < 1.8
          ) {
            s.bombState = 'armed';
            s.bombTimer = 0.85;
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
              out.hitDamage = Math.max(out.hitDamage, 25);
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
            s.bombTimer = 3.8;
            s.bombBlast.visible = false;
          }
        } else if (s.bombState === 'cooldown') {
          s.bombTimer -= dt;
          if (s.bombTimer <= 0) {
            s.bombState = 'ready';
            s.bombBody.visible = true;
            s.bombBody.scale.setScalar(1);
            s.bombFuse.visible = true;
            s.bombRing.material = trapWarnMat;
          }
        }
      }

      // 8. Hazard: Pusher Obstacle
      if (s.hazards.has('pusher') && s.platformGroup.visible) {
        s.pusherHitCooldown = Math.max(0, s.pusherHitCooldown - dt);
        s.pusherPhase += dt * 2.35;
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
            out.knockX += worldCos * dirSign * 4.8;
            out.knockZ += -worldSin * dirSign * 4.8;
          }
        }
      } else {
        s.pusherCollider.minY = -9999;
        s.pusherCollider.maxY = -9999;
      }

      // 9. Hazard: Falling Object (slightly knocks back player + deals damage)
      if (s.hazards.has('falling_object')) {
        s.fallingObjCycle = (s.fallingObjCycle + dt) % 3.6;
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
              out.hitDamage = Math.max(out.hitDamage, 25);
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

      // 10. Hazard: Gullets (fires energy/stone bolts across the platform)
      if (s.hazards.has('gullets')) {
        s.gulletCycle = (s.gulletCycle + dt) % 2.7;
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
            s.gulletBoltDist += 10.2 * dt;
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
              out.hitDamage = Math.max(out.hitDamage, 25);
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
    }

    return out;
  };

  return {
    cameraBlockers,
    dynamicColliders,
    doors,
    movingPlatforms,
    altarSigils,
    randomizeFloorTraps,
    updateTowerTraps,
  };
}
