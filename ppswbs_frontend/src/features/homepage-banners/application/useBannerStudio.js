import { useCallback, useEffect, useState } from 'react';
import { newCommandId } from '../../../shared/api/http';
import { useBannerApi } from '../api/useBannerApi';
import {
  createEmptySlide,
  MAX_ACTIVE_SLIDES,
  validateSlidesForPublish,
} from '../domain/gridRules';

function normalizeSlides(rawSlides) {
  if (!Array.isArray(rawSlides)) return [];
  return rawSlides.map((s, idx) => ({
    ...createEmptySlide(idx),
    ...s,
    displayOrder: idx,
  }));
}

export function useBannerStudio() {
  const api = useBannerApi();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [studioState, setStudioState] = useState(null);
  const [slides, setSlides] = useState([]);
  const [selectedSlideKey, setSelectedSlideKey] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);
  const [validationErrors, setValidationErrors] = useState([]);

  const applyStudioResponse = useCallback((res, preserveSelection = true) => {
    setStudioState(res);
    const sourceSlides = res?.hasDraft
      ? res.draftSlides
      : Array.isArray(res?.publishedSlides) && res.publishedSlides.length > 0
        ? res.publishedSlides
        : [];
    const normalized = normalizeSlides(sourceSlides);
    setSlides(normalized);
    setDirty(false);
    setValidationErrors([]);
    setSelectedSlideKey((prev) => {
      if (preserveSelection && prev && normalized.some((s) => s.slideKey === prev)) {
        return prev;
      }
      return normalized[0]?.slideKey || null;
    });
  }, []);

  const loadStudio = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.getStudioState();
      applyStudioResponse(res, false);
    } catch (err) {
      setLoadError(err);
    } finally {
      setLoading(false);
    }
  }, [api, applyStudioResponse]);

  useEffect(() => {
    loadStudio();
  }, [loadStudio]);

  const editableByCaller = Boolean(studioState?.editableByCaller);

  useEffect(() => {
    if (!dirty || !editableByCaller) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty, editableByCaller]);

  const addSlide = useCallback(() => {
    if (!editableByCaller) return;
    setActionError(null);
    setSlides((prev) => {
      if (prev.length >= MAX_ACTIVE_SLIDES) {
        setActionError({ code: 'MAX_SLIDES_REACHED' });
        return prev;
      }
      const nextSlide = createEmptySlide(prev.length);
      setSelectedSlideKey(nextSlide.slideKey);
      setDirty(true);
      return [...prev, nextSlide];
    });
  }, [editableByCaller]);

  const updateSlide = useCallback(
    (slideKey, updater) => {
      if (!editableByCaller) return;
      setDirty(true);
      setValidationErrors([]);
      setSlides((prev) =>
        prev.map((slide) => (slide.slideKey === slideKey ? updater(slide) : slide)),
      );
    },
    [editableByCaller],
  );

  const toggleSlideActive = useCallback(
    (slideKey) => {
      if (!editableByCaller) return;
      setActionError(null);
      setSlides((prev) => {
        const target = prev.find((s) => s.slideKey === slideKey);
        if (!target) return prev;
        const activeCount = prev.filter((s) => s.active).length;
        if (target.active && activeCount <= 1) {
          setActionError({ code: 'LAST_ACTIVE_SLIDE_GUARD' });
          return prev;
        }
        setDirty(true);
        return prev.map((s) => (s.slideKey === slideKey ? { ...s, active: !s.active } : s));
      });
    },
    [editableByCaller],
  );

  const deleteSlide = useCallback(
    (slideKey) => {
      if (!editableByCaller) return;
      setActionError(null);
      setSlides((prev) => {
        const target = prev.find((s) => s.slideKey === slideKey);
        if (!target) return prev;
        const activeCount = prev.filter((s) => s.active).length;
        if (target.active && activeCount <= 1) {
          setActionError({ code: 'LAST_ACTIVE_SLIDE_GUARD' });
          return prev;
        }
        const filtered = prev
          .filter((s) => s.slideKey !== slideKey)
          .map((s, idx) => ({ ...s, displayOrder: idx }));
        setDirty(true);
        setSelectedSlideKey((cur) => (cur === slideKey ? filtered[0]?.slideKey || null : cur));
        return filtered;
      });
    },
    [editableByCaller],
  );

  const moveSlide = useCallback(
    (slideKey, delta) => {
      if (!editableByCaller) return;
      setSlides((prev) => {
        const idx = prev.findIndex((s) => s.slideKey === slideKey);
        const nextIdx = idx + delta;
        if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
        const copy = [...prev];
        const [item] = copy.splice(idx, 1);
        copy.splice(nextIdx, 0, item);
        setDirty(true);
        return copy.map((s, i) => ({ ...s, displayOrder: i }));
      });
    },
    [editableByCaller],
  );

  const uploadMedia = useCallback(
    async (slideKey, slot, file) => {
      if (!editableByCaller || !file) return;
      setUploadingSlot({ slideKey, slot });
      setActionError(null);
      try {
        const res = await api.uploadBannerMedia(file, newCommandId());
        if (res?.mediaId) {
          updateSlide(slideKey, (slide) => ({
            ...slide,
            primaryMediaId: slot === 'primary' ? res.mediaId : slide.primaryMediaId,
            phoneMediaId: slot === 'phone' ? res.mediaId : slide.phoneMediaId,
          }));
          // Sync latest draftVersion/hasDraft after media attach without overwriting local slides
          try {
            const latest = await api.getStudioState();
            if (latest) setStudioState(latest);
          } catch {
            // ignore metadata sync error
          }
        }
      } catch (err) {
        setActionError({ code: err?.code || 'UPLOAD_FAILED', message: err?.message });
      } finally {
        setUploadingSlot(null);
      }
    },
    [api, editableByCaller, updateSlide],
  );

  const saveDraft = useCallback(async () => {
    if (!editableByCaller || saving) return false;
    setSaving(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await api.saveBannerDraft(
        { slides },
        {
          ifMatchVersion: studioState?.draftVersion ?? 0,
          idempotencyKey: newCommandId(),
        },
      );
      applyStudioResponse(res, true);
      setActionNotice('saved');
      return true;
    } catch (err) {
      if (err?.status === 409) {
        setActionError({ code: 'CONFLICT' });
        try {
          const latest = await api.getStudioState();
          if (latest) setStudioState(latest);
        } catch {
          // keep current slides
        }
      } else {
        setActionError({ code: err?.code || 'SAVE_FAILED', message: err?.message });
      }
      return false;
    } finally {
      setSaving(false);
    }
  }, [api, applyStudioResponse, editableByCaller, loadStudio, saving, slides, studioState?.draftVersion]);

  const discardDraft = useCallback(async () => {
    if (!editableByCaller || discarding) return false;
    setDiscarding(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await api.discardBannerDraft({
        ifMatchVersion: studioState?.draftVersion ?? 0,
        idempotencyKey: newCommandId(),
      });
      applyStudioResponse(res, false);
      setActionNotice('discarded');
      return true;
    } catch (err) {
      if (err?.status === 409) {
        setActionError({ code: 'CONFLICT' });
        await loadStudio();
      } else {
        setActionError({ code: err?.code || 'DISCARD_FAILED', message: err?.message });
      }
      return false;
    } finally {
      setDiscarding(false);
    }
  }, [api, applyStudioResponse, discarding, editableByCaller, loadStudio, studioState?.draftVersion]);

  const publishDraft = useCallback(
    async (overflowBySlideKey = {}) => {
      if (!editableByCaller || publishing) return false;
      const check = validateSlidesForPublish(slides, { overflowBySlideKey });
      if (!check.valid) {
        setValidationErrors(check.errors);
        return false;
      }

      setPublishing(true);
      setActionError(null);
      setActionNotice(null);
      setValidationErrors([]);

      try {
        let currentVersion = studioState?.draftVersion ?? 0;
        if (dirty || !studioState?.hasDraft) {
          const saved = await api.saveBannerDraft(
            { slides },
            { ifMatchVersion: currentVersion, idempotencyKey: newCommandId() },
          );
          currentVersion = saved?.draftVersion ?? currentVersion;
        }
        const published = await api.publishBannerDraft({
          ifMatchVersion: currentVersion,
          idempotencyKey: newCommandId(),
        });
        applyStudioResponse(published, true);
        setEditorOpen(false);
        setActionNotice('published');
        return true;
      } catch (err) {
        if (err?.status === 409) {
          setActionError({ code: 'CONFLICT' });
          await loadStudio();
        } else {
          setActionError({ code: err?.code || 'PUBLISH_FAILED', message: err?.message });
        }
        return false;
      } finally {
        setPublishing(false);
      }
    },
    [
      api,
      applyStudioResponse,
      dirty,
      editableByCaller,
      loadStudio,
      publishing,
      slides,
      studioState?.draftVersion,
      studioState?.hasDraft,
    ],
  );

  const startNewBanner = useCallback(() => {
    if (!editableByCaller) return;
    setActionError(null);
    setActionNotice(null);
    setValidationErrors([]);
    setSlides([]);
    setSelectedSlideKey(null);
    setDirty(false);
    setEditorOpen(true);
  }, [editableByCaller]);

  const resumeDraft = useCallback(() => {
    setActionError(null);
    setActionNotice(null);
    setValidationErrors([]);
    const draft = normalizeSlides(studioState?.draftSlides || []);
    setSlides(draft);
    setSelectedSlideKey(draft[0]?.slideKey || null);
    setDirty(false);
    setEditorOpen(true);
  }, [studioState?.draftSlides]);

  const cancelEditor = useCallback(async () => {
    setActionError(null);
    setValidationErrors([]);
    if (studioState?.hasDraft && editableByCaller) {
      await discardDraft();
    } else {
      const baseline = normalizeSlides(studioState?.publishedSlides || []);
      setSlides(baseline);
      setSelectedSlideKey(baseline[0]?.slideKey || null);
      setDirty(false);
    }
    setEditorOpen(false);
  }, [discardDraft, editableByCaller, studioState?.hasDraft, studioState?.publishedSlides]);

  return {
    loading,
    loadError,
    loadStudio,
    studioState,
    slides,
    selectedSlideKey,
    setSelectedSlideKey,
    editorOpen,
    setEditorOpen,
    startNewBanner,
    resumeDraft,
    cancelEditor,
    dirty,
    saving,
    publishing,
    discarding,
    uploadingSlot,
    actionError,
    actionNotice,
    validationErrors,
    addSlide,
    updateSlide,
    toggleSlideActive,
    deleteSlide,
    moveSlide,
    uploadMedia,
    saveDraft,
    discardDraft,
    publishDraft,
  };
}
