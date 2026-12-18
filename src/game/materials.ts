import * as THREE from 'three';

export interface SharedTextureSuite {
  stone: THREE.CanvasTexture;
  stoneTrim: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  terrain: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  rock: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  foliage: THREE.CanvasTexture;
  foliageBump: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  plaster: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  shingle: THREE.CanvasTexture;
  shingleBump: THREE.CanvasTexture;
  fabric: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  leather: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  metal: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  fur: THREE.CanvasTexture;
  furBump: THREE.CanvasTexture;
  scales: THREE.CanvasTexture;
  scalesBump: THREE.CanvasTexture;
  shadow: THREE.CanvasTexture;
}

export interface MaterialPalette {
  textures: SharedTextureSuite;
  terrain: THREE.MeshStandardMaterial;
  stonePrimary: THREE.MeshStandardMaterial;
  stoneTrim: THREE.MeshStandardMaterial;
  stoneMossy: THREE.MeshStandardMaterial;
  timber: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  foliage: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  shardCore: THREE.MeshPhysicalMaterial;
  // Biome Tower architectural materials
  deerLimestone: THREE.MeshStandardMaterial;
  deerCedar: THREE.MeshStandardMaterial;
  treeRedwood: THREE.MeshStandardMaterial;
  golemBasalt: THREE.MeshStandardMaterial;
  golemSandstone: THREE.MeshStandardMaterial;
  // Biome world props
  mushroomCap: THREE.MeshStandardMaterial;
  mushroomStem: THREE.MeshStandardMaterial;
  reed: THREE.MeshStandardMaterial;
  // Character materials
  charTunic: THREE.MeshStandardMaterial;
  charCloak: THREE.MeshStandardMaterial;
  charLeather: THREE.MeshStandardMaterial;
  charSkin: THREE.MeshStandardMaterial;
  charVisor: THREE.MeshPhysicalMaterial;
  charPack: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dust: THREE.MeshBasicMaterial;
  // Enemy shared materials
  batBody: THREE.MeshStandardMaterial;
  batWing: THREE.MeshStandardMaterial;
  batEye: THREE.MeshBasicMaterial;
  enemyEyeDark: THREE.MeshBasicMaterial;
  enemyEyeYellow: THREE.MeshBasicMaterial;
  enemyWhite: THREE.MeshStandardMaterial;
  enemyNose: THREE.MeshStandardMaterial;
  batHpBg: THREE.MeshBasicMaterial;
  batHpFill: THREE.MeshBasicMaterial;
  slashRing: THREE.MeshBasicMaterial;
  fireballCore: THREE.MeshBasicMaterial;
  fireballShell: THREE.MeshStandardMaterial;
  // Pickups & Loot Drops
  expOrbCore: THREE.MeshBasicMaterial;
  expOrbGlow: THREE.MeshStandardMaterial;
  coinGold: THREE.MeshStandardMaterial;
  magnetRed: THREE.MeshStandardMaterial;
  magnetSilver: THREE.MeshStandardMaterial;
  healCrystal: THREE.MeshStandardMaterial;
  lootPouch: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeSeededRand(seedInit: number): () => number {
  let seed = seedInit;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

function finalizeBumpTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  // Linear height data — keep NoColorSpace default
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

function makeCanvasPair(size: number): {
  colorCanvas: HTMLCanvasElement;
  cCtx: CanvasRenderingContext2D;
  bumpCanvas: HTMLCanvasElement;
  bCtx: CanvasRenderingContext2D;
} {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  return { colorCanvas, cCtx, bumpCanvas, bCtx };
}

function createStoneColorTexture(
  baseHex: string,
  mortarHex: string,
  speckleHex: string,
  maxAniso: number,
  repeatVal: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const rows = 4;
  const rowH = size / rows;
  ctx.strokeStyle = mortarHex;
  ctx.lineWidth = 4;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    const cols = 2 + (r % 2);
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = 0; c <= cols; c++) {
      const x = (c * colW + offset) % size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowH);
      ctx.stroke();
    }
  }

  const rand = makeSeededRand(42);
  for (let i = 0; i < 3600; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 1 + rand() * 2.5;
    ctx.fillStyle = speckleHex;
    ctx.globalAlpha = 0.06 + rand() * 0.1;
    ctx.fillRect(px, py, rad, rad);
  }
  ctx.globalAlpha = 1;

  return finalizeColorTex(canvas, maxAniso, repeatVal, repeatVal);
}

function createStoneBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, size, size);

  const rows = 4;
  const rowH = size / rows;
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 5;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    const cols = 2 + (r % 2);
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = 0; c <= cols; c++) {
      const x = (c * colW + offset) % size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowH);
      ctx.stroke();
    }
  }

  const rand = makeSeededRand(1042);
  for (let i = 0; i < 3800; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 1 + rand() * 3;
    const shade = rand() > 0.5 ? 235 : 140;
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.globalAlpha = 0.2;
    ctx.fillRect(px, py, rad, rad);
  }
  ctx.globalAlpha = 1;

  return finalizeBumpTex(canvas, maxAniso, 2, 2);
}

function createWoodPair(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const { colorCanvas, cCtx, bumpCanvas, bCtx } = makeCanvasPair(size);

  cCtx.fillStyle = '#7c5338';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#bcbcbc';
  bCtx.fillRect(0, 0, size, size);

  const planks = 6;
  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * plankH;
    cCtx.fillStyle = p % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
    cCtx.fillRect(0, y, size, plankH);

    bCtx.fillStyle = p % 2 === 0 ? '#c4c4c4' : '#b2b2b2';
    bCtx.fillRect(0, y, size, plankH);

    cCtx.strokeStyle = 'rgba(42, 24, 14, 0.28)';
    cCtx.lineWidth = 1.5;
    bCtx.strokeStyle = 'rgba(90, 90, 90, 0.35)';
    bCtx.lineWidth = 1.5;

    for (let g = 0; g < 12; g++) {
      const gy = y + ((g + 0.5) / 12) * plankH;
      const dy1 = Math.sin(g + p) * 3;
      const dy2 = -Math.cos(g) * 3;

      cCtx.beginPath();
      cCtx.moveTo(0, gy);
      cCtx.bezierCurveTo(size * 0.3, gy + dy1, size * 0.7, gy + dy2, size, gy);
      cCtx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(0, gy);
      bCtx.bezierCurveTo(size * 0.3, gy + dy1, size * 0.7, gy + dy2, size, gy);
      bCtx.stroke();
    }

    cCtx.fillStyle = '#331d11';
    cCtx.fillRect(0, y, size, 3);
    bCtx.fillStyle = '#282828';
    bCtx.fillRect(0, y, size, 4);
  }

  return {
    color: finalizeColorTex(colorCanvas, maxAniso, 2, 2),
    bump: finalizeBumpTex(bumpCanvas, maxAniso, 2, 2),
  };
}

function createTerrainPair(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const { colorCanvas, cCtx, bumpCanvas, bCtx } = makeCanvasPair(size);

  cCtx.fillStyle = '#ebefe5';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(9187);
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 2 + rand() * 3;
    const h = 2 + rand() * 4;
    const bright = rand() > 0.5;
    cCtx.fillStyle = bright ? '#f5f8f0' : '#c6d1bd';
    cCtx.globalAlpha = 0.24;
    cCtx.fillRect(x, y, w, h);

    bCtx.fillStyle = bright ? '#dcdcdc' : '#585858';
    bCtx.globalAlpha = 0.28;
    bCtx.fillRect(x, y, w, h);
  }
  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  return {
    color: finalizeColorTex(colorCanvas, maxAniso, 28, 28),
    bump: finalizeBumpTex(bumpCanvas, maxAniso, 28, 28),
  };
}

function createRockPair(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const { colorCanvas, cCtx, bumpCanvas, bCtx } = makeCanvasPair(size);

  cCtx.fillStyle = '#e8e8e6';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#9e9e9e';
  bCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(3311);
  // Subtle mineral facets
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 8 + rand() * 24;
    const h = 6 + rand() * 18;
    const tone = Math.floor(195 + rand() * 55);
    cCtx.fillStyle = `rgb(${tone},${tone},${tone - 2})`;
    cCtx.globalAlpha = 0.25;
    cCtx.fillRect(x, y, w, h);
    if (x + w > size) cCtx.fillRect(x - size, y, w, h);
    if (y + h > size) cCtx.fillRect(x, y - size, w, h);

    const bTone = Math.floor(110 + rand() * 115);
    bCtx.fillStyle = `rgb(${bTone},${bTone},${bTone})`;
    bCtx.globalAlpha = 0.32;
    bCtx.fillRect(x, y, w, h);
    if (x + w > size) bCtx.fillRect(x - size, y, w, h);
    if (y + h > size) bCtx.fillRect(x, y - size, w, h);
  }
  // Fine mineral grain + fracture lines
  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 2.4;
    const dark = rand() > 0.48;
    cCtx.fillStyle = dark ? '#7e7d78' : '#ffffff';
    cCtx.globalAlpha = 0.2;
    cCtx.fillRect(x, y, s, s);

    bCtx.fillStyle = dark ? '#3c3c3c' : '#ededed';
    bCtx.globalAlpha = 0.3;
    bCtx.fillRect(x, y, s, s);
  }
  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  return {
    color: finalizeColorTex(colorCanvas, maxAniso, 1, 1),
    bump: finalizeBumpTex(bumpCanvas, maxAniso, 1, 1),
  };
}

function createBarkPair(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const { colorCanvas, cCtx, bumpCanvas, bCtx } = makeCanvasPair(size);

  cCtx.fillStyle = '#dcd4cb';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#a0a0a0';
  bCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(5521);
  // Vertical bark furrows wrapping cleanly along Y
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 2 + rand() * 6;
    const h = 24 + rand() * 64;
    const ridge = rand() > 0.45;
    cCtx.fillStyle = ridge ? '#f2ebe3' : '#7b6859';
    cCtx.globalAlpha = ridge ? 0.35 : 0.42;
    cCtx.fillRect(x, y, w, h);
    if (y + h > size) cCtx.fillRect(x, y - size, w, h);

    bCtx.fillStyle = ridge ? '#e2e2e2' : '#303030';
    bCtx.globalAlpha = 0.55;
    bCtx.fillRect(x, y, w, h);
    if (y + h > size) bCtx.fillRect(x, y - size, w, h);
  }
  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  return {
    color: finalizeColorTex(colorCanvas, maxAniso, 2, 2),
    bump: finalizeBumpTex(bumpCanvas, maxAniso, 2, 2),
  };
}

function createFoliagePair(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const { colorCanvas, cCtx, bumpCanvas, bCtx } = makeCanvasPair(size);

  cCtx.fillStyle = '#e2e6df';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#8e8e8e';
  bCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(7741);
  // Bright grayscale leaf clusters so instance tints stay saturated
  for (let i = 0; i < 520; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 5 + rand() * 10;
    const ry = 3 + rand() * 6;
    const rot = rand() * Math.PI * 2;
    const bright = rand() > 0.38;
    const cHex = bright ? '#ffffff' : '#b7bfb2';
    const bHex = bright ? '#e0e0e0' : '#4a4a4a';

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px < -20 || px > size + 20 || py < -20 || py > size + 20) continue;
        cCtx.save();
        cCtx.translate(px, py);
        cCtx.rotate(rot);
        cCtx.fillStyle = cHex;
        cCtx.globalAlpha = 0.28;
        cCtx.beginPath();
        cCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        cCtx.fill();
        cCtx.restore();

        bCtx.save();
        bCtx.translate(px, py);
        bCtx.rotate(rot);
        bCtx.fillStyle = bHex;
        bCtx.globalAlpha = 0.36;
        bCtx.beginPath();
        bCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        bCtx.fill();
        bCtx.restore();
      }
    }
  }
  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  return {
    color: finalizeColorTex(colorCanvas, maxAniso, 2, 2),
    bump: finalizeBumpTex(bumpCanvas, maxAniso, 2, 2),
  };
}

function createWaterBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau;
      // Seamless multi-frequency directional wave interference
      const w1 = Math.sin(u * 3 + Math.cos(v * 2) * 0.8);
      const w2 = Math.cos(v * 4 + Math.sin(u * 3) * 0.7);
      const w3 = Math.sin((u + v) * 5) * 0.5;
      const h = Math.max(0, Math.min(255, Math.round(128 + (w1 + w2 + w3) * 42)));
      const idx = (y * size + x) * 4;
      data[idx] = h;
      data[idx + 1] = h;
      data[idx + 2] = h;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeBumpTex(canvas, maxAniso, 6, 6);
}

function createPlasterPair(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const { colorCanvas, cCtx, bumpCanvas, bCtx } = makeCanvasPair(size);

  cCtx.fillStyle = '#f5f3ef';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#a0a0a0';
  bCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(2107);
  for (let i = 0; i < 600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 14;
    const bright = rand() > 0.5;
    cCtx.fillStyle = bright ? '#ffffff' : '#dfd9cf';
    cCtx.globalAlpha = 0.14;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = bright ? '#c8c8c8' : '#787878';
    bCtx.globalAlpha = 0.18;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }
  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  return {
    color: finalizeColorTex(colorCanvas, maxAniso, 2, 2),
    bump: finalizeBumpTex(bumpCanvas, maxAniso, 2, 2),
  };
}

function createShinglePair(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const { colorCanvas, cCtx, bumpCanvas, bCtx } = makeCanvasPair(size);

  cCtx.fillStyle = '#e4e0da';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;
  const rand = makeSeededRand(4812);

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const tone = Math.floor(208 + rand() * 40);
      cCtx.fillStyle = `rgb(${tone},${tone - 2},${tone - 4})`;
      cCtx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);
      cCtx.fillStyle = 'rgba(0,0,0,0.22)';
      cCtx.fillRect(x, y + rowH - 3, colW, 3);

      const bVal = Math.floor(145 + rand() * 65);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);
      bCtx.fillStyle = '#2c2c2c';
      bCtx.fillRect(x, y + rowH - 3, colW, 3);
    }
  }

  return {
    color: finalizeColorTex(colorCanvas, maxAniso, 3, 3),
    bump: finalizeBumpTex(bumpCanvas, maxAniso, 3, 3),
  };
}

function createFabricPair(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const { colorCanvas, cCtx, bumpCanvas, bCtx } = makeCanvasPair(size);

  cCtx.fillStyle = '#efefef';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#9a9a9a';
  bCtx.fillRect(0, 0, size, size);

  const step = 4;
  for (let i = 0; i < size; i += step) {
    cCtx.fillStyle = i % (step * 2) === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.08)';
    cCtx.fillRect(i, 0, 2, size);
    cCtx.fillRect(0, i, size, 2);

    bCtx.fillStyle = i % (step * 2) === 0 ? 'rgba(235,235,235,0.38)' : 'rgba(65,65,65,0.38)';
    bCtx.fillRect(i, 0, 2, size);
    bCtx.fillRect(0, i, size, 2);
  }

  return {
    color: finalizeColorTex(colorCanvas, maxAniso, 3, 3),
    bump: finalizeBumpTex(bumpCanvas, maxAniso, 3, 3),
  };
}

function createLeatherPair(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const { colorCanvas, cCtx, bumpCanvas, bCtx } = makeCanvasPair(size);

  cCtx.fillStyle = '#e5dfd9';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#767676';
  bCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(6329);
  for (let i = 0; i < 1100; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.5 + rand() * 3.2;
    const bright = rand() > 0.35;
    cCtx.fillStyle = bright ? '#f7f3ee' : '#b8aea3';
    cCtx.globalAlpha = 0.28;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = bright ? '#d8d8d8' : '#404040';
    bCtx.globalAlpha = 0.42;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }
  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  return {
    color: finalizeColorTex(colorCanvas, maxAniso, 2, 2),
    bump: finalizeBumpTex(bumpCanvas, maxAniso, 2, 2),
  };
}

function createMetalPair(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const { colorCanvas, cCtx, bumpCanvas, bCtx } = makeCanvasPair(size);

  cCtx.fillStyle = '#eeeeee';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(8419);
  // Directional brushed hairline streaks
  for (let y = 0; y < size; y += 2) {
    const tone = Math.floor(222 + rand() * 30);
    cCtx.fillStyle = `rgb(${tone},${tone},${tone})`;
    cCtx.fillRect(0, y, size, 1.5);

    const bTone = Math.floor(110 + rand() * 55);
    bCtx.fillStyle = `rgb(${bTone},${bTone},${bTone})`;
    bCtx.fillRect(0, y, size, 1.5);
  }
  // Subtle panel seam & rivets
  cCtx.strokeStyle = 'rgba(0,0,0,0.12)';
  cCtx.lineWidth = 2;
  cCtx.strokeRect(2, 2, size - 4, size - 4);
  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 2;
  bCtx.strokeRect(2, 2, size - 4, size - 4);

  return {
    color: finalizeColorTex(colorCanvas, maxAniso, 2, 2),
    bump: finalizeBumpTex(bumpCanvas, maxAniso, 2, 2),
  };
}

function createFurPair(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const { colorCanvas, cCtx, bumpCanvas, bCtx } = makeCanvasPair(size);

  cCtx.fillStyle = '#ebebeb';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#858585';
  bCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(9923);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 5 + rand() * 9;
    const tilt = (rand() - 0.5) * 0.45;
    const light = rand() > 0.45;
    cCtx.strokeStyle = light ? '#ffffff' : '#bcbcbc';
    cCtx.lineWidth = 1.4;
    cCtx.globalAlpha = 0.34;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + tilt * len, y + len);
    cCtx.stroke();

    bCtx.strokeStyle = light ? '#eaeaea' : '#3a3a3a';
    bCtx.lineWidth = 1.5;
    bCtx.globalAlpha = 0.45;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + tilt * len, y + len);
    bCtx.stroke();
  }
  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  return {
    color: finalizeColorTex(colorCanvas, maxAniso, 2, 2),
    bump: finalizeBumpTex(bumpCanvas, maxAniso, 2, 2),
  };
}

function createScalesPair(maxAniso: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const { colorCanvas, cCtx, bumpCanvas, bCtx } = makeCanvasPair(size);

  cCtx.fillStyle = '#e5e5e5';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 10;
  const rowH = size / rows;
  const colW = size / cols;
  const rand = makeSeededRand(1473);

  for (let r = 0; r <= rows; r++) {
    const cy = r * rowH;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const cx = c * colW + offset;
      const shade = Math.floor(215 + rand() * 38);
      cCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      cCtx.beginPath();
      cCtx.arc(cx, cy, colW * 0.48, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.strokeStyle = 'rgba(0,0,0,0.18)';
      cCtx.lineWidth = 1.5;
      cCtx.stroke();

      const bShade = Math.floor(175 + rand() * 55);
      bCtx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
      bCtx.beginPath();
      bCtx.arc(cx, cy, colW * 0.46, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.strokeStyle = '#252525';
      bCtx.lineWidth = 2;
      bCtx.stroke();
    }
  }

  return {
    color: finalizeColorTex(colorCanvas, maxAniso, 2, 2),
    bump: finalizeBumpTex(bumpCanvas, maxAniso, 2, 2),
  };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(10, 14, 22, 0.72)');
  grad.addColorStop(0.55, 'rgba(10, 14, 22, 0.34)');
  grad.addColorStop(1, 'rgba(10, 14, 22, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterialPalette(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): MaterialPalette {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

  const stoneTex = createStoneColorTexture('#b5b0a2', '#7a7568', '#524e44', maxAniso, 2);
  const stoneTrimTex = createStoneColorTexture('#cfc9ba', '#90897a', '#686256', maxAniso, 1.5);
  const stoneBump = createStoneBumpTexture(maxAniso);

  const woodPair = createWoodPair(maxAniso);
  const terrainPair = createTerrainPair(maxAniso);
  const rockPair = createRockPair(maxAniso);
  const barkPair = createBarkPair(maxAniso);
  const foliagePair = createFoliagePair(maxAniso);
  const waterBump = createWaterBumpTexture(maxAniso);
  const plasterPair = createPlasterPair(maxAniso);
  const shinglePair = createShinglePair(maxAniso);
  const fabricPair = createFabricPair(maxAniso);
  const leatherPair = createLeatherPair(maxAniso);
  const metalPair = createMetalPair(maxAniso);
  const furPair = createFurPair(maxAniso);
  const scalesPair = createScalesPair(maxAniso);
  const shadowTex = createContactShadowTexture();

  const textures: SharedTextureSuite = {
    stone: stoneTex,
    stoneTrim: stoneTrimTex,
    stoneBump,
    wood: woodPair.color,
    woodBump: woodPair.bump,
    terrain: terrainPair.color,
    terrainBump: terrainPair.bump,
    rock: rockPair.color,
    rockBump: rockPair.bump,
    bark: barkPair.color,
    barkBump: barkPair.bump,
    foliage: foliagePair.color,
    foliageBump: foliagePair.bump,
    waterBump,
    plaster: plasterPair.color,
    plasterBump: plasterPair.bump,
    shingle: shinglePair.color,
    shingleBump: shinglePair.bump,
    fabric: fabricPair.color,
    fabricBump: fabricPair.bump,
    leather: leatherPair.color,
    leatherBump: leatherPair.bump,
    metal: metalPair.color,
    metalBump: metalPair.bump,
    fur: furPair.color,
    furBump: furPair.bump,
    scales: scalesPair.color,
    scalesBump: scalesPair.bump,
    shadow: shadowTex,
  };

  const allTextures: THREE.Texture[] = Object.values(textures);

  const terrain = new THREE.MeshStandardMaterial({
    map: textures.terrain,
    bumpMap: textures.terrainBump,
    bumpScale: 0.035,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.0,
  });

  const stonePrimary = new THREE.MeshStandardMaterial({
    map: textures.stone,
    bumpMap: textures.stoneBump,
    bumpScale: 0.045,
    color: 0xd6d1c4,
    roughness: 0.86,
    metalness: 0.04,
  });

  const stoneTrim = new THREE.MeshStandardMaterial({
    map: textures.stoneTrim,
    bumpMap: textures.stoneBump,
    bumpScale: 0.035,
    color: 0xe6e0d2,
    roughness: 0.72,
    metalness: 0.08,
  });

  const stoneMossy = new THREE.MeshStandardMaterial({
    map: textures.stone,
    bumpMap: textures.stoneBump,
    bumpScale: 0.05,
    color: 0x8ea187,
    roughness: 0.9,
    metalness: 0.02,
  });

  const timber = new THREE.MeshStandardMaterial({
    map: textures.wood,
    bumpMap: textures.woodBump,
    bumpScale: 0.035,
    roughness: 0.78,
    metalness: 0.03,
  });

  const water = new THREE.MeshPhysicalMaterial({
    color: 0x2b7a8a,
    bumpMap: textures.waterBump,
    bumpScale: 0.025,
    roughness: 0.12,
    metalness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.75 : 0.92,
    ior: 1.33,
    thickness: 0.8,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const foliage = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.foliage,
    bumpMap: textures.foliageBump,
    bumpScale: 0.028,
    roughness: 0.85,
    metalness: 0.0,
  });

  const bark = new THREE.MeshStandardMaterial({
    color: 0x5c4230,
    map: textures.bark,
    bumpMap: textures.barkBump,
    bumpScale: 0.05,
    roughness: 0.92,
    metalness: 0.0,
  });

  const rock = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.rock,
    bumpMap: textures.rockBump,
    bumpScale: 0.05,
    roughness: 0.88,
    metalness: 0.04,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd9a441,
    map: textures.metal,
    bumpMap: textures.metalBump,
    bumpScale: 0.015,
    roughness: 0.24,
    metalness: 0.88,
  });

  const shardCore = new THREE.MeshPhysicalMaterial({
    color: 0xffd166,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.65,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const deerLimestone = new THREE.MeshStandardMaterial({
    map: textures.stoneTrim,
    bumpMap: textures.stoneBump,
    bumpScale: 0.036,
    color: 0xe6e3d8,
    roughness: 0.76,
    metalness: 0.05,
  });

  const deerCedar = new THREE.MeshStandardMaterial({
    map: textures.wood,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    color: 0x7a5136,
    roughness: 0.86,
    metalness: 0.02,
  });

  const treeRedwood = new THREE.MeshStandardMaterial({
    map: textures.bark,
    bumpMap: textures.barkBump,
    bumpScale: 0.055,
    color: 0x4f3222,
    roughness: 0.94,
    metalness: 0.0,
  });

  const golemBasalt = new THREE.MeshStandardMaterial({
    map: textures.rock,
    bumpMap: textures.rockBump,
    bumpScale: 0.045,
    color: 0x2f2d34,
    roughness: 0.68,
    metalness: 0.2,
  });

  const golemSandstone = new THREE.MeshStandardMaterial({
    map: textures.stone,
    bumpMap: textures.stoneBump,
    bumpScale: 0.042,
    color: 0xd9b273,
    roughness: 0.88,
    metalness: 0.04,
  });

  const mushroomCap = new THREE.MeshStandardMaterial({
    color: 0xc93b3b,
    emissive: 0x450a0a,
    emissiveIntensity: 0.3,
    map: textures.scales,
    bumpMap: textures.scalesBump,
    bumpScale: 0.022,
    roughness: 0.58,
    metalness: 0.02,
  });

  const mushroomStem = new THREE.MeshStandardMaterial({
    color: 0xf3ead8,
    map: textures.bark,
    bumpMap: textures.barkBump,
    bumpScale: 0.018,
    roughness: 0.85,
    metalness: 0.0,
  });

  const reed = new THREE.MeshStandardMaterial({
    color: 0x4c7c48,
    map: textures.foliage,
    bumpMap: textures.foliageBump,
    bumpScale: 0.02,
    roughness: 0.88,
    metalness: 0.0,
  });

  const charTunic = new THREE.MeshStandardMaterial({
    color: 0x264b6e,
    map: textures.fabric,
    bumpMap: textures.fabricBump,
    bumpScale: 0.025,
    roughness: 0.82,
    metalness: 0.02,
  });

  const charCloak = new THREE.MeshStandardMaterial({
    color: 0xd95d39,
    map: textures.fabric,
    bumpMap: textures.fabricBump,
    bumpScale: 0.028,
    roughness: 0.86,
    metalness: 0.0,
  });

  const charLeather = new THREE.MeshStandardMaterial({
    color: 0x422b1d,
    map: textures.leather,
    bumpMap: textures.leatherBump,
    bumpScale: 0.03,
    roughness: 0.44,
    metalness: 0.08,
  });

  const charSkin = new THREE.MeshStandardMaterial({
    color: 0xe6b89c,
    map: textures.plaster,
    bumpMap: textures.plasterBump,
    bumpScale: 0.008,
    roughness: 0.68,
    metalness: 0.0,
  });

  const charVisor = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.3,
    roughness: 0.1,
    metalness: 0.2,
    clearcoat: 1.0,
  });

  const charPack = new THREE.MeshStandardMaterial({
    color: 0x6f7d5c,
    map: textures.leather,
    bumpMap: textures.leatherBump,
    bumpScale: 0.03,
    roughness: 0.88,
    metalness: 0.0,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: textures.shadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });

  const dust = new THREE.MeshBasicMaterial({
    color: 0xe2dfd5,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  const batBody = new THREE.MeshStandardMaterial({
    color: 0x362a42,
    map: textures.fur,
    bumpMap: textures.furBump,
    bumpScale: 0.028,
    roughness: 0.72,
    metalness: 0.08,
  });

  const batWing = new THREE.MeshStandardMaterial({
    color: 0x1d1626,
    map: textures.leather,
    bumpMap: textures.leatherBump,
    bumpScale: 0.022,
    roughness: 0.48,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });

  const batEye = new THREE.MeshBasicMaterial({
    color: 0xff4d4f,
  });

  const enemyEyeDark = new THREE.MeshBasicMaterial({
    color: 0x111827,
  });

  const enemyEyeYellow = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
  });

  const enemyWhite = new THREE.MeshStandardMaterial({
    color: 0xf5f2ea,
    map: textures.fur,
    bumpMap: textures.furBump,
    bumpScale: 0.02,
    roughness: 0.72,
    metalness: 0.02,
  });

  const enemyNose = new THREE.MeshStandardMaterial({
    color: 0x1e1b18,
    map: textures.leather,
    bumpMap: textures.leatherBump,
    bumpScale: 0.015,
    roughness: 0.3,
    metalness: 0.08,
  });

  const batHpBg = new THREE.MeshBasicMaterial({
    color: 0x111827,
    depthTest: true,
  });

  const batHpFill = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    depthTest: true,
  });

  const slashRing = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const fireballCore = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
  });

  const fireballShell = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.05,
    transparent: true,
    opacity: 0.72,
  });

  const expOrbCore = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
  });

  const expOrbGlow = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x0891b2,
    emissiveIntensity: 1.1,
    roughness: 0.18,
    metalness: 0.1,
    transparent: true,
    opacity: 0.72,
  });

  const coinGold = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xb45309,
    emissiveIntensity: 0.35,
    map: textures.metal,
    bumpMap: textures.metalBump,
    bumpScale: 0.015,
    roughness: 0.22,
    metalness: 0.88,
  });

  const magnetRed = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 0.45,
    map: textures.metal,
    bumpMap: textures.metalBump,
    bumpScale: 0.015,
    roughness: 0.32,
    metalness: 0.45,
  });

  const magnetSilver = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: textures.metal,
    bumpMap: textures.metalBump,
    bumpScale: 0.015,
    roughness: 0.2,
    metalness: 0.88,
  });

  const healCrystal = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.12,
  });

  const lootPouch = new THREE.MeshStandardMaterial({
    color: 0x8b5a2b,
    map: textures.leather,
    bumpMap: textures.leatherBump,
    bumpScale: 0.035,
    roughness: 0.82,
    metalness: 0.04,
  });

  const materials = [
    terrain,
    stonePrimary,
    stoneTrim,
    stoneMossy,
    timber,
    water,
    foliage,
    bark,
    rock,
    brass,
    shardCore,
    deerLimestone,
    deerCedar,
    treeRedwood,
    golemBasalt,
    golemSandstone,
    mushroomCap,
    mushroomStem,
    reed,
    charTunic,
    charCloak,
    charLeather,
    charSkin,
    charVisor,
    charPack,
    contactShadow,
    dust,
    batBody,
    batWing,
    batEye,
    enemyEyeDark,
    enemyEyeYellow,
    enemyWhite,
    enemyNose,
    batHpBg,
    batHpFill,
    slashRing,
    fireballCore,
    fireballShell,
    expOrbCore,
    expOrbGlow,
    coinGold,
    magnetRed,
    magnetSilver,
    healCrystal,
    lootPouch,
  ];

  return {
    textures,
    terrain,
    stonePrimary,
    stoneTrim,
    stoneMossy,
    timber,
    water,
    foliage,
    bark,
    rock,
    brass,
    shardCore,
    deerLimestone,
    deerCedar,
    treeRedwood,
    golemBasalt,
    golemSandstone,
    mushroomCap,
    mushroomStem,
    reed,
    charTunic,
    charCloak,
    charLeather,
    charSkin,
    charVisor,
    charPack,
    contactShadow,
    dust,
    batBody,
    batWing,
    batEye,
    enemyEyeDark,
    enemyEyeYellow,
    enemyWhite,
    enemyNose,
    batHpBg,
    batHpFill,
    slashRing,
    fireballCore,
    fireballShell,
    expOrbCore,
    expOrbGlow,
    coinGold,
    magnetRed,
    magnetSilver,
    healCrystal,
    lootPouch,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
