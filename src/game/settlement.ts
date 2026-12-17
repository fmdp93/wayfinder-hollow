import * as THREE from 'three';
import { MaterialPalette } from './materials';
import {
  BOSS_ALTARS,
  DESERT_CHECKPOINTS,
  DESERT_STEPPING_STONES,
  SETTLEMENT_HOMES,
  SETTLEMENT_WINDMILLS,
  SettlementHomeDef,
  SettlementWindmillDef,
  groundHeightAt,
} from './terrain';
import { NoBuildZone, WorldCollider } from './types';
import { PointLightAnchor } from './spatial';

export interface GridPoleCoord {
  id: number;
  x: number;
  z: number;
  rotY: number;
  hasPointLight?: boolean;
}

/**
 * Connected electric utility grid of lamp posts spanning the Courtyard loop,
 * West Hamlet, Deep Forest cabins, Desert River high-span crossing, and Desert outpost.
 */
export const GRID_POLES: GridPoleCoord[] = [
  // Courtyard Power Ring (0..3) — already lit by Courtyard Braziers & NPC lights
  { id: 0, x: -22, z: 18, rotY: 0.4 },
  { id: 1, x: 22, z: 18, rotY: -0.4 },
  { id: 2, x: 22, z: -18, rotY: -2.6 },
  { id: 3, x: -22, z: -18, rotY: 2.6 },

  // West & South Hamlet Branch (4..9)
  { id: 4, x: -34, z: 22, rotY: 0.2 },
  { id: 5, x: -57, z: 32, rotY: 0.5, hasPointLight: true },
  { id: 6, x: -84, z: 34, rotY: 0.0 },
  { id: 7, x: -102, z: 36, rotY: -0.2 },
  { id: 8, x: -16, z: 46, rotY: 0.1 },
  { id: 9, x: -4, z: 74, rotY: -0.2 },

  // South-West Deer Tower Feeder (10..11)
  { id: 10, x: -64, z: 54, rotY: 0.4 },
  { id: 11, x: -108, z: 132, rotY: 0.3 },

  // North Deep Forest Branch (12..16)
  { id: 12, x: -24, z: -48, rotY: 0.1 },
  { id: 13, x: -36, z: -82, rotY: 0.3, hasPointLight: true },
  { id: 14, x: -72, z: -104, rotY: -0.2 },
  { id: 15, x: -112, z: -120, rotY: 0.1 },
  { id: 16, x: -146, z: -156, rotY: 0.4 },

  // East Meadow & Windmill Branch (17..20)
  { id: 17, x: 46, z: -22, rotY: -0.3 },
  { id: 18, x: 58, z: -20, rotY: -0.5 },
  { id: 19, x: 40, z: 24, rotY: 0.2, hasPointLight: true },
  { id: 20, x: 88, z: 10, rotY: 0.1 },

  // Desert River Canyon High-Span Grid Crossing & Desert Outpost (21..26)
  { id: 21, x: 118, z: 10, rotY: 0.0, hasPointLight: true },
  { id: 22, x: 162, z: 12, rotY: 0.0 },
  { id: 23, x: 206, z: 14, rotY: 0.0 },
  { id: 24, x: 216, z: 26, rotY: 0.4, hasPointLight: true },
  { id: 25, x: 232, z: -22, rotY: -0.2 },
  { id: 26, x: 244, z: -50, rotY: -0.3 },
];

// Edges forming a continuous interconnected electric grid
const GRID_EDGES: Array<[number, number]> = [
  // Courtyard ring
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  // West hamlet + windmill 2 + south lodge
  [0, 4],
  [4, 5],
  [5, 6],
  [6, 7],
  [0, 8],
  [8, 9],
  [5, 10],
  [10, 11],
  [8, 19], // Tie south road to east meadow
  // Deep forest line
  [3, 12],
  [12, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  // East meadow + windmill 1 + house 2
  [2, 17],
  [17, 18],
  [1, 19],
  [19, 20],
  [18, 20],
  // River span -> Desert house & windmill 3
  [20, 21],
  [21, 22],
  [22, 23],
  [23, 24],
  [23, 25],
  [25, 26],
];

export interface SettlementBuildResult {
  windRotors: THREE.Group[];
  gridLampMats: THREE.MeshStandardMaterial[];
  cameraBlockers: THREE.Object3D[];
}

export function buildSettlementsAndGrid(
  scene: THREE.Scene,
  materials: MaterialPalette,
  colliders: WorldCollider[],
  noBuildZones: NoBuildZone[],
  track: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  lightAnchors: PointLightAnchor[],
  isSoftwareGl: boolean,
): SettlementBuildResult {
  const windRotors: THREE.Group[] = [];
  const gridLampMats: THREE.MeshStandardMaterial[] = [];
  const cameraBlockers: THREE.Object3D[] = [];

  // Shared procedural materials with distinct roughness / metalness contrast
  const creamWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xefe3cb,
      map: materials.textures.plaster,
      bumpMap: materials.textures.plasterBump,
      bumpScale: 0.022,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const cabinWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b6d49,
      map: materials.textures.wood,
      bumpMap: materials.textures.woodBump,
      bumpScale: 0.032,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );
  const adobeWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdfb882,
      map: materials.textures.plaster,
      bumpMap: materials.textures.plasterBump,
      bumpScale: 0.028,
      roughness: 0.91,
      metalness: 0.02,
    }),
  );
  const roofTileMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b3a29,
      map: materials.textures.shingle,
      bumpMap: materials.textures.shingleBump,
      bumpScale: 0.042,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const roofSlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      map: materials.textures.shingle,
      bumpMap: materials.textures.shingleBump,
      bumpScale: 0.04,
      roughness: 0.66,
      metalness: 0.14,
    }),
  );
  const roofAdobeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc57b4a,
      map: materials.textures.shingle,
      bumpMap: materials.textures.shingleBump,
      bumpScale: 0.036,
      roughness: 0.82,
      metalness: 0.04,
    }),
  );
  const fenceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc99f72,
      map: materials.textures.wood,
      bumpMap: materials.textures.woodBump,
      bumpScale: 0.028,
      roughness: 0.84,
      metalness: 0.03,
    }),
  );
  const crateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbd8a56,
      map: materials.textures.wood,
      bumpMap: materials.textures.woodBump,
      bumpScale: 0.03,
      roughness: 0.8,
      metalness: 0.05,
    }),
  );
  const barrelWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8d5b37,
      map: materials.textures.wood,
      bumpMap: materials.textures.woodBump,
      bumpScale: 0.03,
      roughness: 0.78,
      metalness: 0.05,
    }),
  );
  const ironBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x272d38,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.02,
      roughness: 0.38,
      metalness: 0.84,
    }),
  );
  const windowGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.42,
      roughness: 0.14,
      metalness: 0.22,
    }),
  );
  const fridgeBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.01,
      roughness: 0.24,
      metalness: 0.14,
    }),
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.01,
      roughness: 0.16,
      metalness: 0.92,
    }),
  );
  const rugMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      map: materials.textures.fabric,
      bumpMap: materials.textures.fabricBump,
      bumpScale: 0.03,
      roughness: 0.94,
      metalness: 0.01,
    }),
  );
  const fabricBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      map: materials.textures.fabric,
      bumpMap: materials.textures.fabricBump,
      bumpScale: 0.025,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  const fabricGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      map: materials.textures.fabric,
      bumpMap: materials.textures.fabricBump,
      bumpScale: 0.025,
      roughness: 0.84,
      metalness: 0.05,
    }),
  );
  const toyRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      bumpMap: materials.textures.plasterBump,
      bumpScale: 0.01,
      roughness: 0.44,
      metalness: 0.08,
    }),
  );
  const toyBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      bumpMap: materials.textures.plasterBump,
      bumpScale: 0.01,
      roughness: 0.44,
      metalness: 0.08,
    }),
  );
  const toyYellowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      bumpMap: materials.textures.plasterBump,
      bumpScale: 0.01,
      roughness: 0.42,
      metalness: 0.08,
    }),
  );
  const toyGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      bumpMap: materials.textures.plasterBump,
      bumpScale: 0.01,
      roughness: 0.44,
      metalness: 0.08,
    }),
  );
  const soilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4d3322,
      map: materials.textures.rock,
      bumpMap: materials.textures.rockBump,
      bumpScale: 0.045,
      roughness: 0.97,
      metalness: 0.01,
    }),
  );
  const cropLeafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4ca63c,
      map: materials.textures.foliage,
      bumpMap: materials.textures.foliageBump,
      bumpScale: 0.022,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );
  const carrotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      map: materials.textures.bark,
      bumpMap: materials.textures.barkBump,
      bumpScale: 0.018,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );
  const sailCanvasMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf5ecd8,
      map: materials.textures.fabric,
      bumpMap: materials.textures.fabricBump,
      bumpScale: 0.025,
      roughness: 0.85,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const porcelainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      bumpMap: materials.textures.plasterBump,
      bumpScale: 0.008,
      roughness: 0.18,
      metalness: 0.08,
    }),
  );
  const wireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.015,
      roughness: 0.62,
      metalness: 0.28,
    }),
  );
  const gridLampGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.55,
      roughness: 0.18,
    }),
  );
  gridLampMats.push(gridLampGlowMat);

  // Shared unit/prop geometries
  const unitBoxGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const barrelBodyGeo = track(new THREE.CylinderGeometry(0.42, 0.44, 0.96, 12));
  const barrelRimGeo = track(new THREE.CylinderGeometry(0.455, 0.455, 0.08, 12));
  const poleShaftGeo = track(new THREE.CylinderGeometry(0.11, 0.17, 6.2, 8));
  const poleBaseGeo = track(new THREE.CylinderGeometry(0.32, 0.42, 0.6, 8));
  const insulatorGeo = track(new THREE.CylinderGeometry(0.055, 0.075, 0.22, 8));
  const lanternBulbGeo = track(new THREE.OctahedronGeometry(0.19, 1));

  // Helper: convert local offset inside a rotated parent (pos + rotY) to world coordinates
  const toWorld = (
    cx: number,
    cy: number,
    cz: number,
    rotY: number,
    lx: number,
    ly: number,
    lz: number,
  ): THREE.Vector3 => {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    return new THREE.Vector3(cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c);
  };

  // Add an oriented box mesh + optional RotatedBoxCollider
  const addLocalBox = (
    parent: THREE.Object3D,
    originX: number,
    originY: number,
    originZ: number,
    rotY: number,
    w: number,
    h: number,
    d: number,
    lx: number,
    bottomLocalY: number,
    lz: number,
    mat: THREE.Material,
    registerCollider = true,
    blocksCamera = false,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(unitBoxGeo, mat);
    mesh.scale.set(w, h, d);
    mesh.position.set(lx, bottomLocalY + h * 0.5, lz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);

    if (blocksCamera) {
      cameraBlockers.push(mesh);
    }

    if (registerCollider) {
      const wp = toWorld(originX, originY, originZ, rotY, lx, bottomLocalY, lz);
      colliders.push({
        type: 'rotated_box',
        cx: wp.x,
        cz: wp.z,
        halfW: w * 0.5,
        halfD: d * 0.5,
        rotY,
        minY: wp.y,
        maxY: wp.y + h,
      });
    }
    return mesh;
  };

  // Add a banded oak barrel (jumpable cylinder collider!)
  const addBarrel = (
    parent: THREE.Object3D,
    originX: number,
    originY: number,
    originZ: number,
    rotY: number,
    lx: number,
    bottomLocalY: number,
    lz: number,
    scale = 1,
  ) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(lx, bottomLocalY, lz);
    bGroup.scale.setScalar(scale);
    parent.add(bGroup);

    const body = new THREE.Mesh(barrelBodyGeo, barrelWoodMat);
    body.position.y = 0.48;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);

    for (const ry of [0.22, 0.74]) {
      const band = new THREE.Mesh(barrelRimGeo, ironBandMat);
      band.position.y = ry;
      bGroup.add(band);
    }

    const lid = new THREE.Mesh(track(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 12)), materials.timber);
    lid.position.y = 0.96;
    bGroup.add(lid);

    const wp = toWorld(originX, originY, originZ, rotY, lx, bottomLocalY, lz);
    colliders.push({
      type: 'cylinder',
      x: wp.x,
      z: wp.z,
      radius: 0.46 * scale,
      minY: wp.y,
      maxY: wp.y + 0.98 * scale,
    });
  };

  // Add a reinforced wooden shipping crate (jumpable box collider!)
  const addCrate = (
    parent: THREE.Object3D,
    originX: number,
    originY: number,
    originZ: number,
    rotY: number,
    sizeX: number,
    sizeY: number,
    sizeZ: number,
    lx: number,
    bottomLocalY: number,
    lz: number,
  ) => {
    addLocalBox(
      parent,
      originX,
      originY,
      originZ,
      rotY,
      sizeX,
      sizeY,
      sizeZ,
      lx,
      bottomLocalY,
      lz,
      crateMat,
      true,
      false,
    );
    // Corner trim frame strips (visual silhouette depth)
    addLocalBox(
      parent,
      originX,
      originY,
      originZ,
      rotY,
      sizeX + 0.05,
      0.1,
      sizeZ + 0.05,
      lx,
      bottomLocalY + sizeY - 0.1,
      lz,
      materials.bark,
      false,
      false,
    );
    addLocalBox(
      parent,
      originX,
      originY,
      originZ,
      rotY,
      sizeX + 0.05,
      0.1,
      sizeZ + 0.05,
      lx,
      bottomLocalY,
      lz,
      materials.bark,
      false,
      false,
    );
  };

  // Roof weatherhead attachment points for electric grid drop wires
  const serviceDropTargets: Array<{ x: number; y: number; z: number }> = [];

  // =========================================================================
  // 1. INDESTRUCTIBLE FURNISHED HOUSES (6 Houses across Grassland, Forest, Desert)
  // =========================================================================
  const buildHouse = (home: SettlementHomeDef, houseIndex: number) => {
    const gy = home.baseY;
    const hGroup = new THREE.Group();
    hGroup.position.set(home.x, gy, home.z);
    hGroup.rotation.y = home.rotY;
    scene.add(hGroup);

    const wallMat =
      home.style === 'cabin'
        ? cabinWallMat
        : home.style === 'adobe'
          ? adobeWallMat
          : creamWallMat;
    const roofMat =
      home.style === 'cabin'
        ? roofSlateMat
        : home.style === 'adobe'
          ? roofAdobeMat
          : roofTileMat;

    // Register full-yard indestructible no-build zone so players can only build OUTSIDE
    noBuildZones.push({
      label: home.name,
      collider: {
        type: 'rotated_box',
        cx: home.x,
        cz: home.z,
        halfW: 9.2,
        halfD: 8.6,
        rotY: home.rotY,
        minY: gy - 3,
        maxY: gy + 14,
      },
    });

    const addBox = (
      w: number,
      h: number,
      d: number,
      lx: number,
      ly: number,
      lz: number,
      mat: THREE.Material,
      col = true,
      cam = false,
    ) => addLocalBox(hGroup, home.x, gy, home.z, home.rotY, w, h, d, lx, ly, lz, mat, col, cam);

    // 1a. Stone foundation plinth + plank interior floor (top = 0.44m)
    addBox(10.8, 0.85, 9.0, 0, -0.45, 0, materials.stonePrimary, true, false);
    addBox(10.0, 0.04, 8.2, 0, 0.4, 0, materials.timber, true, false);

    // Front Porch & Steps (z = +4.45 .. +5.45)
    addBox(3.4, 0.44, 1.3, 0, 0.0, 4.75, materials.stoneTrim, true, false);
    addBox(3.0, 0.22, 0.75, 0, 0.0, 5.55, materials.stonePrimary, true, false);

    // Porch Roof Canopy & Timber Posts (step onto roof / shade doorway)
    addBox(3.8, 0.2, 1.85, 0, 3.05, 4.95, roofMat, true, true);
    for (const px of [-1.55, 1.55]) {
      addBox(0.24, 2.65, 0.24, px, 0.44, 5.25, materials.bark, true, false);
    }

    // 1b. Exterior House Walls (y = 0.44 .. 4.04, walkable interior doorway x in [-1.15, +1.15])
    const wallH = 3.6;
    const wallY = 0.44;
    // Front Left & Right wall segments + Lintel over doorway
    addBox(3.95, wallH, 0.34, -3.12, wallY, 4.05, wallMat, true, true);
    addBox(3.95, wallH, 0.34, 3.12, wallY, 4.05, wallMat, true, true);
    addBox(2.3, 0.9, 0.34, 0, 3.14, 4.05, wallMat, true, true);
    // Swung-open wooden front door (visual only, collider off so doorway is open!)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-1.12, wallY, 3.98);
    doorPivot.rotation.y = 1.25;
    hGroup.add(doorPivot);
    const doorMesh = new THREE.Mesh(unitBoxGeo, materials.bark);
    doorMesh.scale.set(1.12, 2.62, 0.1);
    doorMesh.position.set(0.56, 1.31, 0);
    doorMesh.castShadow = true;
    doorPivot.add(doorMesh);

    // Back wall + Left/Right walls
    addBox(10.2, wallH, 0.34, 0, wallY, -4.05, wallMat, true, true);
    addBox(0.34, wallH, 8.1, -4.95, wallY, 0, wallMat, true, true);
    addBox(0.34, wallH, 8.1, 4.95, wallY, 0, wallMat, true, true);

    // Corner timber structural beams
    for (const cx of [-5.0, 5.0]) {
      for (const cz of [-4.05, 4.05]) {
        addBox(0.38, wallH + 0.1, 0.38, cx, wallY, cz, materials.bark, false, false);
      }
    }

    // Exterior Framed Glowing Windows + Planter Boxes
    const addWindow = (lx: number, ly: number, lz: number, sideRot = false) => {
      const wG = new THREE.Group();
      wG.position.set(lx, ly, lz);
      if (sideRot) wG.rotation.y = Math.PI / 2;
      hGroup.add(wG);

      const frame = new THREE.Mesh(unitBoxGeo, materials.bark);
      frame.scale.set(1.48, 1.24, 0.12);
      wG.add(frame);

      const glass = new THREE.Mesh(unitBoxGeo, windowGlassMat);
      glass.scale.set(1.22, 0.98, 0.16);
      wG.add(glass);

      const sill = new THREE.Mesh(unitBoxGeo, materials.timber);
      sill.scale.set(1.65, 0.14, 0.32);
      sill.position.set(0, -0.66, 0.08);
      wG.add(sill);
    };
    addWindow(-3.15, 2.25, 4.24, false);
    addWindow(3.15, 2.25, 4.24, false);
    addWindow(-5.14, 2.25, -0.4, true);
    addWindow(5.14, 2.25, -0.4, true);
    addWindow(-2.2, 2.25, -4.24, false);

    // 1c. Pitched Gabled Roof + Chimney + Walkable Stepped Roof Colliders
    const roofBaseY = 4.04;
    // Two sloped roof eaves (visual)
    const leftSlope = new THREE.Mesh(unitBoxGeo, roofMat);
    leftSlope.scale.set(6.2, 0.24, 9.6);
    leftSlope.position.set(-2.75, roofBaseY + 0.92, 0);
    leftSlope.rotation.z = 0.36;
    leftSlope.castShadow = true;
    leftSlope.receiveShadow = true;
    hGroup.add(leftSlope);
    cameraBlockers.push(leftSlope);

    const rightSlope = new THREE.Mesh(unitBoxGeo, roofMat);
    rightSlope.scale.set(6.2, 0.24, 9.6);
    rightSlope.position.set(2.75, roofBaseY + 0.92, 0);
    rightSlope.rotation.z = -0.36;
    rightSlope.castShadow = true;
    rightSlope.receiveShadow = true;
    hGroup.add(rightSlope);
    cameraBlockers.push(rightSlope);

    // Gable end fill blocks & ridge beam
    addBox(7.2, 0.95, 0.3, 0, roofBaseY, 4.05, wallMat, false, true);
    addBox(3.4, 0.85, 0.3, 0, roofBaseY + 0.92, 4.05, wallMat, false, true);
    addBox(7.2, 0.95, 0.3, 0, roofBaseY, -4.05, wallMat, false, true);
    addBox(3.4, 0.85, 0.3, 0, roofBaseY + 0.92, -4.05, wallMat, false, true);
    addBox(0.32, 0.32, 9.8, 0, roofBaseY + 1.85, 0, materials.bark, false, false);

    // Walkable stepped invisible AABB colliders on the roof so players can stand & kite on the rooftop!
    const roofSteps: Array<{ w: number; lx: number; topY: number }> = [
      { w: 2.4, lx: -4.2, topY: roofBaseY + 0.35 },
      { w: 2.6, lx: -2.0, topY: roofBaseY + 1.05 },
      { w: 2.8, lx: 0.0, topY: roofBaseY + 1.75 },
      { w: 2.6, lx: 2.0, topY: roofBaseY + 1.05 },
      { w: 2.4, lx: 4.2, topY: roofBaseY + 0.35 },
    ];
    for (const rs of roofSteps) {
      const wp = toWorld(home.x, gy, home.z, home.rotY, rs.lx, rs.topY - 0.3, 0);
      colliders.push({
        type: 'rotated_box',
        cx: wp.x,
        cz: wp.z,
        halfW: rs.w * 0.5,
        halfD: 4.7,
        rotY: home.rotY,
        minY: wp.y,
        maxY: wp.y + 0.3,
      });
    }

    // Stone Chimney + Roof Electric Weatherhead Mast
    addBox(1.25, 6.5, 0.95, 2.35, 0.44, -4.35, materials.stoneTrim, true, false);
    addBox(1.48, 0.24, 1.18, 2.35, 6.94, -4.35, materials.stonePrimary, false, false);

    // Small roof power mast so grid wires plug cleanly into the house
    addBox(0.14, 1.1, 0.14, -3.8, roofBaseY + 0.4, 2.2, ironBandMat, false, false);
    const mastWorld = toWorld(home.x, gy, home.z, home.rotY, -3.8, roofBaseY + 1.4, 2.2);
    serviceDropTargets.push({ x: mastWorld.x, y: mastWorld.y, z: mastWorld.z });

    // 1d. RICH INTERIOR FURNITURE & PROPS (floor top = 0.44m)
    const fy = 0.44;
    // Woven Living Room Rug
    addBox(3.4, 0.025, 2.4, -1.6, fy, 0.45, rugMat, false, false);

    // Dining Table (with collider so player can hop onto table) + 2 Chairs + Candle/Bowls
    addBox(1.9, 0.1, 1.15, -1.7, fy + 0.75, 0.45, materials.timber, true, false);
    for (const lx of [-2.45, -0.95]) {
      for (const lz of [-0.02, 0.92]) {
        addBox(0.12, 0.75, 0.12, lx, fy, lz, materials.bark, false, false);
      }
    }
    // Tableware (bowl + brass goblet)
    addBox(0.36, 0.1, 0.36, -1.9, fy + 0.85, 0.45, porcelainMat, false, false);
    addBox(0.14, 0.24, 0.14, -1.3, fy + 0.85, 0.35, materials.brass, false, false);
    // 2 Chairs
    for (const [cx, cz, backOffset] of [
      [-1.7, -0.55, -0.22],
      [-1.7, 1.45, 0.22],
    ] as Array<[number, number, number]>) {
      addBox(0.56, 0.08, 0.52, cx, fy + 0.44, cz, materials.timber, false, false);
      addBox(0.56, 0.56, 0.08, cx, fy + 0.52, cz + backOffset, materials.bark, false, false);
      addBox(0.08, 0.44, 0.08, cx - 0.22, fy, cz - 0.2, materials.bark, false, false);
      addBox(0.08, 0.44, 0.08, cx + 0.22, fy, cz + 0.2, materials.bark, false, false);
    }

    // Two-Door Enamel Refrigerator with Chrome Handles (in kitchen corner!)
    addBox(1.05, 2.08, 0.92, 3.9, fy, -3.15, fridgeBodyMat, true, false);
    addBox(1.07, 0.04, 0.06, 3.9, fy + 1.38, -2.67, ironBandMat, false, false); // freezer seam
    addBox(0.06, 0.42, 0.07, 3.55, fy + 1.54, -2.64, chromeMat, false, false); // top handle
    addBox(0.06, 0.62, 0.07, 3.55, fy + 0.68, -2.64, chromeMat, false, false); // lower handle

    // Kitchen Counter + Stove Pot + Hearth Fireplace
    addBox(1.85, 0.94, 0.84, 0.45, fy, -3.35, materials.timber, true, false);
    addBox(1.92, 0.08, 0.9, 0.45, fy + 0.94, -3.35, materials.stoneTrim, false, false);
    addBox(0.42, 0.24, 0.42, 0.65, fy + 1.02, -3.35, ironBandMat, false, false); // cooking pot
    // Hearth fireplace apron & glowing embers on interior back wall
    addBox(1.3, 0.16, 0.65, 2.35, fy, -3.55, materials.stonePrimary, false, false);
    addBox(0.75, 0.34, 0.42, 2.35, fy + 0.16, -3.62, materials.shardCore, false, false);

    // Cozy Bed against Back-Left Wall
    addBox(1.48, 0.42, 2.25, -3.65, fy, -2.45, materials.bark, true, false);
    addBox(1.36, 0.2, 2.05, -3.65, fy + 0.42, -2.45, rugMat, false, false);
    addBox(1.18, 0.14, 0.46, -3.65, fy + 0.62, -3.22, porcelainMat, false, false); // pillow
    addBox(1.52, 0.65, 0.14, -3.65, fy + 0.42, -3.55, materials.timber, false, false); // headboard

    // Bookshelf against Left Wall
    addBox(0.52, 1.9, 1.45, -4.38, fy, 1.35, materials.bark, true, false);
    addBox(0.42, 0.24, 0.32, -4.35, fy + 0.65, 1.0, toyRedMat, false, false);
    addBox(0.42, 0.28, 0.28, -4.35, fy + 0.65, 1.38, toyBlueMat, false, false);
    addBox(0.42, 0.26, 0.3, -4.35, fy + 1.25, 1.15, toyGreenMat, false, false);
    addBox(0.42, 0.25, 0.34, -4.35, fy + 1.25, 1.55, toyYellowMat, false, false);

    // Interior Toys Corner (Toy Chest + Colorful Toy Blocks + Wooden Toy Train!)
    addBox(0.95, 0.54, 0.6, 3.65, fy, 2.15, materials.timber, true, false);
    addBox(0.99, 0.1, 0.64, 3.65, fy + 0.54, 2.15, fabricGoldMat, false, false);
    // Stacked toy blocks
    addBox(0.28, 0.28, 0.28, 2.55, fy, 2.45, toyRedMat, false, false);
    addBox(0.28, 0.28, 0.28, 2.86, fy, 2.45, toyBlueMat, false, false);
    addBox(0.26, 0.26, 0.26, 2.71, fy + 0.28, 2.45, toyYellowMat, false, false);
    // Wooden toy train + ball on floor
    addBox(0.56, 0.22, 0.28, 2.15, fy + 0.08, 1.75, toyGreenMat, false, false);
    addBox(0.22, 0.24, 0.24, 2.28, fy + 0.3, 1.75, toyRedMat, false, false);
    const toyBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 10, 8)), toyYellowMat);
    toyBall.position.set(1.75, fy + 0.2, 2.35);
    hGroup.add(toyBall);

    // Interior Warm Lantern Ceiling Fixture
    addBox(0.08, 0.5, 0.08, 0, 3.55, 0, ironBandMat, false, false);
    const houseLamp = new THREE.Mesh(lanternBulbGeo, gridLampGlowMat);
    houseLamp.position.set(0, 3.45, 0);
    hGroup.add(houseLamp);

    if (!isSoftwareGl && houseIndex < 2) {
      const lw = toWorld(home.x, gy, home.z, home.rotY, 0, 3.15, 0.4);
      lightAnchors.push({
        x: lw.x,
        y: lw.y,
        z: lw.z,
        colorHex: 0xffb85c,
        baseIntensity: 3.6,
        distance: 13,
        decay: 1.45,
      });
    }

    // 1e. JUMPABLE EXTERIOR ESCAPE PROPS (Boxes, Stacked Crates, Oak Barrels!)
    // Right-Side Parkour Staircase leading right onto the House Roof!
    addBarrel(hGroup, home.x, gy, home.z, home.rotY, 5.85, 0.0, 2.95, 1.0); // step 1: 0.98m
    addCrate(hGroup, home.x, gy, home.z, home.rotY, 1.25, 1.65, 1.25, 5.85, 0.0, 1.45); // step 2: 1.65m
    addCrate(hGroup, home.x, gy, home.z, home.rotY, 1.3, 2.55, 1.3, 5.85, 0.0, -0.15); // step 3: 2.55m
    addCrate(hGroup, home.x, gy, home.z, home.rotY, 1.35, 3.45, 1.35, 5.8, 0.0, -1.75); // step 4: 3.45m -> roof!

    // Left-Side Escape Cluster (Barrels + Stacked Crates + Firewood Pile)
    addBarrel(hGroup, home.x, gy, home.z, home.rotY, -5.85, 0.0, 2.4, 1.0);
    addBarrel(hGroup, home.x, gy, home.z, home.rotY, -6.75, 0.0, 1.65, 0.92);
    addCrate(hGroup, home.x, gy, home.z, home.rotY, 1.15, 1.05, 1.15, -5.9, 0.0, 0.75);
    addCrate(hGroup, home.x, gy, home.z, home.rotY, 1.1, 1.85, 1.1, -5.9, 0.0, -0.65);
    addCrate(hGroup, home.x, gy, home.z, home.rotY, 0.85, 0.75, 0.85, -5.9, 1.85, -0.65); // 2.6m perch!

    // Front Porch & Yard Corner Escape Crates/Barrels
    addCrate(hGroup, home.x, gy, home.z, home.rotY, 1.0, 0.95, 1.0, 2.65, 0.0, 4.9);
    addBarrel(hGroup, home.x, gy, home.z, home.rotY, -2.55, 0.0, 4.95, 1.0);

    // 1f. EXTERIOR FENCE PERIMETER (vaultable height 1.02m, open front gate!)
    const buildFenceSegment = (x1: number, z1: number, x2: number, z2: number) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const cx = (x1 + x2) * 0.5;
      const cz = (z1 + z2) * 0.5;
      const isX = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
      const w = isX ? len : 0.16;
      const d = isX ? 0.16 : len;

      // Posts
      const count = Math.max(2, Math.round(len / 2.2) + 1);
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const px = THREE.MathUtils.lerp(x1, x2, t);
        const pz = THREE.MathUtils.lerp(z1, z2, t);
        addBox(0.18, 1.06, 0.18, px, 0, pz, materials.bark, false, false);
      }
      // Rails
      addBox(w, 0.12, d, cx, 0.36, cz, fenceMat, false, false);
      addBox(w, 0.12, d, cx, 0.82, cz, fenceMat, false, false);
      // Fence collider (top = 1.02m -> easily jumpable!)
      const wp = toWorld(home.x, gy, home.z, home.rotY, cx, 0, cz);
      colliders.push({
        type: 'rotated_box',
        cx: wp.x,
        cz: wp.z,
        halfW: Math.max(0.14, w * 0.5),
        halfD: Math.max(0.14, d * 0.5),
        rotY: home.rotY,
        minY: wp.y,
        maxY: wp.y + 1.02,
      });
    };

    buildFenceSegment(-8.2, -6.5, 8.2, -6.5); // Back fence
    buildFenceSegment(-8.2, -6.5, -8.2, 7.6); // Left fence
    buildFenceSegment(8.2, -6.5, 8.2, 7.6); // Right fence
    buildFenceSegment(-8.2, 7.6, -1.9, 7.6); // Front-left fence up to gate
    buildFenceSegment(1.9, 7.6, 8.2, 7.6); // Front-right fence up to gate

    // 1g. EXTERIOR GARDEN PATCH (Front-Left Yard: Raised Bed + Cabbages + Carrots + Sunflowers)
    addBox(3.1, 0.34, 1.9, -4.6, 0.0, 5.85, materials.bark, true, false);
    addBox(2.85, 0.36, 1.65, -4.6, 0.02, 5.85, soilMat, false, false);
    for (let gx = -5.6; gx <= -3.6; gx += 0.65) {
      const cabbage = new THREE.Mesh(track(new THREE.IcosahedronGeometry(0.24, 1)), cropLeafMat);
      cabbage.position.set(gx, 0.46, 5.45);
      cabbage.castShadow = true;
      hGroup.add(cabbage);

      const carrotTop = new THREE.Mesh(track(new THREE.ConeGeometry(0.14, 0.34, 6)), cropLeafMat);
      carrotTop.position.set(gx, 0.5, 6.25);
      hGroup.add(carrotTop);
      const carrot = new THREE.Mesh(track(new THREE.ConeGeometry(0.09, 0.22, 6)), carrotMat);
      carrot.rotation.x = Math.PI;
      carrot.position.set(gx, 0.38, 6.25);
      hGroup.add(carrot);
    }
    // Garden Sunflowers along left fence
    for (const sz of [4.8, 5.6, 6.4]) {
      addBox(0.08, 1.35, 0.08, -7.2, 0, sz, cropLeafMat, false, false);
      const bloom = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10)), toyYellowMat);
      bloom.rotation.z = Math.PI * 0.4;
      bloom.position.set(-7.15, 1.4, sz);
      hGroup.add(bloom);
    }

    // 1h. EXTERIOR PICNIC TABLE & YARD TOY WAGON (Front-Right Yard)
    addBox(1.95, 0.1, 0.95, 4.65, 0.72, 5.7, materials.timber, true, false);
    addBox(1.85, 0.09, 0.36, 4.65, 0.42, 4.95, materials.timber, false, false);
    addBox(1.85, 0.09, 0.36, 4.65, 0.42, 6.45, materials.timber, false, false);
    addBox(0.14, 0.72, 1.75, 3.95, 0.0, 5.7, materials.bark, false, false);
    addBox(0.14, 0.72, 1.75, 5.35, 0.0, 5.7, materials.bark, false, false);

    // Outdoor Toy Pull-Wagon
    addBox(0.85, 0.24, 0.55, 2.55, 0.16, 6.3, toyRedMat, false, false);
    for (const wx of [2.25, 2.85]) {
      for (const wz of [6.0, 6.6]) {
        const wheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10)), toyYellowMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.14, wz);
        hGroup.add(wheel);
      }
    }
    // Blue garden toy ball
    const yardBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 10, 8)), fabricBlueMat);
    yardBall.position.set(6.7, 0.24, 5.4);
    yardBall.castShadow = true;
    hGroup.add(yardBall);
  };

  SETTLEMENT_HOMES.forEach((home, idx) => buildHouse(home, idx));

  // =========================================================================
  // 2. INDESTRUCTIBLE WINDMILLS WITH ROTATING CANVAS SAILS (3 Landmarks)
  // =========================================================================
  const buildWindmill = (mill: SettlementWindmillDef) => {
    const gy = mill.baseY;
    const mGroup = new THREE.Group();
    mGroup.position.set(mill.x, gy, mill.z);
    mGroup.rotation.y = mill.rotY;
    scene.add(mGroup);

    const bodyMat = mill.biome === 'desert' ? adobeWallMat : creamWallMat;
    const capMat = mill.biome === 'desert' ? roofAdobeMat : roofTileMat;

    noBuildZones.push({
      label: mill.name,
      collider: {
        type: 'cylinder',
        x: mill.x,
        z: mill.z,
        radius: 6.8,
        minY: gy - 3,
        maxY: gy + 18,
      },
    });

    // Octagonal Stone Base Plinth (r = 3.9m, h = 2.9m)
    const base = new THREE.Mesh(track(new THREE.CylinderGeometry(3.75, 4.1, 3.0, 8)), materials.stonePrimary);
    base.position.y = 1.45;
    base.castShadow = true;
    base.receiveShadow = true;
    mGroup.add(base);
    cameraBlockers.push(base);

    colliders.push({
      type: 'cylinder',
      x: mill.x,
      z: mill.z,
      radius: 3.95,
      minY: gy - 0.5,
      maxY: gy + 2.95,
    });

    // Tapered Stucco/Adobe Mill Shaft (y = 2.95 .. 11.8)
    const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(2.25, 3.45, 9.0, 10)), bodyMat);
    shaft.position.y = 7.4;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    mGroup.add(shaft);
    cameraBlockers.push(shaft);

    colliders.push({
      type: 'cylinder',
      x: mill.x,
      z: mill.z,
      radius: 2.95,
      minY: gy + 2.95,
      maxY: gy + 11.8,
    });

    // Timber Collar Belts + Arched Front Wooden Door + Upper Glowing Windows
    for (const by of [3.05, 6.8, 10.6]) {
      const r = by < 4 ? 3.55 : by < 8 ? 2.95 : 2.42;
      const belt = new THREE.Mesh(track(new THREE.CylinderGeometry(r, r, 0.28, 10)), materials.bark);
      belt.position.y = by;
      mGroup.add(belt);
    }
    const doorArch = new THREE.Mesh(unitBoxGeo, materials.bark);
    doorArch.scale.set(1.5, 2.3, 0.45);
    doorArch.position.set(0, 1.15, 3.82);
    mGroup.add(doorArch);

    for (const wy of [4.8, 8.6]) {
      const win = new THREE.Mesh(unitBoxGeo, windowGlassMat);
      win.scale.set(0.95, 1.15, 0.28);
      win.position.set(0, wy, wy < 6 ? 3.18 : 2.62);
      mGroup.add(win);
    }

    // Wrap-around Balcony Deck at y = 6.95m (jumpable via crate/barrel stairs!)
    const balcony = new THREE.Mesh(track(new THREE.CylinderGeometry(4.15, 3.95, 0.25, 10)), materials.timber);
    balcony.position.y = 6.95;
    balcony.castShadow = true;
    balcony.receiveShadow = true;
    mGroup.add(balcony);
    colliders.push({
      type: 'cylinder',
      x: mill.x,
      z: mill.z,
      radius: 4.15,
      minY: gy + 6.7,
      maxY: gy + 7.08,
    });

    // Conical Shingled Roof Cap + Finial Spire
    const cap = new THREE.Mesh(track(new THREE.ConeGeometry(2.85, 3.4, 10)), capMat);
    cap.position.y = 13.4;
    cap.castShadow = true;
    mGroup.add(cap);

    // Roof power mast for grid drop wire
    const mast = new THREE.Mesh(unitBoxGeo, ironBandMat);
    mast.scale.set(0.14, 1.1, 0.14);
    mast.position.set(-2.1, 12.2, 0);
    mGroup.add(mast);
    const millMastWorld = toWorld(mill.x, gy, mill.z, mill.rotY, -2.1, 12.75, 0);
    serviceDropTargets.push({ x: millMastWorld.x, y: millMastWorld.y, z: millMastWorld.z });

    // Rotating Windmill Hub + 4 Lattice Canvas Sails
    const rotorPivot = new THREE.Group();
    rotorPivot.position.set(0, 10.9, 2.52);
    mGroup.add(rotorPivot);

    const axle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.32, 1.2, 10)), materials.bark);
    axle.rotation.x = Math.PI / 2;
    axle.position.z = -0.25;
    rotorPivot.add(axle);

    const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.36, 0.55, 10)), ironBandMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 0.45;
    rotorPivot.add(nose);

    for (let b = 0; b < 4; b++) {
      const bladeGroup = new THREE.Group();
      bladeGroup.rotation.z = (b * Math.PI) / 2 + Math.PI / 4;
      rotorPivot.add(bladeGroup);

      // Timber spar
      const spar = new THREE.Mesh(unitBoxGeo, materials.bark);
      spar.scale.set(0.18, 6.8, 0.18);
      spar.position.set(0, 3.4, 0.1);
      spar.castShadow = true;
      bladeGroup.add(spar);

      // Lattice crossbars & angled canvas sail cloth
      const sail = new THREE.Mesh(unitBoxGeo, sailCanvasMat);
      sail.scale.set(1.25, 5.2, 0.05);
      sail.position.set(0.68, 4.0, 0.12);
      sail.rotation.y = 0.14;
      sail.castShadow = true;
      bladeGroup.add(sail);

      for (let r = 0; r < 5; r++) {
        const rib = new THREE.Mesh(unitBoxGeo, materials.timber);
        rib.scale.set(1.32, 0.09, 0.11);
        rib.position.set(0.66, 1.7 + r * 1.15, 0.14);
        bladeGroup.add(rib);
      }
    }
    windRotors.push(rotorPivot);

    // Jumpable Flour Sacks, Crates & Barrels circling Windmill base!
    addBarrel(mGroup, mill.x, gy, mill.z, mill.rotY, 4.45, 0, 1.4, 1.0);
    addCrate(mGroup, mill.x, gy, mill.z, mill.rotY, 1.25, 1.55, 1.25, 4.35, 0, -0.35);
    addCrate(mGroup, mill.x, gy, mill.z, mill.rotY, 1.25, 2.45, 1.25, 4.15, 0, -2.05);
    addBarrel(mGroup, mill.x, gy, mill.z, mill.rotY, -4.4, 0, 1.9, 1.0);
    addCrate(mGroup, mill.x, gy, mill.z, mill.rotY, 1.1, 1.0, 1.1, -4.3, 0, 0.25);
  };

  SETTLEMENT_WINDMILLS.forEach((mill) => buildWindmill(mill));

  // =========================================================================
  // 3. ELECTRIC-GRID LAMP POSTS & OVERHEAD CONNECTING CABLES
  // =========================================================================
  interface PoleAnchorInfo {
    leftInsulator: THREE.Vector3;
    rightInsulator: THREE.Vector3;
    topCenter: THREE.Vector3;
  }
  const poleAnchors = new Map<number, PoleAnchorInfo>();

  for (const pole of GRID_POLES) {
    const gy = groundHeightAt(pole.x, pole.z);
    const pGroup = new THREE.Group();
    pGroup.position.set(pole.x, gy, pole.z);
    pGroup.rotation.y = pole.rotY;
    scene.add(pGroup);

    // Base plinth + tall iron shaft
    const plinth = new THREE.Mesh(poleBaseGeo, materials.stoneTrim);
    plinth.position.y = 0.25;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    pGroup.add(plinth);

    const shaft = new THREE.Mesh(poleShaftGeo, ironBandMat);
    shaft.position.y = 3.1;
    shaft.castShadow = true;
    pGroup.add(shaft);

    // Cross-arm at y = 5.95m with left & right porcelain insulators
    const crossArm = new THREE.Mesh(unitBoxGeo, materials.bark);
    crossArm.scale.set(1.95, 0.14, 0.14);
    crossArm.position.set(0, 5.95, 0);
    crossArm.castShadow = true;
    pGroup.add(crossArm);

    for (const ix of [-0.78, 0.78]) {
      const ins = new THREE.Mesh(insulatorGeo, porcelainMat);
      ins.position.set(ix, 6.1, 0);
      pGroup.add(ins);
    }

    // Diagonal cross-arm braces
    for (const bx of [-0.36, 0.36]) {
      const brace = new THREE.Mesh(unitBoxGeo, ironBandMat);
      brace.scale.set(0.05, 0.72, 0.05);
      brace.position.set(bx, 5.66, 0);
      brace.rotation.z = bx > 0 ? -0.72 : 0.72;
      pGroup.add(brace);
    }

    // Curved streetlamp arm & hanging glowing lantern at y = 4.95m
    const lampArm = new THREE.Mesh(unitBoxGeo, ironBandMat);
    lampArm.scale.set(0.08, 0.08, 1.05);
    lampArm.position.set(0, 5.05, 0.5);
    pGroup.add(lampArm);

    const hood = new THREE.Mesh(track(new THREE.ConeGeometry(0.3, 0.2, 6)), ironBandMat);
    hood.position.set(0, 4.92, 0.96);
    pGroup.add(hood);

    const bulb = new THREE.Mesh(lanternBulbGeo, gridLampGlowMat);
    bulb.position.set(0, 4.72, 0.96);
    pGroup.add(bulb);

    if (!isSoftwareGl && pole.hasPointLight) {
      const lw = toWorld(pole.x, gy, pole.z, pole.rotY, 0, 4.55, 0.96);
      lightAnchors.push({
        x: lw.x,
        y: lw.y,
        z: lw.z,
        colorHex: 0xffbe55,
        baseIntensity: 2.6,
        distance: 20,
        decay: 1.4,
      });
    }

    // Indestructible pole collider + tight no-build radius
    const poleCol: WorldCollider = {
      type: 'cylinder',
      x: pole.x,
      z: pole.z,
      radius: 0.42,
      minY: gy - 0.5,
      maxY: gy + 6.3,
    };
    colliders.push(poleCol);
    noBuildZones.push({
      label: 'Electric Grid Pole',
      collider: {
        type: 'cylinder',
        x: pole.x,
        z: pole.z,
        radius: 1.05,
        minY: gy - 1.5,
        maxY: gy + 7.5,
      },
    });

    poleAnchors.set(pole.id, {
      leftInsulator: toWorld(pole.x, gy, pole.z, pole.rotY, -0.78, 6.18, 0),
      rightInsulator: toWorld(pole.x, gy, pole.z, pole.rotY, 0.78, 6.18, 0),
      topCenter: toWorld(pole.x, gy, pole.z, pole.rotY, 0, 6.18, 0),
    });
  }

  // Helper to build a sagging catenary wire tube between two world points
  const addCatenaryWire = (pA: THREE.Vector3, pB: THREE.Vector3, radius = 0.032) => {
    const dist = pA.distanceTo(pB);
    const sag = THREE.MathUtils.clamp(dist * 0.036, 0.35, 2.4);
    const p1 = new THREE.Vector3().lerpVectors(pA, pB, 0.25);
    p1.y -= sag * 0.72;
    const pMid = new THREE.Vector3().lerpVectors(pA, pB, 0.5);
    pMid.y -= sag;
    const p3 = new THREE.Vector3().lerpVectors(pA, pB, 0.75);
    p3.y -= sag * 0.72;

    const curve = new THREE.CatmullRomCurve3([pA, p1, pMid, p3, pB]);
    const tubeGeo = track(new THREE.TubeGeometry(curve, 10, radius, 4, false));
    const wireMesh = new THREE.Mesh(tubeGeo, wireMat);
    scene.add(wireMesh);
  };

  // Connect all grid poles with dual parallel overhead power lines (never crossing if sorted cleanly)
  for (const [idA, idB] of GRID_EDGES) {
    const a = poleAnchors.get(idA);
    const b = poleAnchors.get(idB);
    if (!a || !b) continue;

    // Match left/right pairs by shortest total distance so rotated poles don't twist cables
    const straightDist =
      a.leftInsulator.distanceTo(b.leftInsulator) + a.rightInsulator.distanceTo(b.rightInsulator);
    const crossedDist =
      a.leftInsulator.distanceTo(b.rightInsulator) + a.rightInsulator.distanceTo(b.leftInsulator);

    if (straightDist <= crossedDist) {
      addCatenaryWire(a.leftInsulator, b.leftInsulator, 0.032);
      addCatenaryWire(a.rightInsulator, b.rightInsulator, 0.032);
    } else {
      addCatenaryWire(a.leftInsulator, b.rightInsulator, 0.032);
      addCatenaryWire(a.rightInsulator, b.leftInsulator, 0.032);
    }
  }

  // Connect every House & Windmill weatherhead mast directly to the nearest Grid Lamp Post!
  for (const target of serviceDropTargets) {
    let bestAnchor: PoleAnchorInfo | null = null;
    let bestDistSq = Infinity;
    for (const anchor of poleAnchors.values()) {
      const dx = anchor.topCenter.x - target.x;
      const dz = anchor.topCenter.z - target.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestAnchor = anchor;
      }
    }
    if (bestAnchor && bestDistSq < 55 * 55) {
      addCatenaryWire(
        bestAnchor.topCenter,
        new THREE.Vector3(target.x, target.y, target.z),
        0.024,
      );
    }
  }

  // =========================================================================
  // 4. REGISTER NON-DESTRUCTIBLE LANDMARK NO-BUILD ZONES (Towers handled directly too)
  // =========================================================================
  for (const altar of BOSS_ALTARS) {
    noBuildZones.push({
      label: `${altar.bossName} Tower`,
      collider: {
        type: 'cylinder',
        x: altar.x,
        z: altar.z,
        radius: 56.5,
        minY: -20,
        maxY: 220,
      },
    });
  }
  for (const cp of DESERT_CHECKPOINTS) {
    noBuildZones.push({
      label: 'Desert River Checkpoint',
      collider: {
        type: 'cylinder',
        x: cp.x,
        z: cp.z,
        radius: cp.radius + 0.5,
        minY: -10,
        maxY: cp.y + 4,
      },
    });
  }
  for (const stone of DESERT_STEPPING_STONES) {
    noBuildZones.push({
      label: 'River Stepping Stone',
      collider: {
        type: 'cylinder',
        x: stone.x,
        z: stone.z,
        radius: stone.radius + 0.4,
        minY: -10,
        maxY: stone.y + 3,
      },
    });
  }

  return {
    windRotors,
    gridLampMats,
    cameraBlockers,
  };
}
