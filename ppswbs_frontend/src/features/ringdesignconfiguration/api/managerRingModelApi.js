export function listManagerRingModels(http, renderMode) {
  const qs = renderMode ? `?renderMode=${encodeURIComponent(renderMode)}` : '';
  return http(`/api/v1/catalogue-management/ring-models${qs}`, { method: 'GET' });
}

export function getDifficultyTierRecommendations(http) {
  return http('/api/v1/manager/workshop-ring-difficulty-recommendations', { method: 'GET' });
}

export function updateDifficultyTierRecommendations(http, mappings, idempotencyKey) {
  return http('/api/v1/manager/workshop-ring-difficulty-recommendations', {
    method: 'PUT',
    body: { mappings },
    idempotencyKey,
  });
}

export function createRingModel(http, payload, idempotencyKey) {
  return http('/api/v1/catalogue-management/ring-models', {
    method: 'POST',
    body: payload,
    idempotencyKey,
  });
}

export function uploadRingModelMedia(http, file, idempotencyKey) {
  const form = new FormData();
  form.append('file', file);
  return http('/api/v1/catalogue-management/ring-models/media-uploads', {
    method: 'POST',
    form,
    idempotencyKey,
  });
}

export function fetchRingModelMediaBlob(http, mediaId, { signal } = {}) {
  return http(`/api/v1/catalogue-management/ring-models/media/${encodeURIComponent(mediaId)}`, {
    method: 'GET',
    responseType: 'blob',
    signal,
  });
}

export function acquireRingModelEditLock(http, modelCode, idempotencyKey) {
  return http(`/api/v1/catalogue-management/ring-models/${encodeURIComponent(modelCode)}/edit-lock`, {
    method: 'POST',
    idempotencyKey,
  });
}

export function cancelRingModelEditLock(http, modelCode, idempotencyKey) {
  return http(`/api/v1/catalogue-management/ring-models/${encodeURIComponent(modelCode)}/edit-lock`, {
    method: 'DELETE',
    idempotencyKey,
  });
}

export function saveRingModelWorkingDraft(http, modelCode, payload) {
  return http(`/api/v1/catalogue-management/ring-models/${encodeURIComponent(modelCode)}/draft`, {
    method: 'PUT',
    body: payload,
  });
}

export function commitRingModelUpdate(http, modelCode, payload, idempotencyKey) {
  return http(`/api/v1/catalogue-management/ring-models/${encodeURIComponent(modelCode)}`, {
    method: 'PUT',
    body: payload,
    idempotencyKey,
  });
}

export function hardDeleteRingModel(http, modelCode, idempotencyKey) {
  return http(`/api/v1/catalogue-management/ring-models/${encodeURIComponent(modelCode)}`, {
    method: 'DELETE',
    idempotencyKey,
  });
}

export function publicRingModelImageUrl(modelCode, imageMediaId) {
  if (!modelCode) return '';
  const base = `/api/v1/workshop-design-models/${encodeURIComponent(modelCode)}/image`;
  return imageMediaId ? `${base}?v=${encodeURIComponent(imageMediaId)}` : base;
}

/**
 * Header-authenticated SSE stream via fetch ReadableStream (never query-string token).
 */
export async function openRingModelSseStream({
  getIdToken,
  onEvent,
  onError,
  signal,
  fetchImpl = globalThis.fetch,
}) {
  try {
    const token = await getIdToken?.(false);
    const headers = {
      Accept: 'text/event-stream',
      'ngrok-skip-browser-warning': '1',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetchImpl('/api/v1/catalogue-management/ring-models/events', {
      method: 'GET',
      headers,
      signal,
    });
    if (!res.ok || !res.body) {
      throw new Error(`SSE_HTTP_${res.status}`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() || '';
      for (const frame of frames) {
        const dataLines = frame
          .split(/\r?\n/)
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trim());
        if (dataLines.length === 0) continue;
        const raw = dataLines.join('\n');
        try {
          onEvent?.(JSON.parse(raw));
        } catch {
          // ignore keepalive / non-JSON comments
        }
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
    onError?.(err);
  }
}
