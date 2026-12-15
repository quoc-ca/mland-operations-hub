import React, { useMemo, useState } from 'react';
import RingCanvas3D from './threed/RingCanvas3D';
import SectorControls3D from './threed/SectorControls3D';
import GemstoneControls3D from './threed/GemstoneControls3D';
import AttachmentControls3D from './threed/AttachmentControls3D';
import { derive3dPreviewModel } from '../domain/designPreview';

export function createDefaultManager3dConfig() {
  return {
    sectorCount: 1,
    sectors: [
      {
        sectorIndex: 0,
        profileShape: 'domed',
        surfaceTexture: 'polished',
        bandWidthMm: 3.5,
        thicknessMm: 1.8,
      },
    ],
    gemstones3d: [],
  };
}

/**
 * Dedicated copy of the 3D Configurator UI for Manager suggested 3D models.
 * Locks ringSize = 8, thicknessMm = 1.8, bandWidthMm = 3.5, and hides engraving.
 */
export function ManagerModel3dConfigurator({
  options,
  materialReference,
  shapeReference,
  defaultComponents = { components: [], attachments: [] },
  default3dConfig,
  captureSnapshotRef,
  onChange,
  lang = 'vi',
}) {
  const [selectedSectorIndices, setSelectedSectorIndices] = useState([0]);
  const [selectedGemstoneId, setSelectedGemstoneId] = useState(null);

  const cfg = default3dConfig || createDefaultManager3dConfig();
  const sectors = Array.isArray(cfg.sectors) && cfg.sectors.length > 0
    ? cfg.sectors
    : createDefaultManager3dConfig().sectors;
  const gemstones3d = Array.isArray(cfg.gemstones3d) ? cfg.gemstones3d : [];
  const attachmentsList = defaultComponents?.attachments || [];

  const materials = options?.materials || [];
  const components = options?.components || [];
  const attachments = options?.attachments || [];

  const previewModel = useMemo(
    () =>
      derive3dPreviewModel(
        {
          renderMode: '3D',
          materialReference,
          shapeReference: shapeReference || 'SHP-CLASSIC-ROUND',
          ringSize: '8',
          sectorCount: cfg.sectorCount || sectors.length,
          sectors,
          gemstones3d,
          attachments: attachmentsList,
          engraving: { enabled: false, items: [], customImages: [] },
        },
        (k) => k
      ),
    [materialReference, shapeReference, cfg.sectorCount, sectors, gemstones3d, attachmentsList]
  );

  const update3dConfig = (nextCfg) => {
    onChange({ default3dConfig: nextCfg });
  };

  const handleSetSectorCount = (count) => {
    const clamped = Math.min(8, Math.max(1, Number(count) || 1));
    const nextSectors = Array.from({ length: clamped }, (_, idx) => {
      const existing = sectors[idx];
      return {
        sectorIndex: idx,
        profileShape: existing?.profileShape || 'domed',
        surfaceTexture: existing?.surfaceTexture || 'polished',
        bandWidthMm: 3.5,
        thicknessMm: 1.8,
      };
    });
    update3dConfig({ ...cfg, sectorCount: clamped, sectors: nextSectors });
    setSelectedSectorIndices([0]);
  };

  const handleUpdateSectorsBatch = (indices, patch) => {
    const safePatch = {
      ...(patch.profileShape ? { profileShape: patch.profileShape } : {}),
      ...(patch.surfaceTexture ? { surfaceTexture: patch.surfaceTexture } : {}),
      bandWidthMm: 3.5,
      thicknessMm: 1.8,
    };
    const nextSectors = sectors.map((s, idx) =>
      indices.includes(idx) ? { ...s, ...safePatch, sectorIndex: idx } : s
    );
    update3dConfig({ ...cfg, sectors: nextSectors });
  };

  const handleAddGemstone = (reference) => {
    if (gemstones3d.length >= 10) return { added: false, reason: 'TOTAL_LIMIT' };
    const nextGem = {
      id: `gem3d-${Date.now()}-${gemstones3d.length}`,
      reference,
      theta: (gemstones3d.length * Math.PI) / 4,
      vOffset: 0,
    };
    update3dConfig({ ...cfg, gemstones3d: [...gemstones3d, nextGem] });
    setSelectedGemstoneId(nextGem.id);
    return { added: true };
  };

  const handleUpdateGemstoneRef = (id, reference) => {
    const next = gemstones3d.map((g) => (g.id === id ? { ...g, reference } : g));
    update3dConfig({ ...cfg, gemstones3d: next });
  };

  const handleMoveGemstone = (id, theta, vOffset) => {
    const next = gemstones3d.map((g) => (g.id === id ? { ...g, theta, vOffset } : g));
    update3dConfig({ ...cfg, gemstones3d: next });
  };

  const handleRemoveGemstone = (id) => {
    update3dConfig({ ...cfg, gemstones3d: gemstones3d.filter((g) => g.id !== id) });
    if (selectedGemstoneId === id) setSelectedGemstoneId(null);
  };

  const handleToggleAttachment = (ref) => {
    const exists = attachmentsList.some((a) => a.reference === ref);
    const nextAtts = exists
      ? attachmentsList.filter((a) => a.reference !== ref)
      : [...attachmentsList, { reference: ref, quantity: 1, placement: 'OUTER_SURFACE' }];
    onChange({
      defaultComponents: {
        components: defaultComponents?.components || [],
        attachments: nextAtts,
      },
    });
  };

  return (
    <div
      data-testid="manager-3d-configurator"
      style={{
        border: '1px solid #f59e0b',
        borderRadius: 10,
        padding: 12,
        background: '#fffbeb',
        display: 'grid',
        gridTemplateColumns: 'minmax(260px, 360px) 1fr',
        gap: 16,
        alignItems: 'start',
      }}
    >
      <div>
        <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6, color: '#92400e' }}>
          {lang === 'en'
            ? '3D Studio Preview (Size 8 · 1.8mm × 3.5mm locked · Auto-captured on Save)'
            : 'Xem trước 3D (Khóa Size 8 · 1.8mm × 3.5mm · Tự chụp ảnh khi Lưu)'}
        </div>
        <div style={{ height: 280, borderRadius: 8, overflow: 'hidden', background: '#0f172a' }}>
          <RingCanvas3D
            previewModel={previewModel}
            selectedSectorIndices={selectedSectorIndices}
            onSelectSectors={setSelectedSectorIndices}
            selectedGemstoneId={selectedGemstoneId}
            onSelectGemstone={setSelectedGemstoneId}
            onMoveGemstone={handleMoveGemstone}
            onRegisterCapture={(fn) => {
              if (captureSnapshotRef) captureSnapshotRef.current = fn;
            }}
          />
        </div>
      </div>

      <div style={{ display: 'grid', gap: 10 }}>
        <label>
          {lang === 'en' ? 'Material' : 'Chất liệu'}
          {materials.length > 0 ? (
            <select
              value={materialReference || ''}
              onChange={(e) => onChange({ materialReference: e.target.value })}
              style={{ width: '100%' }}
            >
              {materials.map((m) => (
                <option key={m.reference} value={m.reference}>
                  {m.name} ({m.reference})
                </option>
              ))}
            </select>
          ) : (
            <input
              value={materialReference || ''}
              onChange={(e) => onChange({ materialReference: e.target.value })}
              style={{ width: '100%' }}
            />
          )}
        </label>

        <SectorControls3D
          sectorCount={cfg.sectorCount || sectors.length}
          sectors={sectors}
          selectedIndices={selectedSectorIndices}
          onSelectIndices={setSelectedSectorIndices}
          onSetSectorCount={handleSetSectorCount}
          onUpdateSectors={handleUpdateSectorsBatch}
          lockDimensions={true}
        />

        <GemstoneControls3D
          componentsOptions={components}
          draft={{
            materialReference,
            shapeReference: shapeReference || 'SHP-CLASSIC-ROUND',
            ringSize: '8',
            sectorCount: cfg.sectorCount || sectors.length,
            sectors,
            gemstones3d,
          }}
          selectedGemstoneId={selectedGemstoneId}
          onSelectGemstone={setSelectedGemstoneId}
          onAddGemstone={handleAddGemstone}
          onUpdateGemstoneRef={handleUpdateGemstoneRef}
          onRemoveGemstone={handleRemoveGemstone}
        />

        <AttachmentControls3D
          attachmentOptions={attachments}
          selectedAttachments={attachmentsList}
          onToggleAttachment={handleToggleAttachment}
        />
      </div>
    </div>
  );
}
