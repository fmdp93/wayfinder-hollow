import * as THREE from 'three';
import { MaterialPalette } from './materials';
import { CharacterDef, ToolKind, ToolTier } from './types';

export interface CharacterRig {
  root: THREE.Group;
  visualGroup: THREE.Group;
  pelvisGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  scarfTailPivot: THREE.Group;
  scarfTipPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  leftShinPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  rightShinPivot: THREE.Group;
  contactShadow: THREE.Mesh;
  toolOrbitGroup: THREE.Group;
  setActiveHoverTools: (
    tools: Array<{ kind: ToolKind; tier: ToolTier; swingPhase: number }>,
  ) => void;
  setCharacterAppearance: (def: CharacterDef) => void;
  dispose: () => void;
}

export interface CharacterAnimInput {
  dt: number;
  elapsed: number;
  horizontalSpeed: number;
  verticalVelocity: number;
  isGrounded: boolean;
  isSprinting: boolean;
  landingImpulse: number;
  jumpImpulse: number;
  attackTimer: number;
}

export function createCharacterRig(materials: MaterialPalette): CharacterRig {
  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const root = new THREE.Group();
  const visualGroup = new THREE.Group();
  root.add(visualGroup);

  // Pelvis / Belt center at y = 0.86 (bottom of boot soles sits at y = 0.00)
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.86, 0);
  visualGroup.add(pelvisGroup);

  // Pelvis & leather belt
  const hipMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.19, 0.21, 0.14, 12)),
    materials.charTunic,
  );
  hipMesh.castShadow = true;
  pelvisGroup.add(hipMesh);

  const beltMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.205, 0.205, 0.065, 14)),
    materials.charLeather,
  );
  beltMesh.position.y = 0.02;
  beltMesh.castShadow = true;
  pelvisGroup.add(beltMesh);

  const buckleMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.085, 0.075, 0.04)),
    materials.brass,
  );
  buckleMesh.position.set(0, 0.02, 0.2);
  pelvisGroup.add(buckleMesh);

  const hipPouch = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.08, 0.11, 0.11)),
    materials.charLeather,
  );
  hipPouch.position.set(0.21, -0.02, 0.02);
  hipPouch.rotation.z = -0.1;
  hipPouch.castShadow = true;
  pelvisGroup.add(hipPouch);

  // Torso group pivoted at waist
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.07, 0);
  pelvisGroup.add(torsoGroup);

  const chestMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.22, 0.185, 0.42, 12)),
    materials.charTunic,
  );
  chestMesh.position.y = 0.21;
  chestMesh.scale.set(1.08, 1, 0.82);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  torsoGroup.add(chestMesh);

  // Lapel / Scarf Collar
  const collarTorus = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.165, 0.055, 10, 18)),
    materials.charCloak,
  );
  collarTorus.position.set(0, 0.42, 0.01);
  collarTorus.rotation.x = Math.PI / 2 + 0.12;
  collarTorus.castShadow = true;
  torsoGroup.add(collarTorus);

  // Trailing Scarf Tail (2-segment articulated cloth)
  const scarfTailPivot = new THREE.Group();
  scarfTailPivot.position.set(-0.08, 0.41, -0.15);
  torsoGroup.add(scarfTailPivot);

  const scarfSeg1 = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.12, 0.26, 0.032)),
    materials.charCloak,
  );
  scarfSeg1.position.set(0, -0.13, -0.02);
  scarfSeg1.castShadow = true;
  scarfTailPivot.add(scarfSeg1);

  const scarfTipPivot = new THREE.Group();
  scarfTipPivot.position.set(0, -0.26, -0.02);
  scarfTailPivot.add(scarfTipPivot);

  const scarfSeg2 = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.1, 0.24, 0.026)),
    materials.charCloak,
  );
  scarfSeg2.position.set(0, -0.12, 0);
  scarfSeg2.castShadow = true;
  scarfTipPivot.add(scarfSeg2);

  // Field Backpack with rolled bedroll & brass lantern
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.23, -0.2);
  torsoGroup.add(packGroup);

  const packBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.28, 0.32, 0.15)),
    materials.charPack,
  );
  packBody.castShadow = true;
  packGroup.add(packBody);

  const bedroll = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.065, 0.065, 0.32, 10)),
    materials.charCloak,
  );
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.18, 0);
  bedroll.castShadow = true;
  packGroup.add(bedroll);

  const packStrapL = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.035, 0.33, 0.165)),
    materials.charLeather,
  );
  packStrapL.position.set(-0.085, 0, 0);
  packGroup.add(packStrapL);

  const packStrapR = packStrapL.clone();
  packStrapR.position.set(0.085, 0, 0);
  packGroup.add(packStrapR);

  const brassCompass = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 12)),
    materials.brass,
  );
  brassCompass.rotation.x = Math.PI / 2;
  brassCompass.position.set(0.08, -0.06, -0.085);
  packGroup.add(brassCompass);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.47, 0.01);
  torsoGroup.add(headGroup);

  const headSphere = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.165, 16, 14)),
    materials.charSkin,
  );
  headSphere.position.y = 0.14;
  headSphere.scale.set(0.96, 1.04, 1.0);
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  // Explorer Cap / Hood Dome + Brim
  const capCrown = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.178, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    materials.charTunic,
  );
  capCrown.position.set(0, 0.165, -0.01);
  capCrown.rotation.x = -0.15;
  capCrown.castShadow = true;
  headGroup.add(capCrown);

  const capBrim = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.19, 0.21, 0.028, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.9)),
    materials.charLeather,
  );
  capBrim.position.set(0, 0.18, 0.06);
  capBrim.rotation.x = 0.12;
  headGroup.add(capBrim);

  // Explorer Goggles on forehead / brow
  const goggleFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.065, 0.06)),
    materials.brass,
  );
  goggleFrame.position.set(0, 0.205, 0.145);
  headGroup.add(goggleFrame);

  const lensGeo = track(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 12));
  const lensL = new THREE.Mesh(lensGeo, materials.charVisor);
  lensL.rotation.x = Math.PI / 2;
  lensL.position.set(-0.06, 0.205, 0.17);
  headGroup.add(lensL);

  const lensR = new THREE.Mesh(lensGeo, materials.charVisor);
  lensR.rotation.x = Math.PI / 2;
  lensR.position.set(0.06, 0.205, 0.17);
  headGroup.add(lensR);

  // Character-specific head ornaments (toggled by setCharacterAppearance)
  const wardenAntlers = new THREE.Group();
  wardenAntlers.visible = false;
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.032, 0.22, 6)),
      materials.brass,
    );
    horn.position.set(side * 0.13, 0.34, 0.02);
    horn.rotation.z = -side * 0.35;
    wardenAntlers.add(horn);
  }
  headGroup.add(wardenAntlers);

  const astralHalo = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.24, 0.02, 6, 20)),
    materials.charVisor,
  );
  astralHalo.rotation.x = Math.PI * 0.42;
  astralHalo.position.set(0, 0.38, -0.02);
  astralHalo.visible = false;
  headGroup.add(astralHalo);

  const bastionCrest = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.07, 0.14, 0.26)),
    materials.brass,
  );
  bastionCrest.position.set(0, 0.33, 0.01);
  bastionCrest.visible = false;
  headGroup.add(bastionCrest);

  // Arms (Shoulder -> Upper Arm -> Elbow -> Forearm -> Glove)
  const buildArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.265, 0.37, 0);
    torsoGroup.add(armPivot);

    const pauldron = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.075, 10, 8)),
      materials.charLeather,
    );
    pauldron.scale.set(1.0, 0.8, 1.0);
    pauldron.castShadow = true;
    armPivot.add(pauldron);

    const upperArm = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.056, 0.048, 0.24, 10)),
      materials.charTunic,
    );
    upperArm.position.y = -0.12;
    upperArm.castShadow = true;
    armPivot.add(upperArm);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.set(0, -0.24, 0);
    armPivot.add(forearmPivot);

    const forearm = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.048, 0.042, 0.22, 10)),
      materials.charTunic,
    );
    forearm.position.y = -0.11;
    forearm.castShadow = true;
    forearmPivot.add(forearm);

    const glove = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.052, 10, 8)),
      materials.charLeather,
    );
    glove.position.y = -0.23;
    glove.scale.set(0.95, 1.15, 1.05);
    glove.castShadow = true;
    forearmPivot.add(glove);

    return { armPivot, forearmPivot };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Legs (Hip -> Thigh -> Knee -> Shin -> Boot)
  const buildLeg = (side: -1 | 1) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.115, -0.02, 0);
    pelvisGroup.add(legPivot);

    const thigh = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.076, 0.062, 0.38, 10)),
      materials.charTunic,
    );
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const shinPivot = new THREE.Group();
    shinPivot.position.set(0, -0.38, 0);
    legPivot.add(shinPivot);

    const shin = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.06, 0.052, 0.28, 10)),
      materials.charLeather,
    );
    shin.position.y = -0.14;
    shin.castShadow = true;
    shinPivot.add(shin);

    const bootCuff = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.07, 0.064, 0.06, 10)),
      materials.charLeather,
    );
    bootCuff.position.y = -0.04;
    shinPivot.add(bootCuff);

    const bootFoot = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.115, 0.1, 0.21)),
      materials.charLeather,
    );
    // -0.38 (shinPivot) - 0.39 (boot center) - 0.05 (half height) - 0.02 (pelvis offset) = -0.84 -> plus pelvis y=0.86 => sole near y=0.02, let's place bootFoot at y = -0.41
    bootFoot.position.set(0, -0.41, 0.035);
    bootFoot.castShadow = true;
    shinPivot.add(bootFoot);

    const bootSole = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.125, 0.03, 0.225)),
      materials.stonePrimary,
    );
    // sole bottom at -0.41 - 0.035 - 0.015 = -0.46 relative to shinPivot (-0.38) => -0.84 + 0.86 - 0.02 = 0.00!
    bootSole.position.set(0, -0.445, 0.035);
    shinPivot.add(bootSole);

    return { legPivot, shinPivot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Ground Contact Shadow (follows surface directly below character)
  const contactShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.15, 1.15)),
    materials.contactShadow,
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;

  // Orbiting Hover-Tools Rig around the player (not held in hands)
  const toolOrbitGroup = new THREE.Group();
  toolOrbitGroup.position.set(0, 1.18, 0);
  root.add(toolOrbitGroup);

  const handleGeo = track(new THREE.CylinderGeometry(0.024, 0.028, 0.62, 8));
  const axeHeadGeo = track(new THREE.BoxGeometry(0.2, 0.15, 0.055));
  const pickHeadGeo = track(new THREE.BoxGeometry(0.38, 0.06, 0.06));
  const hoeHeadGeo = track(new THREE.BoxGeometry(0.2, 0.06, 0.11));
  const shovelHeadGeo = track(new THREE.BoxGeometry(0.16, 0.24, 0.035));
  const canBodyGeo = track(new THREE.CylinderGeometry(0.12, 0.13, 0.24, 10));
  const canSpoutGeo = track(new THREE.CylinderGeometry(0.024, 0.042, 0.24, 8));
  const hoverRingGeo = track(new THREE.TorusGeometry(0.15, 0.012, 6, 14));
  hoverRingGeo.rotateX(Math.PI / 2);

  const tierColors: Record<ToolTier, { hex: number; metal: number; rough: number }> = {
    stone: { hex: 0x94a3b8, metal: 0.1, rough: 0.82 },
    bronze: { hex: 0xd97706, metal: 0.78, rough: 0.3 },
    iron: { hex: 0xe2e8f0, metal: 0.86, rough: 0.22 },
    gold: { hex: 0xfacc15, metal: 0.92, rough: 0.18 },
    diamond: { hex: 0x38bdf8, metal: 0.88, rough: 0.1 },
    platinum: { hex: 0xe2e8f0, metal: 0.96, rough: 0.12 },
  };

  const tierMaterials: Record<ToolTier, THREE.MeshStandardMaterial> = {
    stone: new THREE.MeshStandardMaterial({
      color: tierColors.stone.hex,
      metalness: tierColors.stone.metal,
      roughness: tierColors.stone.rough,
      map: materials.textures.rock,
      bumpMap: materials.textures.rockBump,
      bumpScale: 0.032,
    }),
    bronze: new THREE.MeshStandardMaterial({
      color: tierColors.bronze.hex,
      metalness: tierColors.bronze.metal,
      roughness: tierColors.bronze.rough,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.018,
    }),
    iron: new THREE.MeshStandardMaterial({
      color: tierColors.iron.hex,
      metalness: tierColors.iron.metal,
      roughness: tierColors.iron.rough,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.018,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: tierColors.gold.hex,
      emissive: 0xca8a04,
      emissiveIntensity: 0.18,
      metalness: tierColors.gold.metal,
      roughness: tierColors.gold.rough,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.018,
    }),
    diamond: new THREE.MeshStandardMaterial({
      color: tierColors.diamond.hex,
      emissive: 0x0284c7,
      emissiveIntensity: 0.32,
      metalness: tierColors.diamond.metal,
      roughness: tierColors.diamond.rough,
      map: materials.textures.rock,
      bumpMap: materials.textures.rockBump,
      bumpScale: 0.02,
    }),
    platinum: new THREE.MeshStandardMaterial({
      color: tierColors.platinum.hex,
      emissive: 0x818cf8,
      emissiveIntensity: 0.26,
      metalness: tierColors.platinum.metal,
      roughness: tierColors.platinum.rough,
      map: materials.textures.metal,
      bumpMap: materials.textures.metalBump,
      bumpScale: 0.018,
    }),
  };

  const hoverAnchors: THREE.Group[] = [];
  let lastToolsSignature = '';

  const rebuildHoverTools = (
    tools: Array<{ kind: ToolKind; tier: ToolTier; swingPhase: number }>,
  ): void => {
    const sig = tools.map((t) => `${t.kind}_${t.tier}`).join('|');
    if (sig !== lastToolsSignature) {
      lastToolsSignature = sig;
      while (toolOrbitGroup.children.length > 0) {
        toolOrbitGroup.remove(toolOrbitGroup.children[0]);
      }
      hoverAnchors.length = 0;

      const count = tools.length;
      const radius =
        count <= 6 ? 1.18 : Math.min(1.68, 1.18 + (count - 6) * 0.017);
      const castToolShadow = count <= 16;
      for (let i = 0; i < count; i++) {
        const t = tools[i];
        const pivot = new THREE.Group();
        const angle = (i / Math.max(1, count)) * Math.PI * 2;
        pivot.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
        pivot.rotation.y = -angle + Math.PI / 2;

        const mat = tierMaterials[t.tier];
        const halo = new THREE.Mesh(hoverRingGeo, materials.brass);
        halo.position.y = -0.22;
        pivot.add(halo);

        const toolBody = new THREE.Group();
        if (t.kind === 'watering_can') {
          const body = new THREE.Mesh(canBodyGeo, mat);
          body.castShadow = castToolShadow;
          const spout = new THREE.Mesh(canSpoutGeo, mat);
          spout.position.set(0, 0.08, 0.16);
          spout.rotation.x = 0.85;
          toolBody.add(body, spout);
        } else {
          const handle = new THREE.Mesh(handleGeo, materials.timber);
          handle.position.y = 0.05;
          handle.castShadow = castToolShadow;
          toolBody.add(handle);

          if (t.kind === 'axe') {
            const blade = new THREE.Mesh(axeHeadGeo, mat);
            blade.position.set(0, 0.3, 0.08);
            blade.castShadow = castToolShadow;
            toolBody.add(blade);
          } else if (t.kind === 'pickaxe') {
            const pick = new THREE.Mesh(pickHeadGeo, mat);
            pick.position.set(0, 0.32, 0);
            pick.rotation.y = Math.PI / 2;
            pick.castShadow = castToolShadow;
            toolBody.add(pick);
          } else if (t.kind === 'hoe') {
            const blade = new THREE.Mesh(hoeHeadGeo, mat);
            blade.position.set(0, 0.32, 0.08);
            blade.castShadow = castToolShadow;
            toolBody.add(blade);
          } else if (t.kind === 'shovel') {
            const spade = new THREE.Mesh(shovelHeadGeo, mat);
            spade.position.set(0, 0.36, 0);
            spade.castShadow = castToolShadow;
            toolBody.add(spade);
          }
        }
        pivot.add(toolBody);
        toolOrbitGroup.add(pivot);
        hoverAnchors.push(toolBody);
      }
    }

    // Animate each hovering tool bobbing and swinging independently
    for (let i = 0; i < hoverAnchors.length && i < tools.length; i++) {
      const body = hoverAnchors[i];
      const t = tools[i];
      const swing = Math.sin(t.swingPhase * Math.PI * 2);
      body.position.y = Math.sin(t.swingPhase * Math.PI * 4) * 0.09;
      body.rotation.x =
        t.kind === 'watering_can' ? 0.35 + swing * 0.35 : -0.35 + swing * 0.78;
    }
  };

  return {
    root,
    visualGroup,
    pelvisGroup,
    torsoGroup,
    headGroup,
    scarfTailPivot,
    scarfTipPivot,
    leftArmPivot: leftArm.armPivot,
    leftForearmPivot: leftArm.forearmPivot,
    rightArmPivot: rightArm.armPivot,
    rightForearmPivot: rightArm.forearmPivot,
    leftLegPivot: leftLeg.legPivot,
    leftShinPivot: leftLeg.shinPivot,
    rightLegPivot: rightLeg.legPivot,
    rightShinPivot: rightLeg.shinPivot,
    contactShadow,
    toolOrbitGroup,
    setActiveHoverTools: rebuildHoverTools,
    setCharacterAppearance: (def: CharacterDef) => {
      materials.charTunic.color.set(def.tunicHex);
      materials.charCloak.color.set(def.cloakHex);
      materials.charVisor.color.set(def.visorHex);
      materials.charVisor.emissive.set(def.visorHex);
      wardenAntlers.visible = def.id === 'warden';
      astralHalo.visible = def.id === 'astral';
      bastionCrest.visible = def.id === 'bastion';
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      Object.values(tierMaterials).forEach((m) => m.dispose());
    },
  };
}

let stridePhase = 0;

export function updateCharacterAnimation(
  rig: CharacterRig,
  input: CharacterAnimInput,
): void {
  const {
    dt,
    elapsed,
    horizontalSpeed,
    verticalVelocity,
    isGrounded,
    isSprinting,
    landingImpulse,
    jumpImpulse,
    attackTimer,
  } = input;

  rig.toolOrbitGroup.rotation.y = elapsed * 1.45;

  const moveRatio = THREE.MathUtils.clamp(horizontalSpeed / (isSprinting ? 10.5 : 6.8), 0, 1.25);

  if (isGrounded && horizontalSpeed > 0.25) {
    const freq = isSprinting ? 12.5 : 8.8;
    stridePhase += dt * freq * (0.45 + 0.55 * Math.min(moveRatio, 1));
  } else if (isGrounded) {
    // Gently settle stride phase toward neutral stance
    stridePhase = THREE.MathUtils.damp(stridePhase, Math.round(stridePhase / Math.PI) * Math.PI, 8, dt);
  }

  // Squash & Stretch on Jump / Landing
  const targetScaleY = 1 - landingImpulse * 0.22 + jumpImpulse * 0.16;
  const targetScaleXZ = 1 / Math.sqrt(Math.max(0.65, targetScaleY));
  rig.visualGroup.scale.y = THREE.MathUtils.damp(rig.visualGroup.scale.y, targetScaleY, 18, dt);
  rig.visualGroup.scale.x = THREE.MathUtils.damp(rig.visualGroup.scale.x, targetScaleXZ, 18, dt);
  rig.visualGroup.scale.z = THREE.MathUtils.damp(rig.visualGroup.scale.z, targetScaleXZ, 18, dt);

  if (!isGrounded) {
    // Airborne Jump / Fall Pose
    const riseBlend = THREE.MathUtils.clamp(verticalVelocity / 8, -1, 1);

    rig.pelvisGroup.position.y = THREE.MathUtils.damp(rig.pelvisGroup.position.y, 0.88, 12, dt);
    rig.torsoGroup.rotation.x = THREE.MathUtils.damp(
      rig.torsoGroup.rotation.x,
      0.15 - riseBlend * 0.12,
      10,
      dt,
    );

    // Tuck one knee while jumping up, extend while falling
    const targetLegL = riseBlend > 0 ? -0.68 : -0.25;
    const targetLegR = riseBlend > 0 ? 0.36 : 0.18;
    const targetShinL = riseBlend > 0 ? 0.95 : 0.42;
    const targetShinR = riseBlend > 0 ? 0.35 : 0.22;

    rig.leftLegPivot.rotation.x = THREE.MathUtils.damp(rig.leftLegPivot.rotation.x, targetLegL, 12, dt);
    rig.rightLegPivot.rotation.x = THREE.MathUtils.damp(rig.rightLegPivot.rotation.x, targetLegR, 12, dt);
    rig.leftShinPivot.rotation.x = THREE.MathUtils.damp(rig.leftShinPivot.rotation.x, targetShinL, 12, dt);
    rig.rightShinPivot.rotation.x = THREE.MathUtils.damp(rig.rightShinPivot.rotation.x, targetShinR, 12, dt);

    // Raise arms slightly for balance
    rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(rig.leftArmPivot.rotation.x, -0.45, 10, dt);
    rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(rig.rightArmPivot.rotation.x, -0.2, 10, dt);
    rig.leftArmPivot.rotation.z = THREE.MathUtils.damp(rig.leftArmPivot.rotation.z, -0.42, 10, dt);
    rig.rightArmPivot.rotation.z = THREE.MathUtils.damp(rig.rightArmPivot.rotation.z, 0.42, 10, dt);
    rig.leftForearmPivot.rotation.x = THREE.MathUtils.damp(rig.leftForearmPivot.rotation.x, -0.65, 10, dt);
    rig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(rig.rightForearmPivot.rotation.x, -0.65, 10, dt);

    // Trailing scarf flutters upward when falling
    const airDrag = THREE.MathUtils.clamp(-verticalVelocity * 0.09, -0.35, 0.95);
    rig.scarfTailPivot.rotation.x = THREE.MathUtils.damp(
      rig.scarfTailPivot.rotation.x,
      0.7 + airDrag + Math.sin(elapsed * 16) * 0.16,
      14,
      dt,
    );
    rig.scarfTipPivot.rotation.x = Math.sin(elapsed * 20) * 0.28;

    if (attackTimer > 0) {
      const swing = Math.sin(attackTimer * Math.PI);
      rig.rightArmPivot.rotation.x = -1.7 * swing;
      rig.rightArmPivot.rotation.z = 0.55 * swing;
      rig.rightForearmPivot.rotation.x = -0.35;
    }
    return;
  }

  // Grounded Idle vs Walk/Sprint Gait
  const s = Math.sin(stridePhase);
  const c = Math.cos(stridePhase);
  const amp = THREE.MathUtils.clamp(horizontalSpeed / 6.5, 0, 1.15);

  // Pelvis vertical bounce (2x stride frequency) + idle breathing
  const idleBreath = Math.sin(elapsed * 2.4) * 0.012;
  const walkBob = Math.abs(s) * 0.055 * amp;
  const targetPelvisY = 0.86 + idleBreath + walkBob;
  rig.pelvisGroup.position.y = THREE.MathUtils.damp(rig.pelvisGroup.position.y, targetPelvisY, 16, dt);

  // Subtle hip yaw & torso forward lean when moving
  rig.pelvisGroup.rotation.y = THREE.MathUtils.damp(rig.pelvisGroup.rotation.y, c * 0.08 * amp, 14, dt);
  rig.torsoGroup.rotation.x = THREE.MathUtils.damp(
    rig.torsoGroup.rotation.x,
    (isSprinting ? 0.24 : 0.11) * amp,
    12,
    dt,
  );
  rig.torsoGroup.rotation.y = THREE.MathUtils.damp(rig.torsoGroup.rotation.y, -c * 0.09 * amp, 14, dt);

  // Head counter-stabilization & subtle idle look
  rig.headGroup.rotation.x = THREE.MathUtils.damp(
    rig.headGroup.rotation.x,
    -rig.torsoGroup.rotation.x * 0.65 + Math.sin(elapsed * 1.4) * 0.025 * (1 - amp),
    10,
    dt,
  );

  // Legs
  const legSwing = (isSprinting ? 0.78 : 0.58) * amp;
  const targetLegL = s * legSwing;
  const targetLegR = -s * legSwing;
  const kneeBendL = Math.max(0, -c) * 0.78 * amp + 0.06;
  const kneeBendR = Math.max(0, c) * 0.78 * amp + 0.06;

  rig.leftLegPivot.rotation.x = THREE.MathUtils.damp(rig.leftLegPivot.rotation.x, targetLegL, 18, dt);
  rig.rightLegPivot.rotation.x = THREE.MathUtils.damp(rig.rightLegPivot.rotation.x, targetLegR, 18, dt);
  rig.leftShinPivot.rotation.x = THREE.MathUtils.damp(rig.leftShinPivot.rotation.x, kneeBendL, 18, dt);
  rig.rightShinPivot.rotation.x = THREE.MathUtils.damp(rig.rightShinPivot.rotation.x, kneeBendR, 18, dt);

  // Arms (opposite phase to legs)
  const armSwing = (isSprinting ? 0.72 : 0.48) * amp;
  rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(rig.leftArmPivot.rotation.x, -s * armSwing, 16, dt);
  rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(rig.rightArmPivot.rotation.x, s * armSwing, 16, dt);
  rig.leftArmPivot.rotation.z = THREE.MathUtils.damp(rig.leftArmPivot.rotation.z, -0.14 - 0.08 * amp, 12, dt);
  rig.rightArmPivot.rotation.z = THREE.MathUtils.damp(rig.rightArmPivot.rotation.z, 0.14 + 0.08 * amp, 12, dt);

  rig.leftForearmPivot.rotation.x = THREE.MathUtils.damp(
    rig.leftForearmPivot.rotation.x,
    -0.25 - Math.max(0, s) * 0.45 * amp,
    14,
    dt,
  );
  rig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(
    rig.rightForearmPivot.rotation.x,
    -0.25 - Math.max(0, -s) * 0.45 * amp,
    14,
    dt,
  );

  // Scarf gentle breeze + run trail
  const scarfLift = 0.14 + amp * (isSprinting ? 0.92 : 0.56);
  const waveSpeed = 4.2 + amp * 9.0;
  rig.scarfTailPivot.rotation.x = THREE.MathUtils.damp(
    rig.scarfTailPivot.rotation.x,
    scarfLift + Math.sin(elapsed * waveSpeed) * (0.08 + amp * 0.12),
    12,
    dt,
  );
  rig.scarfTipPivot.rotation.x = Math.sin(elapsed * waveSpeed - 1.1) * (0.12 + amp * 0.22);

  // Right-arm melee strike
  if (attackTimer > 0) {
    const swing = Math.sin(attackTimer * Math.PI);
    rig.rightArmPivot.rotation.x = -1.75 * swing;
    rig.rightArmPivot.rotation.z = 0.52 * swing;
    rig.rightForearmPivot.rotation.x = -0.25;
    rig.torsoGroup.rotation.y += 0.36 * swing;
  }
}
