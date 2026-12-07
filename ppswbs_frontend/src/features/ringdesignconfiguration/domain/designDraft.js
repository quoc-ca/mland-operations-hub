// Feature-012 Draft domain logic and normalization
import { viT } from './designFormat';
import { findViolatingGemstoneIds } from '../engine3d/gemstones3d';
import { isOuterEngravingPositionValid } from '../engine3d/engraving3d';

export const ROUGH_3D_TEXTURES = new Set(['hammered', 'ball-peen', 'knurled', 'ribbed']);

export function resolveFallbackShapeForSector(sector) {
  if (!sector) return 'SHP-CLASSIC-ROUND';
  if (sector.surfaceTexture === 'ball-peen') return 'SHP-BALL-PEEN';
  if (sector.surfaceTexture === 'hammered') return 'SHP-HAMMERED';
  if (sector.profileShape === 'flat') return 'SHP-FLAT-BAND';
  if (sector.profileShape === 'comfort') return 'SHP-COMFORT-FIT';
  return 'SHP-CLASSIC-ROUND';
}

export function createDefault3dDraft(packageReference = '') {
  return {
    renderMode: '3D',
    packageReference,
    sourceModelReference: null,
    materialReference: 'MAT-SILVER-925',
    shapeReference: 'SHP-CLASSIC-ROUND',
    ringSize: '10',
    sectorCount: 1,
    sectors: [
      {
        sectorIndex: 0,
        bandWidthMm: 3.5,
        thicknessMm: 1.8,
        profileShape: 'domed',
        surfaceTexture: 'polished',
      },
    ],
    components: [],
    gemstones3d: [],
    attachments: [],
    engraving: {
      enabled: false,
      text: '',
      placement: 'INNER_BAND',
      items: [],
      customImages: [],
    },
    previewImageUrl: null,
  };
}

export function createDefaultDraft(packageReference = '', sourceModel = null) {
  if (sourceModel) {
    return {
      packageReference,
      sourceModelReference: sourceModel.modelReference || null,
      materialReference: sourceModel.materialReference || 'MAT-SILVER-925',
      shapeReference: sourceModel.shapeReference || 'SHP-CLASSIC-ROUND',
      ringSize: sourceModel.ringSize ? String(sourceModel.ringSize) : '8',
      thicknessMm: Number(sourceModel.thicknessMm) || 1.8,
      bandWidthMm: Number(sourceModel.bandWidthMm) || 3.5,
      components: sourceModel.defaultComponents?.components || (Array.isArray(sourceModel.defaultComponents) ? sourceModel.defaultComponents : []),
      attachments: sourceModel.defaultComponents?.attachments || (Array.isArray(sourceModel.defaultAttachments) ? sourceModel.defaultAttachments : []),
      gemstonePositions: sourceModel.defaultComponents?.gemstonePositions || [],
      engraving: {
        enabled: false,
        text: '',
        placement: 'INNER_BAND',
        items: [],
        customImages: [],
      },
    };
  }

  return {
    packageReference,
    sourceModelReference: null,
    materialReference: 'MAT-SILVER-925',
    shapeReference: 'SHP-CLASSIC-ROUND',
    ringSize: '8',
    thicknessMm: 1.8,
    bandWidthMm: 3.5,
    components: [],
    attachments: [],
    gemstonePositions: [],
    engraving: {
      enabled: false,
      text: '',
      placement: 'INNER_BAND',
      items: [],
      customImages: [],
    },
  };
}

export function validateDraftClient(draft, t = viT) {
  const errors = {};

  if (!draft.packageReference) {
    errors.packageReference = t('validation.package');
  }
  if (!draft.materialReference) {
    errors.materialReference = t('validation.material');
  }
  if (!draft.shapeReference) {
    errors.shapeReference = t('validation.shape');
  }
  if (!draft.ringSize) {
    errors.ringSize = t('validation.size');
  }

  const totalGemstones = (draft.components || []).reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);
  if (totalGemstones > 10) {
    errors.components = t('validation.gemstones');
  }

  const customImages = draft.engraving?.customImages || [];
  if (customImages.length > 2) {
    errors.customImages = t('validation.images');
  }

  customImages.forEach((img, idx) => {
    if (img.contrast !== undefined && (img.contrast < 0 || img.contrast > 100)) {
      errors[`customImage_contrast_${idx}`] = t('validation.contrast');
      if (!errors.customImages) {
        errors.customImages = t('validation.imageContrast');
      }
    }
    if (img.sharpness !== undefined && (img.sharpness < 0 || img.sharpness > 100)) {
      errors[`customImage_sharpness_${idx}`] = t('validation.sharpness');
      if (!errors.customImages) {
        errors.customImages = t('validation.imageSharpness');
      }
    }
  });

  if (draft.engraving?.enabled) {
    const items = draft.engraving.items || [];
    const textItems = items.filter((it) => (it.type || 'TEXT').toUpperCase() !== 'SYMBOL');
    const symbolItems = items.filter((it) => (it.type || 'TEXT').toUpperCase() === 'SYMBOL');

    if (items.length > 2) {
      errors.engravingText = t('validation.engravingItems');
      if (textItems.length > 2) {
        errors.engravingText = t('validation.engravingTextItems');
      }
      if (symbolItems.length > 2) {
        errors.engravingSymbol = t('validation.engravingSymbolItems');
      }
    }

    if (items.length > 0) {
      const emptyItem = items.find((it) => !it.content || it.content.trim().length === 0);
      if (emptyItem) {
        errors.engravingText = t('validation.engravingEmpty');
      }
      const tooLongItem = items.find((it) => it.content && it.content.length > 50);
      if (tooLongItem) {
        errors.engravingText = t('validation.engravingItemLong');
      }
    } else if (!draft.engraving.text || draft.engraving.text.trim().length === 0) {
      errors.engravingText = t('validation.engravingMissing');
    } else if (draft.engraving.text.length > 50) {
      errors.engravingText = t('validation.engravingLong');
    }

    // Check conflict: Cannot engrave outer band if stones are mounted on outer band
    if (totalGemstones > 0) {
      const hasOuterItem = items.some((it) => it.placement === 'OUTER_BAND');
      const hasOuterPlacement = draft.engraving.placement === 'OUTER_BAND';
      const hasOuterImg = customImages.some((img) => img.placement === 'OUTER_BAND');
      if (hasOuterItem || hasOuterPlacement || hasOuterImg) {
        errors.engraving = t('validation.engravingOuterStoneConflict') || 'Do mẫu thiết kế có đính đá ở ngoài nên không thể khắc lazer';
        if (!errors.engravingText) {
          errors.engravingText = t('validation.engravingOuterStoneConflict') || 'Do mẫu thiết kế có đính đá ở ngoài nên không thể khắc lazer';
        }
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function normalizeDraftForSave(draft) {
  const engravingItems = (draft.engraving?.items || []).map((it, idx) => ({
    id: it.id || `eng-${idx + 1}`,
    type: it.type || 'TEXT',
    content: (it.content || '').trim(),
    placement: it.placement || 'INNER_BAND',
  }));

  const customImages = (draft.engraving?.customImages || []).map((img, idx) => ({
    id: img.id || `img-${idx + 1}`,
    placement: img.placement || 'INNER_BAND',
    imageUrl: img.imageUrl,
    cropX: Math.round(img.cropX || 0),
    cropY: Math.round(img.cropY || 0),
    cropWidth: 160,
    cropHeight: 160,
    contrast: img.contrast !== undefined ? Math.round(Number(img.contrast)) : 50,
    sharpness: img.sharpness !== undefined ? Math.round(Number(img.sharpness)) : 50,
    processedPreviewReference: img.processedPreviewReference || img.previewDataUrl || img.previewUrl || img.imageUrl,
    price: 100000,
  }));

  let primaryText = draft.engraving?.text ? draft.engraving.text.trim() : null;
  let primaryPlacement = draft.engraving?.placement || 'INNER_BAND';
  if (!primaryText && engravingItems.length > 0) {
    primaryText = engravingItems.map((it) => it.content).filter(Boolean).join(' | ');
    primaryPlacement = engravingItems[0].placement;
  }

  return {
    packageReference: draft.packageReference,
    materialReference: draft.materialReference,
    shapeReference: draft.shapeReference,
    ringSize: String(draft.ringSize),
    thicknessMm: Number(draft.thicknessMm) || 1.8,
    bandWidthMm: Number(draft.bandWidthMm) || 3.5,
    components: (draft.components || []).map((c) => ({
      reference: c.reference,
      quantity: Number(c.quantity) || 1,
      variant: c.variant || null,
      placement: c.placement || 'CENTER',
    })),
    attachments: (draft.attachments || []).map((a) => ({
      reference: a.reference,
      quantity: Number(a.quantity) || 1,
      variant: a.variant || null,
      placement: a.placement || 'OUTER_SURFACE',
    })),
    engraving: {
      enabled: Boolean(draft.engraving?.enabled),
      text: draft.engraving?.enabled ? primaryText : null,
      placement: draft.engraving?.enabled ? primaryPlacement : null,
      items: draft.engraving?.enabled ? engravingItems : [],
      customImages,
    },
    gemstonePositions: (draft.gemstonePositions || []).map((p) => ({
      id: p.id,
      reference: p.reference,
      index: Number(p.index) || 0,
      angleDeg: Number(p.angleDeg) || 270,
    })),
  };
}

export function validate3dDraftClient(draft, t = viT) {
  const errors = {};
  if (!draft.materialReference) errors.materialReference = t('validation.material');
  if (!draft.ringSize) errors.ringSize = t('validation.size');

  const sectors = draft.sectors || [];
  if (sectors.length < 1 || sectors.length > 8) {
    errors.sectors = 'Số phần đai 3D phải từ 1 đến 8.';
  }

  const gemstones3d = draft.gemstones3d || [];
  const totalGemstones = (draft.components || []).reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);
  if (totalGemstones > 10 || gemstones3d.length > 10) {
    errors.components = t('validation.gemstones');
  }

  const violatingGems = findViolatingGemstoneIds(draft);
  if (violatingGems.size > 0) {
    errors.gemstoneSpacing = 'Khoảng cách giữa các viên đá và chi tiết khắc mặt ngoài tối thiểu 5.0 mm.';
  }

  const customImages = draft.engraving?.customImages || [];
  if (customImages.length > 2) errors.customImages = t('validation.images');

  customImages.forEach((img, idx) => {
    if (img.contrast !== undefined && (img.contrast < 0 || img.contrast > 100)) {
      errors[`customImage_contrast_${idx}`] = t('validation.contrast');
    }
    if (img.sharpness !== undefined && (img.sharpness < 0 || img.sharpness > 100)) {
      errors[`customImage_sharpness_${idx}`] = t('validation.sharpness');
    }
    if (!isOuterEngravingPositionValid(img, draft, true)) {
      errors.engraving = 'Ảnh khắc mặt ngoài phải cách mỗi viên đá tối thiểu 5.0 mm.';
    }
  });

  if (draft.engraving?.enabled) {
    const items = draft.engraving.items || [];
    const textItems = items.filter((it) => (it.type || 'TEXT').toUpperCase() !== 'SYMBOL');
    const symbolItems = items.filter((it) => (it.type || 'TEXT').toUpperCase() === 'SYMBOL');
    if (textItems.length > 2) errors.engravingText = t('validation.engravingTextItems');
    if (symbolItems.length > 2) errors.engravingSymbol = t('validation.engravingSymbolItems');
    if (items.length > 2 && textItems.length <= 2 && symbolItems.length <= 2) {
      errors.engravingText = t('validation.engravingItems');
    }
    if (items.length === 0 && (!draft.engraving.text || !draft.engraving.text.trim())) {
      errors.engravingText = t('validation.engravingMissing');
    }
    for (const it of items) {
      if (!it.content || !it.content.trim()) {
        errors.engravingText = t('validation.engravingEmpty');
      } else if (it.content.length > 50) {
        errors.engravingText = t('validation.engravingItemLong');
      }
      if (!isOuterEngravingPositionValid(it, draft, false)) {
        errors.engraving = `Chữ khắc mặt ngoài "${it.content || ''}" phải cách mỗi viên đá tối thiểu 5.0 mm.`;
      }
    }
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}

function normalizeTransform3d(tr) {
  return {
    theta: Number(tr?.theta) || 0,
    vOffset: Math.max(-0.4, Math.min(0.4, Number(tr?.vOffset) || 0)),
    rotationDeg: Math.max(-180, Math.min(180, Number(tr?.rotationDeg) || 0)),
    scale: Math.max(0.4, Math.min(2.0, Number(tr?.scale) || 1.0)),
  };
}

export function normalize3dDraftForSave(draft, previewImageUrl = null) {
  const sectors = (draft.sectors || []).map((s, idx) => ({
    sectorIndex: idx,
    bandWidthMm: Number(s.bandWidthMm) || 3.5,
    thicknessMm: Number(s.thicknessMm) || 1.8,
    profileShape: s.profileShape || 'domed',
    surfaceTexture: s.surfaceTexture || 'polished',
  }));
  const firstSector = sectors[0] || {};
  const engravingItems = (draft.engraving?.items || []).map((it, idx) => ({
    id: it.id || `eng-${idx + 1}`,
    type: it.type || 'TEXT',
    content: (it.content || '').trim(),
    placement: it.placement || 'INNER_BAND',
    transform: normalizeTransform3d(it.transform),
  }));
  const customImages = (draft.engraving?.customImages || []).map((img, idx) => ({
    id: img.id || `img-${idx + 1}`,
    placement: img.placement || 'INNER_BAND',
    imageUrl: img.imageUrl,
    cropX: Math.round(img.cropX || 0),
    cropY: Math.round(img.cropY || 0),
    cropWidth: 160,
    cropHeight: 160,
    contrast: img.contrast !== undefined ? Math.round(Number(img.contrast)) : 50,
    sharpness: img.sharpness !== undefined ? Math.round(Number(img.sharpness)) : 50,
    processedPreviewReference: img.processedPreviewReference || img.previewDataUrl || img.previewUrl || img.imageUrl,
    price: 100000,
    transform: normalizeTransform3d(img.transform),
  }));
  const primaryText = engravingItems.length > 0
    ? engravingItems.map((it) => it.content).filter(Boolean).join(' | ')
    : (draft.engraving?.text ? draft.engraving.text.trim() : null);
  const primaryPlacement = engravingItems[0]?.placement || draft.engraving?.placement || 'INNER_BAND';

  return {
    renderMode: '3D',
    packageReference: draft.packageReference || null,
    materialReference: draft.materialReference,
    shapeReference: resolveFallbackShapeForSector(firstSector),
    ringSize: String(draft.ringSize || '10'),
    thicknessMm: Number(firstSector.thicknessMm) || 1.8,
    bandWidthMm: Number(firstSector.bandWidthMm) || 3.5,
    sectorCount: sectors.length,
    sectors,
    components: (draft.components || []).map((c) => ({
      reference: c.reference,
      quantity: Number(c.quantity) || 1,
      variant: c.variant || null,
      placement: 'CUSTOM',
    })),
    gemstones3d: (draft.gemstones3d || []).map((g) => ({
      id: g.id,
      reference: g.reference,
      theta: Number(g.theta) || 0,
      vOffset: Math.max(-0.45, Math.min(0.45, Number(g.vOffset) || 0)),
    })),
    attachments: (draft.attachments || []).map((a) => ({
      reference: a.reference,
      quantity: Number(a.quantity) || 1,
      variant: a.variant || null,
      placement: a.placement || 'OUTER_SURFACE',
    })),
    engraving: {
      enabled: Boolean(draft.engraving?.enabled),
      text: draft.engraving?.enabled ? primaryText : null,
      placement: draft.engraving?.enabled ? primaryPlacement : null,
      items: draft.engraving?.enabled ? engravingItems : [],
      customImages,
    },
    gemstonePositions: [],
    previewImageUrl: previewImageUrl || draft.previewImageUrl || null,
  };
}
