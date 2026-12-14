// Derives a 2D local preview model for the interactive SVG RingPreview
// Palette labels are dictionary keys (labelKey); callers pass `t` to resolve them (default: Vietnamese).
import { viT } from './designFormat';

export const MATERIAL_PALETTES = {
  'MAT-SILVER-925': {
    primary: '#D6D8DC',
    highlight: '#F3F4F6',
    shadow: '#9CA3AF',
    labelKey: 'material.silver925',
  },
  'MAT-COPPER': {
    primary: '#C86D51',
    highlight: '#F3A683',
    shadow: '#8C3D26',
    labelKey: 'material.copper',
  },
  'MAT-STAINLESS-STEEL': {
    primary: '#94A3B8',
    highlight: '#F1F5F9',
    shadow: '#475569',
    labelKey: 'material.steel316',
  },
  // Fallbacks for historical or legacy data
  'MAT-GOLD-14K': {
    primary: '#EAB308',
    highlight: '#FEF08A',
    shadow: '#CA8A04',
    labelKey: 'material.gold14',
  },
  'MAT-ROSE-GOLD-14K': {
    primary: '#E0A899',
    highlight: '#FCE7F3',
    shadow: '#B45309',
    labelKey: 'material.roseGold14',
  },
  'MAT-WHITE-GOLD-14K': {
    primary: '#E2E8F0',
    highlight: '#FFFFFF',
    shadow: '#64748B',
    labelKey: 'material.whiteGold14',
  },
};

export const SHAPE_STROKES = {
  'SHP-CLASSIC-ROUND': { strokeWidth: 14, style: 'round', labelKey: 'shape.classicRound' },
  'SHP-COMFORT-FIT': { strokeWidth: 18, style: 'comfort', labelKey: 'shape.comfortFit' },
  'SHP-TWISTED': { strokeWidth: 15, style: 'twisted', labelKey: 'shape.twisted' },
  'SHP-HAMMERED': { strokeWidth: 16, style: 'hammered', labelKey: 'shape.hammered' },
  'SHP-SINGLE-TWIST': { strokeWidth: 15, style: 'single-twist', labelKey: 'shape.singleTwist' },
  'SHP-WAVE': { strokeWidth: 15, style: 'wave', labelKey: 'shape.wave' },
  'SHP-BALL-PEEN': { strokeWidth: 16, style: 'ball-peen', labelKey: 'shape.ballPeen' },
  'SHP-FLAT-BAND': { strokeWidth: 14, style: 'flat', labelKey: 'shape.flatBand' },
};

export const GEMSTONE_PALETTES = {
  'GEM-CZ-WHITE-2MM': { fill: '#F8FAFC', stroke: '#94A3B8', glow: '#E2E8F0', labelKey: 'gem.czWhite' },
  'GEM-CZ-BLUE-2MM': { fill: '#38BDF8', stroke: '#0284C7', glow: '#BAE6FD', labelKey: 'gem.czBlue' },
  'GEM-CZ-RED-2MM': { fill: '#F43F5E', stroke: '#BE123C', glow: '#FECDD3', labelKey: 'gem.czRed' },
  'GEM-MOISSANITE-3MM': { fill: '#FFFFFF', stroke: '#6366F1', glow: '#C7D2FE', labelKey: 'gem.moissanite' },
};

export function materialCardBackground(palette) {
  if (!palette?.primary) return undefined;
  return `linear-gradient(120deg, ${palette.primary}85 0%, ${palette.primary}66 48%, rgba(255, 255, 255, 0) 82%)`;
}

/** Label of a palette entry, or the raw reference when the entry is unknown. */
export function materialLabel(reference, t = viT) {
  const entry = MATERIAL_PALETTES[reference];
  return entry ? t(entry.labelKey) : reference;
}

export function shapeLabel(reference, t = viT) {
  const entry = SHAPE_STROKES[reference];
  return entry ? t(entry.labelKey) : reference;
}

export function getRingCircumferenceMm(size) {
  const s = parseInt(size, 10);
  if (isNaN(s)) return 48;
  return s + 40; // Size 6 = 46mm, Size 10 = 50mm, Size 20 = 60mm, Size 29 = 69mm
}

export function getRingDiameterMm(size) {
  const circ = getRingCircumferenceMm(size);
  return (circ / Math.PI).toFixed(1);
}

export const MATERIAL_DENSITIES = {
  'MAT-SILVER-925': 10.36,
  'MAT-COPPER': 8.96,
  'MAT-STAINLESS-STEEL': 7.99,
  'MAT-GOLD-14K': 13.0,
  'MAT-ROSE-GOLD-14K': 13.0,
  'MAT-WHITE-GOLD-14K': 13.0,
};

export const BASE_WEIGHT_LIMIT_GRAMS = 3.0;
export const BASE_MATERIAL_PRICE_SILVER = 900000;
export const BASE_MATERIAL_PRICE_COPPER = 750000;
export const BASE_MATERIAL_PRICE_STEEL = 750000;

export const EXCESS_MATERIAL_PRICE_PER_GRAM = 120000;

// Legacy export compatibility
export const EXCESS_RATE_PER_GRAM_SILVER = 120000;
export const EXCESS_RATE_PER_GRAM_COPPER = 120000;
export const EXCESS_RATE_PER_GRAM_STEEL = 120000;

export function getBaseMaterialPrice(materialReference = 'MAT-SILVER-925') {
  if (materialReference === 'MAT-COPPER') return BASE_MATERIAL_PRICE_COPPER;
  if (materialReference === 'MAT-STAINLESS-STEEL') return BASE_MATERIAL_PRICE_STEEL;
  return BASE_MATERIAL_PRICE_SILVER;
}

export function calculateRingVolumeMm3(size, thicknessMm = 1.8, bandWidthMm = 3.5) {
  const P = getRingCircumferenceMm(size);
  const T = Number(thicknessMm) || 1.8;
  const W = Number(bandWidthMm) || 3.5;
  return (P + Math.PI * T) * T * W;
}

export function estimateRingWeightGrams(size, thicknessMm = 1.8, bandWidthMm = 3.5, materialReference = 'MAT-SILVER-925') {
  const volMm3 = calculateRingVolumeMm3(size, thicknessMm, bandWidthMm);
  const volCm3 = volMm3 / 1000.0;
  const density = MATERIAL_DENSITIES[materialReference] || 10.36;
  const weight = volCm3 * density;
  return Math.round(weight * 100) / 100;
}

export function estimateExcessMaterialCost(weightGrams, materialReference = 'MAT-SILVER-925') {
  const w = Number(weightGrams) || 0;
  if (w <= BASE_WEIGHT_LIMIT_GRAMS) return 0;
  const excess = w - BASE_WEIGHT_LIMIT_GRAMS;
  return Math.round(excess * EXCESS_MATERIAL_PRICE_PER_GRAM);
}

export function estimateTotalMaterialCost(weightGrams, materialReference = 'MAT-SILVER-925') {
  const basePrice = getBaseMaterialPrice(materialReference);
  const excessCost = estimateExcessMaterialCost(weightGrams, materialReference);
  return basePrice + excessCost;
}

export function estimate3dRingWeightGrams(size, sectors = [], materialReference = 'MAT-SILVER-925') {
  if (!sectors || sectors.length === 0) {
    return estimateRingWeightGrams(size, 1.8, 3.5, materialReference);
  }
  const P = getRingCircumferenceMm(size);
  const totalVolMm3 = sectors.reduce((sum, s) => {
    const T = Number(s.thicknessMm) || 1.8;
    const W = Number(s.bandWidthMm) || 3.5;
    return sum + (P + Math.PI * T) * T * W;
  }, 0);
  const volCm3 = (totalVolMm3 / sectors.length) / 1000.0;
  const density = MATERIAL_DENSITIES[materialReference] || 10.36;
  return Math.round(volCm3 * density * 100) / 100;
}

export function derive3dPreviewModel(draft, t = viT) {
  const matRef = draft?.materialReference || 'MAT-SILVER-925';
  const ringSize = String(draft?.ringSize || '10');
  const sectors = draft?.sectors?.length > 0
    ? draft.sectors
    : [{ sectorIndex: 0, bandWidthMm: 3.5, thicknessMm: 1.8, profileShape: 'domed', surfaceTexture: 'polished' }];
  const estimatedWeightGrams = estimate3dRingWeightGrams(ringSize, sectors, matRef);
  const excessWeightGrams = Math.max(0, Math.round((estimatedWeightGrams - BASE_WEIGHT_LIMIT_GRAMS) * 100) / 100);
  const baseMaterialPrice = getBaseMaterialPrice(matRef);
  const excessMaterialCost = estimateExcessMaterialCost(estimatedWeightGrams, matRef);
  const engravingItems = draft?.engraving?.enabled ? (draft.engraving.items || []) : [];
  const customImages = draft?.engraving?.customImages || [];
  const hasRoughTexture = sectors.some((s) =>
    ['hammered', 'ball-peen', 'knurled', 'ribbed'].includes(s.surfaceTexture),
  );
  const hasOuterEngraving = engravingItems.some((it) => it.placement === 'OUTER_BAND')
    || customImages.some((img) => img.placement === 'OUTER_BAND');

  const gemCounts = new Map();
  for (const c of (draft?.components || [])) {
    gemCounts.set(c.reference, Number(c.quantity) || 1);
  }
  const gemstoneGroups = Array.from(gemCounts.entries()).map(([reference, quantity]) => {
    const pal = GEMSTONE_PALETTES[reference] || GEMSTONE_PALETTES['GEM-CZ-WHITE-2MM'];
    return { reference, quantity, label: t(pal.labelKey) };
  });

  const avgThickness = Math.round((sectors.reduce((a, s) => a + (Number(s.thicknessMm) || 1.8), 0) / sectors.length) * 10) / 10;
  const avgBandWidth = Math.round((sectors.reduce((a, s) => a + (Number(s.bandWidthMm) || 3.5), 0) / sectors.length) * 10) / 10;

  return {
    renderMode: '3D',
    material: { ...(MATERIAL_PALETTES[matRef] || MATERIAL_PALETTES['MAT-SILVER-925']), label: materialLabel(matRef, t) },
    materialReference: matRef,
    ringSize,
    circumferenceMm: getRingCircumferenceMm(ringSize),
    diameterMm: getRingDiameterMm(ringSize),
    thicknessMm: avgThickness,
    bandWidthMm: avgBandWidth,
    sectorCount: sectors.length,
    sectors,
    gemstones3d: draft?.gemstones3d || [],
    gemstoneGroups,
    attachments: draft?.attachments || [],
    engravingItems,
    customImages,
    showSurfaceTextureWarning: hasRoughTexture && hasOuterEngraving,
    estimatedWeightGrams,
    excessWeightGrams,
    baseMaterialPrice,
    excessMaterialCost,
    totalMaterialCost: baseMaterialPrice + excessMaterialCost,
    standardEngravingCost: draft?.engraving?.enabled && engravingItems.length > 0 ? 80000 : 0,
    customImagesCost: customImages.length * 100000,
    previewImageUrl: draft?.previewImageUrl || null,
  };
}

export function calculateDefaultAngles(count) {
  if (count <= 0) return [];
  if (count === 1) return [270];
  const step = Math.min(22, 140 / (count - 1));
  const start = 270 - ((count - 1) * step) / 2;
  return Array.from({ length: count }, (_, i) => Math.round((start + i * step) * 10) / 10);
}

export function findNextAvailableAngle(existingPositions = [], stepDeg = 22, minSeparationDeg = 16) {
  const occupied = (existingPositions || []).map((p) => {
    const deg = typeof p === 'number' ? p : p?.angleDeg;
    return ((Number(deg || 0) % 360) + 360) % 360;
  });

  const isAngleFree = (candidate) => {
    const normCand = ((candidate % 360) + 360) % 360;
    return !occupied.some((ang) => {
      let diff = Math.abs(ang - normCand);
      if (diff > 180) diff = 360 - diff;
      return diff < minSeparationDeg;
    });
  };

  if (isAngleFree(270)) return 270;

  for (let step = 1; step <= 15; step++) {
    const right = (270 + step * stepDeg + 360) % 360;
    if (isAngleFree(right)) return right;
    const left = (270 - step * stepDeg + 360) % 360;
    if (isAngleFree(left)) return left;
  }
  return 270;
}

export function derivePreviewModel(draft, t = viT) {
  const withLabel = (entry) => ({ ...entry, label: t(entry.labelKey) });
  if (!draft) {
    return {
      material: withLabel(MATERIAL_PALETTES['MAT-SILVER-925']),
      shape: withLabel(SHAPE_STROKES['SHP-CLASSIC-ROUND']),
      ringSize: '8',
      circumferenceMm: 48,
      diameterMm: '15.3',
      thicknessMm: 1.8,
      bandWidthMm: 3.5,
      gemstones: [],
      attachments: [],
      engravingText: '',
      isNeutral: true,
    };
  }

  const material = withLabel(MATERIAL_PALETTES[draft.materialReference] || MATERIAL_PALETTES['MAT-SILVER-925']);
  const shape = withLabel(SHAPE_STROKES[draft.shapeReference] || SHAPE_STROKES['SHP-CLASSIC-ROUND']);

  const thicknessMm = typeof draft.thicknessMm === 'number'
    ? Math.min(3.0, Math.max(1.0, Math.round(draft.thicknessMm * 10) / 10))
    : 1.8;

  const bandWidthMm = typeof draft.bandWidthMm === 'number'
    ? Math.min(6.0, Math.max(1.5, Math.round(draft.bandWidthMm * 10) / 10))
    : 3.5;

  const ringSize = String(draft.ringSize || '8');
  const circumferenceMm = getRingCircumferenceMm(ringSize);
  const diameterMm = getRingDiameterMm(ringSize);

  const rawPositions = draft.gemstonePositions || [];
  const totalStonesNeeded = (draft.components || []).reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);
  const defaultAngles = calculateDefaultAngles(totalStonesNeeded);

  let angleIndex = 0;
  const stones = [];

  const gemstones = (draft.components || []).map((comp) => {
    const qty = Math.max(1, Number(comp.quantity) || 1);
    const palette = GEMSTONE_PALETTES[comp.reference];
    const { labelKey, ...paletteRest } = palette || {};
    const gemMeta = palette
      ? { ...paletteRest, label: t(labelKey) }
      : { fill: '#FFFFFF', stroke: '#94A3B8', glow: '#F1F5F9', label: comp.reference };

    for (let i = 0; i < qty; i++) {
      const stoneId = `gem-${comp.reference}-${i}`;
      const existingPos = rawPositions.find((p) => p.id === stoneId || (p.reference === comp.reference && p.index === i));
      let angleDeg = existingPos ? existingPos.angleDeg : (defaultAngles[angleIndex] ?? 270);
      angleIndex++;

      // Prevent overlap if multiple different stones share the exact same initial angle
      const isOverlapping = stones.some((s) => {
        let diff = Math.abs((((s.angleDeg % 360) + 360) % 360) - (((angleDeg % 360) + 360) % 360));
        if (diff > 180) diff = 360 - diff;
        return diff < 16;
      });
      if (isOverlapping) {
        angleDeg = findNextAvailableAngle(stones);
      }

      const rad = (angleDeg * Math.PI) / 180;
      const cx = Math.round((150 + 105 * Math.cos(rad)) * 10) / 10;
      const cy = Math.round((128 + 105 * Math.sin(rad)) * 10) / 10;

      stones.push({
        id: stoneId,
        reference: comp.reference,
        index: i,
        angleDeg,
        cx,
        cy,
        ...gemMeta,
      });
    }

    return {
      ...gemMeta,
      reference: comp.reference,
      quantity: qty,
      placement: comp.placement || 'CENTER',
    };
  });

  const attachments = (draft.attachments || []).map((att) => ({
    reference: att.reference,
    quantity: Number(att.quantity) || 1,
    placement: att.placement || 'OUTER_SURFACE',
  }));

  const engravingItems = draft.engraving?.enabled ? (draft.engraving.items || []) : [];
  let engravingText = '';
  if (draft.engraving?.enabled) {
    if (draft.engraving.text && draft.engraving.text.trim()) {
      engravingText = draft.engraving.text.trim();
    } else if (engravingItems.length > 0) {
      engravingText = engravingItems.map((it) => it.content).filter(Boolean).join(' | ');
    }
  }

  const standardEngravingCost = draft.engraving?.enabled && Boolean(engravingText) ? 80000 : 0;
  const customImages = draft.engraving?.customImages || [];
  const customImagesCost = customImages.length * 100000;
  const totalEngravingCost = standardEngravingCost + customImagesCost;

  const TEXTURED_SHAPES = ['SHP-HAMMERED', 'SHP-BALL-PEEN', 'SHP-SINGLE-TWIST', 'SHP-TWISTED', 'SHP-WAVE'];
  const isTexturedSurface = TEXTURED_SHAPES.includes(draft.shapeReference) ||
    Boolean(draft.sourceModelReference && (
      draft.sourceModelReference.includes('HAMMERED') ||
      draft.sourceModelReference.includes('TWIST') ||
      draft.sourceModelReference.includes('WAVE')
    ));

  const hasOuterEngraving = (
    draft.engraving?.enabled && (
      draft.engraving.placement === 'OUTER_BAND' ||
      engravingItems.some((it) => it.placement === 'OUTER_BAND')
    )
  ) || customImages.some((img) => img.placement === 'OUTER_BAND');

  const showSurfaceTextureWarning = hasOuterEngraving && isTexturedSurface;

  const estimatedWeightGrams = estimateRingWeightGrams(ringSize, thicknessMm, bandWidthMm, draft.materialReference);
  const excessWeightGrams = Math.max(0, Math.round((estimatedWeightGrams - BASE_WEIGHT_LIMIT_GRAMS) * 100) / 100);
  const excessMaterialCost = estimateExcessMaterialCost(estimatedWeightGrams, draft.materialReference);
  const baseMaterialPrice = getBaseMaterialPrice(draft.materialReference);
  const totalMaterialCost = baseMaterialPrice + excessMaterialCost;

  return {
    material,
    shape,
    ringSize,
    circumferenceMm,
    diameterMm,
    thicknessMm,
    bandWidthMm,
    estimatedWeightGrams,
    excessWeightGrams,
    excessMaterialCost,
    baseMaterialPrice,
    totalMaterialCost,
    gemstones,
    stones,
    attachments,
    engravingText,
    engravingItems,
    customImages,
    standardEngravingCost,
    customImagesCost,
    totalEngravingCost,
    isTexturedSurface,
    hasOuterEngraving,
    showSurfaceTextureWarning,
    isNeutral: false,
  };
}

/**
 * Classifies crafting difficulty score (1-10) formatted to 1 decimal place with notes & recommendations.
 * - 1.0 to 3.0: easy
 * - > 3.0 to 6.0: medium
 * - > 6.0 to 9.0: hard
 * - > 9.0: very hard (the user is advised to change the design)
 */
export function getDifficultyMeta(rawScore, t = viT) {
  const num = typeof rawScore === 'number' ? rawScore : parseFloat(rawScore);
  const score = isNaN(num) || num <= 0 ? 1.0 : num;
  const formattedScore = score.toFixed(1);

  if (score <= 3.0) {
    return {
      score: formattedScore,
      level: 'EASY',
      label: t('difficulty.EASY'),
      note: t('difficulty.EASY'),
      badgeColor: '#166534',
      badgeBg: '#dcfce7',
      isVeryHard: false,
      advice: null,
    };
  } else if (score <= 6.0) {
    return {
      score: formattedScore,
      level: 'MEDIUM',
      label: t('difficulty.MEDIUM'),
      note: t('difficulty.MEDIUM'),
      badgeColor: '#854d0e',
      badgeBg: '#fef3c7',
      isVeryHard: false,
      advice: null,
    };
  } else if (score <= 9.0) {
    return {
      score: formattedScore,
      level: 'HARD',
      label: t('difficulty.HARD'),
      note: t('difficulty.HARD'),
      badgeColor: '#c2410c',
      badgeBg: '#ffedd5',
      isVeryHard: false,
      advice: null,
    };
  } else if (score <= 11.0) {
    return {
      score: formattedScore,
      level: 'VERY_HARD',
      label: t('difficulty.VERY_HARD'),
      note: t('difficulty.veryHardNote'),
      badgeColor: '#b91c1c',
      badgeBg: '#fee2e2',
      isVeryHard: true,
      advice: t('difficulty.veryHardAdvice'),
    };
  } else {
    return {
      score: formattedScore,
      level: 'TOO_RISKY',
      label: 'Quá rủi ro',
      note: 'Mẫu nhẫn quá rủi ro để người dùng tự tay chế tạo',
      badgeColor: '#7f1d1d',
      badgeBg: '#fecaca',
      isVeryHard: true,
      isTooRisky: true,
      advice: 'Mẫu nhẫn quá rủi ro để người dùng tự tay chế tạo. Quý khách vui lòng chọn dịch vụ chế tác theo yêu cầu (Custom) để nghệ nhân hỗ trợ gia công chuyên nghiệp.',
    };
  }
}


