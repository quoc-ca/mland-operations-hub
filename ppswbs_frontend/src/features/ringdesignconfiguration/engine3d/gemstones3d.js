import * as THREE from 'three';
import { evalContinuousSurfaceSlice, normalizeTheta } from './ringGeometry3d';
import { evaluateEngravingMinDistanceToGemstones, computeAutoFittedEngravingMetrics } from './engraving3d';

export const GEMSTONE_TOTAL_LIMIT = 10;
export const GEMSTONE_MIN_SPACING_MM = 5.0;
export const GEMSTONE_MAX_V_OFFSET = 0.34;

export const GEMSTONE_DIAMETER_BY_REF = {
  'GEM-CZ-WHITE-2MM': 2.0,
  'GEM-CZ-BLUE-2MM': 2.0,
  'GEM-CZ-RED-2MM': 2.0,
  'GEM-MOISSANITE-3MM': 3.0,
};

const GEMSTONE_MATERIAL_BY_REF = {
  'GEM-CZ-WHITE-2MM': { color: 0xf4f8ff, metalness: 0.15, roughness: 0.04, emissive: 0x111827 },
  'GEM-CZ-BLUE-2MM': { color: 0x1d4ed8, metalness: 0.12, roughness: 0.06, emissive: 0x05102e },
  'GEM-CZ-RED-2MM': { color: 0xc81d3a, metalness: 0.12, roughness: 0.06, emissive: 0x24040a },
  'GEM-MOISSANITE-3MM': { color: 0xeef6ff, metalness: 0.22, roughness: 0.02, emissive: 0x1e293b },
};

export function getGemstoneDiameterMm(reference) {
  return GEMSTONE_DIAMETER_BY_REF[reference] || 2.0;
}

export function evaluateOuterSurfacePoint(config, theta, vOffset) {
  const normTheta = normalizeTheta(theta);
  const clampedV = Math.max(-GEMSTONE_MAX_V_OFFSET, Math.min(GEMSTONE_MAX_V_OFFSET, vOffset));
  const center = evalContinuousSurfaceSlice(config, normTheta, clampedV, 'OUTER_BAND');
  const pos = new THREE.Vector3(
    center.r * Math.cos(normTheta),
    center.y,
    center.r * Math.sin(normTheta),
  );

  const dTheta = 0.002;
  const sThetaPlus = evalContinuousSurfaceSlice(config, normTheta + dTheta, clampedV, 'OUTER_BAND');
  const pThetaPlus = new THREE.Vector3(
    sThetaPlus.r * Math.cos(normTheta + dTheta),
    sThetaPlus.y,
    sThetaPlus.r * Math.sin(normTheta + dTheta),
  );

  const dV = 0.005;
  const sVPlus = evalContinuousSurfaceSlice(
    config,
    normTheta,
    Math.min(GEMSTONE_MAX_V_OFFSET, clampedV + dV),
    'OUTER_BAND',
  );
  const pVPlus = new THREE.Vector3(
    sVPlus.r * Math.cos(normTheta),
    sVPlus.y,
    sVPlus.r * Math.sin(normTheta),
  );

  const tangentTheta = pThetaPlus.sub(pos);
  const tangentV = pVPlus.sub(pos);
  const normal = new THREE.Vector3().crossVectors(tangentV, tangentTheta);
  const radialOut = new THREE.Vector3(Math.cos(normTheta), 0, Math.sin(normTheta));
  if (normal.lengthSq() < 1e-10) {
    normal.copy(radialOut);
  } else {
    normal.normalize();
    if (normal.dot(radialOut) < 0) normal.negate();
  }

  return {
    position: pos,
    normal,
    bandWidthAtTheta: center.bandWidthAtTheta,
  };
}

export function getMinDistanceToOtherGemstones(config, excludeGemId, theta, vOffset) {
  const candidate = evaluateOuterSurfacePoint(config, theta, vOffset).position;
  let minDist = Infinity;
  for (const gem of config.gemstones3d || []) {
    if (excludeGemId && gem.id === excludeGemId) continue;
    const otherPos = evaluateOuterSurfacePoint(config, gem.theta || 0, gem.vOffset || 0).position;
    const dist = candidate.distanceTo(otherPos);
    if (dist < minDist) minDist = dist;
  }
  return minDist;
}

export function getMinDistanceToOuterEngravings(config, theta, vOffset) {
  const candidatePos = evaluateOuterSurfacePoint(config, theta, vOffset).position;
  const outerEntries = [
    ...((config.engraving?.enabled ? config.engraving?.items : []) || [])
      .filter((it) => it.placement === 'OUTER_BAND')
      .map((item) => ({ item, isCustomImage: false })),
    ...(config.engraving?.customImages || [])
      .filter((img) => img.placement === 'OUTER_BAND')
      .map((item) => ({ item, isCustomImage: true })),
  ];

  let minDist = Infinity;
  for (const { item, isCustomImage } of outerEntries) {
    const metrics = computeAutoFittedEngravingMetrics(item, config, isCustomImage);
    const alpha = (metrics.rotationDeg * Math.PI) / 180;
    const cosA = Math.cos(alpha);
    const sinA = Math.sin(alpha);
    for (const gx of [-0.5, 0, 0.5]) {
      for (const gy of [-0.5, 0, 0.5]) {
        const lx = gx * metrics.effectiveWidthMm;
        const ly = gy * metrics.effectiveHeightMm;
        const rx = lx * cosA - ly * sinA;
        const ry = lx * sinA + ly * cosA;
        const sTheta = metrics.theta + rx / metrics.surfaceRadius;
        const sV = Math.max(-0.4, Math.min(0.4, metrics.clampedVOffset + ry / metrics.bandWidthAtTheta));
        const slice = evalContinuousSurfaceSlice(config, sTheta, sV, 'OUTER_BAND');
        const qPos = new THREE.Vector3(slice.r * Math.cos(sTheta), slice.y, slice.r * Math.sin(sTheta));
        const d = candidatePos.distanceTo(qPos);
        if (d < minDist) minDist = d;
      }
    }
  }
  return minDist;
}

export function isGemstonePositionValid(config, excludeGemId, theta, vOffset) {
  const minGemDist = getMinDistanceToOtherGemstones(config, excludeGemId, theta, vOffset);
  if (minGemDist < GEMSTONE_MIN_SPACING_MM - 1e-4) return false;
  const minEngDist = getMinDistanceToOuterEngravings(config, theta, vOffset);
  return minEngDist >= GEMSTONE_MIN_SPACING_MM - 1e-4;
}

export function findViolatingGemstoneIds(config) {
  const violating = new Set();
  const gems = config.gemstones3d || [];
  const positions = gems.map((g) => ({
    id: g.id,
    pos: evaluateOuterSurfacePoint(config, g.theta || 0, g.vOffset || 0).position,
  }));

  for (let i = 0; i < positions.length; i++) {
    for (let j = i + 1; j < positions.length; j++) {
      if (positions[i].pos.distanceTo(positions[j].pos) < GEMSTONE_MIN_SPACING_MM - 1e-4) {
        violating.add(positions[i].id);
        violating.add(positions[j].id);
      }
    }
    if (getMinDistanceToOuterEngravings(config, gems[i].theta || 0, gems[i].vOffset || 0) < GEMSTONE_MIN_SPACING_MM - 1e-4) {
      violating.add(gems[i].id);
    }
  }
  return violating;
}

export function findNextValidGemstoneSlot(config) {
  const angularSteps = 36;
  const vLayers = [0, 0.18, -0.18, 0.3, -0.3];
  for (const vOffset of vLayers) {
    for (let i = 0; i < angularSteps; i++) {
      const theta = (i / angularSteps) * Math.PI * 2;
      if (isGemstonePositionValid(config, null, theta, vOffset)) {
        return { theta, vOffset };
      }
    }
  }
  return null;
}

export function findValidOuterEngravingSlot(config, item, isCustomImage = false) {
  const angularSteps = 24;
  for (let i = 0; i < angularSteps; i++) {
    const theta = ((i / angularSteps) * Math.PI * 2 + Math.PI) % (Math.PI * 2);
    const candidate = {
      ...item,
      placement: 'OUTER_BAND',
      transform: { ...(item.transform || {}), theta, vOffset: 0 },
    };
    if (evaluateEngravingMinDistanceToGemstones(candidate, config, isCustomImage) >= GEMSTONE_MIN_SPACING_MM - 1e-4) {
      return { theta, vOffset: 0 };
    }
  }
  return null;
}

export function worldPointToSurfaceCoords(config, worldPoint) {
  const theta = normalizeTheta(Math.atan2(worldPoint.z, worldPoint.x));
  const { bandWidthAtTheta } = evaluateOuterSurfacePoint(config, theta, 0);
  const rawV = bandWidthAtTheta > 0 ? worldPoint.y / bandWidthAtTheta : 0;
  const vOffset = Math.max(-GEMSTONE_MAX_V_OFFSET, Math.min(GEMSTONE_MAX_V_OFFSET, rawV));
  return { theta, vOffset };
}

export function createRoundBrilliantGeometry(diameterMm = 2.0) {
  const radius = diameterMm / 2;
  const tableRadius = radius * 0.56;
  const crownHeight = diameterMm >= 3.0 ? 0.55 : 0.4;
  const pavilionDepth = diameterMm >= 3.0 ? -0.9 : -0.65;
  const profile = [
    new THREE.Vector2(0, pavilionDepth),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(tableRadius, crownHeight),
    new THREE.Vector2(0, crownHeight),
  ];
  const geo = new THREE.LatheGeometry(profile, 16);
  geo.computeVertexNormals();
  return geo;
}

export function createSelectionHaloGeometry(diameterMm = 2.0) {
  const rIn = diameterMm * 0.61;
  const rOut = diameterMm * 0.72;
  const geo = new THREE.RingGeometry(rIn, rOut, 32);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function createGemstoneMaterial(reference) {
  const spec = GEMSTONE_MATERIAL_BY_REF[reference] || GEMSTONE_MATERIAL_BY_REF['GEM-CZ-WHITE-2MM'];
  return new THREE.MeshStandardMaterial({
    color: spec.color,
    metalness: spec.metalness,
    roughness: spec.roughness,
    emissive: spec.emissive,
    flatShading: true,
    envMapIntensity: 1.6,
  });
}

const UP_Y = new THREE.Vector3(0, 1, 0);

export function computeGemstoneTransform(config, gem) {
  const { position, normal } = evaluateOuterSurfacePoint(config, gem.theta || 0, gem.vOffset || 0);
  const offsetPos = position.clone().addScaledVector(normal, 0.02);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(UP_Y, normal);
  return { position: offsetPos, quaternion };
}
