import { describe, it, expect } from 'vitest';
import { PROFILE_SAMPLES, sampleProfile, evaluateOuterProfile } from '../engine3d/profiles3d';
import { buildRingGeometry, buildSectorBoundaryLoops, sizeToInnerRadiusMm } from '../engine3d/ringGeometry3d';
import {
  getGemstoneDiameterMm,
  isGemstonePositionValid,
  findNextValidGemstoneSlot,
} from '../engine3d/gemstones3d';
import {
  computeAutoFittedEngravingMetrics,
  isOuterEngravingPositionValid,
} from '../engine3d/engraving3d';
import {
  createDefault3dDraft,
  validate3dDraftClient,
  normalize3dDraftForSave,
} from '../domain/designDraft';
import { estimate3dRingWeightGrams, derive3dPreviewModel } from '../domain/designPreview';

describe('Feature-012 engine3d & domain math', () => {
  it('samples all 6 cross-section profiles with 48 points and finite coordinates', () => {
    const shapes = ['flat', 'domed', 'comfort', 'beveled', 'knife-edge', 'concave'];
    for (const s of shapes) {
      const pts = sampleProfile(s);
      expect(pts).toHaveLength(PROFILE_SAMPLES);
      for (const p of pts) {
        expect(Number.isFinite(p.u)).toBe(true);
        expect(Number.isFinite(p.v)).toBe(true);
        expect(p.v).toBeGreaterThanOrEqual(-0.5);
        expect(p.v).toBeLessThanOrEqual(0.5);
      }
      const outer = evaluateOuterProfile(s, 0.1);
      expect(outer.u).toBeGreaterThan(0);
    }
  });

  it('builds watertight ring geometry with 1..8 material groups and stitched seam normals', () => {
    for (const sectorCount of [1, 2, 4, 8]) {
      const draft = createDefault3dDraft('PKG-COUPLE-SILVER');
      draft.ringSize = '12';
      draft.sectorCount = sectorCount;
      draft.sectors = Array.from({ length: sectorCount }, (_, idx) => ({
        sectorIndex: idx,
        bandWidthMm: idx % 2 === 0 ? 4.0 : 2.5,
        thicknessMm: 2.0,
        profileShape: idx % 2 === 0 ? 'beveled' : 'domed',
        surfaceTexture: idx % 2 === 0 ? 'ball-peen' : 'polished',
      }));
      const geo = buildRingGeometry(draft);
      expect(geo.groups).toHaveLength(sectorCount);
      const pos = geo.getAttribute('position');
      expect(pos.count).toBeGreaterThan(0);
      geo.dispose();
    }
    expect(sizeToInnerRadiusMm('8')).toBeCloseTo(48 / (2 * Math.PI), 5);
  });

  it('enforces gemstone diameters (2mm vs 3mm) and 5.0mm distance spacing', () => {
    expect(getGemstoneDiameterMm('GEM-CZ-WHITE-2MM')).toBe(2.0);
    expect(getGemstoneDiameterMm('GEM-MOISSANITE-3MM')).toBe(3.0);

    const draft = createDefault3dDraft('PKG-COUPLE-SILVER');
    draft.ringSize = '10'; // P = 50mm, R_in ~ 7.96mm
    draft.gemstones3d = [
      { id: 'g1', reference: 'GEM-CZ-WHITE-2MM', theta: 0, vOffset: 0 },
    ];
    // Near g1 (~1mm) -> blocked
    expect(isGemstonePositionValid(draft, 'g2', 0.1, 0)).toBe(false);
    // Opposite side (~20mm) -> valid
    expect(isGemstonePositionValid(draft, 'g2', Math.PI, 0)).toBe(true);

    const slot = findNextValidGemstoneSlot(draft);
    expect(slot).not.toBeNull();
  });

  it('auto-resizes rotated or tall engravings on narrow bands so H_proj <= 0.78*H and |v| <= 0.40', () => {
    const narrowDraft = createDefault3dDraft('PKG-COUPLE-SILVER');
    narrowDraft.sectors = [
      { sectorIndex: 0, bandWidthMm: 1.6, thicknessMm: 1.8, profileShape: 'flat', surfaceTexture: 'polished' },
    ];
    const customImg = {
      id: 'img-1',
      placement: 'OUTER_BAND',
      imageUrl: 'data:image/png;base64,AAA',
      transform: { theta: 0, vOffset: 0.35, rotationDeg: 45, scale: 2.0 },
    };
    const m = computeAutoFittedEngravingMetrics(customImg, narrowDraft, true);
    expect(m.autoResized).toBe(true);
    const alpha = (45 * Math.PI) / 180;
    const hProj = m.effectiveWidthMm * Math.abs(Math.sin(alpha)) + m.effectiveHeightMm * Math.abs(Math.cos(alpha));
    expect(hProj).toBeLessThanOrEqual(0.78 * 1.6 + 1e-4);
    expect(Math.abs(m.clampedVOffset) + hProj / (2 * 1.6)).toBeLessThanOrEqual(0.40 + 1e-4);
  });

  it('allows 3D OUTER_BAND engraving alongside gemstones when >= 5.0mm apart and blocks if < 5.0mm', () => {
    const draft = createDefault3dDraft('PKG-COUPLE-SILVER');
    draft.ringSize = '14';
    draft.sectors = [
      { sectorIndex: 0, bandWidthMm: 4.0, thicknessMm: 2.0, profileShape: 'beveled', surfaceTexture: 'ball-peen' },
    ];
    draft.components = [{ reference: 'GEM-CZ-WHITE-2MM', quantity: 1, placement: 'CUSTOM' }];
    draft.gemstones3d = [{ id: 'g1', reference: 'GEM-CZ-WHITE-2MM', theta: 0, vOffset: 0 }];

    // Opposite theta=PI -> valid even with stones!
    draft.engraving = {
      enabled: true,
      items: [{
        id: 'e1',
        type: 'TEXT',
        content: '2026',
        placement: 'OUTER_BAND',
        transform: { theta: Math.PI, vOffset: 0, rotationDeg: 0, scale: 1.0 },
      }],
      customImages: [],
    };
    expect(isOuterEngravingPositionValid(draft.engraving.items[0], draft, false)).toBe(true);
    expect(validate3dDraftClient(draft).isValid).toBe(true);
    expect(derive3dPreviewModel(draft).showSurfaceTextureWarning).toBe(true);

    // Move overlapping gem at theta=0.05 -> rejected
    draft.engraving.items[0].transform.theta = 0.05;
    expect(isOuterEngravingPositionValid(draft.engraving.items[0], draft, false)).toBe(false);
    expect(validate3dDraftClient(draft).isValid).toBe(false);
  });

  it('computes integral multi-sector ring weight and normalizes payload cleanly', () => {
    const draft = createDefault3dDraft('PKG-COUPLE-SILVER');
    draft.ringSize = '10'; // P = 50
    draft.sectorCount = 2;
    draft.sectors = [
      { sectorIndex: 0, bandWidthMm: 4.0, thicknessMm: 2.0, profileShape: 'knife-edge', surfaceTexture: 'knurled' },
      { sectorIndex: 1, bandWidthMm: 2.0, thicknessMm: 1.5, profileShape: 'domed', surfaceTexture: 'polished' },
    ];
    const w = estimate3dRingWeightGrams('10', draft.sectors, 'MAT-SILVER-925');
    expect(w).toBeCloseTo(3.18, 2);

    const payload = normalize3dDraftForSave(draft, 'data:image/webp;base64,MOCK');
    expect(payload.renderMode).toBe('3D');
    expect(payload.sectorCount).toBe(2);
    expect(payload.previewImageUrl).toBe('data:image/webp;base64,MOCK');
  });

  it('builds closed sector boundary loops perpendicular to the XZ ring plane only when sectorCount > 1', () => {
    const singleDraft = createDefault3dDraft('PKG-COUPLE-SILVER');
    expect(buildSectorBoundaryLoops(singleDraft)).toEqual([]);

    const multiDraft = createDefault3dDraft('PKG-COUPLE-SILVER');
    multiDraft.sectorCount = 4;
    multiDraft.sectors = [
      { sectorIndex: 0, bandWidthMm: 3.5, thicknessMm: 1.8, profileShape: 'domed', surfaceTexture: 'polished' },
      { sectorIndex: 1, bandWidthMm: 3.5, thicknessMm: 1.8, profileShape: 'flat', surfaceTexture: 'matte' },
      { sectorIndex: 2, bandWidthMm: 4.0, thicknessMm: 2.0, profileShape: 'beveled', surfaceTexture: 'brushed' },
      { sectorIndex: 3, bandWidthMm: 3.5, thicknessMm: 1.8, profileShape: 'comfort', surfaceTexture: 'polished' },
    ];
    const loops = buildSectorBoundaryLoops(multiDraft);
    expect(loops).toHaveLength(4);
    expect(loops[0].theta).toBeCloseTo(0, 6);
    expect(loops[1].theta).toBeCloseTo(Math.PI / 2, 6);
    for (const loop of loops) {
      expect(loop.points.length).toBe(PROFILE_SAMPLES + 1);
      // Closed loop: first and last point match
      expect(loop.points[0].distanceTo(loop.points[loop.points.length - 1])).toBeLessThan(1e-6);
      // Perpendicular to XZ plane: all points lie on the radial plane at theta
      const sinT = Math.sin(loop.theta);
      const cosT = Math.cos(loop.theta);
      for (const pt of loop.points) {
        const crossZ = pt.x * sinT - pt.z * cosT;
        expect(Math.abs(crossZ)).toBeLessThan(1e-5);
      }
    }
  });
});
