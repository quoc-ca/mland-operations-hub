import { useState, useMemo, useCallback, useRef } from 'react';
import { translate } from '../../../shared/i18n/I18nProvider';
import { messages } from '../messages';
import { createDefaultDraft, normalizeDraftForSave, validateDraftClient } from '../domain/designDraft';
import { derivePreviewModel, findNextAvailableAngle } from '../domain/designPreview';
import { cloneDraftSnapshot, useDraftUndoHistory } from './useDraftHistory';

function serializeDraftState(d) {
  try {
    return JSON.stringify(d);
  } catch {
    return '';
  }
}

export function useWorkshopDesignDraft(packageReference, initialModel = null, t = (key, params) => translate(messages, 'vi', key, params)) {
  const [draft, setDraftState] = useState(() => createDefaultDraft(packageReference, initialModel));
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

  const previewModel = useMemo(() => derivePreviewModel(draft, t), [draft, t]);
  const clientValidation = useMemo(() => validateDraftClient(draft, t), [draft, t]);

  const updateMaterial = useCallback((materialReference) => {
    commitDraft((prev) => ({ ...prev, materialReference }));
  }, [commitDraft]);

  const updateShape = useCallback((shapeReference) => {
    commitDraft((prev) => ({ ...prev, shapeReference }));
  }, [commitDraft]);

  const updateRingSize = useCallback((ringSize) => {
    commitDraft((prev) => ({ ...prev, ringSize: String(ringSize) }));
  }, [commitDraft]);

  const updateThickness = useCallback((thickness) => {
    const clamped = Math.min(3.0, Math.max(1.0, Math.round(Number(thickness) * 10) / 10));
    commitDraft((prev) => ({ ...prev, thicknessMm: clamped }), 'slider-thickness');
  }, [commitDraft]);

  const updateBandWidth = useCallback((bandWidth) => {
    const clamped = Math.min(6.0, Math.max(1.5, Math.round(Number(bandWidth) * 10) / 10));
    commitDraft((prev) => ({ ...prev, bandWidthMm: clamped }), 'slider-bandwidth');
  }, [commitDraft]);

  const setComponentQuantity = useCallback((componentReference, rawQuantity, maxQuantity = 10) => {
    commitDraft((prev) => {
      const existing = prev.components.find((c) => c.reference === componentReference);
      const otherTotal = prev.components
        .filter((c) => c.reference !== componentReference)
        .reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);

      const requestedQty = Math.max(0, Number(rawQuantity) || 0);
      if (requestedQty > (existing?.quantity || 0) && otherTotal + requestedQty > 10) {
        return prev;
      }

      const allowedForThis = Math.min(Number(maxQuantity) || 10, 10 - otherTotal);
      if (allowedForThis < 0) return prev;
      const qty = Math.min(allowedForThis, requestedQty);

      let nextComponents;
      if (qty <= 0) {
        nextComponents = prev.components.filter((c) => c.reference !== componentReference);
      } else if (existing) {
        nextComponents = prev.components.map((c) =>
          c.reference === componentReference ? { ...c, quantity: qty } : c
        );
      } else {
        nextComponents = [...prev.components, { reference: componentReference, quantity: qty, placement: 'CENTER' }];
      }

      let nextPositions = [...(prev.gemstonePositions || [])];
      if (qty <= 0) {
        nextPositions = nextPositions.filter((p) => p.reference !== componentReference);
      } else {
        const matching = nextPositions.filter((p) => p.reference === componentReference);
        if (matching.length > qty) {
          let toRemove = matching.length - qty;
          nextPositions = nextPositions.filter((p) => {
            if (p.reference === componentReference && toRemove > 0) {
              toRemove--;
              return false;
            }
            return true;
          });
        } else if (matching.length < qty) {
          const needed = qty - matching.length;
          for (let i = 0; i < needed; i++) {
            const stoneIndex = matching.length + i;
            const stoneId = `gem-${componentReference}-${stoneIndex}`;
            const newAngle = findNextAvailableAngle(nextPositions);
            nextPositions.push({
              id: stoneId,
              reference: componentReference,
              index: stoneIndex,
              angleDeg: newAngle,
            });
          }
        }
      }

      return {
        ...prev,
        components: nextComponents,
        gemstonePositions: nextPositions,
      };
    });
  }, [commitDraft]);

  const toggleComponent = useCallback((componentReference, maxQuantity = 10) => {
    commitDraft((prev) => {
      const existing = prev.components.find((c) => c.reference === componentReference);
      if (existing) {
        return {
          ...prev,
          components: prev.components.filter((c) => c.reference !== componentReference),
          gemstonePositions: (prev.gemstonePositions || []).filter((p) => p.reference !== componentReference),
        };
      }
      const currentTotal = prev.components.reduce((sum, c) => sum + (Number(c.quantity) || 1), 0);
      if (currentTotal >= 10) {
        return prev;
      }
      const stoneId = `gem-${componentReference}-0`;
      const currentPositions = prev.gemstonePositions || [];
      const newAngle = findNextAvailableAngle(currentPositions);
      return {
        ...prev,
        components: [...prev.components, { reference: componentReference, quantity: 1, placement: 'CENTER' }],
        gemstonePositions: [
          ...currentPositions,
          { id: stoneId, reference: componentReference, index: 0, angleDeg: newAngle },
        ],
      };
    });
  }, [commitDraft]);

  const updateComponentQuantity = useCallback((componentReference, quantity, maxQuantity = 10) => {
    setComponentQuantity(componentReference, quantity, maxQuantity);
  }, [setComponentQuantity]);

  const moveGemstone = useCallback((stoneId, newAngleDeg) => {
    commitDraft((prev) => {
      const positions = prev.gemstonePositions ? [...prev.gemstonePositions] : [];
      const normalizedAngle = (Math.round(newAngleDeg * 10) / 10 + 360) % 360;
      const existingIndex = positions.findIndex((p) => p.id === stoneId);

      if (existingIndex >= 0) {
        positions[existingIndex] = { ...positions[existingIndex], angleDeg: normalizedAngle };
      } else {
        const match = stoneId.match(/^gem-(.+)-(\d+)$/);
        const ref = match ? match[1] : '';
        const idx = match ? parseInt(match[2], 10) : 0;
        positions.push({
          id: stoneId,
          reference: ref,
          index: idx,
          angleDeg: normalizedAngle,
        });
      }

      return {
        ...prev,
        gemstonePositions: positions,
      };
    }, `gemstone-drag-${stoneId}`);
  }, [commitDraft]);

  const swapGemstones = useCallback((stoneIdA, stoneIdB, angleA, angleB) => {
    if (!stoneIdA || !stoneIdB || stoneIdA === stoneIdB) return;
    commitDraft((prev) => {
      const positions = prev.gemstonePositions ? [...prev.gemstonePositions] : [];
      const normA = (Math.round(angleA * 10) / 10 + 360) % 360;
      const normB = (Math.round(angleB * 10) / 10 + 360) % 360;

      const upsert = (id, angleDeg) => {
        const idx = positions.findIndex((p) => p.id === id);
        if (idx >= 0) {
          positions[idx] = { ...positions[idx], angleDeg };
        } else {
          const match = id.match(/^gem-(.+)-(\d+)$/);
          positions.push({
            id,
            reference: match ? match[1] : '',
            index: match ? parseInt(match[2], 10) : 0,
            angleDeg,
          });
        }
      };

      upsert(stoneIdA, normB);
      upsert(stoneIdB, normA);

      return {
        ...prev,
        gemstonePositions: positions,
      };
    }, `gemstone-swap-${stoneIdA}-${stoneIdB}`);
  }, [commitDraft]);

  const toggleAttachment = useCallback((attachmentReference) => {
    commitDraft((prev) => {
      const existing = prev.attachments.find((a) => a.reference === attachmentReference);
      const updated = existing
        ? prev.attachments.filter((a) => a.reference !== attachmentReference)
        : [...prev.attachments, { reference: attachmentReference, quantity: 1, placement: 'OUTER_SURFACE' }];
      return { ...prev, attachments: updated };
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
    const defaults = createDefaultDraft(packageReference, initialModel);
    const merged = {
      ...defaults,
      ...cloneDraftSnapshot(savedDraft),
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
  }, [clearHistory, initialModel, packageReference]);

  const resetDraftFromModel = useCallback((model) => {
    const next = createDefaultDraft(packageReference, model);
    baselineSerializedRef.current = serializeDraftState(next);
    draftRef.current = next;
    setDraftState(next);
    clearHistory();
    setIsDirty(false);
  }, [clearHistory, packageReference]);

  const resetFromSavedDesign = useCallback((designResponse) => {
    if (!designResponse) return;
    const snapshot = designResponse.componentSnapshot || {};
    const restoredImages = (snapshot.engraving?.customImages || []).map((img, idx) => ({
      id: img.id || `img-${idx + 1}`,
      placement: img.placement || 'INNER_BAND',
      imageUrl: img.imageUrl || img.imageReference,
      imageReference: img.imageReference || img.imageUrl,
      processedPreviewReference: img.processedPreviewReference || img.previewDataUrl || img.previewUrl || img.imageUrl,
      previewDataUrl: img.previewDataUrl || img.processedPreviewReference || img.previewUrl || img.imageUrl,
      cropX: Number(img.cropX) || 0,
      cropY: Number(img.cropY) || 0,
      cropWidth: Number(img.cropWidth) || 160,
      cropHeight: Number(img.cropHeight) || 160,
      contrast: img.contrast !== undefined ? Number(img.contrast) : 50,
      sharpness: img.sharpness !== undefined ? Number(img.sharpness) : 50,
      price: Number(img.price) || 100000,
    }));

    const next = {
      packageReference: designResponse.packageReference,
      sourceModelReference: snapshot.sourceModelReference || designResponse.sourceModelReference || null,
      materialReference: snapshot.materialReference || 'MAT-SILVER-925',
      shapeReference: snapshot.shapeReference || 'SHP-CLASSIC-ROUND',
      ringSize: String(snapshot.ringSize || '8'),
      thicknessMm: Number(snapshot.thicknessMm) || 1.8,
      bandWidthMm: Number(snapshot.bandWidthMm) || 3.5,
      components: snapshot.components || [],
      attachments: snapshot.attachments || [],
      gemstonePositions: snapshot.gemstonePositions || [],
      engraving: {
        enabled: Boolean(snapshot.engraving?.enabled),
        text: snapshot.engraving?.text || '',
        placement: snapshot.engraving?.placement || 'INNER_BAND',
        items: snapshot.engraving?.items || [],
        customImages: restoredImages,
      },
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
    updateShape,
    updateRingSize,
    updateThickness,
    updateBandWidth,
    toggleComponent,
    setComponentQuantity,
    updateComponentQuantity,
    moveGemstone,
    swapGemstones,
    toggleAttachment,
    updateEngraving,
    resetDraftFromModel,
    resetFromSavedDesign,
    getPayloadForSave: () => normalizeDraftForSave(draftRef.current),
  };
}
