import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../../shared/auth/AuthProvider';
import { newCommandId } from '../../../shared/api/http';
import { useHttp } from '../../../shared/api/useHttp';
import {
  acquireRingModelEditLock,
  cancelRingModelEditLock,
  commitRingModelUpdate,
  createRingModel,
  getDifficultyTierRecommendations,
  hardDeleteRingModel,
  listManagerRingModels,
  openRingModelSseStream,
  saveRingModelWorkingDraft,
  updateDifficultyTierRecommendations,
  uploadRingModelMedia,
} from '../api/managerRingModelApi';
import { listWorkshopPackages } from '../../../api/workshops';

const AUTO_SAVE_INTERVAL_MS = 30_000;

function draftStorageKey(uid, modelCode) {
  return `mland:ring-model-draft:${uid || 'anon'}:${modelCode}`;
}

function readLocalDraft(uid, modelCode) {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(draftStorageKey(uid, modelCode));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeLocalDraft(uid, modelCode, payload) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(draftStorageKey(uid, modelCode), JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

function clearLocalDraft(uid, modelCode) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(draftStorageKey(uid, modelCode));
  } catch {
    // ignore
  }
}

export function useManagerRingModels({ skipModels = false, skipTierMappings = false } = {}) {
  const http = useHttp();
  const { user, getIdToken } = useAuth();
  const uid = user?.uid || 'anon';

  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [editingCode, setEditingCode] = useState(null);
  const [formState, setFormState] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [mediaUnavailableError, setMediaUnavailableError] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);

  const [tierMappings, setTierMappings] = useState([]);
  const [publishedPackages, setPublishedPackages] = useState([]);
  const [tierLoading, setTierLoading] = useState(false);
  const [tierSaving, setTierSaving] = useState(false);
  const [tierError, setTierError] = useState(null);
  const [tierNotice, setTierNotice] = useState(null);

  const formRef = useRef(formState);
  formRef.current = formState;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const loadModels = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await listManagerRingModels(http);
      setModels(Array.isArray(list) ? list : []);
    } catch (err) {
      setLoadError(err);
    } finally {
      setLoading(false);
    }
  }, [http]);

  const loadTierMappings = useCallback(async () => {
    setTierLoading(true);
    setTierError(null);
    try {
      const [mappingsRes, packagesRes] = await Promise.all([
        getDifficultyTierRecommendations(http),
        listWorkshopPackages().catch(() => []),
      ]);
      setTierMappings(Array.isArray(mappingsRes) ? mappingsRes : []);
      setPublishedPackages(Array.isArray(packagesRes) ? packagesRes : []);
    } catch (err) {
      setTierError(err);
    } finally {
      setTierLoading(false);
    }
  }, [http]);

  useEffect(() => {
    if (!skipModels) loadModels();
    if (!skipTierMappings) loadTierMappings();
  }, [loadModels, loadTierMappings, skipModels, skipTierMappings]);

  // Real-time SSE lock/unlock sync with exponential backoff
  useEffect(() => {
    let active = true;
    let controller = null;
    let retryTimer = null;
    let backoffMs = 1000;

    const connect = () => {
      if (!active) return;
      controller = new AbortController();
      openRingModelSseStream({
        getIdToken,
        signal: controller.signal,
        onEvent: (evt) => {
          backoffMs = 1000;
          if (!evt?.modelCode) return;
          setModels((prev) =>
            prev.map((m) =>
              m.modelCode === evt.modelCode
                ? {
                    ...m,
                    editStatus: evt.editStatus ?? m.editStatus,
                    lockedBy: evt.lockedBy !== undefined ? evt.lockedBy : m.lockedBy,
                    lockedByName: evt.lockedByName !== undefined ? evt.lockedByName : m.lockedByName,
                    lockedAt: evt.lockedAt !== undefined ? evt.lockedAt : m.lockedAt,
                  }
                : m,
            ),
          );
        },
        onError: () => {
          if (!active) return;
          retryTimer = setTimeout(() => {
            backoffMs = Math.min(15_000, backoffMs * 2);
            connect();
          }, backoffMs);
        },
      });
    };

    connect();
    return () => {
      active = false;
      controller?.abort();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [getIdToken]);

  // 30s periodic auto-save + localStorage working fallback while holding edit lock
  useEffect(() => {
    if (!editingCode) return undefined;
    const timer = setInterval(() => {
      if (!dirtyRef.current || !formRef.current) return;
      writeLocalDraft(uid, editingCode, formRef.current);
      saveRingModelWorkingDraft(http, editingCode, formRef.current).catch(() => {});
    }, AUTO_SAVE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [editingCode, http, uid]);

  // beforeunload guard when dirty
  useEffect(() => {
    if (!editingCode || !dirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [editingCode, dirty]);

  const updateForm = useCallback(
    (patch) => {
      setDirty(true);
      setFormState((prev) => {
        const next = { ...(prev || {}), ...patch };
        if (editingCode) writeLocalDraft(uid, editingCode, next);
        return next;
      });
    },
    [editingCode, uid],
  );

  const startEdit = useCallback(
    async (modelCode) => {
      setSubmitting(true);
      setActionError(null);
      setActionNotice(null);
      try {
        const locked = await acquireRingModelEditLock(http, modelCode, newCommandId());
        setModels((prev) => prev.map((m) => (m.modelCode === modelCode ? locked : m)));
        const localFallback = readLocalDraft(uid, modelCode);
        const source = locked.pendingDraft || localFallback || locked;
        setEditingCode(modelCode);
        setMediaUnavailableError(false);
        setFormState({
          renderMode: locked.renderMode || source.renderMode || '2D',
          name: source.name || '',
          description: source.description || '',
          materialReference: source.materialReference || '',
          shapeReference: source.shapeReference || '',
          defaultComponents: source.defaultComponents || { components: [], attachments: [] },
          default3dConfig: source.default3dConfig || null,
          imageMediaId: source.imageMediaId || null,
          active: Boolean(source.active),
        });
        setDirty(Boolean(locked.pendingDraft || localFallback));
        return true;
      } catch (err) {
        setActionError(err);
        await loadModels();
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [http, loadModels, uid],
  );

  const cancelEdit = useCallback(async () => {
    if (!editingCode) return;
    setSubmitting(true);
    setActionError(null);
    try {
      const released = await cancelRingModelEditLock(http, editingCode, newCommandId());
      setModels((prev) => prev.map((m) => (m.modelCode === editingCode ? released : m)));
      clearLocalDraft(uid, editingCode);
      setEditingCode(null);
      setFormState(null);
      setDirty(false);
    } catch (err) {
      setActionError(err);
    } finally {
      setSubmitting(false);
    }
  }, [editingCode, http, uid]);

  const commitEdit = useCallback(async (overridePatch = null) => {
    if (!editingCode || !formState) return false;
    setSubmitting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const merged = overridePatch ? { ...formState, ...overridePatch } : formState;
      const updated = await commitRingModelUpdate(
        http,
        editingCode,
        {
          ...merged,
          description: merged.description || null,
        },
        newCommandId(),
      );
      setModels((prev) => prev.map((m) => (m.modelCode === editingCode ? updated : m)));
      clearLocalDraft(uid, editingCode);
      setEditingCode(null);
      setFormState(null);
      setDirty(false);
      setActionNotice('updated');
      return true;
    } catch (err) {
      setActionError(err);
      return false;
    } finally {
      setSubmitting(false);
    }
  }, [editingCode, formState, http, uid]);

  const createModel = useCallback(
    async (payload) => {
      setSubmitting(true);
      setActionError(null);
      setActionNotice(null);
      try {
        const created = await createRingModel(
          http,
          {
            ...payload,
            renderMode: payload.renderMode || '2D',
            description: payload.description || null,
          },
          newCommandId(),
        );
        setModels((prev) => [created, ...prev]);
        setActionNotice('created');
        return true;
      } catch (err) {
        setActionError(err);
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [http],
  );

  const deleteModel = useCallback(
    async (modelCode) => {
      setSubmitting(true);
      setActionError(null);
      setActionNotice(null);
      try {
        await hardDeleteRingModel(http, modelCode, newCommandId());
        setModels((prev) => prev.filter((m) => m.modelCode !== modelCode));
        setActionNotice('deleted');
        return true;
      } catch (err) {
        setActionError(err);
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [http],
  );

  const uploadImage = useCallback(
    async (file) => {
      if (!file) return null;
      setUploading(true);
      setActionError(null);
      setMediaUnavailableError(false);
      try {
        const res = await uploadRingModelMedia(http, file, newCommandId());
        return res?.mediaId || null;
      } catch (err) {
        if (err?.status === 503 || err?.code === 'MEDIA_DEPENDENCY_UNAVAILABLE') {
          setMediaUnavailableError(true);
        }
        setActionError(err);
        return null;
      } finally {
        setUploading(false);
      }
    },
    [http],
  );

  const saveTierMappings = useCallback(
    async (mappings) => {
      setTierSaving(true);
      setTierError(null);
      setTierNotice(null);
      try {
        const updated = await updateDifficultyTierRecommendations(http, mappings, newCommandId());
        setTierMappings(Array.isArray(updated) ? updated : []);
        setTierNotice('saved');
        return true;
      } catch (err) {
        setTierError(err);
        return false;
      } finally {
        setTierSaving(false);
      }
    },
    [http],
  );

  return {
    models,
    loading,
    loadError,
    loadModels,
    editingCode,
    formState,
    dirty,
    submitting,
    uploading,
    mediaUnavailableError,
    actionError,
    actionNotice,
    tierMappings,
    publishedPackages,
    tierLoading,
    tierSaving,
    tierError,
    tierNotice,
    loadTierMappings,
    saveTierMappings,
    updateForm,
    startEdit,
    cancelEdit,
    commitEdit,
    createModel,
    deleteModel,
    uploadImage,
  };
}
