export const MIN_GRID_SIZE = 1;
export const MAX_GRID_SIZE = 8;
export const MIN_FONT_SIZE_PX = 12;
export const MAX_FONT_SIZE_PX = 72;
export const MIN_ACTIVE_SLIDES = 1;
export const MAX_ACTIVE_SLIDES = 5;
export const MIN_SCRIM_OPACITY = 0;
export const MAX_SCRIM_OPACITY = 80;

export const BLOCK_TYPES = ['EYEBROW', 'HEADING', 'DESCRIPTION', 'CTA_GROUP'];
export const VIEWPORTS = ['laptop', 'tablet', 'phone'];
export const LAYOUT_MODES = ['SHARED', 'PER_DEVICE'];
export const ALIGNMENTS = ['left', 'center', 'right'];
export const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export function isValidGridSize(rows, cols) {
  return (
    Number.isInteger(rows) &&
    Number.isInteger(cols) &&
    rows >= MIN_GRID_SIZE &&
    rows <= MAX_GRID_SIZE &&
    cols >= MIN_GRID_SIZE &&
    cols <= MAX_GRID_SIZE
  );
}

/**
 * Validates that a list of { row, col } cells forms a contiguous rectangular
 * region within 1..rows and 1..cols (blocking L-shapes, disconnected cells, or holes).
 */
export function isContiguousRectangle(cells, rows = MAX_GRID_SIZE, cols = MAX_GRID_SIZE) {
  if (!Array.isArray(cells) || cells.length === 0) {
    return { valid: false, region: null };
  }
  const uniqueKeys = new Set();
  let minRow = Infinity;
  let maxRow = -Infinity;
  let minCol = Infinity;
  let maxCol = -Infinity;

  for (const cell of cells) {
    const r = Number(cell?.row);
    const c = Number(cell?.col);
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 1 || r > rows || c < 1 || c > cols) {
      return { valid: false, region: null };
    }
    const key = `${r}:${c}`;
    if (uniqueKeys.has(key)) return { valid: false, region: null };
    uniqueKeys.add(key);
    if (r < minRow) minRow = r;
    if (r > maxRow) maxRow = r;
    if (c < minCol) minCol = c;
    if (c > maxCol) maxCol = c;
  }

  const expectedArea = (maxRow - minRow + 1) * (maxCol - minCol + 1);
  if (uniqueKeys.size !== expectedArea) {
    return { valid: false, region: null };
  }
  return {
    valid: true,
    region: { rowStart: minRow, rowEnd: maxRow, colStart: minCol, colEnd: maxCol },
  };
}

export function regionsOverlap(a, b) {
  if (!a || !b) return false;
  return (
    a.rowStart <= b.rowEnd &&
    a.rowEnd >= b.rowStart &&
    a.colStart <= b.colEnd &&
    a.colEnd >= b.colStart
  );
}

export function canPlaceRegion(existingRegions, candidate, rows = MAX_GRID_SIZE, cols = MAX_GRID_SIZE) {
  if (!candidate || !BLOCK_TYPES.includes(candidate.blockType)) return false;
  if (!isValidGridSize(rows, cols)) return false;
  const { rowStart, rowEnd, colStart, colEnd } = candidate;
  if (
    !Number.isInteger(rowStart) ||
    !Number.isInteger(rowEnd) ||
    !Number.isInteger(colStart) ||
    !Number.isInteger(colEnd) ||
    rowStart < 1 ||
    rowEnd > rows ||
    colStart < 1 ||
    colEnd > cols ||
    rowStart > rowEnd ||
    colStart > colEnd
  ) {
    return false;
  }
  const others = (existingRegions || []).filter((r) => r.blockType !== candidate.blockType);
  return !others.some((r) => regionsOverlap(r, candidate));
}

export function sortRegionsReadingOrder(regions) {
  return [...(regions || [])].sort((a, b) => {
    if (a.rowStart !== b.rowStart) return a.rowStart - b.rowStart;
    return a.colStart - b.colStart;
  });
}

export function scalePhoneFontSize(fontSizePx) {
  const n = Number(fontSizePx) || MIN_FONT_SIZE_PX;
  const clamped = Math.min(MAX_FONT_SIZE_PX, Math.max(MIN_FONT_SIZE_PX, Math.round(n)));
  if (clamped <= 24) return clamped;
  return Math.max(MIN_FONT_SIZE_PX, Math.round(clamped * 0.65));
}

export function blockKeyForType(blockType) {
  switch (blockType) {
    case 'EYEBROW':
      return 'eyebrow';
    case 'HEADING':
      return 'heading';
    case 'DESCRIPTION':
      return 'description';
    case 'CTA_GROUP':
      return 'ctaGroup';
    default:
      return null;
  }
}

export function resolveViewportLayout(slide, viewport) {
  const gridConfig = slide?.gridConfig || {};
  if (slide?.layoutMode === 'PER_DEVICE') {
    const vp = gridConfig[viewport] || gridConfig.shared || { rows: 4, cols: 4, regions: [] };
    return {
      rows: vp.rows || 4,
      cols: vp.cols || 4,
      regions: Array.isArray(vp.regions) ? vp.regions : [],
    };
  }
  const shared = gridConfig.shared || { rows: 4, cols: 4, regions: [] };
  return {
    rows: shared.rows || 4,
    cols: shared.cols || 4,
    regions: Array.isArray(shared.regions) ? shared.regions : [],
  };
}

export function resolveBlockStyle(slide, blockType, viewport) {
  const key = blockKeyForType(blockType);
  const block = key ? slide?.content?.[key] : null;
  const baseFont = Number(block?.fontSizePx) || (blockType === 'HEADING' ? 40 : 16);
  const baseAlign = ALIGNMENTS.includes(block?.align) ? block.align : 'left';
  const colorHex = HEX_COLOR_RE.test(block?.colorHex || '') ? block.colorHex : '#FFFFFF';

  if (slide?.layoutMode === 'PER_DEVICE') {
    const override = key ? slide?.content?.deviceStyleOverrides?.[viewport]?.[key] : null;
    const fontSizePx = Number.isInteger(override?.fontSizePx) ? override.fontSizePx : baseFont;
    const align = ALIGNMENTS.includes(override?.align) ? override.align : baseAlign;
    return { fontSizePx, align, colorHex };
  }

  return {
    fontSizePx: viewport === 'phone' ? scalePhoneFontSize(baseFont) : baseFont,
    align: baseAlign,
    colorHex,
  };
}

export function createSlideKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `slide-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function createEmptySlide(displayOrder = 0) {
  return {
    slideKey: createSlideKey(),
    displayOrder,
    active: true,
    primaryMediaId: null,
    phoneMediaId: null,
    scrimOpacity: 40,
    layoutMode: 'SHARED',
    gridConfig: {
      shared: { rows: 4, cols: 4, regions: [] },
      laptop: { rows: 4, cols: 4, regions: [] },
      tablet: { rows: 4, cols: 4, regions: [] },
      phone: { rows: 4, cols: 2, regions: [] },
    },
    content: {},
  };
}

export function validateSlidesForPublish(slides, { overflowBySlideKey = {} } = {}) {
  const errors = [];
  const list = Array.isArray(slides) ? slides : [];
  const activeSlides = list.filter((s) => s.active);

  if (activeSlides.length < MIN_ACTIVE_SLIDES || activeSlides.length > MAX_ACTIVE_SLIDES) {
    errors.push({
      code: 'SLIDE_COUNT_INVALID',
      messageKey: 'validation.slideCount',
    });
  }

  activeSlides.forEach((slide, idx) => {
    const slideLabel = idx + 1;
    if (!slide.primaryMediaId) {
      errors.push({
        code: 'MISSING_PRIMARY_IMAGE',
        slideKey: slide.slideKey,
        slideNumber: slideLabel,
        messageKey: 'validation.missingPrimaryImage',
      });
    }

    const viewportsToCheck = slide.layoutMode === 'PER_DEVICE' ? VIEWPORTS : ['shared'];
    for (const vp of viewportsToCheck) {
      const layout = vp === 'shared' ? slide.gridConfig?.shared : slide.gridConfig?.[vp];
      if (!layout || !isValidGridSize(layout.rows, layout.cols)) {
        errors.push({
          code: 'INVALID_GRID_SIZE',
          slideKey: slide.slideKey,
          slideNumber: slideLabel,
          viewport: vp,
          messageKey: 'validation.invalidGridSize',
        });
        continue;
      }
      const seenTypes = new Set();
      for (const region of layout.regions || []) {
        if (seenTypes.has(region.blockType)) {
          errors.push({
            code: 'DUPLICATE_BLOCK',
            slideKey: slide.slideKey,
            slideNumber: slideLabel,
            viewport: vp,
            messageKey: 'validation.duplicateBlock',
          });
        }
        seenTypes.add(region.blockType);
        if (!canPlaceRegion(layout.regions, region, layout.rows, layout.cols)) {
          errors.push({
            code: 'OVERLAPPING_OR_OUT_OF_BOUNDS',
            slideKey: slide.slideKey,
            slideNumber: slideLabel,
            viewport: vp,
            messageKey: 'validation.invalidRegion',
          });
        }
      }
    }

    const content = slide.content || {};
    for (const [key, blockType] of [
      ['eyebrow', 'EYEBROW'],
      ['heading', 'HEADING'],
      ['description', 'DESCRIPTION'],
    ]) {
      const block = content[key];
      const placed = isBlockPlacedInSlide(slide, blockType);
      if (placed || block) {
        if (!block || !String(block.vi || '').trim() || !String(block.en || '').trim()) {
          errors.push({
            code: 'MISSING_BILINGUAL_COPY',
            slideKey: slide.slideKey,
            slideNumber: slideLabel,
            blockType,
            messageKey: 'validation.missingBilingualCopy',
          });
        }
        if (block) {
          const fs = Number(block.fontSizePx);
          if (!Number.isInteger(fs) || fs < MIN_FONT_SIZE_PX || fs > MAX_FONT_SIZE_PX) {
            errors.push({
              code: 'INVALID_FONT_SIZE',
              slideKey: slide.slideKey,
              slideNumber: slideLabel,
              blockType,
              messageKey: 'validation.invalidFontSize',
            });
          }
          if (!HEX_COLOR_RE.test(block.colorHex || '')) {
            errors.push({
              code: 'INVALID_COLOR_HEX',
              slideKey: slide.slideKey,
              slideNumber: slideLabel,
              blockType,
              messageKey: 'validation.invalidColorHex',
            });
          }
        }
      }
    }

    const ctaPlaced = isBlockPlacedInSlide(slide, 'CTA_GROUP');
    if (ctaPlaced || content.ctaGroup) {
      const buttons = content.ctaGroup?.buttons || [];
      if (buttons.length < 1 || buttons.length > 2) {
        errors.push({
          code: 'INVALID_CTA_COUNT',
          slideKey: slide.slideKey,
          slideNumber: slideLabel,
          messageKey: 'validation.invalidCtaCount',
        });
      }
      buttons.forEach((btn, bIdx) => {
        if (!String(btn?.labelVi || '').trim() || !String(btn?.labelEn || '').trim()) {
          errors.push({
            code: 'MISSING_CTA_BILINGUAL_LABEL',
            slideKey: slide.slideKey,
            slideNumber: slideLabel,
            buttonIndex: bIdx,
            messageKey: 'validation.missingCtaLabel',
          });
        }
        if (!btn?.targetType || !String(btn?.targetRef || '').trim()) {
          errors.push({
            code: 'MISSING_CTA_TARGET',
            slideKey: slide.slideKey,
            slideNumber: slideLabel,
            buttonIndex: bIdx,
            messageKey: 'validation.missingCtaTarget',
          });
        }
      });
    }

    const overflow = overflowBySlideKey[slide.slideKey];
    if (overflow && (overflow.laptop || overflow.tablet || overflow.phone)) {
      errors.push({
        code: 'VIEWPORT_OVERFLOW',
        slideKey: slide.slideKey,
        slideNumber: slideLabel,
        overflow,
        messageKey: 'validation.viewportOverflow',
      });
    }
  });

  return { valid: errors.length === 0, errors };
}

export function isBlockPlacedInSlide(slide, blockType) {
  if (!slide?.gridConfig) return false;
  if (slide.layoutMode === 'PER_DEVICE') {
    return VIEWPORTS.some((vp) =>
      (slide.gridConfig[vp]?.regions || []).some((r) => r.blockType === blockType),
    );
  }
  return (slide.gridConfig.shared?.regions || []).some((r) => r.blockType === blockType);
}
