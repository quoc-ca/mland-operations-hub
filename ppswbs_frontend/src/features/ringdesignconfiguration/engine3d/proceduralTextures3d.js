import * as THREE from 'three';

const MATERIAL_SPECS = {
  'MAT-SILVER-925': { color: 0xe6e9ef, metalness: 0.96 },
  'MAT-COPPER': { color: 0xd98a5f, metalness: 0.94 },
  'MAT-STAINLESS-STEEL': { color: 0xadb5bd, metalness: 0.91 },
};

const TEXTURE_SPECS = {
  polished: { roughness: 0.12, bumpScale: 0 },
  matte: { roughness: 0.58, bumpScale: 0.045 },
  brushed: { roughness: 0.34, bumpScale: 0.065 },
  hammered: { roughness: 0.22, bumpScale: 0.28 },
  'ball-peen': { roughness: 0.24, bumpScale: 0.30 },
  knurled: { roughness: 0.38, bumpScale: 0.24 },
  ribbed: { roughness: 0.28, bumpScale: 0.22 },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvasTexture(size, drawHeight) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const imgData = ctx.createImageData(size, size);
  drawHeight(imgData.data, size);
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function fillGray(data, idx, value01) {
  const v = Math.max(0, Math.min(255, Math.round(value01 * 255)));
  data[idx] = v;
  data[idx + 1] = v;
  data[idx + 2] = v;
  data[idx + 3] = 255;
}

function generateMatteTexture(size) {
  const rand = mulberry32(101);
  return createCanvasTexture(size, (data, s) => {
    for (let i = 0; i < s * s; i++) {
      fillGray(data, i * 4, 0.25 + rand() * 0.5);
    }
  });
}

function generateBrushedTexture(size) {
  const rand = mulberry32(202);
  const rowBase = new Float32Array(size);
  const rowAmp = new Float32Array(size);
  const rowPhase = new Float32Array(size);
  for (let y = 0; y < size; y++) {
    rowBase[y] = 0.35 + rand() * 0.35;
    rowAmp[y] = 0.08 + rand() * 0.14;
    rowPhase[y] = rand() * Math.PI * 2;
  }
  return createCanvasTexture(size, (data, s) => {
    for (let y = 0; y < s; y++) {
      const base = rowBase[y];
      const amp = rowAmp[y];
      const phase = rowPhase[y];
      for (let x = 0; x < s; x++) {
        const u = (x / s) * Math.PI * 2;
        const streak = base + amp * Math.sin(u * 2 + phase) + amp * 0.5 * Math.sin(u * 5 - phase * 1.7);
        fillGray(data, (y * s + x) * 4, streak);
      }
    }
  });
}

function generateHammeredTexture(size) {
  const rand = mulberry32(303);
  const gridN = 8;
  const pointsX = new Float32Array(gridN * gridN);
  const pointsY = new Float32Array(gridN * gridN);
  for (let gy = 0; gy < gridN; gy++) {
    for (let gx = 0; gx < gridN; gx++) {
      const idx = gy * gridN + gx;
      pointsX[idx] = gx + 0.15 + rand() * 0.7;
      pointsY[idx] = gy + 0.15 + rand() * 0.7;
    }
  }
  return createCanvasTexture(size, (data, s) => {
    for (let y = 0; y < s; y++) {
      const py = (y / s) * gridN;
      const cellY = Math.floor(py);
      for (let x = 0; x < s; x++) {
        const px = (x / s) * gridN;
        const cellX = Math.floor(px);
        let minDistSq = 99;
        for (let oy = -1; oy <= 1; oy++) {
          const ny = ((cellY + oy) % gridN + gridN) % gridN;
          const wrapY = cellY + oy - ny;
          for (let ox = -1; ox <= 1; ox++) {
            const nx = ((cellX + ox) % gridN + gridN) % gridN;
            const wrapX = cellX + ox - nx;
            const idx = ny * gridN + nx;
            const dx = pointsX[idx] + wrapX - px;
            const dy = pointsY[idx] + wrapY - py;
            const dSq = dx * dx + dy * dy;
            if (dSq < minDistSq) minDistSq = dSq;
          }
        }
        fillGray(data, (y * s + x) * 4, Math.min(1, Math.pow(minDistSq * 1.35, 0.85)));
      }
    }
  });
}

/**
 * Ball-peen texture (Búa bi): periodic spherical micro-crater indentations matching 2D SHP-BALL-PEEN.
 */
function generateBallPeenTexture(size) {
  const rand = mulberry32(404);
  const gridN = 12;
  const cx = new Float32Array(gridN * gridN);
  const cy = new Float32Array(gridN * gridN);
  const rad = new Float32Array(gridN * gridN);
  for (let gy = 0; gy < gridN; gy++) {
    for (let gx = 0; gx < gridN; gx++) {
      const idx = gy * gridN + gx;
      cx[idx] = gx + 0.2 + rand() * 0.6;
      cy[idx] = gy + 0.2 + rand() * 0.6;
      rad[idx] = 0.34 + rand() * 0.16;
    }
  }
  return createCanvasTexture(size, (data, s) => {
    for (let y = 0; y < s; y++) {
      const py = (y / s) * gridN;
      const cellY = Math.floor(py);
      for (let x = 0; x < s; x++) {
        const px = (x / s) * gridN;
        const cellX = Math.floor(px);
        let h = 0.86;
        for (let oy = -1; oy <= 1; oy++) {
          const ny = ((cellY + oy) % gridN + gridN) % gridN;
          const wrapY = cellY + oy - ny;
          for (let ox = -1; ox <= 1; ox++) {
            const nx = ((cellX + ox) % gridN + gridN) % gridN;
            const wrapX = cellX + ox - nx;
            const idx = ny * gridN + nx;
            const d = Math.hypot(cx[idx] + wrapX - px, cy[idx] + wrapY - py);
            const r = rad[idx];
            if (d < r) {
              const t = d / r;
              const crater = 0.18 + 0.68 * (t * t);
              if (crater < h) h = crater;
            }
          }
        }
        fillGray(data, (y * s + x) * 4, h);
      }
    }
  });
}

function generateKnurledTexture(size) {
  const freq = 14;
  return createCanvasTexture(size, (data, s) => {
    for (let y = 0; y < s; y++) {
      const v = y / s;
      for (let x = 0; x < s; x++) {
        const u = x / s;
        const a = Math.abs(Math.sin((u + v) * Math.PI * freq));
        const b = Math.abs(Math.sin((u - v) * Math.PI * freq));
        fillGray(data, (y * s + x) * 4, Math.pow(a * b, 0.65));
      }
    }
  });
}

function generateRibbedTexture(size) {
  const freq = 16;
  return createCanvasTexture(size, (data, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const u = x / s;
        fillGray(data, (y * s + x) * 4, 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * freq));
      }
    }
  });
}

export class ProceduralMaterialLibrary {
  constructor() {
    this.bumpCache = new Map();
    this.textureSize = 256;
  }

  getBumpMap(texture) {
    if (this.bumpCache.has(texture)) return this.bumpCache.get(texture) ?? null;

    let created = null;
    switch (texture) {
      case 'matte':
        created = generateMatteTexture(this.textureSize);
        break;
      case 'brushed':
        created = generateBrushedTexture(this.textureSize);
        break;
      case 'hammered':
        created = generateHammeredTexture(this.textureSize);
        break;
      case 'ball-peen':
        created = generateBallPeenTexture(this.textureSize);
        break;
      case 'knurled':
        created = generateKnurledTexture(this.textureSize);
        break;
      case 'ribbed':
        created = generateRibbedTexture(this.textureSize);
        break;
      default:
        created = null;
        break;
    }
    this.bumpCache.set(texture, created);
    return created;
  }

  createSectorMaterial(materialReference, surfaceTexture, { satinFinish = false } = {}) {
    const metal = MATERIAL_SPECS[materialReference] || MATERIAL_SPECS['MAT-SILVER-925'];
    const texSpec = TEXTURE_SPECS[surfaceTexture] || TEXTURE_SPECS.polished;
    let effectiveTex = surfaceTexture || 'polished';
    if (satinFinish && effectiveTex === 'polished') {
      effectiveTex = 'brushed';
    }
    const bumpMap = this.getBumpMap(effectiveTex);
    const roughness = satinFinish ? Math.max(texSpec.roughness, 0.42) : texSpec.roughness;
    const bumpScale = satinFinish ? Math.max(texSpec.bumpScale, 0.075) : texSpec.bumpScale;

    return new THREE.MeshStandardMaterial({
      color: metal.color,
      metalness: metal.metalness,
      roughness,
      bumpMap,
      bumpScale,
      envMapIntensity: satinFinish ? 0.95 : 1.15,
    });
  }

  dispose() {
    for (const tex of this.bumpCache.values()) {
      tex?.dispose();
    }
    this.bumpCache.clear();
  }
}
