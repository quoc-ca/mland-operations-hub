import { useState, useMemo, useCallback, useRef } from 'react';
import { translate } from '../../../shared/i18n/I18nProvider';
import { messages } from '../messages';
import {
  createDefault3dDraft,
  normalize3dDraftForSave,
  validate3dDraftClient,
} from '../domain/designDraft';
import { derive3dPreviewModel } from '../domain/designPreview';
import {
  findNextValidGemstoneSlot,
  findValidOuterEngravingSlot,
  isGemstonePositionValid,
} from '../engine3d/gemstones3d';
import { isOuterEngravingPositionValid } from '../engine3d/engraving3d';
import { cloneDraftSnapshot, useDraftUndoHistory } from './useDraftHistory';

function serializeDraftState(d) {
  try {
    return JSON.stringify(d);
  } catch {
    return '';
  }
}

function recomputeComponentsFromGems(gemstones3d) {
  const counts = new Map();
  for (const g of gemstones3d) {
    counts.set(g.reference, (counts.get(g.reference) || 0) + 1);
  }
  return Array.from(counts.entries()).map(([reference, quantity]) => ({
    reference,
    quantity,
    placement: 'CUSTOM',
  }));
}

export function useWorkshopDesign3dDraft(
  packageReference,
  t = (key, params) => translate(messages, 'vi', key, params),
) {
  const [draft, setDraftState] = useState(() => createDefault3dDraft(packageReference));
  const draftRef = useRef(draft);
  const baselineSerializedRef = useRef(serializeDraftState(draft));
  const [isDirty, setIsDirty] = useState(false);

  const {
    canUndo,
    undoCount,
    recordSnapshot,
    popUndoSnapshot,
    clearHistory,
  } = useDraftUndoHistory();

  const commitDraft = useCallback((updaterOrValue, groupKey = null) => {
    const prev = draftRef.current;
    const next = typeof updaterOrValue === 'function' ? updaterOrValue(prev) : updaterOrValue;
    if (next === prev || serializeDraftState(next) === serializeDraftState(prev)) {
      return false;
    }
    recordSnapshot(prev, groupKey);
    draftRef.current = next;
    setDraftState(next);
    setIsDirty(serializeDraftState(next) !== baselineSerializedRef.current);
    return true;
  }, [recordSnapshot]);

  const previewModel = useMemo(() => derive3dPreviewModel(draft, t), [draft, t]);
  const clientValidation = useMemo(() => validate3dDraftClient(draft, t), [draft, t]);

  const updateMaterial = useCallback((materialReference) => {
    commitDraft((prev) => ({ ...prev, materialReference }));
  }, [commitDraft]);

  const updateRingSize = useCallback((ringSize) => {
    commitDraft((prev) => ({ ...prev, ringSize: String(ringSize) }));
  }, [commitDraft]);

  const setSectorCount = useCallback((rawCount) => {
    const count = Math.max(1, Math.min(8, Number(rawCount) || 1));
    commitDraft((prev) => {
      const current = prev.sectors || [];
      const template = current[current.length - 1] || {
        bandWidthMm: 3.5,
        thicknessMm: 1.8,
        profileShape: 'domed',
        surfaceTexture: 'polished',
      };
      const nextSectors = Array.from({ length: count }, (_, idx) => ({
        ...(current[idx] || template),
        sectorIndex: idx,
      }));
      return { ...prev, sectorCount: count, sectors: nextSectors };
    });
  }, [commitDraft]);

  const updateSectorsBatch = useCallback((sectorIndices, patch) => {
    const patchKeys = Object.keys(patch || {});
    const isDimensionOnly = patchKeys.every((k) => k === 'thicknessMm' || k === 'bandWidthMm');
    const groupKey = isDimensionOnly ? `sector-slider-${patchKeys.join('-')}` : null;
    commitDraft((prev) => {
      const targets = new Set(sectorIndices);
      const nextSectors = (prev.sectors || []).map((s, idx) => {
        if (!targets.has(idx)) return s;
        const merged = { ...s, ...patch };
        if (merged.thicknessMm !== undefined) {
          merged.thicknessMm = Math.min(3.0, Math.max(1.0, Math.round(Number(merged.thicknessMm) * 10) / 10));
        }
        if (merged.bandWidthMm !== undefined) {
          merged.bandWidthMm = Math.min(6.0, Math.max(1.5, Math.round(Number(merged.bandWidthMm) * 10) / 10));
        }
        return merged;
      });
      return { ...prev, sectors: nextSectors };
    }, groupKey);
  }, [commitDraft]);

  const addGemstone = useCallback((reference, maxQuantityForRef = 10) => {
    const prev = draftRef.current;
    const gems = prev.gemstones3d || [];
    if (gems.length >= 10) {
      return { added: false, reason: 'TOTAL_LIMIT', gemstone: null };
    }
    const sameTypeCount = gems.filter((g) => g.reference === reference).length;
    if (sameTypeCount >= maxQuantityForRef) {
      return { added: false, reason: 'TYPE_LIMIT', gemstone: null };
    }
    const slot = findNextValidGemstoneSlot(prev);
    if (!slot) {
      return { added: false, reason: 'NO_SPACE_5MM', gemstone: null };
    }
    const newGem = {
      id: `gem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      reference,
      theta: slot.theta,
      vOffset: slot.vOffset,
    };
    const nextGems = [...gems, newGem];
    const nextDraft = {
      ...prev,
      gemstones3d: nextGems,
      components: recomputeComponentsFromGems(nextGems),
    };
    commitDraft(nextDraft);
    return { added: true, reason: null, gemstone: newGem };
  }, [commitDraft]);

  const moveGemstone = useCallback((gemId, theta, vOffset) => {
    commitDraft((prev) => {
      if (!isGemstonePositionValid(prev, gemId, theta, vOffset)) {
        return prev;
      }
      const nextGems = (prev.gemstones3d || []).map((g) =>
        g.id === gemId ? { ...g, theta, vOffset } : g,
      );
      return { ...prev, gemstones3d: nextGems };
    }, `gemstone-drag-${gemId}`);
  }, [commitDraft]);

  const updateGemstoneReference = useCallback((gemId, newReference, maxQuantityForRef = 10) => {
    commitDraft((prev) => {
      const target = (prev.gemstones3d || []).find((g) => g.id === gemId);
      if (!target || target.reference === newReference) return prev;
      const countNew = (prev.gemstones3d || []).filter((g) => g.reference === newReference).length;
      if (countNew >= maxQuantityForRef) return prev;
      const nextGems = prev.gemstones3d.map((g) =>
        g.id === gemId ? { ...g, reference: newReference } : g,
      );
      return {
        ...prev,
        gemstones3d: nextGems,
        components: recomputeComponentsFromGems(nextGems),
      };
    });
  }, [commitDraft]);

  const removeGemstone = useCallback((gemId) => {
    commitDraft((prev) => {
      const nextGems = (prev.gemstones3d || []).filter((g) => g.id !== gemId);
      return {
        ...prev,
        gemstones3d: nextGems,
        components: recomputeComponentsFromGems(nextGems),
      };
    });
  }, [commitDraft]);

  const toggleAttachment = useCallback((attachmentReference) => {
    commitDraft((prev) => {
      const exists = (prev.attachments || []).some((a) => a.reference === attachmentReference);
      const nextAtts = exists
        ? prev.attachments.filter((a) => a.reference !== attachmentReference)
        : [...(prev.attachments || []), { reference: attachmentReference, quantity: 1, placement: 'OUTER_SURFACE' }];
      return { ...prev, attachments: nextAtts };
    });
  }, [commitDraft]);

  const updateEngraving = useCallback((engravingPatch) => {
    const patchKeys = Object.keys(engravingPatch || {});
    const isTextOnly = patchKeys.length === 1 && patchKeys[0] === 'text';
    commitDraft((prev) => ({
      ...prev,
      engraving: { ...prev.engraving, ...engravingPatch },
    }), isTextOnly ? 'engraving-text' : null);
  }, [commitDraft]);

  const moveEngravingTransform = useCallback((id, isCustomImage, patch) => {
    commitDraft((prev) => {
      const eng = prev.engraving || {};
      const key = isCustomImage ? 'customImages' : 'items';
      const list = eng[key] || [];
      const nextList = list.map((entry) => {
        if (entry.id !== id) return entry;
        const nextTransform = {
          theta: 0,
          vOffset: 0,
          rotationDeg: 0,
          scale: 1.0,
          ...(entry.transform || {}),
          ...patch,
        };
        const candidate = { ...entry, transform: nextTransform };
        if (candidate.placement === 'OUTER_BAND' && !isOuterEngravingPositionValid(candidate, prev, isCustomImage)) {
          return entry;
        }
        return candidate;
      });
      return {
        ...prev,
        engraving: { ...eng, [key]: nextList },
      };
    }, `engraving-drag-${isCustomImage ? 'img' : 'txt'}-${id}`);
  }, [commitDraft]);

  const autoPlaceOuterEngraving = useCallback((entry, isCustomImage = false) => {
    const current = draftRef.current;
    if (isOuterEngravingPositionValid({ ...entry, placement: 'OUTER_BAND' }, current, isCustomImage)) {
      return entry.transform || { theta: Math.PI, vOffset: 0, rotationDeg: 0, scale: 1.0 };
    }
    const slot = findValidOuterEngravingSlot(current, entry, isCustomImage);
    return slot
      ? { ...(entry.transform || {}), theta: slot.theta, vOffset: slot.vOffset }
      : null;
  }, []);

  const undo = useCallback(() => {
    const previous = popUndoSnapshot();
    if (!previous) return false;
    draftRef.current = previous;
    setDraftState(previous);
    setIsDirty(serializeDraftState(previous) !== baselineSerializedRef.current);
    return true;
  }, [popUndoSnapshot]);

  const restoreDraft = useCallback((savedDraft, { markDirty = true } = {}) => {
    if (!savedDraft || typeof savedDraft !== 'object') return false;
    const defaults = createDefault3dDraft(packageReference);
    const merged = {
      ...defaults,
      ...cloneDraftSnapshot(savedDraft),
      renderMode: '3D',
      sectors: Array.isArray(savedDraft.sectors) && savedDraft.sectors.length > 0
        ? cloneDraftSnapshot(savedDraft.sectors)
        : defaults.sectors,
      gemstones3d: Array.isArray(savedDraft.gemstones3d) ? cloneDraftSnapshot(savedDraft.gemstones3d) : [],
      attachments: Array.isArray(savedDraft.attachments) ? cloneDraftSnapshot(savedDraft.attachments) : [],
      engraving: {
        ...defaults.engraving,
        ...(savedDraft.engraving || {}),
        items: Array.isArray(savedDraft.engraving?.items) ? cloneDraftSnapshot(savedDraft.engraving.items) : [],
        customImages: Array.isArray(savedDraft.engraving?.customImages) ? cloneDraftSnapshot(savedDraft.engraving.customImages) : [],
      },
    };
    draftRef.current = merged;
    setDraftState(merged);
    clearHistory();
    setIsDirty(Boolean(markDirty));
    return true;
  }, [clearHistory, packageReference]);

  const resetDraftFromModel = useCallback((model) => {
    if (!model) {
      const blank = createDefault3dDraft(packageReference);
      baselineSerializedRef.current = serializeDraftState(blank);
      draftRef.current = blank;
      setDraftState(blank);
      clearHistory();
      setIsDirty(false);
      return;
    }
    if (model.renderMode !== '3D') return;
    const sectors = Array.isArray(model.sectors) && model.sectors.length > 0
      ? model.sectors.map((s, idx) => ({
          sectorIndex: s.sectorIndex ?? idx,
          bandWidthMm: Number(s.bandWidthMm) || 3.5,
          thicknessMm: Number(s.thicknessMm) || 1.8,
          profileShape: s.profileShape || 'domed',
          surfaceTexture: s.surfaceTexture || 'polished',
        }))
      : createDefault3dDraft(null).sectors;

    const next = {
      renderMode: '3D',
      packageReference: null,
      sourceModelReference: model.modelReference || null,
      materialReference: model.materialReference || 'MAT-SILVER-925',
      shapeReference: model.shapeReference || 'SHP-CLASSIC-ROUND',
      ringSize: '10',
      sectorCount: model.sectorCount || sectors.length,
      sectors,
      components: [],
      gemstones3d: Array.isArray(model.gemstones3d) ? model.gemstones3d : [],
      attachments: Array.isArray(model.defaultAttachments) ? model.defaultAttachments : [],
      engraving: {
        enabled: false,
        text: '',
        placement: 'INNER_BAND',
        items: [],
        customImages: [],
      },
      previewImageUrl: null,
    };
    baselineSerializedRef.current = serializeDraftState(next);
    draftRef.current = next;
    setDraftState(next);
    clearHistory();
    setIsDirty(false);
  }, [clearHistory]);

  const resetFromSavedDesign = useCallback((designResponse) => {
    if (!designResponse) return;
    const snap = designResponse.componentSnapshot || {};
    const sectors = Array.isArray(snap.sectors) && snap.sectors.length > 0
      ? snap.sectors.map((s, idx) => ({
          sectorIndex: idx,
          bandWidthMm: Number(s.bandWidthMm) || 3.5,
          thicknessMm: Number(s.thicknessMm) || 1.8,
          profileShape: s.profileShape || 'domed',
          surfaceTexture: s.surfaceTexture || 'polished',
        }))
      : createDefault3dDraft(designResponse.packageReference).sectors;

    const restoredItems = (snap.engraving?.items || []).map((it, idx) => ({
      ...it,
      id: it.id || `eng-${idx + 1}`,
      placement: it.placement || 'INNER_BAND',
      transform: { theta: 0, vOffset: 0, rotationDeg: 0, scale: 1.0, ...(it.transform || {}) },
    }));

    const restoredImages = (snap.engraving?.customImages || []).map((img, idx) => ({
      id: img.id || `img-${idx + 1}`,
      placement: img.placement || 'INNER_BAND',
      imageUrl: img.imageUrl || img.imageReference,
      imageReference: img.imageReference || img.imageUrl,
      processedPreviewReference: img.processedPreviewReference || img.previewDataUrl || img.previewUrl || img.imageUrl,
      previewDataUrl: img.previewDataUrl || img.processedPreviewReference || img.previewUrl || img.imageUrl,
      cropX: Number(img.cropX) || 0,
      cropY: Number(img.cropY) || 0,
      cropWidth: 160,
      cropHeight: 160,
      contrast: img.contrast !== undefined ? Number(img.contrast) : 50,
      sharpness: img.sharpness !== undefined ? Number(img.sharpness) : 50,
      price: Number(img.price) || 100000,
      transform: { theta: 0, vOffset: 0, rotationDeg: 0, scale: 1.0, ...(img.transform || {}) },
    }));

    const next = {
      renderMode: '3D',
      packageReference: designResponse.packageReference,
      sourceModelReference: snap.sourceModelReference || null,
      materialReference: snap.materialReference || 'MAT-SILVER-925',
      shapeReference: snap.shapeReference || 'SHP-CLASSIC-ROUND',
      ringSize: String(snap.ringSize || '10'),
      sectorCount: sectors.length,
      sectors,
      components: snap.components || [],
      gemstones3d: snap.gemstones3d || [],
      attachments: snap.attachments || [],
      engraving: {
        enabled: Boolean(snap.engraving?.enabled),
        text: snap.engraving?.text || '',
        placement: snap.engraving?.placement || 'INNER_BAND',
        items: restoredItems,
        customImages: restoredImages,
      },
      previewImageUrl: snap.previewImageUrl || null,
    };
    baselineSerializedRef.current = serializeDraftState(next);
    draftRef.current = next;
    setDraftState(next);
    clearHistory();
    setIsDirty(false);
  }, [clearHistory]);

  return {
    draft,
    isDirty,
    canUndo,
    undoCount,
    undo,
    restoreDraft,
    previewModel,
    clientValidation,
    updateMaterial,
    updateRingSize,
    setSectorCount,
    updateSectorsBatch,
    addGemstone,
    moveGemstone,
    updateGemstoneReference,
    removeGemstone,
    toggleAttachment,
    updateEngraving,
    moveEngravingTransform,
    autoPlaceOuterEngraving,
    resetDraftFromModel,
    resetFromSavedDesign,
    getPayloadForSave: (previewImageUrl) => normalize3dDraftForSave(draftRef.current, previewImageUrl),
  };
}
