const STORAGE_PREFIX = 'mland_ring_temp_draft_v1';
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_INLINE_DATA_URL_LENGTH = 180 * 1024;

function getStorage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || null;
  } catch {
    return null;
  }
}

export function buildTempDraftKey({ renderMode = '2D', modelRef = null } = {}) {
  const modeSegment = renderMode === '3D' ? '3D' : '2D';
  const sourceSegment = modelRef ? `MODEL:${String(modelRef).trim()}` : 'BLANK';
  return `${STORAGE_PREFIX}:${modeSegment}:${sourceSegment}`;
}

function sanitizeDraftForQuotaFallback(draft) {
  if (!draft || typeof draft !== 'object') return draft;
  const customImages = draft.engraving?.customImages;
  if (!Array.isArray(customImages) || customImages.length === 0) return draft;
  let changed = false;
  const compactImages = customImages.map((img) => {
    const nextImg = { ...img };
    for (const field of ['previewDataUrl', 'processedPreviewReference', 'imageUrl']) {
      if (typeof nextImg[field] === 'string' && nextImg[field].startsWith('data:') && nextImg[field].length > MAX_INLINE_DATA_URL_LENGTH) {
        nextImg[field] = '';
        changed = true;
      }
    }
    return nextImg;
  });
  if (!changed) return draft;
  return {
    ...draft,
    engraving: {
      ...draft.engraving,
      customImages: compactImages,
    },
    previewImageUrl: null,
  };
}

export function saveLocalTempDraft(params, draft, now = Date.now()) {
  const storage = getStorage();
  if (!storage || !draft) return { saved: false, compacted: false };
  const key = buildTempDraftKey(params);
  const envelope = {
    version: 1,
    savedAt: now,
    renderMode: params?.renderMode === '3D' ? '3D' : '2D',
    modelRef: params?.modelRef || null,
    draft,
  };
  try {
    storage.setItem(key, JSON.stringify(envelope));
    return { saved: true, compacted: false };
  } catch {
    try {
      const compactEnvelope = {
        ...envelope,
        compacted: true,
        draft: sanitizeDraftForQuotaFallback(draft),
      };
      storage.setItem(key, JSON.stringify(compactEnvelope));
      return { saved: true, compacted: true };
    } catch {
      return { saved: false, compacted: false };
    }
  }
}

export function readLocalTempDraft(params, now = Date.now(), ttlMs = DEFAULT_TTL_MS) {
  const storage = getStorage();
  if (!storage) return null;
  const key = buildTempDraftKey(params);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.draft || typeof parsed.draft !== 'object') {
      storage.removeItem(key);
      return null;
    }
    if (typeof parsed.savedAt === 'number' && now - parsed.savedAt > ttlMs) {
      storage.removeItem(key);
      return null;
    }
    return {
      draft: parsed.draft,
      savedAt: parsed.savedAt || now,
      compacted: Boolean(parsed.compacted),
    };
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      // ignore storage cleanup errors
    }
    return null;
  }
}

export function clearLocalTempDraft(params) {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(buildTempDraftKey(params));
  } catch {
    // ignore storage access errors
  }
}
