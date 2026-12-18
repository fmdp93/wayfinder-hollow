import * as THREE from 'three';
import { MaterialPalette } from './materials';
import {
  BOSS_ALTARS,
  DESERT_CHECKPOINTS,
  DESERT_RIVER_CENTER_X,
  DESERT_RIVER_WATER_Y,
  DESERT_STEPPING_STONES,
  MERCHANT_INFO,
  QUEST_NPC_INFO,
  SETTLEMENT_HOMES,
  SETTLEMENT_WINDMILLS,
  WORLD_LAKES,
  WORLD_WATERFALLS,
  biomeAt,
  biomeWeightsAt,
  groundHeightAt,
} from './terrain';
import { BossType, CollectibleShard, HarvestNode, NoBuildZone, WorldCollider } from './types';
import { TowerTrapTickResult, buildBossTowers } from './towers';
import { GRID_POLES, buildSettlementsAndGrid } from './settlement';
import {
  CameraBlockerSpatialHash,
  ColliderSpatialHash,
  PointLightAnchor,
} from './spatial';

export interface WorldAssets {
  colliders: WorldCollider[];
  colliderHash: ColliderSpatialHash;
  noBuildZones: NoBuildZone[];
  towerCameraBlockers: THREE.Object3D[];
  cameraBlockerHash: CameraBlockerSpatialHash;
  windRotors: THREE.Group[];
  gridLampMats: THREE.MeshStandardMaterial[];
  shards: CollectibleShard[];
  harvestNodes: HarvestNode[];
  damageHarvestNode: (node: HarvestNode, damage: number) => boolean;
  removeHarvestNode: (node: HarvestNode) => void;
  restoreHarvestNodeById: (id: number) => void;
  restoreAllHarvestNodes: () => void;
  setActiveDesertCheckpoint: (index: number) => void;
  randomizeTowerFloorTraps: (bossType: BossType, floor: number) => void;
  syncTowerShortcuts: (shortcuts: Record<BossType, number>) => void;
  updateTowers: (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isGrounded: boolean,
    isDead: boolean,
  ) => TowerTrapTickResult;
  getMovingPlatformDeltaAt: (x: number, z: number, footY: number) => { dx: number; dz: number };
  altarSigils: THREE.Mesh[];
  waterfallMeshes: THREE.Mesh[];
  skyMaterial: THREE.ShaderMaterial;
  lightAnchors: PointLightAnchor[];
  dispose: () => void;
}

export function buildWorld(
  scene: THREE.Scene,
  materials: MaterialPalette,
  isSoftwareGl: boolean,
): WorldAssets {
  const geometries: THREE.BufferGeometry[] = [];
  const customMaterials: THREE.Material[] = [];
  const colliders: WorldCollider[] = [];
  const noBuildZones: NoBuildZone[] = [];
  const shards: CollectibleShard[] = [];
  const harvestNodes: HarvestNode[] = [];
  const altarSigils: THREE.Mesh[] = [];
  const waterfallMeshes: THREE.Mesh[] = [];
  const lightAnchors: PointLightAnchor[] = [];

  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    customMaterials.push(m);
    return m;
  };

  // 1. Large Procedural Sky Dome Shader
  const skyGeo = track(new THREE.SphereGeometry(1050, 32, 20));
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x3a6fa8) },
      uHorizonColor: { value: new THREE.Color(0xd7e3ec) },
      uSunColor: { value: new THREE.Color(0xfff0c2) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.45, -0.6).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.55));
        float sunAmt = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunAmt, 42.0) * 0.45;
        col += uSunColor * pow(sunAmt, 6.0) * 0.14;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMaterial);
  scene.add(skyDome);

  // 2. Vast 3-Biome Terrain Mesh (860 x 860m)
  const terrainSize = 860;
  const terrainSegs = isSoftwareGl ? 128 : 196;
  const terrainGeo = track(
    new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs),
  );
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  const cGrassA = new THREE.Color(0x528f44);
  const cGrassB = new THREE.Color(0x7ca848);
  const cForestA = new THREE.Color(0x284e34);
  const cForestB = new THREE.Color(0x1f3c2b);
  const cDesertA = new THREE.Color(0xdcb46b);
  const cDesertB = new THREE.Color(0xc5924c);
  const cPath = new THREE.Color(0xb6a88c);
  const cRock = new THREE.Color(0x666a69);
  const cSandBed = new THREE.Color(0x6e6a54);

  const tmpColor = new THREE.Color();
  const cGrass = new THREE.Color();
  const cFor = new THREE.Color();
  const cDes = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);

    const dx = groundHeightAt(x + 1.2, z) - y;
    const dz = groundHeightAt(x, z + 1.2) - y;
    const slope = Math.hypot(dx, dz) / 1.2;

    const rCenter = Math.hypot(x, z);
    const noise = Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.5 + 0.5;
    const weights = biomeWeightsAt(x, z);

    cGrass.copy(cGrassA).lerp(cGrassB, noise);
    cFor.copy(cForestA).lerp(cForestB, noise);
    cDes.copy(cDesertA).lerp(cDesertB, noise);

    tmpColor.setRGB(
      cGrass.r * weights.grassland + cFor.r * weights.deep_forest + cDes.r * weights.desert,
      cGrass.g * weights.grassland + cFor.g * weights.deep_forest + cDes.g * weights.desert,
      cGrass.b * weights.grassland + cFor.b * weights.deep_forest + cDes.b * weights.desert,
    );

    // Canyon & Lake bed sand/silt shading
    if (y < -1.1) {
      const bedBlend = THREE.MathUtils.clamp((-1.1 - y) / 2.2, 0, 1);
      tmpColor.lerp(cSandBed, bedBlend * 0.85);
    }

    // Spacious central courtyard lawn & cobble path around center (r < 22)
    if (rCenter < 18) {
      const pathBlend = 1 - THREE.MathUtils.smoothstep(rCenter, 8, 18);
      tmpColor.lerp(cPath, pathBlend * 0.42);
    }

    // Mountain cliff rock on steep slopes or outer border
    if (slope > 0.48 || Math.max(Math.abs(x), Math.abs(z)) > 368) {
      const rockBlend = THREE.MathUtils.clamp(
        Math.max((slope - 0.48) * 1.6, (Math.max(Math.abs(x), Math.abs(z)) - 368) / 22),
        0,
        1,
      );
      tmpColor.lerp(cRock, rockBlend * 0.88);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(terrainGeo, materials.terrain);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // 3. Lakes, Desert River Gorge Water & Animated Waterfalls
  for (const lake of WORLD_LAKES) {
    const lGeo = track(new THREE.CircleGeometry(1, 28));
    lGeo.rotateX(-Math.PI / 2);
    lGeo.scale(lake.radiusX * 1.15, 1, lake.radiusZ * 1.15);
    const lMesh = new THREE.Mesh(lGeo, materials.water);
    lMesh.position.set(lake.x, lake.waterY, lake.z);
    lMesh.receiveShadow = true;
    scene.add(lMesh);
  }

  // Desert Canyon River Plane (long winding river separating Desert)
  const riverGeo = track(new THREE.PlaneGeometry(66, 480, 1, 24));
  riverGeo.rotateX(-Math.PI / 2);
  const rPos = riverGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const lx = rPos.getX(i);
    const lz = rPos.getZ(i);
    rPos.setX(i, lx + DESERT_RIVER_CENTER_X + Math.sin(lz * 0.018) * 10);
  }
  riverGeo.computeVertexNormals();
  const riverMesh = new THREE.Mesh(riverGeo, materials.water);
  riverMesh.position.y = DESERT_RIVER_WATER_Y;
  riverMesh.receiveShadow = true;
  scene.add(riverMesh);

  // Waterfalls + Foam Pools
  const waterfallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      bumpMap: materials.textures.waterBump,
      bumpScale: 0.03,
      transparent: true,
      opacity: 0.78,
      roughness: 0.15,
      side: THREE.DoubleSide,
    }),
  );
  const foamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.5,
      bumpMap: materials.textures.waterBump,
      bumpScale: 0.025,
      transparent: true,
      opacity: 0.75,
      roughness: 0.35,
    }),
  );

  for (const wf of WORLD_WATERFALLS) {
    const height = wf.topY - wf.bottomY;
    const wfGeo = track(new THREE.PlaneGeometry(wf.width, height, 6, 8));
    const wfMesh = new THREE.Mesh(wfGeo, waterfallMat);
    wfMesh.position.set(wf.x, wf.bottomY + height * 0.5, wf.z);
    wfMesh.rotation.y = wf.rotY;
    wfMesh.rotation.x = 0.14;
    scene.add(wfMesh);
    waterfallMeshes.push(wfMesh);

    const splash = new THREE.Mesh(
      track(new THREE.CylinderGeometry(wf.width * 0.65, wf.width * 0.85, 0.35, 14)),
      foamMat,
    );
    splash.position.set(wf.x, wf.bottomY + 0.15, wf.z + 1.1);
    scene.add(splash);
  }

  // Helpers to build collider structures
  const worldCameraBlockers: THREE.Object3D[] = [];
  const addBoxStructure = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    bottomY: number,
    z: number,
    mat: THREE.Material,
    registerCollider = true,
    blocksCamera = false,
  ) => {
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, bottomY + h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (blocksCamera) {
      worldCameraBlockers.push(mesh);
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

  const addCylinderStructure = (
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
  ) => {
    const mesh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments)),
      mat,
    );
    mesh.position.set(x, bottomY + height * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);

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

  // 4. Spacious Starting Courtyard Plaza (Flat r < 24m open for large base building!)
  const courtyardGroup = new THREE.Group();
  scene.add(courtyardGroup);

  // Subtle flush centerpiece medallion at (0, -14) so (0, 0) center stays wide open for building
  addCylinderStructure(courtyardGroup, 3.2, 3.5, 0.16, 16, 0, -0.02, -16, materials.stonePrimary, true);
  addCylinderStructure(courtyardGroup, 2.0, 2.2, 0.16, 12, 0, 0.14, -16, materials.stoneTrim, true);

  // Grand Ruined Archway framing the North trail exit at z = -22
  const archGroup = new THREE.Group();
  scene.add(archGroup);
  addBoxStructure(archGroup, 1.4, 0.5, 1.4, -4.0, 0.0, -22, materials.stoneTrim, true, true);
  addBoxStructure(archGroup, 1.4, 0.5, 1.4, 4.0, 0.0, -22, materials.stoneTrim, true, true);
  addBoxStructure(archGroup, 1.0, 3.8, 1.0, -4.0, 0.5, -22, materials.stonePrimary, true, true);
  addBoxStructure(archGroup, 1.0, 3.8, 1.0, 4.0, 0.5, -22, materials.stonePrimary, true, true);
  addBoxStructure(archGroup, 9.8, 0.72, 1.25, 0, 4.3, -22, materials.stonePrimary, true, true);
  addBoxStructure(archGroup, 1.5, 0.45, 1.5, 0, 5.02, -22, materials.stoneTrim, true, true);

  noBuildZones.push({
    label: 'Courtyard Medallion',
    collider: { type: 'cylinder', x: 0, z: -16, radius: 3.6, minY: -2, maxY: 6 },
  });
  noBuildZones.push({
    label: 'Grand Archway',
    collider: { type: 'box', minX: -5.2, maxX: 5.2, minY: -2, maxY: 7, minZ: -23.1, maxZ: -20.9 },
  });

  // Warm Courtyard Corner Braziers (placed cleanly at corners r ~ 16 so base build floor is unobstructed)
  const addBrazier = (x: number, z: number) => {
    const gy = groundHeightAt(x, z);
    const bGroup = new THREE.Group();
    scene.add(bGroup);
    addCylinderStructure(bGroup, 0.46, 0.56, 0.35, 8, x, gy - 0.05, z, materials.stoneTrim, true);
    addCylinderStructure(bGroup, 0.34, 0.42, 0.75, 8, x, gy + 0.3, z, materials.stonePrimary, true);
    const bowl = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.45, 0.24, 0.26, 10)),
      materials.brass,
    );
    bowl.position.set(x, gy + 1.15, z);
    bowl.castShadow = true;
    bGroup.add(bowl);

    const ember = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.2, 0)),
      materials.shardCore,
    );
    ember.position.set(x, gy + 1.32, z);
    bGroup.add(ember);

    if (!isSoftwareGl) {
      lightAnchors.push({
        x,
        y: gy + 1.65,
        z,
        colorHex: 0xffaa44,
        baseIntensity: 2.8,
        distance: 14,
        decay: 1.5,
      });
    }
    noBuildZones.push({
      label: 'Courtyard Brazier',
      collider: { type: 'cylinder', x, z, radius: 0.9, minY: gy - 1, maxY: gy + 4 },
    });
  };
  addBrazier(-14.5, 12.0);
  addBrazier(14.5, 12.0);
  addBrazier(-14.5, -13.5);
  addBrazier(14.5, -13.5);

  // Outer Training Parkour Pillars (at r ~ 26..30, outside the spacious 24m build zone)
  const ruinsGroup = new THREE.Group();
  scene.add(ruinsGroup);
  const parkourPillars = [
    { x: -24.5, z: 6.0, w: 2.2, h: 0.9, d: 2.2, mat: materials.stonePrimary },
    { x: -26.8, z: 2.5, w: 2.0, h: 1.7, d: 2.0, mat: materials.stoneMossy },
    { x: -25.8, z: -1.4, w: 2.0, h: 2.5, d: 2.0, mat: materials.stoneTrim },
    { x: -23.2, z: -4.8, w: 2.2, h: 3.3, d: 2.2, mat: materials.stoneMossy },
  ];
  for (const p of parkourPillars) {
    const gy = groundHeightAt(p.x, p.z);
    addBoxStructure(ruinsGroup, p.w, p.h, p.d, p.x, gy - 0.1, p.z, p.mat, true, true);
    noBuildZones.push({
      label: 'Stone Pillar',
      collider: {
        type: 'box',
        minX: p.x - p.w * 0.55,
        maxX: p.x + p.w * 0.55,
        minY: gy - 1,
        maxY: gy + p.h + 2,
        minZ: p.z - p.d * 0.55,
        maxZ: p.z + p.d * 0.55,
      },
    });
  }

  // 5. Desert River Platformer Crossing (7 Checkpoints + Stepping Stones)
  const crossingGroup = new THREE.Group();
  scene.add(crossingGroup);

  const cpBeaconMats: THREE.MeshStandardMaterial[] = [];
  const cpBeaconMeshes: THREE.Mesh[] = [];
  const riverBedBase = DESERT_RIVER_WATER_Y - 2.8;

  for (const cp of DESERT_CHECKPOINTS) {
    const totalH = cp.y - riverBedBase;
    addCylinderStructure(
      crossingGroup,
      cp.radius,
      cp.radius + 0.45,
      totalH,
      10,
      cp.x,
      riverBedBase,
      cp.z,
      materials.stonePrimary,
      true,
    );
    // Decorative trim ring on checkpoint platform
    addCylinderStructure(
      crossingGroup,
      cp.radius * 0.72,
      cp.radius * 0.78,
      0.16,
      10,
      cp.x,
      cp.y,
      cp.z,
      materials.stoneTrim,
      false,
    );

    // Side obelisk beacon showing checkpoint state (lit green when activated)
    const bx = cp.x;
    const bz = cp.z + cp.radius * 0.68;
    addBoxStructure(crossingGroup, 0.36, 0.85, 0.36, bx, cp.y, bz, materials.stoneTrim, false);

    const bMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cp.index === 0 ? 0x22c55e : 0xf59e0b,
        emissive: cp.index === 0 ? 0x16a34a : 0xb45309,
        emissiveIntensity: cp.index === 0 ? 1.4 : 0.4,
        roughness: 0.2,
      }),
    );
    cpBeaconMats.push(bMat);

    const beacon = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.24, 0)), bMat);
    beacon.position.set(bx, cp.y + 1.15, bz);
    crossingGroup.add(beacon);
    cpBeaconMeshes.push(beacon);
  }

  for (const stone of DESERT_STEPPING_STONES) {
    const bottomY = stone.y - stone.height;
    addCylinderStructure(
      crossingGroup,
      stone.radius,
      stone.radius + 0.3,
      stone.height,
      8,
      stone.x,
      bottomY,
      stone.z,
      materials.stoneMossy,
      true,
    );
  }

  const setActiveDesertCheckpoint = (activeIndex: number): void => {
    cpBeaconMats.forEach((mat, idx) => {
      if (idx <= activeIndex) {
        mat.color.setHex(0x4ade80);
        mat.emissive.setHex(0x16a34a);
        mat.emissiveIntensity = idx === activeIndex ? 1.8 : 1.0;
      } else {
        mat.color.setHex(0xf59e0b);
        mat.emissive.setHex(0x92400e);
        mat.emissiveIntensity = 0.35;
      }
    });
  };

  // 6. Desert Landmark Stepped Pyramids (3 Pyramids)
  const pyramidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9b36c,
      map: materials.textures.stone,
      bumpMap: materials.textures.stoneBump,
      bumpScale: 0.045,
      roughness: 0.88,
      metalness: 0.03,
    }),
  );
  const pyramidTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb78842,
      map: materials.textures.stoneTrim,
      bumpMap: materials.textures.stoneBump,
      bumpScale: 0.035,
      roughness: 0.82,
      metalness: 0.08,
    }),
  );

  const buildPyramid = (px: number, pz: number, baseSize: number, tiers: number) => {
    const gy = groundHeightAt(px, pz) - 1.2;
    const stepH = baseSize / (tiers * 1.45);
    const pyrGroup = new THREE.Group();
    scene.add(pyrGroup);
    for (let t = 0; t < tiers; t++) {
      const frac = 1 - t / tiers;
      const w = baseSize * frac;
      const bottom = gy + t * stepH;
      addBoxStructure(
        pyrGroup,
        w,
        stepH,
        w,
        px,
        bottom,
        pz,
        t === tiers - 1 ? materials.brass : t % 2 === 0 ? pyramidMat : pyramidTrimMat,
        true,
        true,
      );
    }
    noBuildZones.push({
      label: 'Desert Pyramid',
      collider: {
        type: 'box',
        minX: px - baseSize * 0.52,
        maxX: px + baseSize * 0.52,
        minY: gy - 2,
        maxY: gy + baseSize + 4,
        minZ: pz - baseSize * 0.52,
        maxZ: pz + baseSize * 0.52,
      },
    });
  };
  buildPyramid(275, -95, 28, 6);
  buildPyramid(330, 55, 22, 5);
  buildPyramid(245, -18, 16, 4);

  // 7. Distinct 3D Biome Tree Models (InstancedMesh per biome) & Permanent Node Removal
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const isClearSpot = (x: number, z: number): boolean => {
    const rCenter = Math.hypot(x, z);
    if (rCenter < 25.5) return false; // Keep central base-building area completely clear
    if (BOSS_ALTARS.some((a) => Math.hypot(x - a.x, z - a.z) < 62)) return false;
    // Keep Desert River Crossing corridor clear
    if (x > 118 && x < 208 && Math.abs(z) < 22) return false;
    // Keep Desert River canyon bottom clear of trees
    const riverDx = Math.abs(x - (DESERT_RIVER_CENTER_X + Math.sin(z * 0.018) * 10));
    if (riverDx < 28) return false;
    // Keep lakes clear
    for (const lake of WORLD_LAKES) {
      if (Math.hypot((x - lake.x) / lake.radiusX, (z - lake.z) / lake.radiusZ) < 1.18) {
        return false;
      }
    }
    // Keep pyramids clear
    if (
      Math.hypot(x - 275, z + 95) < 19 ||
      Math.hypot(x - 330, z - 55) < 16 ||
      Math.hypot(x - 245, z + 18) < 12
    ) {
      return false;
    }
    // Keep houses, fenced yards, windmills & electric grid lamp posts clear
    if (SETTLEMENT_HOMES.some((h) => Math.hypot(x - h.x, z - h.z) < 13.5)) return false;
    if (SETTLEMENT_WINDMILLS.some((m) => Math.hypot(x - m.x, z - m.z) < 9.5)) return false;
    if (GRID_POLES.some((p) => Math.hypot(x - p.x, z - p.z) < 2.4)) return false;
    return true;
  };

  type TreeSpot = { x: number; z: number; y: number; rx: number; ry: number; rz: number; scale: number };
  const grassTrees: TreeSpot[] = [];
  const forestTrees: TreeSpot[] = [];
  const desertTrees: TreeSpot[] = [];

  for (let i = 0; i < 620; i++) {
    const tx = (rand() - 0.5) * 680;
    const tz = (rand() - 0.5) * 680;
    if (!isClearSpot(tx, tz)) continue;
    const b = biomeAt(tx, tz);
    const gy = groundHeightAt(tx, tz);
    const spot: TreeSpot = {
      x: tx,
      z: tz,
      y: gy - 0.1,
      rx: (rand() - 0.5) * 0.06,
      ry: rand() * Math.PI * 2,
      rz: (rand() - 0.5) * 0.06,
      scale: 0.85 + rand() * 0.45,
    };
    if (b === 'grassland' && grassTrees.length < 130) {
      grassTrees.push(spot);
    } else if (b === 'deep_forest' && forestTrees.length < 220) {
      forestTrees.push(spot);
    } else if (b === 'desert' && desertTrees.length < 55) {
      desertTrees.push(spot);
    }
  }

  const dummy = new THREE.Object3D();

  // 7a. Grassland Broadleaf Oak Trees (Trunk + 3 overlapping leafy crowns)
  const grassTrunkGeo = track(new THREE.CylinderGeometry(0.24, 0.38, 2.5, 8));
  grassTrunkGeo.translate(0, 1.25, 0);
  const grassCrownMainGeo = track(new THREE.IcosahedronGeometry(1.75, 1));
  grassCrownMainGeo.translate(0, 3.45, 0);
  const grassCrownSideAGeo = track(new THREE.IcosahedronGeometry(1.18, 1));
  grassCrownSideAGeo.translate(0.95, 2.95, 0.45);
  const grassCrownSideBGeo = track(new THREE.IcosahedronGeometry(1.12, 1));
  grassCrownSideBGeo.translate(-0.85, 3.1, -0.5);

  const grassCrownMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5ca144,
      map: materials.textures.foliage,
      bumpMap: materials.textures.foliageBump,
      bumpScale: 0.028,
      roughness: 0.85,
      metalness: 0.02,
    }),
  );
  const gTrunkInst = new THREE.InstancedMesh(grassTrunkGeo, materials.bark, Math.max(1, grassTrees.length));
  const gCrown0Inst = new THREE.InstancedMesh(grassCrownMainGeo, grassCrownMat, Math.max(1, grassTrees.length));
  const gCrown1Inst = new THREE.InstancedMesh(grassCrownSideAGeo, grassCrownMat, Math.max(1, grassTrees.length));
  const gCrown2Inst = new THREE.InstancedMesh(grassCrownSideBGeo, grassCrownMat, Math.max(1, grassTrees.length));

  [gTrunkInst, gCrown0Inst, gCrown1Inst, gCrown2Inst].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });

  grassTrees.forEach((tp, idx) => {
    dummy.position.set(tp.x, tp.y, tp.z);
    dummy.rotation.set(tp.rx, tp.ry, tp.rz);
    dummy.scale.setScalar(tp.scale);
    dummy.updateMatrix();
    gTrunkInst.setMatrixAt(idx, dummy.matrix);
    gCrown0Inst.setMatrixAt(idx, dummy.matrix);
    gCrown1Inst.setMatrixAt(idx, dummy.matrix);
    gCrown2Inst.setMatrixAt(idx, dummy.matrix);

    const tint = new THREE.Color(idx % 2 === 0 ? 0x5ca144 : 0x71ad4a);
    gCrown0Inst.setColorAt(idx, tint);
    gCrown1Inst.setColorAt(idx, tint.clone().offsetHSL(0.02, 0.04, 0.03));
    gCrown2Inst.setColorAt(idx, tint.clone().offsetHSL(-0.02, 0.02, -0.03));

    const col: WorldCollider = {
      type: 'cylinder',
      x: tp.x,
      z: tp.z,
      radius: 0.42 * tp.scale,
      minY: tp.y - 0.4,
      maxY: tp.y + 2.8 * tp.scale,
    };
    colliders.push(col);
    const maxHp = Math.round(135 + tp.scale * 14);
    harvestNodes.push({
      id: harvestNodes.length + 1,
      kind: 'tree',
      biome: 'grassland',
      x: tp.x,
      z: tp.z,
      y: tp.y + 0.1,
      radius: 1.65,
      hp: maxHp,
      maxHp,
      cooldown: 0,
      removed: false,
      instanceIndex: idx,
      baseScale: tp.scale,
      collider: col,
    });
  });

  if (grassTrees.length > 0) {
    [gTrunkInst, gCrown0Inst, gCrown1Inst, gCrown2Inst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      scene.add(inst);
    });
  }

  // 7b. Deep Forest Towering Pines (Tall dark trunk + 3 stacked conifer cones)
  const forestTrunkGeo = track(new THREE.CylinderGeometry(0.22, 0.36, 3.2, 8));
  forestTrunkGeo.translate(0, 1.6, 0);
  const forestCone1Geo = track(new THREE.ConeGeometry(1.75, 2.8, 8));
  forestCone1Geo.translate(0, 3.8, 0);
  const forestCone2Geo = track(new THREE.ConeGeometry(1.38, 2.5, 8));
  forestCone2Geo.translate(0, 5.2, 0);
  const forestCone3Geo = track(new THREE.ConeGeometry(0.95, 2.1, 8));
  forestCone3Geo.translate(0, 6.5, 0);

  const fTrunkInst = new THREE.InstancedMesh(forestTrunkGeo, materials.bark, Math.max(1, forestTrees.length));
  const fCone1Inst = new THREE.InstancedMesh(forestCone1Geo, materials.foliage, Math.max(1, forestTrees.length));
  const fCone2Inst = new THREE.InstancedMesh(forestCone2Geo, materials.foliage, Math.max(1, forestTrees.length));
  const fCone3Inst = new THREE.InstancedMesh(forestCone3Geo, materials.foliage, Math.max(1, forestTrees.length));

  [fTrunkInst, fCone1Inst, fCone2Inst, fCone3Inst].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });

  forestTrees.forEach((tp, idx) => {
    const tallScale = tp.scale * 1.18;
    tp.scale = tallScale;
    dummy.position.set(tp.x, tp.y, tp.z);
    dummy.rotation.set(tp.rx, tp.ry, tp.rz);
    dummy.scale.setScalar(tallScale);
    dummy.updateMatrix();
    fTrunkInst.setMatrixAt(idx, dummy.matrix);
    fCone1Inst.setMatrixAt(idx, dummy.matrix);
    fCone2Inst.setMatrixAt(idx, dummy.matrix);
    fCone3Inst.setMatrixAt(idx, dummy.matrix);

    const tint = new THREE.Color(idx % 3 === 0 ? 0x1d472c : idx % 3 === 1 ? 0x265436 : 0x183a26);
    fCone1Inst.setColorAt(idx, tint);
    fCone2Inst.setColorAt(idx, tint.clone().offsetHSL(0.01, 0.02, 0.02));
    fCone3Inst.setColorAt(idx, tint.clone().offsetHSL(0.01, 0.02, 0.04));

    const col: WorldCollider = {
      type: 'cylinder',
      x: tp.x,
      z: tp.z,
      radius: 0.4 * tallScale,
      minY: tp.y - 0.4,
      maxY: tp.y + 3.4 * tallScale,
    };
    colliders.push(col);
    const maxHp = Math.round(135 + tallScale * 14);
    harvestNodes.push({
      id: harvestNodes.length + 1,
      kind: 'tree',
      biome: 'deep_forest',
      x: tp.x,
      z: tp.z,
      y: tp.y + 0.1,
      radius: 1.75,
      hp: maxHp,
      maxHp,
      cooldown: 0,
      removed: false,
      instanceIndex: idx,
      baseScale: tallScale,
      collider: col,
    });
  });

  if (forestTrees.length > 0) {
    [fTrunkInst, fCone1Inst, fCone2Inst, fCone3Inst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      scene.add(inst);
    });
  }

  // 7c. Desert Withered Dead Trees (Sun-bleached gnarled trunk + bare forked branches)
  const deadWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8a7965,
      map: materials.textures.bark,
      bumpMap: materials.textures.barkBump,
      bumpScale: 0.045,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );
  const dTrunkGeo = track(new THREE.CylinderGeometry(0.16, 0.34, 2.7, 7));
  dTrunkGeo.translate(0, 1.35, 0);
  const dBranchAGeo = track(new THREE.CylinderGeometry(0.06, 0.13, 1.45, 6));
  dBranchAGeo.rotateZ(-0.68);
  dBranchAGeo.translate(0.55, 2.55, 0.1);
  const dBranchBGeo = track(new THREE.CylinderGeometry(0.05, 0.12, 1.35, 6));
  dBranchBGeo.rotateZ(0.62);
  dBranchBGeo.translate(-0.5, 2.35, -0.15);

  const dTrunkInst = new THREE.InstancedMesh(dTrunkGeo, deadWoodMat, Math.max(1, desertTrees.length));
  const dBranchAInst = new THREE.InstancedMesh(dBranchAGeo, deadWoodMat, Math.max(1, desertTrees.length));
  const dBranchBInst = new THREE.InstancedMesh(dBranchBGeo, deadWoodMat, Math.max(1, desertTrees.length));

  [dTrunkInst, dBranchAInst, dBranchBInst].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });

  desertTrees.forEach((tp, idx) => {
    dummy.position.set(tp.x, tp.y, tp.z);
    dummy.rotation.set(tp.rx * 2, tp.ry, tp.rz * 2);
    dummy.scale.setScalar(tp.scale);
    dummy.updateMatrix();
    dTrunkInst.setMatrixAt(idx, dummy.matrix);
    dBranchAInst.setMatrixAt(idx, dummy.matrix);
    dBranchBInst.setMatrixAt(idx, dummy.matrix);

    const col: WorldCollider = {
      type: 'cylinder',
      x: tp.x,
      z: tp.z,
      radius: 0.36 * tp.scale,
      minY: tp.y - 0.4,
      maxY: tp.y + 2.8 * tp.scale,
    };
    colliders.push(col);
    const maxHp = Math.round(135 + tp.scale * 14);
    harvestNodes.push({
      id: harvestNodes.length + 1,
      kind: 'tree',
      biome: 'desert',
      x: tp.x,
      z: tp.z,
      y: tp.y + 0.1,
      radius: 1.55,
      hp: maxHp,
      maxHp,
      cooldown: 0,
      removed: false,
      instanceIndex: idx,
      baseScale: tp.scale,
      collider: col,
    });
  });

  if (desertTrees.length > 0) {
    [dTrunkInst, dBranchAInst, dBranchBInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      scene.add(inst);
    });
  }

  // 8. Harvestable Biome Boulders (Completely removed when mined!)
  const rockSpots: Array<{
    x: number;
    y: number;
    z: number;
    rx: number;
    ry: number;
    rz: number;
    sx: number;
    sy: number;
    sz: number;
    biome: 'grassland' | 'deep_forest' | 'desert';
  }> = [];

  for (let i = 0; i < 160; i++) {
    const rxPos = (rand() - 0.5) * 660;
    const rzPos = (rand() - 0.5) * 660;
    if (!isClearSpot(rxPos, rzPos)) continue;
    const gy = groundHeightAt(rxPos, rzPos);
    const sx = 0.75 + rand() * 1.15;
    const sy = 0.6 + rand() * 0.8;
    const sz = 0.75 + rand() * 1.15;
    rockSpots.push({
      x: rxPos,
      y: gy + sy * 0.22,
      z: rzPos,
      rx: rand() * 1.4,
      ry: rand() * Math.PI,
      rz: rand() * 1.4,
      sx,
      sy,
      sz,
      biome: biomeAt(rxPos, rzPos),
    });
  }

  const rockGeo = track(new THREE.DodecahedronGeometry(0.92, 1));
  const rockInst = new THREE.InstancedMesh(rockGeo, materials.rock, Math.max(1, rockSpots.length));
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;

  rockSpots.forEach((rs, idx) => {
    dummy.position.set(rs.x, rs.y, rs.z);
    dummy.rotation.set(rs.rx, rs.ry, rs.rz);
    dummy.scale.set(rs.sx, rs.sy, rs.sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);

    const baseRockHex =
      rs.biome === 'desert' ? 0xb89668 : rs.biome === 'deep_forest' ? 0x56645c : 0x7b807a;
    rockInst.setColorAt(
      idx,
      new THREE.Color(baseRockHex).offsetHSL(0, 0, (rand() - 0.5) * 0.1),
    );

    const col: WorldCollider = {
      type: 'cylinder',
      x: rs.x,
      z: rs.z,
      radius: Math.max(rs.sx, rs.sz) * 0.78,
      minY: rs.y - 0.8,
      maxY: rs.y + rs.sy * 0.9,
    };
    colliders.push(col);
    const avgScale = (rs.sx + rs.sz) * 0.5;
    const maxHp = Math.round(135 + avgScale * 14);
    harvestNodes.push({
      id: harvestNodes.length + 1,
      kind: 'rock',
      biome: rs.biome,
      x: rs.x,
      z: rs.z,
      y: rs.y - rs.sy * 0.22,
      radius: 1.75,
      hp: maxHp,
      maxHp,
      cooldown: 0,
      removed: false,
      instanceIndex: idx,
      baseScale: 1,
      collider: col,
    });
  });

  if (rockSpots.length > 0) {
    rockInst.instanceMatrix.needsUpdate = true;
    if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
    rockInst.computeBoundingSphere();
    scene.add(rockInst);
  }

  const applyNodeScale = (
    node: HarvestNode,
    factor: number,
    tiltX = 0,
    tiltZ = 0,
  ): void => {
    if (node.kind === 'tree') {
      const list =
        node.biome === 'grassland'
          ? grassTrees
          : node.biome === 'deep_forest'
            ? forestTrees
            : desertTrees;
      const m = list[node.instanceIndex];
      if (!m) return;
      dummy.position.set(m.x, m.y, m.z);
      dummy.rotation.set(m.rx + tiltX, m.ry, m.rz + tiltZ);
      dummy.scale.setScalar(m.scale * factor);
      dummy.updateMatrix();

      if (node.biome === 'grassland') {
        [gTrunkInst, gCrown0Inst, gCrown1Inst, gCrown2Inst].forEach((inst) => {
          inst.setMatrixAt(node.instanceIndex, dummy.matrix);
          inst.instanceMatrix.needsUpdate = true;
        });
      } else if (node.biome === 'deep_forest') {
        [fTrunkInst, fCone1Inst, fCone2Inst, fCone3Inst].forEach((inst) => {
          inst.setMatrixAt(node.instanceIndex, dummy.matrix);
          inst.instanceMatrix.needsUpdate = true;
        });
      } else {
        [dTrunkInst, dBranchAInst, dBranchBInst].forEach((inst) => {
          inst.setMatrixAt(node.instanceIndex, dummy.matrix);
          inst.instanceMatrix.needsUpdate = true;
        });
      }
    } else {
      const m = rockSpots[node.instanceIndex];
      if (!m) return;
      dummy.position.set(m.x, m.y, m.z);
      dummy.rotation.set(m.rx + tiltX, m.ry, m.rz + tiltZ);
      dummy.scale.set(m.sx * factor, m.sy * factor, m.sz * factor);
      dummy.updateMatrix();
      rockInst.setMatrixAt(node.instanceIndex, dummy.matrix);
      rockInst.instanceMatrix.needsUpdate = true;
    }
  };

  const removeHarvestNode = (node: HarvestNode): void => {
    if (node.removed) return;
    node.removed = true;
    node.hp = 0;
    applyNodeScale(node, 0);
    if (node.collider) {
      node.collider.disabled = true;
      const idx = colliders.indexOf(node.collider);
      if (idx !== -1) {
        colliders.splice(idx, 1);
      }
    }
  };

  const damageHarvestNode = (node: HarvestNode, damage: number): boolean => {
    if (node.removed) return false;
    node.hp = Math.max(0, node.hp - Math.max(1, damage));
    if (node.hp <= 0) {
      removeHarvestNode(node);
      return true;
    }
    const ratio = node.hp / Math.max(1, node.maxHp);
    const wearFactor = 0.88 + 0.12 * ratio;
    const tiltX = (Math.random() - 0.5) * 0.11;
    const tiltZ = (Math.random() - 0.5) * 0.11;
    applyNodeScale(node, wearFactor, tiltX, tiltZ);
    return false;
  };

  const restoreHarvestNodeById = (id: number): void => {
    const node = harvestNodes.find((n) => n.id === id);
    if (!node || !node.removed) return;
    node.removed = false;
    node.hp = node.maxHp;
    applyNodeScale(node, 1);
    if (node.collider) {
      node.collider.disabled = false;
      if (!colliders.includes(node.collider)) {
        colliders.push(node.collider);
      }
    }
  };

  const restoreAllHarvestNodes = (): void => {
    for (const node of harvestNodes) {
      if (node.removed || node.hp < node.maxHp) {
        node.removed = false;
        node.hp = node.maxHp;
        applyNodeScale(node, 1);
        if (node.collider) {
          node.collider.disabled = false;
          if (!colliders.includes(node.collider)) {
            colliders.push(node.collider);
          }
        }
      }
    }
  };

  // 9. Rich Biome Scenery Props (Bushes, Giant Mushrooms, Cacti, Skeletons, Reeds)
  // 9a. Grassland Wild Bushes & Berry Clusters
  const bushSpots: Array<{ x: number; z: number; scale: number }> = [];
  for (let i = 0; i < 140; i++) {
    const bx = (rand() - 0.5) * 420;
    const bz = (rand() - 0.5) * 420;
    if (!isClearSpot(bx, bz)) continue;
    if (biomeAt(bx, bz) === 'grassland') {
      bushSpots.push({ x: bx, z: bz, scale: 0.65 + rand() * 0.7 });
    }
  }
  if (bushSpots.length > 0) {
    const bushGeo = track(new THREE.IcosahedronGeometry(0.65, 1));
    bushGeo.translate(0, 0.38, 0);
    const bushInst = new THREE.InstancedMesh(bushGeo, grassCrownMat, bushSpots.length);
    bushInst.castShadow = true;
    bushSpots.forEach((bs, idx) => {
      const gy = groundHeightAt(bs.x, bs.z);
      dummy.position.set(bs.x, gy - 0.05, bs.z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(bs.scale * 1.25, bs.scale * 0.85, bs.scale * 1.25);
      dummy.updateMatrix();
      bushInst.setMatrixAt(idx, dummy.matrix);
      bushInst.setColorAt(idx, new THREE.Color(idx % 2 === 0 ? 0x4b8f3c : 0x6ca942));
    });
    bushInst.instanceMatrix.needsUpdate = true;
    if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
    bushInst.computeBoundingSphere();
    scene.add(bushInst);
  }

  // 9b. Deep Forest Giant Glow Mushrooms
  const giantMushroomSpots: Array<{ x: number; z: number; scale: number }> = [];
  for (let i = 0; i < 110; i++) {
    const mx = -320 + rand() * 420;
    const mz = -340 + rand() * 260;
    if (biomeAt(mx, mz) === 'deep_forest' && isClearSpot(mx, mz)) {
      giantMushroomSpots.push({ x: mx, z: mz, scale: 0.8 + rand() * 0.8 });
    }
  }
  if (giantMushroomSpots.length > 0) {
    const mStemGeo = track(new THREE.CylinderGeometry(0.14, 0.22, 0.9, 8));
    mStemGeo.translate(0, 0.45, 0);
    const mCapGeo = track(new THREE.ConeGeometry(0.68, 0.52, 10));
    mCapGeo.translate(0, 1.05, 0);
    const mStemInst = new THREE.InstancedMesh(mStemGeo, materials.mushroomStem, giantMushroomSpots.length);
    const mCapInst = new THREE.InstancedMesh(mCapGeo, materials.mushroomCap, giantMushroomSpots.length);
    mStemInst.castShadow = true;
    mCapInst.castShadow = true;
    giantMushroomSpots.forEach((ms, idx) => {
      const gy = groundHeightAt(ms.x, ms.z);
      dummy.position.set(ms.x, gy - 0.05, ms.z);
      dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      dummy.scale.setScalar(ms.scale);
      dummy.updateMatrix();
      mStemInst.setMatrixAt(idx, dummy.matrix);
      mCapInst.setMatrixAt(idx, dummy.matrix);
    });
    mStemInst.instanceMatrix.needsUpdate = true;
    mCapInst.instanceMatrix.needsUpdate = true;
    mStemInst.computeBoundingSphere();
    mCapInst.computeBoundingSphere();
    scene.add(mStemInst, mCapInst);
  }

  // 9c. Desert Saguaro Cacti (3-part composite instanced cacti)
  const cactusSpots: Array<{ x: number; z: number; scale: number }> = [];
  for (let i = 0; i < 120; i++) {
    const cx = 205 + rand() * 155;
    const cz = -320 + rand() * 640;
    if (biomeAt(cx, cz) === 'desert' && isClearSpot(cx, cz)) {
      cactusSpots.push({ x: cx, z: cz, scale: 0.8 + rand() * 0.65 });
    }
  }
  if (cactusSpots.length > 0) {
    const cactusMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b7d42,
        map: materials.textures.bark,
        bumpMap: materials.textures.barkBump,
        bumpScale: 0.032,
        roughness: 0.78,
        metalness: 0.04,
      }),
    );
    const cacBodyGeo = track(new THREE.CylinderGeometry(0.24, 0.28, 2.5, 8));
    cacBodyGeo.translate(0, 1.25, 0);
    const cacArmAGeo = track(new THREE.CylinderGeometry(0.15, 0.16, 1.15, 7));
    cacArmAGeo.translate(0.45, 1.75, 0);
    const cacArmBGeo = track(new THREE.CylinderGeometry(0.14, 0.15, 0.95, 7));
    cacArmBGeo.translate(-0.42, 1.55, 0);

    const cacBodyInst = new THREE.InstancedMesh(cacBodyGeo, cactusMat, cactusSpots.length);
    const cacArmAInst = new THREE.InstancedMesh(cacArmAGeo, cactusMat, cactusSpots.length);
    const cacArmBInst = new THREE.InstancedMesh(cacArmBGeo, cactusMat, cactusSpots.length);
    [cacBodyInst, cacArmAInst, cacArmBInst].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
    });

    cactusSpots.forEach((cs, idx) => {
      const gy = groundHeightAt(cs.x, cs.z);
      dummy.position.set(cs.x, gy - 0.05, cs.z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(cs.scale);
      dummy.updateMatrix();
      cacBodyInst.setMatrixAt(idx, dummy.matrix);
      cacArmAInst.setMatrixAt(idx, dummy.matrix);
      cacArmBInst.setMatrixAt(idx, dummy.matrix);
    });
    [cacBodyInst, cacArmAInst, cacArmBInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      scene.add(inst);
    });
  }

  // 9d. Desert Bleached Skeletons lying in the sands
  const skelSpots: Array<{ x: number; z: number; scale: number }> = [];
  for (let i = 0; i < 42; i++) {
    const sx = 205 + rand() * 145;
    const sz = -260 + rand() * 520;
    if (biomeAt(sx, sz) === 'desert' && isClearSpot(sx, sz)) {
      skelSpots.push({ x: sx, z: sz, scale: 0.9 + rand() * 0.35 });
    }
  }
  if (skelSpots.length > 0) {
    const boneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe7e0d0,
        map: materials.textures.rock,
        bumpMap: materials.textures.rockBump,
        bumpScale: 0.025,
        roughness: 0.85,
        metalness: 0.04,
      }),
    );
    const skullGeo = track(new THREE.SphereGeometry(0.22, 8, 7));
    skullGeo.translate(0.55, 0.16, 0);
    const ribGeo = track(new THREE.BoxGeometry(0.75, 0.12, 0.44));
    ribGeo.translate(0, 0.08, 0);
    const legGeo = track(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 6));
    legGeo.rotateZ(Math.PI / 2);
    legGeo.translate(-0.65, 0.06, 0.12);

    const skullInst = new THREE.InstancedMesh(skullGeo, boneMat, skelSpots.length);
    const ribInst = new THREE.InstancedMesh(ribGeo, boneMat, skelSpots.length);
    const legInst = new THREE.InstancedMesh(legGeo, boneMat, skelSpots.length);

    skelSpots.forEach((sk, idx) => {
      const gy = groundHeightAt(sk.x, sk.z);
      dummy.position.set(sk.x, gy + 0.02, sk.z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(sk.scale);
      dummy.updateMatrix();
      skullInst.setMatrixAt(idx, dummy.matrix);
      ribInst.setMatrixAt(idx, dummy.matrix);
      legInst.setMatrixAt(idx, dummy.matrix);
    });
    [skullInst, ribInst, legInst].forEach((inst) => {
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      scene.add(inst);
    });
  }

  // 9e. Lakeside Cattail Reeds
  const reedSpots: Array<{ x: number; z: number; scale: number }> = [];
  for (const lake of WORLD_LAKES) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + rand() * 0.25;
      const rx = lake.x + Math.cos(a) * (lake.radiusX * 0.96);
      const rz = lake.z + Math.sin(a) * (lake.radiusZ * 0.96);
      reedSpots.push({ x: rx, z: rz, scale: 0.75 + rand() * 0.55 });
    }
  }
  if (reedSpots.length > 0) {
    const reedGeo = track(new THREE.CylinderGeometry(0.035, 0.055, 1.35, 5));
    reedGeo.translate(0, 0.67, 0);
    const reedInst = new THREE.InstancedMesh(reedGeo, materials.reed, reedSpots.length);
    reedSpots.forEach((rs, idx) => {
      const gy = groundHeightAt(rs.x, rs.z);
      dummy.position.set(rs.x, gy - 0.08, rs.z);
      dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI, (rand() - 0.5) * 0.2);
      dummy.scale.setScalar(rs.scale);
      dummy.updateMatrix();
      reedInst.setMatrixAt(idx, dummy.matrix);
    });
    reedInst.instanceMatrix.needsUpdate = true;
    reedInst.computeBoundingSphere();
    scene.add(reedInst);
  }

  // 10. Collectible Sun Shards across World Landmarks
  const shardPositions: Array<[number, number, number]> = [
    [0, 1.4, -16.0], // North Courtyard dais
    [-23.2, 4.4, -4.8], // West parkour summit
    [0.0, 6.2, -22.0], // Grand Archway crown
    [-64, 0.2, 86], // Emerald Lake middle
    [-105, 8.2, 115], // Grassland overlook
    [-82, 2.7, -132], // Deep Forest waterfall pool
    [-145, groundHeightAt(-145, -170) + 1.25, -170], // Deep Forest mountain crest overlooking tower
    [162, 3.4, -2.0], // Desert River Checkpoint 4 crown!
    [198, 2.0, 2.0], // Desert Gate Checkpoint 7!
    [258, 0.3, 88], // Desert Sunken Oasis
  ];

  const shardCoreGeo = track(new THREE.OctahedronGeometry(0.3, 0));
  const shardRingGeo = track(new THREE.TorusGeometry(0.45, 0.034, 8, 24));
  const shardPipGeo = track(new THREE.OctahedronGeometry(0.085, 0));

  shardPositions.forEach(([sx, sy, sz], id) => {
    const group = new THREE.Group();
    group.position.set(sx, sy, sz);

    const coreMesh = new THREE.Mesh(shardCoreGeo, materials.shardCore);
    coreMesh.scale.set(0.85, 1.35, 0.85);
    coreMesh.castShadow = true;
    group.add(coreMesh);

    const ringMesh = new THREE.Mesh(shardRingGeo, materials.brass);
    ringMesh.rotation.x = Math.PI * 0.35;
    group.add(ringMesh);

    const pipTop = new THREE.Mesh(shardPipGeo, materials.brass);
    pipTop.position.y = 0.54;
    group.add(pipTop);

    scene.add(group);
    shards.push({
      id,
      group,
      coreMesh,
      ringMesh,
      basePosition: new THREE.Vector3(sx, sy, sz),
      collected: false,
      phase: id * 0.75,
    });
  });

  // 11. 7-Floor Boss Towers (Circular & Square-like Keeps with Opening Gates, Doors, and Platformer Challenges)
  const towerBuild = buildBossTowers(
    scene,
    materials,
    colliders,
    track,
    trackMat,
    lightAnchors,
    isSoftwareGl,
  );
  altarSigils.push(...towerBuild.altarSigils);

  // 11b. Indestructible Houses (with Props, Fences, Gardens & Interiors), Rotating Windmills, & Electric-Grid Lamp Posts
  const settlementBuild = buildSettlementsAndGrid(
    scene,
    materials,
    colliders,
    noBuildZones,
    track,
    trackMat,
    lightAnchors,
    isSoftwareGl,
  );
  const allCameraBlockers = [
    ...towerBuild.cameraBlockers,
    ...settlementBuild.cameraBlockers,
    ...worldCameraBlockers,
  ];

  const updateTowers = (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isGrounded: boolean,
    isDead: boolean,
  ): TowerTrapTickResult => {
    for (const door of towerBuild.doors) {
      const distXZ = Math.hypot(playerPos.x - door.x, playerPos.z - door.z);
      const sameFloor = Math.abs(playerPos.y - door.floorY) <= 3.1;
      const targetOpen = distXZ < door.triggerRadius && sameFloor ? 1 : 0;
      door.openAmount = THREE.MathUtils.damp(door.openAmount, targetOpen, 14, dt);
      const swingAngle = door.openAmount * (Math.PI * 0.48);
      door.leftPivot.rotation.y = swingAngle;
      door.rightPivot.rotation.y = -swingAngle;
      if (door.openAmount > 0.35) {
        door.collider.minY = -9999;
        door.collider.maxY = -9999;
      } else {
        door.collider.minY = door.closedMinY;
        door.collider.maxY = door.closedMaxY;
      }
    }

    for (const plat of towerBuild.movingPlatforms) {
      plat.prevMinX = plat.collider.minX;
      plat.prevMaxX = plat.collider.maxX;
      plat.prevMinZ = plat.collider.minZ;
      plat.prevMaxZ = plat.collider.maxZ;

      const s = Math.sin(elapsed * plat.speed + plat.phase);
      const nx = plat.baseX + plat.ampX * s;
      const nz = plat.baseZ + plat.ampZ * s;

      plat.deltaX = nx - plat.mesh.position.x;
      plat.deltaZ = nz - plat.mesh.position.z;

      plat.mesh.position.x = nx;
      plat.mesh.position.z = nz;
      plat.collider.minX = nx - plat.halfW;
      plat.collider.maxX = nx + plat.halfW;
      plat.collider.minZ = nz - plat.halfD;
      plat.collider.maxZ = nz + plat.halfD;
    }

    return towerBuild.updateTowerTraps(dt, elapsed, playerPos, isGrounded, isDead);
  };

  const getMovingPlatformDeltaAt = (
    x: number,
    z: number,
    footY: number,
  ): { dx: number; dz: number } => {
    const r = 0.35;
    for (const plat of towerBuild.movingPlatforms) {
      if (
        x + r > plat.prevMinX &&
        x - r < plat.prevMaxX &&
        z + r > plat.prevMinZ &&
        z - r < plat.prevMaxZ &&
        Math.abs(footY - plat.collider.maxY) < 0.3
      ) {
        return { dx: plat.deltaX, dz: plat.deltaZ };
      }
    }
    return { dx: 0, dz: 0 };
  };

  // 12. Merchant Aldric Stall (East Courtyard)
  {
    const gy = groundHeightAt(MERCHANT_INFO.x, MERCHANT_INFO.z);
    const stallGroup = new THREE.Group();
    stallGroup.position.set(MERCHANT_INFO.x, gy, MERCHANT_INFO.z);
    stallGroup.rotation.y = -Math.PI * 0.25;
    scene.add(stallGroup);

    const awningMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb45309,
        map: materials.textures.fabric,
        bumpMap: materials.textures.fabricBump,
        bumpScale: 0.025,
        roughness: 0.8,
        metalness: 0.05,
      }),
    );
    const robeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b2f63,
        map: materials.textures.fabric,
        bumpMap: materials.textures.fabricBump,
        bumpScale: 0.025,
        roughness: 0.82,
        metalness: 0.04,
      }),
    );

    const counter = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 0.95, 0.85)), materials.timber);
    counter.position.set(0, 0.475, 0.55);
    counter.castShadow = true;
    counter.receiveShadow = true;
    stallGroup.add(counter);

    const crate = new THREE.Mesh(track(new THREE.BoxGeometry(0.6, 0.52, 0.6)), materials.bark);
    crate.position.set(-1.35, 0.26, 0.3);
    crate.castShadow = true;
    stallGroup.add(crate);

    for (const px of [-1.1, 1.1]) {
      for (const pz of [-0.65, 0.88]) {
        const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.08, 2.35, 7)), materials.bark);
        post.position.set(px, 1.175, pz);
        post.castShadow = true;
        stallGroup.add(post);
      }
    }

    const awning = new THREE.Mesh(track(new THREE.BoxGeometry(2.65, 0.12, 1.9)), awningMat);
    awning.position.set(0, 2.38, 0.12);
    awning.rotation.x = 0.18;
    awning.castShadow = true;
    stallGroup.add(awning);

    const displayTome = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.09, 0.42)), materials.shardCore);
    displayTome.position.set(-0.55, 1.0, 0.55);
    displayTome.rotation.y = 0.25;
    stallGroup.add(displayTome);

    const npcGroup = new THREE.Group();
    npcGroup.position.set(0, 0, -0.22);
    stallGroup.add(npcGroup);

    const robe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.34, 1.25, 10)), robeMat);
    robe.position.y = 0.625;
    robe.castShadow = true;
    npcGroup.add(robe);

    const sash = new THREE.Mesh(track(new THREE.TorusGeometry(0.24, 0.045, 6, 14)), materials.brass);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 0.85;
    npcGroup.add(sash);

    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 12, 10)), materials.charSkin);
    head.position.y = 1.42;
    head.castShadow = true;
    npcGroup.add(head);

    const hatBrim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 12)), awningMat);
    hatBrim.position.y = 1.56;
    npcGroup.add(hatBrim);

    const hatCrown = new THREE.Mesh(track(new THREE.ConeGeometry(0.2, 0.36, 10)), awningMat);
    hatCrown.position.y = 1.75;
    hatCrown.castShadow = true;
    npcGroup.add(hatCrown);

    if (!isSoftwareGl) {
      lightAnchors.push({
        x: MERCHANT_INFO.x,
        y: gy + 1.9,
        z: MERCHANT_INFO.z,
        colorHex: 0xffbe55,
        baseIntensity: 2.4,
        distance: 9.5,
        decay: 1.5,
      });
    }

    colliders.push({
      type: 'box',
      minX: MERCHANT_INFO.x - 1.25,
      maxX: MERCHANT_INFO.x + 1.25,
      minY: gy - 0.2,
      maxY: gy + 2.4,
      minZ: MERCHANT_INFO.z - 1.25,
      maxZ: MERCHANT_INFO.z + 1.25,
    });
    noBuildZones.push({
      label: MERCHANT_INFO.name,
      collider: {
        type: 'box',
        minX: MERCHANT_INFO.x - 1.7,
        maxX: MERCHANT_INFO.x + 1.7,
        minY: gy - 1,
        maxY: gy + 4,
        minZ: MERCHANT_INFO.z - 1.7,
        maxZ: MERCHANT_INFO.z + 1.7,
      },
    });
  }

  // 13. Tutorial Quest NPC: Guide Theron Camp (West Courtyard)
  {
    const gy = groundHeightAt(QUEST_NPC_INFO.x, QUEST_NPC_INFO.z);
    const campGroup = new THREE.Group();
    campGroup.position.set(QUEST_NPC_INFO.x, gy, QUEST_NPC_INFO.z);
    campGroup.rotation.y = Math.PI * 0.28;
    scene.add(campGroup);

    const cloakMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        map: materials.textures.fabric,
        bumpMap: materials.textures.fabricBump,
        bumpScale: 0.025,
        roughness: 0.78,
        metalness: 0.06,
      }),
    );
    const trimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8 }),
    );

    // Waypoint Lectern + glowing Quest Crystal
    const lectern = new THREE.Mesh(track(new THREE.BoxGeometry(0.75, 1.05, 0.55)), materials.timber);
    lectern.position.set(0.8, 0.525, 0.4);
    lectern.castShadow = true;
    campGroup.add(lectern);

    const questSign = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.18, 0)), trimMat);
    questSign.position.set(0, 2.18, 0);
    questSign.scale.set(0.8, 1.35, 0.8);
    campGroup.add(questSign);
    altarSigils.push(questSign);

    const robe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.34, 1.3, 10)), cloakMat);
    robe.position.y = 0.65;
    robe.castShadow = true;
    campGroup.add(robe);

    const shoulder = new THREE.Mesh(track(new THREE.TorusGeometry(0.25, 0.055, 6, 12)), materials.brass);
    shoulder.rotation.x = Math.PI / 2;
    shoulder.position.y = 1.15;
    campGroup.add(shoulder);

    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 12, 10)), materials.charSkin);
    head.position.y = 1.46;
    head.castShadow = true;
    campGroup.add(head);

    const hood = new THREE.Mesh(track(new THREE.ConeGeometry(0.24, 0.38, 10)), cloakMat);
    hood.position.set(0, 1.66, -0.02);
    campGroup.add(hood);

    const staff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.045, 1.85, 7)), materials.bark);
    staff.position.set(-0.42, 0.92, 0.25);
    campGroup.add(staff);

    if (!isSoftwareGl) {
      lightAnchors.push({
        x: QUEST_NPC_INFO.x,
        y: gy + 2.0,
        z: QUEST_NPC_INFO.z,
        colorHex: 0x38bdf8,
        baseIntensity: 2.0,
        distance: 9.0,
        decay: 1.5,
      });
    }

    colliders.push({
      type: 'cylinder',
      x: QUEST_NPC_INFO.x,
      z: QUEST_NPC_INFO.z,
      radius: 0.95,
      minY: gy - 0.2,
      maxY: gy + 2.2,
    });
    noBuildZones.push({
      label: QUEST_NPC_INFO.name,
      collider: {
        type: 'cylinder',
        x: QUEST_NPC_INFO.x,
        z: QUEST_NPC_INFO.z,
        radius: 1.6,
        minY: gy - 1,
        maxY: gy + 4,
      },
    });
  }

  const colliderHash = new ColliderSpatialHash(
    colliders,
    new Set(towerBuild.dynamicColliders),
    16,
  );
  const cameraBlockerHash = new CameraBlockerSpatialHash(allCameraBlockers, 16);

  return {
    colliders,
    colliderHash,
    noBuildZones,
    towerCameraBlockers: allCameraBlockers,
    cameraBlockerHash,
    windRotors: settlementBuild.windRotors,
    gridLampMats: settlementBuild.gridLampMats,
    shards,
    harvestNodes,
    damageHarvestNode,
    removeHarvestNode,
    restoreHarvestNodeById,
    restoreAllHarvestNodes,
    setActiveDesertCheckpoint,
    randomizeTowerFloorTraps: towerBuild.randomizeFloorTraps,
    syncTowerShortcuts: towerBuild.syncTowerShortcuts,
    updateTowers,
    getMovingPlatformDeltaAt,
    altarSigils,
    waterfallMeshes,
    skyMaterial,
    lightAnchors,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      customMaterials.forEach((m) => m.dispose());
      skyMaterial.dispose();
    },
  };
}
