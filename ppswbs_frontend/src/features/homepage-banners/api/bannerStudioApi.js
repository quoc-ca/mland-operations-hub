export function getStudioState(http) {
  return http('/api/v1/banner-management/studio', { method: 'GET' });
}

export function uploadBannerMedia(http, file, idempotencyKey) {
  const form = new FormData();
  form.append('file', file);
  return http('/api/v1/banner-management/media-uploads', {
    method: 'POST',
    form,
    idempotencyKey,
  });
}

export function fetchBannerMediaBlob(http, mediaId, { signal } = {}) {
  return http(`/api/v1/banner-management/media/${encodeURIComponent(mediaId)}`, {
    method: 'GET',
    responseType: 'blob',
    signal,
  });
}

export function saveBannerDraft(http, payload, { ifMatchVersion, idempotencyKey }) {
  return http('/api/v1/banner-management/draft', {
    method: 'PUT',
    body: payload,
    idempotencyKey,
    headers: {
      'If-Match-Version': String(ifMatchVersion ?? 0),
    },
  });
}

export function discardBannerDraft(http, { ifMatchVersion, idempotencyKey }) {
  return http('/api/v1/banner-management/draft', {
    method: 'DELETE',
    idempotencyKey,
    headers: {
      'If-Match-Version': String(ifMatchVersion ?? 0),
    },
  });
}

export function publishBannerDraft(http, { ifMatchVersion, idempotencyKey }) {
  return http('/api/v1/banner-management/draft/publish', {
    method: 'POST',
    idempotencyKey,
    headers: {
      'If-Match-Version': String(ifMatchVersion ?? 0),
    },
  });
}

export function getPublicHomepageBanners(http, { signal } = {}) {
  return http('/api/v1/homepage-banners', {
    method: 'GET',
    auth: false,
    signal,
  });
}

export function publicBannerMediaUrl(mediaId) {
  if (!mediaId) return '';
  return `/api/v1/homepage-banners/media/${encodeURIComponent(mediaId)}`;
}
