import * as THREE from 'three';
import { evalContinuousSurfaceSlice, normalizeTheta } from './ringGeometry3d';

export const ENGRAVING_MIN_SPACING_MM = 5.0;
export const ENGRAVING_MAX_V = 0.40;
export const ENGRAVING_SAFE_HEIGHT_RATIO = 0.78;
export const ENGRAVING_OFFSET_MM = 0.05;

export function estimateTextAspectRatio(content) {
  const safe = String(content || '★').trim() || '★';
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.font = '600 44px "Inter", "Segoe UI", system-ui, sans-serif';
      const w = ctx.measureText(safe).width;
      return Math.max(1.1, w / 44);
    }
  }
  return Math.max(1.1, safe.length * 0.62);
}

export function getBaseEngravingDimensions(item, isCustomImage = false) {
  if (isCustomImage) {
    return { widthMm: 2.6, heightMm: 2.6 };
  }
  const h0 = 1.8;
  const ratio = estimateTextAspectRatio(item?.content);
  const w0 = Math.min(14.0, Math.max(2.2, ratio * h0));
  return { widthMm: w0, heightMm: h0 };
}

/**
 * Computes auto-fitted mm dimensions and clamped vOffset on the target ring wall
 * so rotated or wide engravings automatically scale down to fit inside 0.78 * H(theta)
 * and NEVER overflow |v| > 0.40 onto the opposite face.
 */
export function computeAutoFittedEngravingMetrics(item, config, isCustomImage = false) {
  const transform = item?.transform || {};
  const theta = normalizeTheta(Number(transform.theta) || 0);
  const requestedV = Number(transform.vOffset) || 0;
  const rotationDeg = Number(transform.rotationDeg) || 0;
  const requestedScale = Math.max(0.4, Math.min(2.0, Number(transform.scale) || 1.0));
  const face = item?.placement === 'OUTER_BAND' ? 'OUTER_BAND' : 'INNER_BAND';

  const slice = evalContinuousSurfaceSlice(config, theta, 0, face);
  const bandWidthAtTheta = slice.bandWidthAtTheta || 3.5;
  const surfaceRadius = Math.max(1.0, slice.r);
  const { widthMm: baseWidthMm, heightMm: baseHeightMm } = getBaseEngravingDimensions(item, isCustomImage);

  const alpha = (rotationDeg * Math.PI) / 180;
  const ws = baseWidthMm * requestedScale;
  const hs = baseHeightMm * requestedScale;
  const hProj = ws * Math.abs(Math.sin(alpha)) + hs * Math.abs(Math.cos(alpha));
  const hSafe = ENGRAVING_SAFE_HEIGHT_RATIO * bandWidthAtTheta;

  let autoResized = false;
  let effectiveScale = requestedScale;
  let effectiveWidthMm = ws;
  let effectiveHeightMm = hs;
  let hProjEff = hProj;

  if (hProj > hSafe && hProj > 1e-6) {
    const kFit = hSafe / hProj;
    effectiveScale = requestedScale * kFit;
    effectiveWidthMm = ws * kFit;
    effectiveHeightMm = hs * kFit;
    hProjEff = hSafe;
    autoResized = true;
  }

  const maxCenterV = Math.max(0, ENGRAVING_MAX_V - hProjEff / (2 * bandWidthAtTheta));
  const clampedVOffset = Math.max(-maxCenterV, Math.min(maxCenterV, requestedV));

  return {
    theta,
    rotationDeg,
    requestedScale,
    effectiveScale,
    effectiveWidthMm,
    effectiveHeightMm,
    bandWidthAtTheta,
    surfaceRadius,
    clampedVOffset,
    autoResized,
    face,
  };
}

/**
 * Evaluates minimum 3D Euclidean distance from an OUTER_BAND engraving's 3x3 sample grid
 * to all placed outer gemstones. Returns Infinity for INNER_BAND items or if no stones.
 */
export function evaluateEngravingMinDistanceToGemstones(item, config, isCustomImage = false) {
  if ((item?.placement || 'INNER_BAND') !== 'OUTER_BAND') {
    return Infinity;
  }
  const gems = config.gemstones3d || [];
  if (gems.length === 0) return Infinity;

  const metrics = computeAutoFittedEngravingMetrics(item, config, isCustomImage);
  const alpha = (metrics.rotationDeg * Math.PI) / 180;
  const cosA = Math.cos(alpha);
  const sinA = Math.sin(alpha);
  const grid = [-0.5, 0, 0.5];

  const evalOuterVec = (th, vOff) => {
    const cv = Math.max(-ENGRAVING_MAX_V, Math.min(ENGRAVING_MAX_V, vOff));
    const s = evalContinuousSurfaceSlice(config, th, cv, 'OUTER_BAND');
    return new THREE.Vector3(s.r * Math.cos(th), s.y, s.r * Math.sin(th));
  };

  let minDist = Infinity;
  for (const gem of gems) {
    const gemTheta = normalizeTheta(Number(gem.theta) || 0);
    const gemV = Math.max(-0.34, Math.min(0.34, Number(gem.vOffset) || 0));
    const gemSlice = evalContinuousSurfaceSlice(config, gemTheta, gemV, 'OUTER_BAND');
    const gemPos = new THREE.Vector3(
      gemSlice.r * Math.cos(gemTheta),
      gemSlice.y,
      gemSlice.r * Math.sin(gemTheta),
    );

    for (const gx of grid) {
      for (const gy of grid) {
        const lx = gx * metrics.effectiveWidthMm;
        const ly = gy * metrics.effectiveHeightMm;
        const rx = lx * cosA - ly * sinA;
        const ry = lx * sinA + ly * cosA;
        const sTheta = metrics.theta + rx / metrics.surfaceRadius;
        const sV = metrics.clampedVOffset + ry / metrics.bandWidthAtTheta;
        const samplePos = evalOuterVec(sTheta, sV);
        const d = gemPos.distanceTo(samplePos);
        if (d < minDist) minDist = d;
      }
    }
  }
  return minDist;
}

export function isOuterEngravingPositionValid(item, config, isCustomImage = false) {
  if ((item?.placement || 'INNER_BAND') !== 'OUTER_BAND') return true;
  return evaluateEngravingMinDistanceToGemstones(item, config, isCustomImage) >= ENGRAVING_MIN_SPACING_MM - 1e-4;
}

function createTextEngravingTexture(item, isSelected, hasConflict) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (isSelected || hasConflict) {
      ctx.strokeStyle = hasConflict ? 'rgba(239, 68, 68, 0.92)' : 'rgba(251, 191, 36, 0.92)';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
    }

    const label = String(item?.content || '');
    ctx.fillStyle = hasConflict ? 'rgba(220, 38, 38, 0.95)' : 'rgba(30, 34, 42, 0.92)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let fontSize = 96;
    ctx.font = `700 ${fontSize}px "Inter", "Segoe UI", sans-serif`;
    while (fontSize > 28 && ctx.measureText(label).width > canvas.width - 36) {
      fontSize -= 6;
      ctx.font = `700 ${fontSize}px "Inter", "Segoe UI", sans-serif`;
    }
    ctx.fillText(label, canvas.width / 2, canvas.height / 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const loadedImageCache = new Map();

function drawEtchedImageToCanvas(img, imgItem, ctx, isSelected, hasConflict, tex, onReady) {
  if (!ctx) return;
  ctx.clearRect(0, 0, 160, 160);
  ctx.drawImage(img, 0, 0, 160, 160);
  try {
    const imgData = ctx.getImageData(0, 0, 160, 160);
    const d = imgData.data;
    const contrast = Number.isFinite(imgItem?.contrast) ? imgItem.contrast : 50;
    const factor = (contrast - 50) * 0.02 + 1;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 20) continue;
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const adj = Math.max(0, Math.min(255, (lum - 128) * factor + 128));
      if (adj < 145) {
        d[i] = 28;
        d[i + 1] = 32;
        d[i + 2] = 40;
        d[i + 3] = Math.round(235 * (1 - adj / 180));
      } else {
        d[i + 3] = 0;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Cross-origin fallback: draw as-is
  }
  if (isSelected || hasConflict) {
    ctx.strokeStyle = hasConflict ? 'rgba(239, 68, 68, 0.95)' : 'rgba(251, 191, 36, 0.95)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 156, 156);
  }
  tex.needsUpdate = true;
  onReady?.();
}

function createImageEngravingTexture(imgItem, isSelected, hasConflict, onReady, resolveImageUrl) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const drawFrame = () => {
    if (!ctx) return;
    if (isSelected || hasConflict) {
      ctx.strokeStyle = hasConflict ? 'rgba(239, 68, 68, 0.95)' : 'rgba(251, 191, 36, 0.95)';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, 156, 156);
    }
    tex.needsUpdate = true;
    onReady?.();
  };

  const src = imgItem?.previewDataUrl || imgItem?.processedPreviewReference || imgItem?.imageUrl;
  const cachedImg = src ? loadedImageCache.get(src) : null;
  if (cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0) {
    drawEtchedImageToCanvas(cachedImg, imgItem, ctx, isSelected, hasConflict, tex, onReady);
    return tex;
  }

  if (ctx) {
    ctx.fillStyle = 'rgba(40, 45, 55, 0.25)';
    ctx.fillRect(0, 0, 160, 160);
    drawFrame();
  }

  if (src && typeof Image !== 'undefined') {
    const img = new Image();
    const isExternalHttp = /^https?:\/\//i.test(src) && (typeof window === 'undefined' || !src.startsWith(window.location.origin));
    if (isExternalHttp) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      loadedImageCache.set(src, img);
      drawEtchedImageToCanvas(img, imgItem, ctx, isSelected, hasConflict, tex, onReady);
    };
    const isProtectedApiUrl =
      typeof src === 'string' &&
      (src.startsWith('/api/') ||
        (typeof window !== 'undefined' && src.startsWith(`${window.location.origin}/api/`)));
    if (isProtectedApiUrl && typeof resolveImageUrl === 'function') {
      Promise.resolve(resolveImageUrl(src))
        .then((resolvedSrc) => {
          if (resolvedSrc) img.src = resolvedSrc;
        })
        .catch(() => {});
    } else {
      img.src = src;
    }
  }

  return tex;
}

/**
 * Builds a single-face curved decal mesh projected onto either OUTER_BAND or INNER_BAND.
 * Guaranteed single-face isolation: clamps vertices within |v| <= 0.40 and orients facing
 * exclusively outward (OUTER_BAND) or inward toward the ring center (INNER_BAND).
 */
export function buildEngravingDecalGeometry(item, config, isCustomImage = false) {
  const metrics = computeAutoFittedEngravingMetrics(item, config, isCustomImage);
  const segX = 16;
  const segY = 20;
  const cols = segX + 1;
  const rows = segY + 1;

  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const alpha = (metrics.rotationDeg * Math.PI) / 180;
  const cosA = Math.cos(alpha);
  const sinA = Math.sin(alpha);
  const isInner = metrics.face === 'INNER_BAND';

  for (let iy = 0; iy < rows; iy++) {
    const ty = iy / segY; // 0 (bottom) -> 1 (top)
    const ly = (ty - 0.5) * metrics.effectiveHeightMm;
    for (let ix = 0; ix < cols; ix++) {
      const tx = ix / segX; // 0 (left) -> 1 (right)
      const lx = (tx - 0.5) * metrics.effectiveWidthMm;
      const rx = lx * cosA - ly * sinA;
      const ry = lx * sinA + ly * cosA;

      const sTheta = isInner
        ? metrics.theta + rx / metrics.surfaceRadius
        : metrics.theta - rx / metrics.surfaceRadius;
      const sV = Math.max(
        -ENGRAVING_MAX_V,
        Math.min(ENGRAVING_MAX_V, metrics.clampedVOffset + ry / metrics.bandWidthAtTheta),
      );
      const slice = evalContinuousSurfaceSlice(config, sTheta, sV, metrics.face);
      const r = isInner ? slice.r - ENGRAVING_OFFSET_MM : slice.r + ENGRAVING_OFFSET_MM;

      const vIdx = iy * cols + ix;
      positions[vIdx * 3] = r * Math.cos(sTheta);
      positions[vIdx * 3 + 1] = slice.y;
      positions[vIdx * 3 + 2] = r * Math.sin(sTheta);

      uvs[vIdx * 2] = tx;
      uvs[vIdx * 2 + 1] = ty;
    }
  }

  const indices = [];
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = (iy + 1) * cols + ix;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, metrics };
}

export function createEngravingDecalMesh(item, config, { isCustomImage = false, isSelected = false, hasConflict = false, onReady, resolveImageUrl = null } = {}) {
  const { geo, metrics } = buildEngravingDecalGeometry(item, config, isCustomImage);

  const texture = isCustomImage
    ? createImageEngravingTexture(item, isSelected, hasConflict, onReady, resolveImageUrl)
    : createTextEngravingTexture(item, isSelected, hasConflict);

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.FrontSide,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.userData.engravingKey = `${isCustomImage ? 'image' : 'item'}:${item.id}`;
  mesh.userData.engravingId = item.id;
  mesh.userData.isCustomImage = isCustomImage;
  mesh.userData.placement = metrics.face;
  return { mesh, metrics };
}
