import * as THREE from 'three';
import { WorldCollider } from './types';

function packCellKey(cx: number, cz: number): number {
  // World spans roughly -500..500; +512 keeps indices non-negative within 10 bits
  return ((cx + 512) << 12) | ((cz + 512) & 0xfff);
}

function getColliderBoundsXZ(col: WorldCollider): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  if (col.type === 'box') {
    return { minX: col.minX, maxX: col.maxX, minZ: col.minZ, maxZ: col.maxZ };
  }
  if (col.type === 'cylinder') {
    return {
      minX: col.x - col.radius,
      maxX: col.x + col.radius,
      minZ: col.z - col.radius,
      maxZ: col.z + col.radius,
    };
  }
  const c = Math.abs(Math.cos(col.rotY));
  const s = Math.abs(Math.sin(col.rotY));
  const extX = c * col.halfW + s * col.halfD;
  const extZ = s * col.halfW + c * col.halfD;
  return {
    minX: col.cx - extX,
    maxX: col.cx + extX,
    minZ: col.cz - extZ,
    maxZ: col.cz + extZ,
  };
}

/**
 * Zero-allocation 2D XZ spatial hash for static WorldColliders + fast scan for moving/dynamic tower colliders.
 */
export class ColliderSpatialHash {
  private readonly cellSize: number;
  private readonly invCellSize: number;
  private readonly buckets = new Map<number, number[]>();
  private readonly staticColliders: WorldCollider[] = [];
  private readonly dynamicColliders: WorldCollider[] = [];
  private readonly seenStamp: Uint32Array;
  private stamp = 1;

  constructor(
    allColliders: readonly WorldCollider[],
    dynamicSet?: ReadonlySet<WorldCollider>,
    cellSize = 16,
  ) {
    this.cellSize = cellSize;
    this.invCellSize = 1 / cellSize;

    for (let i = 0; i < allColliders.length; i++) {
      const col = allColliders[i];
      if (dynamicSet && dynamicSet.has(col)) {
        this.dynamicColliders.push(col);
        continue;
      }
      const idx = this.staticColliders.length;
      this.staticColliders.push(col);
      const b = getColliderBoundsXZ(col);
      const minCx = Math.floor(b.minX * this.invCellSize);
      const maxCx = Math.floor(b.maxX * this.invCellSize);
      const minCz = Math.floor(b.minZ * this.invCellSize);
      const maxCz = Math.floor(b.maxZ * this.invCellSize);

      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const key = packCellKey(cx, cz);
          let list = this.buckets.get(key);
          if (!list) {
            list = [];
            this.buckets.set(key, list);
          }
          list.push(idx);
        }
      }
    }

    this.seenStamp = new Uint32Array(this.staticColliders.length);
  }

  public queryBox(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    out: WorldCollider[],
  ): void {
    out.length = 0;
    this.stamp++;
    if (this.stamp >= 0xfffffff0) {
      this.seenStamp.fill(0);
      this.stamp = 1;
    }
    const stamp = this.stamp;

    const minCx = Math.floor(minX * this.invCellSize);
    const maxCx = Math.floor(maxX * this.invCellSize);
    const minCz = Math.floor(minZ * this.invCellSize);
    const maxCz = Math.floor(maxZ * this.invCellSize);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const list = this.buckets.get(packCellKey(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const sIdx = list[i];
          if (this.seenStamp[sIdx] === stamp) continue;
          this.seenStamp[sIdx] = stamp;
          const col = this.staticColliders[sIdx];
          if (col.disabled || col.maxY < -9000) continue;
          out.push(col);
        }
      }
    }

    // Dynamic colliders (tower doors, moving platforms, trap platforms): tiny subset (~150 total)
    for (let i = 0; i < this.dynamicColliders.length; i++) {
      const col = this.dynamicColliders[i];
      if (col.disabled || col.maxY < -9000) continue;
      if (col.type === 'box') {
        if (col.maxX >= minX && col.minX <= maxX && col.maxZ >= minZ && col.minZ <= maxZ) {
          out.push(col);
        }
      } else if (col.type === 'cylinder') {
        if (
          col.x + col.radius >= minX &&
          col.x - col.radius <= maxX &&
          col.z + col.radius >= minZ &&
          col.z - col.radius <= maxZ
        ) {
          out.push(col);
        }
      } else {
        const reach = col.halfW + col.halfD;
        if (
          col.cx + reach >= minX &&
          col.cx - reach <= maxX &&
          col.cz + reach >= minZ &&
          col.cz - reach <= maxZ
        ) {
          out.push(col);
        }
      }
    }
  }
}

/**
 * Spatial hash for camera occlusion meshes so 5 rays per frame only test meshes along the camera corridor.
 */
export class CameraBlockerSpatialHash {
  private readonly invCellSize: number;
  private readonly objects: THREE.Object3D[] = [];
  private readonly buckets = new Map<number, number[]>();
  private readonly seenStamp: Uint32Array;
  private stamp = 1;

  constructor(blockers: readonly THREE.Object3D[], cellSize = 16) {
    this.invCellSize = 1 / cellSize;
    const box = new THREE.Box3();

    for (let i = 0; i < blockers.length; i++) {
      const obj = blockers[i];
      obj.updateWorldMatrix(true, false);
      box.setFromObject(obj);
      if (box.isEmpty()) continue;

      const idx = this.objects.length;
      this.objects.push(obj);

      const minCx = Math.floor(box.min.x * this.invCellSize);
      const maxCx = Math.floor(box.max.x * this.invCellSize);
      const minCz = Math.floor(box.min.z * this.invCellSize);
      const maxCz = Math.floor(box.max.z * this.invCellSize);

      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cz = minCz; cz <= maxCz; cz++) {
          const key = packCellKey(cx, cz);
          let list = this.buckets.get(key);
          if (!list) {
            list = [];
            this.buckets.set(key, list);
          }
          list.push(idx);
        }
      }
    }

    this.seenStamp = new Uint32Array(this.objects.length);
  }

  public queryBox(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    out: THREE.Object3D[],
  ): void {
    out.length = 0;
    this.stamp++;
    if (this.stamp >= 0xfffffff0) {
      this.seenStamp.fill(0);
      this.stamp = 1;
    }
    const stamp = this.stamp;

    const minCx = Math.floor(minX * this.invCellSize);
    const maxCx = Math.floor(maxX * this.invCellSize);
    const minCz = Math.floor(minZ * this.invCellSize);
    const maxCz = Math.floor(maxZ * this.invCellSize);

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const list = this.buckets.get(packCellKey(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const oIdx = list[i];
          if (this.seenStamp[oIdx] === stamp) continue;
          this.seenStamp[oIdx] = stamp;
          out.push(this.objects[oIdx]);
        }
      }
    }
  }
}

export interface PointLightAnchor {
  x: number;
  y: number;
  z: number;
  colorHex: number;
  baseIntensity: number;
  distance: number;
  decay: number;
}
