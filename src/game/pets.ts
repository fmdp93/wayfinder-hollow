import * as THREE from 'three';
import { DropManager, DropPickupCallbacks } from './items';
import { MaterialPalette } from './materials';
import { getPetDef } from './progression';
import { getTowerFloorSurfaceAt } from './terrain';
import { PetId } from './types';

const _targetPos = new THREE.Vector3();

interface ActivePetRig {
  petId: PetId;
  group: THREE.Group;
  visualRoot: THREE.Group;
  legs: THREE.Mesh[];
  wings: THREE.Group[];
  tail?: THREE.Group;
  materials: THREE.Material[];
}

export class PetManager {
  private scene: THREE.Scene;
  private palette: MaterialPalette;
  private activeRig: ActivePetRig | null = null;
  private position = new THREE.Vector3(1.5, 0, 2.5);
  private velocity = new THREE.Vector3();
  private yaw = Math.PI;
  private geometries: THREE.BufferGeometry[] = [];

  private unitBox: THREE.BufferGeometry;
  private unitSphere: THREE.BufferGeometry;
  private unitCone: THREE.BufferGeometry;
  private unitCyl: THREE.BufferGeometry;

  constructor(scene: THREE.Scene, materials: MaterialPalette) {
    this.scene = scene;
    this.palette = materials;
    const track = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    this.unitBox = track(new THREE.BoxGeometry(1, 1, 1));
    this.unitSphere = track(new THREE.SphereGeometry(0.5, 10, 8));
    this.unitCone = track(new THREE.ConeGeometry(0.5, 1, 6));
    this.unitCyl = track(new THREE.CylinderGeometry(0.5, 0.5, 1, 8));
  }

  public clearActivePet(): void {
    if (!this.activeRig) return;
    this.scene.remove(this.activeRig.group);
    this.activeRig.materials.forEach((m) => m.dispose());
    this.activeRig = null;
  }

  public setActivePet(petId: PetId | null, playerPos: THREE.Vector3): void {
    if (!petId) {
      this.clearActivePet();
      return;
    }
    if (this.activeRig?.petId === petId) return;

    this.clearActivePet();
    const rig = this.createPetRig(petId);
    this.position.set(playerPos.x + 1.4, playerPos.y + 0.3, playerPos.z + 1.0);
    this.velocity.set(0, 0, 0);
    rig.group.position.copy(this.position);
    this.scene.add(rig.group);
    this.activeRig = rig;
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

  private createPetRig(petId: PetId): ActivePetRig {
    const group = new THREE.Group();
    const visualRoot = new THREE.Group();
    group.add(visualRoot);

    const legs: THREE.Mesh[] = [];
    const wings: THREE.Group[] = [];
    let tail: THREE.Group | undefined;
    const materials: THREE.Material[] = [];

    const tex = this.palette.textures;
    const makeMat = (
      hex: number,
      roughness = 0.65,
      emissiveHex = 0x000000,
      emissiveInt = 0,
      surface: 'fur' | 'leather' | 'bark' | 'none' = 'none',
      bumpScale = 0.026,
    ) => {
      const map =
        surface === 'fur'
          ? tex.fur
          : surface === 'leather'
            ? tex.leather
            : surface === 'bark'
              ? tex.bark
              : null;
      const bumpMap =
        surface === 'fur'
          ? tex.furBump
          : surface === 'leather'
            ? tex.leatherBump
            : surface === 'bark'
              ? tex.barkBump
              : null;
      const m = new THREE.MeshStandardMaterial({
        color: hex,
        roughness,
        metalness: 0.08,
        emissive: emissiveHex,
        emissiveIntensity: emissiveInt,
        map,
        bumpMap,
        bumpScale: bumpMap ? bumpScale : 0,
      });
      materials.push(m);
      return m;
    };

    const eyeMat = makeMat(0x0f172a, 0.25);
    const collarMat = makeMat(0xf59e0b, 0.35, 0xd97706, 0.3, 'leather', 0.016);

    if (petId === 'bat') {
      const bodyMat = makeMat(0x5b21b6, 0.6, 0, 0, 'fur', 0.026);
      const wingMat = makeMat(0x3b0764, 0.72, 0, 0, 'leather', 0.028);
      const earMat = makeMat(0x7c3aed, 0.6, 0, 0, 'fur', 0.022);
      const glowEyeMat = makeMat(0xfef08a, 0.2, 0xfacc15, 0.9);

      this.addPart(visualRoot, this.unitSphere, bodyMat, [0, 0.2, 0], [0.42, 0.48, 0.38]);
      this.addPart(visualRoot, this.unitSphere, bodyMat, [0, 0.45, 0.14], [0.34, 0.32, 0.32]);
      this.addPart(visualRoot, this.unitCone, earMat, [-0.11, 0.64, 0.14], [0.1, 0.18, 0.1]);
      this.addPart(visualRoot, this.unitCone, earMat, [0.11, 0.64, 0.14], [0.1, 0.18, 0.1]);
      this.addPart(visualRoot, this.unitSphere, glowEyeMat, [-0.08, 0.48, 0.28], [0.06, 0.06, 0.05]);
      this.addPart(visualRoot, this.unitSphere, glowEyeMat, [0.08, 0.48, 0.28], [0.06, 0.06, 0.05]);

      for (const side of [-1, 1]) {
        const wingPivot = new THREE.Group();
        wingPivot.position.set(side * 0.18, 0.26, 0);
        this.addPart(wingPivot, this.unitBox, wingMat, [side * 0.26, 0.04, 0], [0.48, 0.03, 0.28]);
        this.addPart(wingPivot, this.unitBox, earMat, [side * 0.46, 0.06, 0.04], [0.22, 0.03, 0.2], [0, side * -0.25, 0]);
        visualRoot.add(wingPivot);
        wings.push(wingPivot);
      }

      return { petId, group, visualRoot, legs, wings, materials };
    }

    if (petId === 'panda') {
      const whiteMat = makeMat(0xf8fafc, 0.72, 0, 0, 'fur', 0.028);
      const blackMat = makeMat(0x1e293b, 0.72, 0, 0, 'fur', 0.028);
      const bambooMat = makeMat(0x22c55e, 0.55, 0, 0, 'bark', 0.032);

      // Plump body & black shoulder belt
      this.addPart(visualRoot, this.unitBox, whiteMat, [0, 0.36, 0], [0.56, 0.44, 0.68]);
      this.addPart(visualRoot, this.unitBox, blackMat, [0, 0.38, 0.16], [0.59, 0.42, 0.24]);
      // Head, ears, eye patches & nose
      this.addPart(visualRoot, this.unitSphere, whiteMat, [0, 0.68, 0.36], [0.48, 0.44, 0.44]);
      this.addPart(visualRoot, this.unitSphere, blackMat, [-0.18, 0.9, 0.32], [0.16, 0.16, 0.1]);
      this.addPart(visualRoot, this.unitSphere, blackMat, [0.18, 0.9, 0.32], [0.16, 0.16, 0.1]);
      this.addPart(visualRoot, this.unitBox, blackMat, [-0.1, 0.71, 0.56], [0.11, 0.12, 0.05]);
      this.addPart(visualRoot, this.unitBox, blackMat, [0.1, 0.71, 0.56], [0.11, 0.12, 0.05]);
      this.addPart(visualRoot, this.unitSphere, whiteMat, [-0.1, 0.71, 0.585], [0.04, 0.04, 0.03]);
      this.addPart(visualRoot, this.unitSphere, whiteMat, [0.1, 0.71, 0.585], [0.04, 0.04, 0.03]);
      this.addPart(visualRoot, this.unitCyl, bambooMat, [0.14, 0.54, 0.58], [0.05, 0.26, 0.05], [0.3, 0, -0.5]);

      for (const [lx, lz] of [
        [-0.18, 0.22],
        [0.18, 0.22],
        [-0.18, -0.22],
        [0.18, -0.22],
      ] as Array<[number, number]>) {
        legs.push(this.addPart(visualRoot, this.unitBox, blackMat, [lx, 0.13, lz], [0.15, 0.26, 0.15]));
      }
      tail = new THREE.Group();
      tail.position.set(0, 0.42, -0.36);
      this.addPart(tail, this.unitSphere, blackMat, [0, 0, -0.05], [0.14, 0.14, 0.14]);
      visualRoot.add(tail);

      return { petId, group, visualRoot, legs, wings, tail, materials };
    }

    if (petId === 'tiger') {
      const coatMat = makeMat(0xf97316, 0.62, 0, 0, 'fur', 0.028);
      const stripeMat = makeMat(0x1c1917, 0.7, 0, 0, 'fur', 0.026);
      const bellyMat = makeMat(0xffedd5, 0.75, 0, 0, 'fur', 0.024);

      this.addPart(visualRoot, this.unitBox, coatMat, [0, 0.36, 0], [0.42, 0.34, 0.78]);
      this.addPart(visualRoot, this.unitBox, bellyMat, [0, 0.24, 0.04], [0.34, 0.12, 0.64]);
      // Stripes
      this.addPart(visualRoot, this.unitBox, stripeMat, [0, 0.38, 0.12], [0.44, 0.28, 0.08]);
      this.addPart(visualRoot, this.unitBox, stripeMat, [0, 0.38, -0.1], [0.44, 0.28, 0.08]);
      this.addPart(visualRoot, this.unitBox, stripeMat, [0, 0.38, -0.28], [0.44, 0.26, 0.07]);
      // Head & muzzle
      this.addPart(visualRoot, this.unitBox, coatMat, [0, 0.56, 0.44], [0.36, 0.32, 0.34]);
      this.addPart(visualRoot, this.unitBox, bellyMat, [0, 0.49, 0.61], [0.22, 0.14, 0.1]);
      this.addPart(visualRoot, this.unitCone, coatMat, [-0.14, 0.77, 0.42], [0.1, 0.14, 0.08]);
      this.addPart(visualRoot, this.unitCone, coatMat, [0.14, 0.77, 0.42], [0.1, 0.14, 0.08]);
      this.addPart(visualRoot, this.unitSphere, eyeMat, [-0.09, 0.6, 0.61], [0.05, 0.05, 0.04]);
      this.addPart(visualRoot, this.unitSphere, eyeMat, [0.09, 0.6, 0.61], [0.05, 0.05, 0.04]);

      for (const [lx, lz] of [
        [-0.14, 0.26],
        [0.14, 0.26],
        [-0.14, -0.26],
        [0.14, -0.26],
      ] as Array<[number, number]>) {
        legs.push(this.addPart(visualRoot, this.unitBox, coatMat, [lx, 0.14, lz], [0.11, 0.28, 0.11]));
      }
      tail = new THREE.Group();
      tail.position.set(0, 0.42, -0.4);
      this.addPart(tail, this.unitBox, coatMat, [0, 0.06, -0.2], [0.08, 0.08, 0.42], [0.35, 0, 0]);
      this.addPart(tail, this.unitBox, stripeMat, [0, 0.12, -0.36], [0.09, 0.09, 0.1], [0.35, 0, 0]);
      visualRoot.add(tail);

      return { petId, group, visualRoot, legs, wings, tail, materials };
    }

    if (petId === 'cat') {
      const coatMat = makeMat(0xfb923c, 0.6, 0, 0, 'fur', 0.026);
      const creamMat = makeMat(0xfff7ed, 0.7, 0, 0, 'fur', 0.022);

      this.addPart(visualRoot, this.unitBox, coatMat, [0, 0.3, 0], [0.32, 0.26, 0.56]);
      this.addPart(visualRoot, this.unitBox, collarMat, [0, 0.36, 0.26], [0.34, 0.08, 0.08]);
      this.addPart(visualRoot, this.unitSphere, coatMat, [0, 0.48, 0.34], [0.3, 0.28, 0.28]);
      this.addPart(visualRoot, this.unitSphere, creamMat, [0, 0.43, 0.46], [0.16, 0.11, 0.08]);
      this.addPart(visualRoot, this.unitCone, coatMat, [-0.1, 0.66, 0.33], [0.09, 0.16, 0.08]);
      this.addPart(visualRoot, this.unitCone, coatMat, [0.1, 0.66, 0.33], [0.09, 0.16, 0.08]);
      this.addPart(visualRoot, this.unitSphere, eyeMat, [-0.07, 0.51, 0.47], [0.045, 0.05, 0.03]);
      this.addPart(visualRoot, this.unitSphere, eyeMat, [0.07, 0.51, 0.47], [0.045, 0.05, 0.03]);

      for (const [lx, lz] of [
        [-0.11, 0.2],
        [0.11, 0.2],
        [-0.11, -0.2],
        [0.11, -0.2],
      ] as Array<[number, number]>) {
        legs.push(this.addPart(visualRoot, this.unitBox, creamMat, [lx, 0.11, lz], [0.08, 0.22, 0.08]));
      }
      tail = new THREE.Group();
      tail.position.set(0, 0.36, -0.28);
      this.addPart(tail, this.unitCyl, coatMat, [0, 0.16, -0.14], [0.06, 0.38, 0.06], [0.65, 0, 0]);
      visualRoot.add(tail);

      return { petId, group, visualRoot, legs, wings, tail, materials };
    }

    // dog
    const furMat = makeMat(0xc26d27, 0.68, 0, 0, 'fur', 0.028);
    const snoutMat = makeMat(0xfef3c7, 0.72, 0, 0, 'fur', 0.022);
    const earMat = makeMat(0x78350f, 0.7, 0, 0, 'fur', 0.028);

    this.addPart(visualRoot, this.unitBox, furMat, [0, 0.34, 0], [0.36, 0.3, 0.66]);
    this.addPart(visualRoot, this.unitBox, collarMat, [0, 0.41, 0.28], [0.38, 0.09, 0.09]);
    this.addPart(visualRoot, this.unitBox, furMat, [0, 0.52, 0.38], [0.32, 0.28, 0.32]);
    this.addPart(visualRoot, this.unitBox, snoutMat, [0, 0.46, 0.57], [0.18, 0.14, 0.14]);
    this.addPart(visualRoot, this.unitBox, earMat, [-0.17, 0.54, 0.36], [0.08, 0.18, 0.12], [0, 0, 0.2]);
    this.addPart(visualRoot, this.unitBox, earMat, [0.17, 0.54, 0.36], [0.08, 0.18, 0.12], [0, 0, -0.2]);
    this.addPart(visualRoot, this.unitSphere, eyeMat, [-0.08, 0.56, 0.54], [0.045, 0.045, 0.04]);
    this.addPart(visualRoot, this.unitSphere, eyeMat, [0.08, 0.56, 0.54], [0.045, 0.045, 0.04]);

    for (const [lx, lz] of [
      [-0.12, 0.22],
      [0.12, 0.22],
      [-0.12, -0.22],
      [0.12, -0.22],
    ] as Array<[number, number]>) {
      legs.push(this.addPart(visualRoot, this.unitBox, furMat, [lx, 0.13, lz], [0.09, 0.26, 0.09]));
    }
    tail = new THREE.Group();
    tail.position.set(0, 0.42, -0.34);
    this.addPart(tail, this.unitBox, furMat, [0, 0.1, -0.14], [0.08, 0.08, 0.3], [0.55, 0, 0]);
    visualRoot.add(tail);

    return { petId, group, visualRoot, legs, wings, tail, materials };
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    playerIsDead: boolean,
    canCollectJumpFeather: boolean,
    dropManager: DropManager,
    callbacks: DropPickupCallbacks,
  ): void {
    if (!this.activeRig) return;

    const def = getPetDef(this.activeRig.petId);
    const lootTarget = !playerIsDead
      ? dropManager.findNearestPetLoot(
          this.position,
          playerPos,
          def.lootRadius,
          canCollectJumpFeather,
        )
      : null;

    if (lootTarget) {
      _targetPos.copy(lootTarget);
    } else {
      // Hover/trot behind-right of player
      const rightX = Math.cos(playerYaw);
      const rightZ = -Math.sin(playerYaw);
      const backX = -Math.sin(playerYaw);
      const backZ = -Math.cos(playerYaw);
      _targetPos.set(
        playerPos.x + rightX * 1.35 + backX * 1.15,
        playerPos.y,
        playerPos.z + rightZ * 1.35 + backZ * 1.15,
      );
    }

    const dx = _targetPos.x - this.position.x;
    const dz = _targetPos.z - this.position.z;
    const distXZ = Math.hypot(dx, dz);

    // Snap back if player teleported far (e.g. respawn or river checkpoint)
    const distPlayer = Math.hypot(
      playerPos.x - this.position.x,
      playerPos.z - this.position.z,
    );
    if (distPlayer > 28) {
      this.position.set(_targetPos.x, playerPos.y + 0.3, _targetPos.z);
      this.velocity.set(0, 0, 0);
    } else if (distXZ > (lootTarget ? 0.18 : 0.45)) {
      const moveSpeed = lootTarget ? 14.5 : Math.min(12.5, 4.5 + distXZ * 1.8);
      this.velocity.x = THREE.MathUtils.damp(
        this.velocity.x,
        (dx / distXZ) * moveSpeed,
        10,
        dt,
      );
      this.velocity.z = THREE.MathUtils.damp(
        this.velocity.z,
        (dz / distXZ) * moveSpeed,
        10,
        dt,
      );

      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * (1 - Math.exp(-12 * dt));
    } else {
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 12, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 12, dt);
    }

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    const gy = getTowerFloorSurfaceAt(this.position.x, this.position.z, playerPos.y + 0.6);
    if (def.isFlying) {
      const desiredY =
        Math.max(gy, playerPos.y) + 1.05 + Math.sin(elapsed * 4.5) * 0.18;
      this.position.y = THREE.MathUtils.damp(this.position.y, desiredY, 8, dt);
    } else {
      this.position.y = THREE.MathUtils.damp(this.position.y, gy, 14, dt);
    }

    this.activeRig.group.position.copy(this.position);
    this.activeRig.group.rotation.y = this.yaw;

    // Auto-loot any drops touched by the pet
    dropManager.collectDropsNearPet(
      this.position,
      1.35,
      playerIsDead,
      callbacks,
      canCollectJumpFeather,
    );

    // Procedural animation
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const moveAmt = Math.min(1, speed / 7);
    if (this.activeRig.wings.length === 2) {
      const flap = Math.sin(elapsed * 14.5) * 0.72;
      this.activeRig.wings[0].rotation.z = flap;
      this.activeRig.wings[1].rotation.z = -flap;
    }
    if (this.activeRig.legs.length === 4) {
      const swing = Math.sin(elapsed * 13) * 0.65 * moveAmt;
      this.activeRig.legs[0].rotation.x = swing;
      this.activeRig.legs[1].rotation.x = -swing;
      this.activeRig.legs[2].rotation.x = -swing;
      this.activeRig.legs[3].rotation.x = swing;
      this.activeRig.visualRoot.position.y =
        Math.abs(Math.sin(elapsed * 13)) * 0.06 * moveAmt;
    }
    if (this.activeRig.tail) {
      this.activeRig.tail.rotation.y = Math.sin(elapsed * 10) * 0.42;
    }
  }

  public dispose(): void {
    this.clearActivePet();
    this.geometries.forEach((g) => g.dispose());
  }
}
