import { describe, expect, it } from 'vitest';
import {
  canPlaceRegion,
  createEmptySlide,
  isContiguousRectangle,
  scalePhoneFontSize,
  sortRegionsReadingOrder,
  validateSlidesForPublish,
} from '../domain/gridRules';
import { filterPublicButtons, resolveCtaHref } from '../domain/ctaAllowlist';

describe('homepage-banners gridRules & ctaAllowlist', () => {
  it('accepts contiguous rectangular cell selections and rejects L-shapes or gaps', () => {
    const rect = isContiguousRectangle(
      [
        { row: 1, col: 1 },
        { row: 1, col: 2 },
        { row: 2, col: 1 },
        { row: 2, col: 2 },
      ],
      4,
      4,
    );
    expect(rect.valid).toBe(true);
    expect(rect.region).toEqual({ rowStart: 1, rowEnd: 2, colStart: 1, colEnd: 2 });

    const lShape = isContiguousRectangle(
      [
        { row: 1, col: 1 },
        { row: 1, col: 2 },
        { row: 2, col: 1 },
      ],
      4,
      4,
    );
    expect(lShape.valid).toBe(false);
  });

  it('prevents overlapping regions and allows replacing the same blockType', () => {
    const existing = [{ blockType: 'HEADING', rowStart: 1, rowEnd: 2, colStart: 1, colEnd: 2 }];
    expect(
      canPlaceRegion(existing, { blockType: 'DESCRIPTION', rowStart: 2, rowEnd: 3, colStart: 2, colEnd: 3 }, 4, 4),
    ).toBe(false);
    expect(
      canPlaceRegion(existing, { blockType: 'DESCRIPTION', rowStart: 3, rowEnd: 4, colStart: 1, colEnd: 4 }, 4, 4),
    ).toBe(true);
    expect(
      canPlaceRegion(existing, { blockType: 'HEADING', rowStart: 1, rowEnd: 1, colStart: 1, colEnd: 3 }, 4, 4),
    ).toBe(true);
  });

  it('sorts regions in top-to-bottom, left-to-right reading order and scales oversized phone fonts', () => {
    const sorted = sortRegionsReadingOrder([
      { blockType: 'CTA_GROUP', rowStart: 3, colStart: 1 },
      { blockType: 'HEADING', rowStart: 1, colStart: 2 },
      { blockType: 'EYEBROW', rowStart: 1, colStart: 1 },
    ]);
    expect(sorted.map((r) => r.blockType)).toEqual(['EYEBROW', 'HEADING', 'CTA_GROUP']);
    expect(scalePhoneFontSize(60)).toBeLessThan(60);
    expect(scalePhoneFontSize(60)).toBeGreaterThanOrEqual(12);
    expect(scalePhoneFontSize(16)).toBe(16);
  });

  it('validates active slide count, bilingual copy, and overflow before publish', () => {
    const emptyCheck = validateSlidesForPublish([]);
    expect(emptyCheck.valid).toBe(false);
    expect(emptyCheck.errors[0].code).toBe('SLIDE_COUNT_INVALID');

    const slide = createEmptySlide(0);
    slide.primaryMediaId = '11111111-1111-1111-1111-111111111111';
    slide.gridConfig.shared.regions = [
      { blockType: 'HEADING', rowStart: 1, rowEnd: 1, colStart: 1, colEnd: 2 },
    ];
    slide.content.heading = {
      vi: 'Xin chào',
      en: '',
      fontSizePx: 32,
      colorHex: '#FFFFFF',
      align: 'left',
    };

    const missingEn = validateSlidesForPublish([slide]);
    expect(missingEn.valid).toBe(false);
    expect(missingEn.errors.some((e) => e.code === 'MISSING_BILINGUAL_COPY')).toBe(true);

    slide.content.heading.en = 'Hello';
    const overflowCheck = validateSlidesForPublish([slide], {
      overflowBySlideKey: { [slide.slideKey]: { laptop: false, tablet: false, phone: true } },
    });
    expect(overflowCheck.valid).toBe(false);
    expect(overflowCheck.errors.some((e) => e.code === 'VIEWPORT_OVERFLOW')).toBe(true);
  });

  it('omits stale CTA buttons and blocks external URLs', () => {
    expect(resolveCtaHref({ targetType: 'PAGE', targetRef: 'https://evil.com' })).toBeNull();
    expect(resolveCtaHref({ targetType: 'PRODUCT', targetRef: 'prod-1' })).toBe('/products/prod-1');
    const kept = filterPublicButtons([
      { labelVi: 'A', labelEn: 'A', targetType: 'PAGE', targetRef: 'WORKSHOPS', available: true },
      { labelVi: 'B', labelEn: 'B', targetType: 'PRODUCT', targetRef: 'dead-id', available: false },
    ]);
    expect(kept).toHaveLength(1);
    expect(kept[0].targetRef).toBe('WORKSHOPS');
  });
});
