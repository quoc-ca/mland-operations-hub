import * as THREE from 'three';
import { PROFILE_SAMPLES, sampleProfile, evaluateOuterProfile, evaluateInnerProfile } from './profiles3d';

export const BLEND_HALF = 0.18;

export function smoothstep(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export function normalizeTheta(theta) {
  const twoPi = Math.PI * 2;
  return ((theta % twoPi) + twoPi) % twoPi;
}

export function sizeToInnerRadiusMm(ringSize) {
  const sizeNum = Number.parseInt(String(ringSize || '10'), 10);
  const safeSize = Number.isFinite(sizeNum) ? sizeNum : 10;
  const perimeterMm = safeSize + 40;
  return perimeterMm / (Math.PI * 2);
}

export function getStepsPerSector(sectorCount) {
  if (sectorCount <= 1) return 96;
  return Math.max(24, Math.ceil(192 / sectorCount));
}

function evalSectorCrossSection(innerRadius, sector) {
  const profile = sampleProfile(sector.profileShape);
  const thickness = Number(sector.thicknessMm) || 1.8;
  const bandWidth = Number(sector.bandWidthMm) || 3.5;
  const out = new Array(PROFILE_SAMPLES);
  for (let p = 0; p < PROFILE_SAMPLES; p++) {
    const pt = profile[p];
    out[p] = {
      r: innerRadius + pt.u * thickness,
      y: pt.v * bandWidth,
    };
  }
  return out;
}

export function evaluateRingSlice(sectorCount, sectorCrossSections, sliceIndex, stepsPerSector) {
  const N = sectorCount;
  const totalSlices = N * stepsPerSector;
  const sMod = ((sliceIndex % totalSlices) + totalSlices) % totalSlices;

  if (N === 1) return sectorCrossSections[0];

  const sectorIdx = Math.floor(sMod / stepsPerSector);
  const localT = (sMod - sectorIdx * stepsPerSector) / stepsPerSector;

  if (localT < BLEND_HALF) {
    const prevIdx = (sectorIdx - 1 + N) % N;
    const w = smoothstep((localT + BLEND_HALF) / (2 * BLEND_HALF));
    const a = sectorCrossSections[prevIdx];
    const b = sectorCrossSections[sectorIdx];
    const blended = new Array(PROFILE_SAMPLES);
    for (let p = 0; p < PROFILE_SAMPLES; p++) {
      blended[p] = {
        r: a[p].r * (1 - w) + b[p].r * w,
        y: a[p].y * (1 - w) + b[p].y * w,
      };
    }
    return blended;
  }

  if (localT > 1 - BLEND_HALF) {
    const nextIdx = (sectorIdx + 1) % N;
    const w = smoothstep((localT - (1 - BLEND_HALF)) / (2 * BLEND_HALF));
    const a = sectorCrossSections[sectorIdx];
    const b = sectorCrossSections[nextIdx];
    const blended = new Array(PROFILE_SAMPLES);
    for (let p = 0; p < PROFILE_SAMPLES; p++) {
      blended[p] = {
        r: a[p].r * (1 - w) + b[p].r * w,
        y: a[p].y * (1 - w) + b[p].y * w,
      };
    }
    return blended;
  }

  return sectorCrossSections[sectorIdx];
}

export function evalContinuousSurfaceSlice(config, theta, v, face = 'OUTER_BAND') {
  const sectors = config.sectors && config.sectors.length > 0
    ? config.sectors
    : [{ thicknessMm: 1.8, bandWidthMm: 3.5, profileShape: 'domed', surfaceTexture: 'polished' }];
  const N = sectors.length;
  const innerRadius = sizeToInnerRadiusMm(config.ringSize);
  const normTheta = normalizeTheta(theta);
  const clampedV = Math.max(-0.5, Math.min(0.5, v));

  const evalSingle = (idx) => {
    const sec = sectors[idx];
    const tMm = Number(sec.thicknessMm) || 1.8;
    const wMm = Number(sec.bandWidthMm) || 3.5;
    const pt = face === 'INNER_BAND'
      ? evaluateInnerProfile(sec.profileShape, clampedV)
      : evaluateOuterProfile(sec.profileShape, clampedV);
    return {
      r: innerRadius + pt.u * tMm,
      y: pt.v * wMm,
      bandWidthAtTheta: wMm,
      thicknessAtTheta: tMm,
    };
  };

  if (N === 1) return evalSingle(0);

  const sectorSpan = (Math.PI * 2) / N;
  const rawSector = normTheta / sectorSpan;
  const sectorIdx = Math.min(N - 1, Math.floor(rawSector));
  const localT = rawSector - sectorIdx;

  const blend = (a, b, w) => ({
    r: a.r * (1 - w) + b.r * w,
    y: a.y * (1 - w) + b.y * w,
    bandWidthAtTheta: a.bandWidthAtTheta * (1 - w) + b.bandWidthAtTheta * w,
    thicknessAtTheta: a.thicknessAtTheta * (1 - w) + b.thicknessAtTheta * w,
  });

  if (localT < BLEND_HALF) {
    const prevIdx = (sectorIdx - 1 + N) % N;
    const w = smoothstep((localT + BLEND_HALF) / (2 * BLEND_HALF));
    return blend(evalSingle(prevIdx), evalSingle(sectorIdx), w);
  }
  if (localT > 1 - BLEND_HALF) {
    const nextIdx = (sectorIdx + 1) % N;
    const w = smoothstep((localT - (1 - BLEND_HALF)) / (2 * BLEND_HALF));
    return blend(evalSingle(sectorIdx), evalSingle(nextIdx), w);
  }
  return evalSingle(sectorIdx);
}

export function buildRingGeometry(config) {
  const sectors = config.sectors && config.sectors.length > 0
    ? config.sectors
    : [{ thicknessMm: 1.8, bandWidthMm: 3.5, profileShape: 'domed', surfaceTexture: 'polished' }];
  const N = sectors.length;
  const K = getStepsPerSector(N);
  const S = N * K;
  const P = PROFILE_SAMPLES;
  const innerRadius = sizeToInnerRadiusMm(config.ringSize);

  const sectorCrossSections = sectors.map((sec) => evalSectorCrossSection(innerRadius, sec));

  const vCoords = new Float32Array(P + 1);
  {
    const refSlice = sectorCrossSections[0];
    let accum = 0;
    vCoords[0] = 0;
    for (let p = 1; p <= P; p++) {
      const prev = refSlice[p - 1];
      const curr = refSlice[p % P];
      accum += Math.hypot(curr.r - prev.r, curr.y - prev.y);
      vCoords[p] = accum;
    }
    const totalLen = accum > 0 ? accum : 1;
    for (let p = 0; p <= P; p++) {
      vCoords[p] = (vCoords[p] / totalLen) * 1.5;
    }
  }

  const cols = P + 1;
  const rows = S + 1;
  const vertexCount = rows * cols;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const uvRepeatU = 6.0;

  for (let s = 0; s <= S; s++) {
    const theta = (s / S) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const slice = evaluateRingSlice(N, sectorCrossSections, s, K);
    const uCoord = (s / S) * uvRepeatU;

    for (let p = 0; p <= P; p++) {
      const sample = slice[p % P];
      const vIdx = s * cols + p;
      positions[vIdx * 3] = sample.r * cosT;
      positions[vIdx * 3 + 1] = sample.y;
      positions[vIdx * 3 + 2] = sample.r * sinT;
      uvs[vIdx * 2] = uCoord;
      uvs[vIdx * 2 + 1] = vCoords[p];
    }
  }

  const totalIndices = S * P * 6;
  const indices = new Uint32Array(totalIndices);
  const geometry = new THREE.BufferGeometry();

  let writeOffset = 0;
  for (let sectorIdx = 0; sectorIdx < N; sectorIdx++) {
    const groupStart = writeOffset;
    const sStart = sectorIdx * K;
    const sEnd = sStart + K;

    for (let s = sStart; s < sEnd; s++) {
      for (let p = 0; p < P; p++) {
        const a = s * cols + p;
        const b = (s + 1) * cols + p;
        const c = (s + 1) * cols + (p + 1);
        const d = s * cols + (p + 1);

        indices[writeOffset++] = a;
        indices[writeOffset++] = b;
        indices[writeOffset++] = d;

        indices[writeOffset++] = b;
        indices[writeOffset++] = c;
        indices[writeOffset++] = d;
      }
    }
    geometry.addGroup(groupStart, writeOffset - groupStart, sectorIdx);
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();

  const normalAttr = geometry.getAttribute('normal');
  const normals = normalAttr.array;

  const averageNormalPair = (idxA, idxB) => {
    let nx = normals[idxA * 3] + normals[idxB * 3];
    let ny = normals[idxA * 3 + 1] + normals[idxB * 3 + 1];
    let nz = normals[idxA * 3 + 2] + normals[idxB * 3 + 2];
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-8) {
      nx /= len;
      ny /= len;
      nz /= len;
    }
    normals[idxA * 3] = nx;
    normals[idxA * 3 + 1] = ny;
    normals[idxA * 3 + 2] = nz;
    normals[idxB * 3] = nx;
    normals[idxB * 3 + 1] = ny;
    normals[idxB * 3 + 2] = nz;
  };

  for (let p = 0; p <= P; p++) averageNormalPair(p, S * cols + p);
  for (let s = 0; s <= S; s++) averageNormalPair(s * cols, s * cols + P);

  normalAttr.needsUpdate = true;
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();

  return geometry;
}

/**
 * Computes closed 3D cross-section boundary loops at each sector divider angle
 * (perpendicular to the XZ horizontal ring plane). Returns [] when sectorCount <= 1.
 */
export function buildSectorBoundaryLoops(config, offsetMm = 0.06) {
  const sectors = config?.sectors && config.sectors.length > 0
    ? config.sectors
    : [{ thicknessMm: 1.8, bandWidthMm: 3.5, profileShape: 'domed', surfaceTexture: 'polished' }];
  const N = sectors.length;
  if (N <= 1) return [];

  const K = getStepsPerSector(N);
  const P = PROFILE_SAMPLES;
  const innerRadius = sizeToInnerRadiusMm(config?.ringSize);
  const sectorCrossSections = sectors.map((sec) => evalSectorCrossSection(innerRadius, sec));

  const loops = [];
  for (let i = 0; i < N; i++) {
    const theta = (i / N) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const slice = evaluateRingSlice(N, sectorCrossSections, i * K, K);

    let sumR = 0;
    let sumY = 0;
    for (let p = 0; p < P; p++) {
      sumR += slice[p].r;
      sumY += slice[p].y;
    }
    const centerR = sumR / P;
    const centerY = sumY / P;

    const points = [];
    for (let p = 0; p <= P; p++) {
      const sample = slice[p % P];
      const dr = sample.r - centerR;
      const dy = sample.y - centerY;
      const len = Math.hypot(dr, dy) || 1;
      const rOut = sample.r + (dr / len) * offsetMm;
      const yOut = sample.y + (dy / len) * offsetMm;
      points.push(new THREE.Vector3(rOut * cosT, yOut, rOut * sinT));
    }

    loops.push({
      boundaryIndex: i,
      theta,
      points,
    });
  }

  return loops;
}
